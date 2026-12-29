import type { Page } from "@playwright/test";

/** What the page answers the assistant, as `RpcReply` in the voice protocol. */
type Reply<Data> =
  | { ok: true; data: Data }
  | { ok: false; code: string; message: string };

type Ask = (method: string, payload: string) => Promise<string>;

/**
 * Stands in for the assistant itself in the room of `stubRoom`: what it calls
 * reaches the page as LiveKit's own packets, and so does the answer to it.
 * Call it before the page is opened.
 */
export async function stubAssistant(page: Page) {
  await page.addInitScript(() => {
    // Of the messages `DataPacket`, `RpcRequest` and `RpcResponse`.
    const SENDER = 4;
    const REQUEST = 10;
    const RESPONSE = 12;
    const waiting = new Map<string, (payload: string) => void>();
    let channel: RTCDataChannel | null = null;

    function size(value: number): number[] {
      return value < 128 ? [value] : [(value % 128) + 128, ...size(value >> 7)];
    }
    const bytes = (field: number, value: Uint8Array | string) => {
      const content =
        typeof value === "string" ? new TextEncoder().encode(value) : value;
      return [...size(field * 8 + 2), ...size(content.length), ...content];
    };
    const number = (field: number, value: number) => [
      ...size(field * 8),
      ...size(value),
    ];

    /** The fields that hold text or another message, by their number. */
    function read(message: Uint8Array) {
      const fields = new Map<number, Uint8Array>();
      let at = 0;
      const next = () => {
        let value = 0;
        for (let shift = 0; ; shift += 7) {
          const byte = message[at++] ?? 0;
          value += (byte % 128) * 2 ** shift;
          if (byte < 128) return value;
        }
      };
      while (at < message.length) {
        const key = next();
        const value = next();
        if (key % 8 !== 2) continue;
        fields.set(key >> 3, message.subarray(at, at + value));
        at += value;
      }
      return fields;
    }

    function hear(packet: Uint8Array) {
      const response = read(packet).get(RESPONSE);
      if (!response) return;
      const fields = read(response);
      const text = (field: number) =>
        new TextDecoder().decode(fields.get(field));
      waiting.get(text(1))?.(text(2));
    }

    const ask: Ask = (method, payload) =>
      new Promise((resolve, reject) => {
        if (!channel) {
          reject(new Error("There is no conversation."));
          return;
        }
        const id = String(waiting.size + 1);
        waiting.set(id, resolve);
        const request = [
          ...bytes(1, id),
          ...bytes(2, method),
          ...bytes(3, payload),
          ...number(4, 30_000),
          ...number(5, 1),
        ];
        const packet = [
          ...bytes(SENDER, "assistant"),
          ...bytes(REQUEST, new Uint8Array(request)),
        ];
        const { buffer } = new Uint8Array(packet);
        channel.onmessage?.(new MessageEvent("message", { data: buffer }));
      });
    Object.assign(window, { askThePage: ask });

    // Nobody is at the other end, so what is sent there is read here.
    window.RTCPeerConnection = class extends RTCPeerConnection {
      override get iceConnectionState() {
        return "connected" as const;
      }
      override createDataChannel(label: string, init?: RTCDataChannelInit) {
        const made = super.createDataChannel(label, init);
        if (label !== "_reliable") return made;
        channel = made;
        Object.defineProperty(made, "readyState", { get: () => "open" });
        made.send = (data: unknown) => hear(data as Uint8Array);
        return made;
      }
    };
  });

  /** Calls the page as the assistant does, and expects it to go well. */
  return async function ask<Data>(method: string, params: object) {
    const answer = await page.evaluate(
      ([name, payload]) =>
        (window as unknown as { askThePage: Ask }).askThePage(name, payload),
      [method, JSON.stringify(params)] as const,
    );
    const reply = JSON.parse(answer) as Reply<Data>;
    if (!reply.ok) throw new Error(`${method}: ${reply.message}`);
    return reply.data;
  };
}
