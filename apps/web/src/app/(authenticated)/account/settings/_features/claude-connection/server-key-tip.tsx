import { InfoTipInline } from "./info-tip-inline";

/** Only a self-hosted or local voice server may carry a key of its own. */
export function ServerKeyTip() {
  return (
    <InfoTipInline label="When nothing is connected">
      With nothing connected here, the voice server&apos;s own key is used, if
      there is one.
    </InfoTipInline>
  );
}
