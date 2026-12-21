import { framePicture } from "@workspace/widget-core";
import type { PictureBox, PictureSize } from "@workspace/widget-core";

import { createElement } from "../dom.js";

export type Picture = {
  blob: Promise<Blob | null>;
  /** The part of the page it shows, in the units of `focus`. */
  size: PictureSize;
  /** What has to be seen on it. */
  focus: PictureBox | null;
};

/** A small picture of the page, close up on what matters. */
export function createChangePicture() {
  const image = createElement("img", { attributes: { alt: "" } });
  const element = createElement("span", { className: "change-picture" }, [
    image,
  ]);
  element.hidden = true;
  let latest: Picture | null = null;
  let url: string | null = null;

  image.addEventListener("load", () => {
    if (!latest) return;
    const spot = framePicture(latest.size, latest.focus, {
      width: element.clientWidth,
      height: element.clientHeight,
    });
    for (const [property, value] of Object.entries(spot)) {
      image.style.setProperty(property, `${value}px`);
    }
  });

  function release() {
    if (url) URL.revokeObjectURL(url);
    url = null;
  }

  return {
    element,
    /** The one before stays, paler, until this one is made. Null for none. */
    set(picture: Picture | null) {
      latest = picture;
      element.hidden = !picture;
      element.toggleAttribute("data-old", true);
      void picture?.blob.then((blob) => {
        if (latest !== picture) return;
        element.toggleAttribute("data-old", false);
        element.hidden = !blob;
        if (!blob) return;
        release();
        url = URL.createObjectURL(blob);
        image.src = url;
      });
    },
    destroy() {
      latest = null;
      release();
    },
  };
}
