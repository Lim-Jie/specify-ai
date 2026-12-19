import { framePicture } from "@fasterfixes/core";
import type { PictureBox, PictureSize } from "@fasterfixes/core";

import { createButton, createElement } from "../dom.js";

export type Picture = {
  blob: Promise<Blob | null>;
  /** The part of the page it shows, in the units of `focus`. */
  size: PictureSize | null;
  /** What has to be seen on it. */
  focus: PictureBox | null;
};

type PopupPictureInput = {
  /** Said of the button, such as "Enlarge the picture". */
  label: string;
  /** Written on it, when there is another one beside it. */
  name?: string;
  onPress: () => void;
  /** It could not be made. */
  onMissing: () => void;
};

/** A small picture of the page, close up on what matters. */
export function createPopupPicture({
  label,
  name = "",
  onPress,
  onMissing,
}: PopupPictureInput) {
  const image = createElement("img", { attributes: { alt: "" } });
  const element = createButton(
    { className: "popup-picture", attributes: { "aria-label": label } },
    onPress,
    [image],
  );
  if (name) {
    element.append(
      createElement("span", { className: "popup-picture-name", text: name }),
    );
  }
  let latest: Picture | null = null;
  let url: string | null = null;

  function place() {
    if (!latest || !image.naturalWidth) return;
    const natural = { width: image.naturalWidth, height: image.naturalHeight };
    const spot = framePicture(latest.size ?? natural, latest.focus, {
      width: element.clientWidth,
      height: element.clientHeight,
    });
    for (const [property, value] of Object.entries(spot)) {
      image.style.setProperty(property, `${value}px`);
    }
  }
  image.addEventListener("load", place);
  // The height of the frame follows the words beside it.
  const sizing = new ResizeObserver(place);
  sizing.observe(element);

  function release() {
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  return {
    element,
    name,
    /** Null until it is made. */
    get url() {
      return url;
    },
    /** The one before stays, paler, until this one is made. */
    set(picture: Picture) {
      latest = picture;
      element.toggleAttribute("data-old", true);
      void picture.blob.then((blob) => {
        if (latest !== picture) return;
        element.toggleAttribute("data-old", false);
        if (!blob) {
          element.hidden = true;
          onMissing();
          return;
        }
        release();
        url = URL.createObjectURL(blob);
        element.hidden = false;
        image.src = url;
      });
    },
    destroy() {
      latest = null;
      sizing.disconnect();
      release();
    },
  };
}
