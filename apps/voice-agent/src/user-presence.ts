import type { Room } from "@livekit/rtc-node";
import { RoomEvent } from "@livekit/rtc-node";

type UserPresenceInput = {
  room: Room;
  identity: string;
  /** A reload or a change of page takes less than this. */
  absenceTimeoutMs: number;
  onGone: () => void;
};

/**
 * Follows whether the User is in the room. They leave and come back on every
 * full page load, always under the same identity.
 */
export class UserPresence {
  readonly #input: UserPresenceInput;
  #absence: NodeJS.Timeout | null = null;
  readonly #arrivals = new Set<() => void>();

  constructor(input: UserPresenceInput) {
    this.#input = input;
    const { room, identity } = input;
    room.on(RoomEvent.ParticipantConnected, (participant) => {
      if (participant.identity === identity) this.#arrived();
    });
    room.on(RoomEvent.ParticipantDisconnected, (participant) => {
      if (participant.identity === identity && !this.isHere) this.#left();
    });
    if (!this.isHere) this.#left();
  }

  get isHere() {
    return this.#input.room.remoteParticipants.has(this.#input.identity);
  }

  /** Resolves to whether they are here, or came back within the time given. */
  waitForUser(timeoutMs: number) {
    if (this.isHere) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      const settle = (arrived: boolean) => {
        clearTimeout(timer);
        this.#arrivals.delete(onArrival);
        resolve(arrived);
      };
      const onArrival = () => {
        settle(true);
      };
      const timer = setTimeout(() => {
        settle(false);
      }, timeoutMs);
      this.#arrivals.add(onArrival);
    });
  }

  stop() {
    if (this.#absence) clearTimeout(this.#absence);
    this.#absence = null;
  }

  #arrived() {
    this.stop();
    for (const onArrival of [...this.#arrivals]) onArrival();
  }

  #left() {
    this.stop();
    this.#absence = setTimeout(
      this.#input.onGone,
      this.#input.absenceTimeoutMs,
    );
  }
}
