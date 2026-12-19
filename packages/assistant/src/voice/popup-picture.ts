import { createElement } from "../dom.js";
import { framePicture } from "./frame-picture.js";
import type { Box, Size } from "./frame-picture.js";

export type Picture = {
  blob: Promise<Blob | null>;
  /** The part of the page it shows, in the units of `focus`. */
  size: Size | null;
  /** What has to be seen on it. */
  focus: Box | null;
};

type PopupPictureInput = {
  /** Said of the link, such as "Open the screenshot". */
  label: string;
  /** Written on it, when there is another one beside it. */
  name?: string;
  /** It could not be made. */
  onMissing: () => void;
};

/** A small picture of the page, close up on what matters. Opens the whole one. */
export function createPopupPicture({
  label,
  name,
  onMissing,
}: PopupPictureInput) {
  const image = createElement("img", { attributes: { alt: "" } });
  const element = createElement(
    "a",
    {
      className: "popup-picture",
      attributes: { target: "_blank", rel: "noopener", "aria-label": label },
    },
    [
      image,
      name
        ? createElement("span", { className: "popup-picture-name", text: name })
        : null,
    ],
  );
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
        element.href = url;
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
