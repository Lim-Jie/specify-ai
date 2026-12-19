import type { Room } from "@livekit/rtc-node";
import { RoomEvent, TrackSource } from "@livekit/rtc-node";

const CHANGES = [
  RoomEvent.TrackPublished,
  RoomEvent.TrackUnpublished,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.ParticipantDisconnected,
] as const;

/** Follows whether the User's microphone can bring in sound. */
export class UserMicrophone {
  readonly #room: Room;
  readonly #identity: string;

  constructor(room: Room, identity: string) {
    this.#room = room;
    this.#identity = identity;
  }

  get isLive() {
    const user = this.#room.remoteParticipants.get(this.#identity);
    return [...(user?.trackPublications.values() ?? [])].some(
      ({ source, muted }) => source === TrackSource.SOURCE_MICROPHONE && !muted,
    );
  }

  /** Returns what stops it. */
  onChange(listener: () => void) {
    for (const event of CHANGES) this.#room.on(event, listener);
    return () => {
      for (const event of CHANGES) this.#room.off(event, listener);
    };
  }
}
