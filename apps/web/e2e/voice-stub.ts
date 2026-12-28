import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Page, WebSocketRoute } from "@playwright/test";

import { WIDGET_API_ORIGIN, WIDGET_PROJECT_ID } from "./widget-api-stub";

export const SITE_ORIGIN = "http://site.e2e.test";
export const ASSISTANT_SCRIPT = `<script src="${WIDGET_API_ORIGIN}/specify.js" data-project-id="${WIDGET_PROJECT_ID}"></script>`;

const ROOM_ORIGIN = "ws://room.e2e.test";
const REVIEWER_SID = "PA_reviewer";

/** Serves the assistant's built files, for a project that has it turned on. */
export async function serveAssistant(page: Page) {
  for (const name of ["specify", "specify-voice"]) {
    await page.route(`${WIDGET_API_ORIGIN}/${name}.js`, (route) =>
      route.fulfill({
        contentType: "text/javascript; charset=utf-8",
        body: readFileSync(
          join(
            process.cwd(),
            "node_modules/specify-ai/dist",
            `${name}.iife.js`,
          ),
        ),
      }),
    );
  }
  await page.route(`${WIDGET_API_ORIGIN}/api/v1/voice/config`, (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { enabled: true, reviewerName: "E2E Reviewer" },
    }),
  );
}

/** What LiveKit's server says of a participant's connection. */
type Quality = "EXCELLENT" | "GOOD" | "POOR" | "LOST";

/**
 * Stands in for the server of the conversation's LiveKit room, in the JSON that
 * its client also reads. After `open`, whoever comes is let in, with the
 * assistant there and listening. No sound goes through it, so start muted.
 */
export async function stubRoom(page: Page) {
  let socket: WebSocketRoute | null = null;
  let isOpen = false;
  const send = (message: object) => socket?.send(JSON.stringify(message));

  function letIn() {
    const isHere = { state: "ACTIVE", joinedAt: "1" };
    send({
      join: {
        room: { sid: "RM_e2e", name: "e2e" },
        participant: { ...isHere, sid: REVIEWER_SID, identity: "reviewer" },
        otherParticipants: [
          {
            ...isHere,
            sid: "PA_assistant",
            identity: "assistant",
            kind: "AGENT",
            attributes: { "lk.agent.state": "listening" },
          },
        ],
        serverVersion: "1.9.0",
        serverInfo: { version: "1.9.0", protocol: 16 },
        subscriberPrimary: true,
      },
    });
  }

  await page.addInitScript(() => {
    // Nobody is at the other end of the sound, which the client would notice.
    window.RTCPeerConnection = class extends RTCPeerConnection {
      constructor(configuration?: RTCConfiguration) {
        super(configuration);
        setTimeout(() =>
          this.dispatchEvent(new Event("connectionstatechange")),
        );
      }
      override get connectionState() {
        return this.signalingState === "closed" ? "closed" : "connected";
      }
    };
  });
  await page.route(`${WIDGET_API_ORIGIN}/api/v1/voice/sessions`, (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          headers: { "Access-Control-Allow-Origin": "*" },
          json: {
            conversationId: "7d1f7a0e-5a7e-4d58-9a3c-3f6c2f3b1a10",
            serverUrl: ROOM_ORIGIN,
            token: "e2e",
            model: "claude-opus-5-5",
          },
        })
      : route.fallback(),
  );
  await page.routeWebSocket(`${ROOM_ORIGIN}/**`, (route) => {
    socket = route;
    if (isOpen) letIn();
  });

  return {
    open() {
      isOpen = true;
      letIn();
    },
    measure(quality: Quality) {
      const update = { participantSid: REVIEWER_SID, quality };
      send({ connectionQuality: { updates: [update] } });
    },
    /** Sends everybody away, and lets nobody in. */
    close() {
      isOpen = false;
      send({ leave: { reason: "SERVER_SHUTDOWN", action: "DISCONNECT" } });
    },
  };
}
