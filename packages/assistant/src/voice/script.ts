// The second file of the script build, inserted on the first press of the AI
// button. A classic script has no exports, so it hands its module over through
// a global.
import { createAssistant } from "./assistant.js";
import { VOICE_GLOBAL } from "./global-name.js";

Object.assign(window, { [VOICE_GLOBAL]: { createAssistant } });
