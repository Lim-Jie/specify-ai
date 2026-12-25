import type { eventWithTime } from "@rrweb/types";
import { describe, expect, it } from "vitest";

import {
  countMutations,
  markPageSessions,
  PAGE_SESSION_TAG,
  readPageSessionMarker,
  withPageSessionMarker,
  withoutPageSecrets,
} from "./page-session.js";

const ORIGIN = "https://shop.example";

describe("readPageSessionMarker", () => {
  it.each([
    ["navigate", "load"],
    ["reload", "reload"],
    ["back_forward", "back_forward"],
    ["prerender", "load"],
    [undefined, "load"],
  ])("reads the navigation type %s as %s", (navigationType, expected) => {
    expect(
      readPageSessionMarker({ navigationType, referrer: "", origin: ORIGIN }),
    ).toEqual({ navigationType: expected });
  });

  it("keeps the path of a same-origin referrer, without its query or fragment", () => {
    expect(
      readPageSessionMarker({
        navigationType: "navigate",
        referrer: `${ORIGIN}/cart?token=secret#step`,
        origin: ORIGIN,
      }),
    ).toEqual({ navigationType: "load", referrerPath: "/cart" });
  });

  it("never records an external referrer", () => {
    expect(
      readPageSessionMarker({
        navigationType: "navigate",
        referrer: "https://search.example/results?q=shop",
        origin: ORIGIN,
      }),
    ).toEqual({ navigationType: "load" });
  });
});

describe("withPageSessionMarker", () => {
  const events = [
    { type: 4, timestamp: 10 },
    { type: 2, timestamp: 11 },
    { type: 3, timestamp: 12 },
  ];

  it("places the marker right after the first full snapshot", () => {
    expect(
      withPageSessionMarker(events, {
        navigationType: "reload",
        referrerPath: "/",
      }),
    ).toEqual([
      events[0],
      events[1],
      {
        type: 5,
        timestamp: 11,
        data: {
          tag: PAGE_SESSION_TAG,
          payload: { navigationType: "reload", referrerPath: "/" },
        },
      },
      events[2],
    ]);
  });

  it("leaves the events as they are without a marker", () => {
    expect(withPageSessionMarker(events, null)).toBe(events);
  });

  it("adds nothing to an empty Recording", () => {
    expect(withPageSessionMarker([], { navigationType: "load" })).toEqual([]);
  });
});

describe("countMutations", () => {
  it("counts the nodes a mutation adds, removes or changes", () => {
    const mutation = {
      type: 3,
      timestamp: 0,
      data: {
        source: 0,
        adds: [{}, {}, {}],
        removes: [{}],
        texts: [{}, {}],
        attributes: [{}],
      },
    } as unknown as eventWithTime;
    expect(countMutations(mutation)).toBe(7);
  });

  it("counts nothing for any other event", () => {
    const scroll = {
      type: 3,
      timestamp: 0,
      data: { source: 3, id: 1, x: 0, y: 10 },
    } as unknown as eventWithTime;
    const meta = {
      type: 4,
      timestamp: 0,
      data: { href: ORIGIN, width: 1, height: 1 },
    } as unknown as eventWithTime;
    expect(countMutations(scroll)).toBe(0);
    expect(countMutations(meta)).toBe(0);
  });

  it("counts nothing for a style rule the page inserts, which also carries adds", () => {
    const insertRule = {
      type: 3,
      timestamp: 0,
      data: {
        source: 8,
        id: 4,
        adds: [{ rule: ".a { color: red; }", index: 0 }],
      },
    } as unknown as eventWithTime;
    expect(countMutations(insertRule)).toBe(0);
  });
});

describe("markPageSessions", () => {
  it("follows each full snapshot of a narrated Recording with the marker of its page session", () => {
    const out: { type: number; timestamp: number; data?: unknown }[] = [];
    let marker: {
      navigationType: "load" | "back_forward";
      referrerPath?: string;
    } = {
      navigationType: "load",
      referrerPath: "/cart",
    };
    const emit = markPageSessions(out.push.bind(out), () => marker);

    emit({ type: 4, timestamp: 10 });
    emit({ type: 2, timestamp: 10 });
    emit({ type: 3, timestamp: 20 });
    marker = { navigationType: "back_forward" };
    emit({ type: 4, timestamp: 30 });
    emit({ type: 2, timestamp: 30 });

    expect(out).toEqual([
      { type: 4, timestamp: 10 },
      { type: 2, timestamp: 10 },
      {
        type: 5,
        timestamp: 10,
        data: {
          tag: PAGE_SESSION_TAG,
          payload: { navigationType: "load", referrerPath: "/cart" },
        },
      },
      { type: 3, timestamp: 20 },
      { type: 4, timestamp: 30 },
      { type: 2, timestamp: 30 },
      {
        type: 5,
        timestamp: 30,
        data: {
          tag: PAGE_SESSION_TAG,
          payload: { navigationType: "back_forward" },
        },
      },
    ]);
  });
});

describe("withoutPageSecrets", () => {
  const PAGE = `${ORIGIN}/reset?token=abc&step=2`;

  it("hides the secret in the page address of a meta event", () => {
    const meta = {
      type: 4,
      timestamp: 1,
      data: { href: PAGE, width: 1, height: 1 },
    };
    expect(withoutPageSecrets(meta, PAGE)).toEqual({
      ...meta,
      data: {
        ...meta.data,
        href: `${ORIGIN}/reset?token=%5Bredacted%5D&step=2`,
      },
    });
  });

  it("hides it in every link of a snapshot that repeats the page address", () => {
    const link = (href: string) => ({
      type: 2,
      tagName: "a",
      attributes: { href },
      childNodes: [],
    });
    const snapshot = (...hrefs: string[]) => ({
      type: 2,
      timestamp: 1,
      data: { node: { type: 0, childNodes: hrefs.map(link) } },
    });
    expect(
      withoutPageSecrets(snapshot(`${PAGE}#top`, `${ORIGIN}/cart`), PAGE),
    ).toEqual(
      snapshot(
        `${ORIGIN}/reset?token=%5Bredacted%5D&step=2#top`,
        `${ORIGIN}/cart`,
      ),
    );
  });

  it("passes an event through as it is on a page without a secret", () => {
    const meta = {
      type: 4,
      timestamp: 1,
      data: { href: `${ORIGIN}/cart?page=2`, width: 1, height: 1 },
    };
    expect(withoutPageSecrets(meta, meta.data.href)).toBe(meta);
  });
});
