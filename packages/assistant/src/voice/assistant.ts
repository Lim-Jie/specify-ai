import { watchPageAddress } from "@workspace/widget-core";

import type { Assistant, AssistantInput } from "../start.js";
import { createSpectator } from "./spectator.js";
import type { Spectator } from "./spectator.js";
import { startVoice } from "./start-voice.js";
import type { Voice } from "./start-voice.js";
import { voiceCss } from "./styles.js";

const REFUSED = "This site cannot be shown in the AI view.";

/**
 * The conversation and the copy of the site, each of which works without the
 * other: the copy stays for as long as one of them needs it.
 */
export function createAssistant(input: AssistantInput): Assistant {
  const { shadow, addStyles, launcher, position, widget } = input;
  // A menu that cannot be told this is the one of `specify-ai` 0.1.
  const hasOldButtons = launcher.setFollowing === undefined;
  addStyles(voiceCss(position, hasOldButtons));
  const stopWatching = watchPageAddress(input.readPageRedactor);
  let voice: Voice | null = null;
  let spectator: Spectator | null = null;

  function dropSpectator() {
    spectator?.destroy();
    spectator = null;
  }

  function openSpectator(url: string) {
    spectator ??= createSpectator({
      container: shadow,
      url,
      launcher,
      widget,
      onOff() {
        if (!voice) dropSpectator();
      },
    });
    return spectator;
  }

  function start(startsWithChats: boolean) {
    return startVoice({
      ...input,
      startsWithChats,
      openSpectator,
      letGo() {
        if (!spectator?.isOn) dropSpectator();
      },
      onEnd() {
        voice = null;
      },
    });
  }

  function talk() {
    if (voice) voice.togglePanel();
    else voice = start(false);
  }

  function chats() {
    if (voice) voice.showChats();
    else voice = start(true);
  }

  function spectate() {
    const one = openSpectator(window.location.href);
    one.press();
    void one.ready.then(() => {
      if (one.view.mode !== "shared_page") return;
      launcher.showError(REFUSED);
      if (!voice) dropSpectator();
    });
  }

  return {
    talk,
    chats,
    spectate,
    stopSpectating: () => spectator?.turnOff(),
    showComment: (item) => spectator?.showComment(item) ?? false,
    destroy() {
      voice?.destroy();
      voice = null;
      dropSpectator();
      stopWatching();
    },
  };
}
