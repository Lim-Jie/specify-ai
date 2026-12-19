// The second file of the script build, inserted on the first press of the AI
// button. A classic script has no exports, so it hands its module over through
// a global.
import { VOICE_GLOBAL } from "./global-name.js";
import { startVoice } from "./start-voice.js";

Object.assign(window, { [VOICE_GLOBAL]: { startVoice } });
