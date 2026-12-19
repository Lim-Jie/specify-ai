import { GLAZES, type GlazeId } from "@/lib/glazes";
import type { Shape } from "@/lib/products";

import { VesselShape } from "./vessel";

// How many units of a piece's own drawing make one centimetre, so that pieces
// standing together keep their real sizes.
const UNITS_PER_CM: Record<Shape, number> = {
  mug: 19,
  cup: 19.5,
  "rice-bowl": 18,
  "serving-bowl": 13.8,
  "bud-vase": 12.6,
  "moon-jar": 9.3,
  jug: 11.3,
  teapot: 12.7,
  planter: 12,
  "salt-jar": 18,
  "candle-holder": 17.7,
  plate: 10.4,
};
const SHELF_UNITS_PER_CM = 11;

export type ShelfPiece = { shape: Shape; glaze: GlazeId; x: number };

/** Pieces standing on one line. `x` is the middle of each piece's drawing. */
function Pieces({ pieces, y }: { pieces: ShelfPiece[]; y: number }) {
  return pieces.map(({ shape, glaze, x }) => {
    const scale = SHELF_UNITS_PER_CM / UNITS_PER_CM[shape];
    return (
      <g
        key={shape}
        transform={`translate(${x - 200 * scale} ${y - 344 * scale}) scale(${scale})`}
      >
        <VesselShape shape={shape} glaze={glaze} />
      </g>
    );
  });
}

export function PieceGroup({ pieces }: { pieces: ShelfPiece[] }) {
  return (
    <svg viewBox="0 -20 450 290" aria-hidden="true">
      <Pieces pieces={pieces} y={258} />
    </svg>
  );
}

const HERO_PIECES: ShelfPiece[] = [
  { shape: "cup", glaze: "celadon", x: 110 },
  { shape: "mug", glaze: "terracotta", x: 242 },
  { shape: "serving-bowl", glaze: "ochre", x: 480 },
  { shape: "bud-vase", glaze: "celadon", x: 706 },
  { shape: "plate", glaze: "white", x: 930 },
  { shape: "jug", glaze: "terracotta", x: 1182 },
  { shape: "moon-jar", glaze: "white", x: 1488 },
];

export function HeroShelf() {
  return (
    <div className="hero-shelf">
      <svg
        viewBox="0 0 1700 430"
        role="img"
        aria-label="A cup, a mug, a bowl, a vase, a plate, a jug and a moon jar on a wooden shelf."
      >
        <rect y={336} width={1700} height={34} fill="#cda77c" />
        <rect y={370} width={1700} height={60} fill="#b98f63" />
        <Pieces pieces={HERO_PIECES} y={354} />
      </svg>
    </div>
  );
}

/** A test tile, as it hangs on the studio wall: glaze over raw clay. */
export function GlazeTile({ glaze }: { glaze: GlazeId }) {
  const { body, foot, speckle } = GLAZES[glaze];
  return (
    <svg viewBox="0 0 120 150" aria-hidden="true">
      <path d="M0 0 H120 V150 H0 Z" fill={foot} />
      <path d="M0 0 H120 V118 Q90 128 62 120 Q30 112 0 122 Z" fill={body} />
      {speckle &&
        [
          [22, 40],
          [48, 74],
          [84, 32],
          [98, 88],
          [66, 104],
          [30, 98],
          [74, 60],
        ].map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r={1.1} fill={speckle} />
        ))}
      <circle cx={60} cy={16} r={5.5} fill="#faf8f5" />
    </svg>
  );
}
