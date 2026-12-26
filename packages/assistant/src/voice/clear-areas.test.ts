// @vitest-environment jsdom
import type { PictureBox } from "@workspace/widget-core";
import { beforeEach, describe, expect, it } from "vitest";

import { clearAreas } from "./clear-areas.js";
import { pick } from "./test-page.js";

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
});

/** Where each element of the page below is, before and after the changes. */
const LAID_OUT: Record<string, PictureBox[]> = {
  body: [box(0, 0, 1200, 3000)],
  nav: [box(0, 0, 1200, 60)],
  menu: [box(1000, 20, 80, 20)],
  offers: [box(0, 200, 1200, 700)],
  title: [box(100, 220, 400, 40)],
  intro: [box(100, 280, 600, 60)],
  card: [box(100, 400, 300, 400)],
  photo: [box(100, 400, 300, 200)],
  price: [box(120, 620, 100, 30)],
  order: [box(120, 740, 260, 40)],
  // Only on the page after the changes, and only before them.
  added: [box(120, 660, 120, 20)],
  hidden: [box(120, 700, 120, 20)],
  moved: [box(120, 640, 80, 20), box(300, 420, 80, 20)],
  footer: [box(0, 2800, 1200, 200)],
  legal: [box(100, 2900, 90, 20)],
  // Its place at the top, and the one at the bottom it was moved to.
  far: [box(1100, 20, 60, 20), box(300, 2900, 60, 20)],
};

const areasOf = (...ids: string[]) =>
  clearAreas(
    ids.map((id) => pick(`#${id}`)),
    {
      boxesOf: ({ id }) => LAID_OUT[id] ?? [],
      window: { width: 1200, height: 800 },
    },
  );

beforeEach(() => {
  document.body.id = "body";
  document.body.innerHTML = `
    <nav id="nav"><a id="menu"></a></nav>
    <section id="offers">
      <h2 id="title"></h2>
      <p id="intro"></p>
      <article id="card">
        <img id="photo" />
        <div><b id="price"></b><i id="added"></i><i id="hidden"></i></div>
        <i id="moved"></i>
        <button id="order"></button>
      </article>
    </section>
    <footer id="footer"><a id="legal"></a><a id="far"></a></footer>`;
});

describe("what stays clear on the pictures before and after", () => {
  it("is the element itself for a single change", () => {
    expect(areasOf("price")).toEqual(LAID_OUT.price);
  });

  it("is the whole card for many changes in it", () => {
    expect(areasOf("price", "added", "hidden", "order")).toEqual(LAID_OUT.card);
  });

  it.each(["added", "hidden"])(
    "is where an element is that only one picture has: %s",
    (id) => {
      expect(areasOf(id)).toEqual(LAID_OUT[id]);
    },
  );

  it("holds both places of an element that was moved nearby", () => {
    expect(areasOf("moved")).toEqual([box(120, 420, 260, 240)]);
  });

  it("is only what changed in a section that fills the window", () => {
    expect(areasOf("title", "intro")).toEqual([box(100, 220, 600, 120)]);
  });

  it("is all of a section that was itself changed", () => {
    expect(areasOf("offers", "title")).toEqual(LAID_OUT.offers);
  });

  it("is one area for each component when they are far apart", () => {
    const areas = areasOf("menu", "price", "order", "legal");
    expect(areas).toHaveLength(3);
    expect(areas).toEqual(
      expect.arrayContaining(
        [LAID_OUT.menu, LAID_OUT.card, LAID_OUT.legal].flat(),
      ),
    );
  });

  it("is both places of an element that was moved across the page", () => {
    expect(areasOf("far")).toEqual(LAID_OUT.far);
  });

  it("is nothing when no change has a place on the page", () => {
    document.body.insertAdjacentHTML("beforeend", '<i id="nowhere"></i>');
    expect(areasOf("nowhere")).toEqual([]);
    expect(areasOf()).toEqual([]);
  });
});
