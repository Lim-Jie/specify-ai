import type { Assistant, AssistantInput } from "../start.js";
import { createSpectator } from "./spectator.js";
import type { Spectator } from "./spectator.js";
import { startVoice } from "./start-voice.js";
import type { Voice } from "./start-voice.js";
import { voiceCss } from "./styles.js";

const REFUSED = "This site cannot be shown in the Spectator view.";

/**
 * The conversation and the copy of the site, each of which works without the
 * other: the copy stays for as long as one of them needs it.
 */
export function createAssistant(input: AssistantInput): Assistant {
  const { shadow, addStyles, launcher, position, widget } = input;
  addStyles(voiceCss(position));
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

  function talk() {
    if (voice) {
      voice.togglePanel();
      return;
    }
    voice = startVoice({
      ...input,
      openSpectator,
      letGo() {
        if (!spectator?.isOn) dropSpectator();
      },
      onEnd() {
        voice = null;
      },
    });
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
    spectate,
    stopSpectating: () => spectator?.turnOff(),
    showComment: (item) => spectator?.showComment(item) ?? false,
    destroy() {
      voice?.destroy();
      voice = null;
      dropSpectator();
    },
  };
}
