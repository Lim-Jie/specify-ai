import type { GlazeId } from "./glazes";

export const PRODUCT_TYPES = {
  drink: "Cups and pots",
  table: "Tableware",
  home: "For the house",
} as const;

export type ProductType = keyof typeof PRODUCT_TYPES;

export type Shape =
  | "mug"
  | "cup"
  | "teapot"
  | "jug"
  | "serving-bowl"
  | "rice-bowl"
  | "plate"
  | "salt-jar"
  | "bud-vase"
  | "moon-jar"
  | "planter"
  | "candle-holder";

export type Product = {
  slug: string;
  name: string;
  kind: string;
  type: ProductType;
  shape: Shape;
  price: number;
  size: string;
  description: string;
  details: { label: string; value: string }[];
  care: string;
  /** Pieces left per glaze. The first glaze is the one shown by default. */
  stock: Partial<Record<GlazeId, number>>;
};

const EVERYDAY_CARE = "Dishwasher and microwave safe. Not for the oven.";
const DRY_CARE = "Wipe with a damp cloth. Keep felt under it on soft wood.";

export const PRODUCTS: Product[] = [
  {
    slug: "sora-mug",
    name: "Sora mug",
    kind: "Mug",
    type: "drink",
    shape: "mug",
    price: 48,
    size: "350 ml",
    description:
      "Our first mug and still the one we make most. The handle takes three fingers, and the straight wall keeps coffee warm longer than a flared one.",
    details: [
      { label: "Height", value: "9.5 cm" },
      { label: "Across", value: "8.5 cm" },
      { label: "Holds", value: "350 ml" },
      { label: "Weight", value: "340 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { white: 150, ocean: 42, ochre: 18, charcoal: 36 },
  },
  {
    slug: "laut-serving-bowl",
    name: "Laut serving bowl",
    kind: "Serving bowl",
    type: "table",
    shape: "serving-bowl",
    price: 120,
    size: "24 cm",
    description:
      "Wide and low, for a salad or a whole steamed fish. The foot is cut high enough to pick the bowl up with one hand.",
    details: [
      { label: "Height", value: "8 cm" },
      { label: "Across", value: "24 cm" },
      { label: "Holds", value: "1.8 litres" },
      { label: "Weight", value: "980 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { ocean: 14, white: 9, celadon: 6 },
  },
  {
    slug: "bunga-bud-vase",
    name: "Bunga bud vase",
    kind: "Vase",
    type: "home",
    shape: "bud-vase",
    price: 78,
    size: "Medium",
    description:
      "A narrow neck that holds one or two stems upright. Sealed inside, so it can stand on a shelf without marking it.",
    details: [
      { label: "Height", value: "18 cm" },
      { label: "Across", value: "10 cm" },
      { label: "Neck", value: "2 cm" },
      { label: "Weight", value: "420 g" },
    ],
    care: "Rinse by hand with warm water.",
    stock: { terracotta: 22, white: 11, charcoal: 8 },
  },
  {
    slug: "teh-teapot",
    name: "Teh teapot",
    kind: "Teapot",
    type: "drink",
    shape: "teapot",
    price: 185,
    size: "800 ml",
    description:
      "Pours four cups without dripping. The strainer is part of the pot, and the cane handle stays cool.",
    details: [
      { label: "Height", value: "14 cm, 21 cm with handle" },
      { label: "Across", value: "15 cm" },
      { label: "Holds", value: "800 ml" },
      { label: "Weight", value: "860 g" },
    ],
    care: "Rinse with warm water, no soap inside. Keep the cane handle dry.",
    stock: { celadon: 7, charcoal: 5, white: 3 },
  },
  {
    slug: "nasi-rice-bowl",
    name: "Nasi rice bowl",
    kind: "Bowl",
    type: "table",
    shape: "rice-bowl",
    price: 42,
    size: "12 cm",
    description:
      "A bowl for one, with a tall foot to hold it by when the rice is hot. They stack six high.",
    details: [
      { label: "Height", value: "7 cm" },
      { label: "Across", value: "12 cm" },
      { label: "Holds", value: "320 ml" },
      { label: "Weight", value: "260 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { ochre: 48, white: 64, ocean: 30, celadon: 24 },
  },
  {
    slug: "bulan-moon-jar",
    name: "Bulan moon jar",
    kind: "Jar",
    type: "home",
    shape: "moon-jar",
    price: 260,
    size: "28 cm",
    description:
      "Thrown as two bowls and joined at the middle while the clay is soft. The seam stays faintly visible, and each one leans its own way.",
    details: [
      { label: "Height", value: "28 cm" },
      { label: "Across", value: "29 cm" },
      { label: "Mouth", value: "9 cm" },
      { label: "Weight", value: "3.1 kg" },
    ],
    care: DRY_CARE,
    stock: { white: 1, charcoal: 0 },
  },
  {
    slug: "pagi-cup",
    name: "Pagi cup",
    kind: "Cup",
    type: "drink",
    shape: "cup",
    price: 38,
    size: "200 ml",
    description:
      "A small cup with no handle, for kopi, tea or water. The wall is thin at the lip and thick at the base, where you hold it.",
    details: [
      { label: "Height", value: "8 cm" },
      { label: "Across", value: "7.5 cm" },
      { label: "Holds", value: "200 ml" },
      { label: "Weight", value: "190 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { terracotta: 33, celadon: 40, white: 52, ochre: 12 },
  },
  {
    slug: "pinggan-dinner-plate",
    name: "Pinggan dinner plate",
    kind: "Plate",
    type: "table",
    shape: "plate",
    price: 68,
    size: "27 cm",
    description:
      "Flat in the middle with a raised edge, so gravy stays where it should. Pressed over a mould, then trimmed by hand.",
    details: [
      { label: "Height", value: "2.5 cm" },
      { label: "Across", value: "27 cm" },
      { label: "Weight", value: "720 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { white: 72, ocean: 28, charcoal: 20 },
  },
  {
    slug: "daun-planter",
    name: "Daun planter",
    kind: "Planter",
    type: "home",
    shape: "planter",
    price: 96,
    size: "16 cm",
    description:
      "Fits a 14 cm nursery pot. There is a drain hole in the base, and the saucer is included. The plant is not.",
    details: [
      { label: "Height", value: "15 cm" },
      { label: "Across", value: "16 cm" },
      { label: "Saucer", value: "14 cm" },
      { label: "Weight", value: "1.1 kg" },
    ],
    care: DRY_CARE,
    stock: { terracotta: 16, charcoal: 9 },
  },
  {
    slug: "hujan-jug",
    name: "Hujan jug",
    kind: "Jug",
    type: "drink",
    shape: "jug",
    price: 145,
    size: "1.2 litres",
    description:
      "Water for the table, or a place for tall flowers. The lip is pulled sharp so the last drop goes back in.",
    details: [
      { label: "Height", value: "22 cm" },
      { label: "Across", value: "13 cm" },
      { label: "Holds", value: "1.2 litres" },
      { label: "Weight", value: "940 g" },
    ],
    care: EVERYDAY_CARE,
    stock: { ocean: 0, white: 0 },
  },
  {
    slug: "garam-salt-jar",
    name: "Garam salt jar",
    kind: "Jar with lid",
    type: "table",
    shape: "salt-jar",
    price: 64,
    size: "250 ml",
    description:
      "Wide enough for a pinch, with a rubberwood lid turned down the road from us. Good for salt, sugar or sambal.",
    details: [
      { label: "Height", value: "9 cm" },
      { label: "Across", value: "9 cm" },
      { label: "Holds", value: "250 ml" },
      { label: "Weight", value: "380 g" },
    ],
    care: "Wash the jar as usual. Wipe the lid and let it dry flat.",
    stock: { charcoal: 26, ochre: 17, white: 21 },
  },
  {
    slug: "malam-candle-holder",
    name: "Malam candle holder",
    kind: "Candle holder",
    type: "home",
    shape: "candle-holder",
    price: 52,
    size: "14 cm",
    description:
      "A dish to catch the wax and a loop to carry it by. Takes a standard 2.2 cm candle, and comes with one.",
    details: [
      { label: "Height", value: "4 cm" },
      { label: "Across", value: "14 cm" },
      { label: "Weight", value: "310 g" },
    ],
    care: "Warm water lifts the wax.",
    stock: { ochre: 13, celadon: 10, charcoal: 19 },
  },
];

export function findProduct(slug: string) {
  return PRODUCTS.find((product) => product.slug === slug);
}

export function glazesOf(product: Product) {
  return Object.keys(product.stock) as GlazeId[];
}

export function defaultGlazeOf(product: Product): GlazeId {
  return glazesOf(product)[0] ?? "white";
}

export function isSoldOut(product: Product) {
  return Object.values(product.stock).every((left) => left === 0);
}
