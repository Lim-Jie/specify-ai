const RAW_CLAY = "#cdb49a";

export const GLAZES = {
  white: {
    name: "Speckled white",
    note: "Iron in the clay comes through as small dark specks.",
    body: "#efe9e0",
    inside: "#d8cfc2",
    foot: RAW_CLAY,
    speckle: "#8c7f70",
    tile: "#d3dadb",
  },
  ocean: {
    name: "Ocean",
    note: "Cobalt and wood ash, a little lighter where it is thin.",
    body: "#6f8796",
    inside: "#536b79",
    foot: RAW_CLAY,
    speckle: null,
    tile: "#ebe4da",
  },
  celadon: {
    name: "Celadon",
    note: "A clear grey green, glossy enough to show the throwing lines.",
    body: "#9db1a1",
    inside: "#7f9684",
    foot: RAW_CLAY,
    speckle: null,
    tile: "#ecdcd1",
  },
  ochre: {
    name: "Ochre",
    note: "Satin yellow from raw iron. No two firings match exactly.",
    body: "#cb9c4d",
    inside: "#a67a33",
    foot: RAW_CLAY,
    speckle: "#8a6226",
    tile: "#dfe2d8",
  },
  terracotta: {
    name: "Terracotta",
    note: "Bare red clay, burnished by hand and sealed inside.",
    body: "#b8694c",
    inside: "#8a4932",
    foot: "#c98a6f",
    speckle: null,
    tile: "#efe7dd",
  },
  charcoal: {
    name: "Charcoal",
    note: "Matt black that softens with use.",
    body: "#3d3a38",
    inside: "#272523",
    foot: RAW_CLAY,
    speckle: null,
    tile: "#dcd5cb",
  },
} as const;

export type GlazeId = keyof typeof GLAZES;

export const GLAZE_IDS = Object.keys(GLAZES) as GlazeId[];

export function isGlazeId(value: unknown): value is GlazeId {
  return typeof value === "string" && value in GLAZES;
}
