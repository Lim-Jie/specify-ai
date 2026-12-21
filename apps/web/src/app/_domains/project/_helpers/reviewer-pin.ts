import { decryptWithKey, encryptWithKey } from "@/utils/crypto/aes-gcm";
import { requireEnv } from "@/utils/environment/require-env";
import { createHmac, hkdfSync, randomInt } from "node:crypto";

const PIN_LENGTH = 4;
// Without the ones people read as one another: I, L, O, 0 and 1.
const PIN_CHARACTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// Derived from the auth secret, like the key of a Share link. Rotating that
// secret stops every PIN, and leaves the browsers already switched on alone.
function getPinKey(purpose: "lookup" | "display") {
  return Buffer.from(
    hkdfSync(
      "sha256",
      requireEnv("BETTER_AUTH_SECRET", process.env.BETTER_AUTH_SECRET),
      "",
      `specify:reviewer-pin:${purpose}`,
      32,
    ),
  );
}

// Keyed, because a plain hash of so few characters is undone by trying them all.
export function hashReviewerPin(pin: string) {
  return createHmac("sha256", getPinKey("lookup")).update(pin).digest("hex");
}

/** The PIN in clear, or null when there is none that still works. */
export function readReviewerPin(encrypted: string | null) {
  if (!encrypted) return null;
  try {
    return decryptWithKey(encrypted, getPinKey("display"));
  } catch {
    return null;
  }
}

export function generateReviewerPin() {
  const pin = Array.from({ length: PIN_LENGTH }, () =>
    PIN_CHARACTERS.charAt(randomInt(PIN_CHARACTERS.length)),
  ).join("");
  return {
    pin,
    hash: hashReviewerPin(pin),
    encrypted: encryptWithKey(pin, getPinKey("display")),
  };
}
