import { useId, type ReactNode } from "react";

import { GLAZES, type GlazeId } from "@/lib/glazes";
import type { Shape } from "@/lib/products";

const WOOD = "#b98f63";
const WOOD_TOP = "#cda77c";
const CANE = "#9a7145";
const LEAF = "#6b7d5c";
const LEAF_DARK = "#56684a";

type Palette = (typeof GLAZES)[GlazeId];

type Drawing = {
  /** Outline of the thrown body, standing on y = 344 in a 400 square. */
  body: string;
  /** Where the glaze stops and the raw clay foot begins. */
  footY?: number;
  rim?: { cx: number; cy: number; rx: number; ry: number };
  /** How far the shaded side reaches in. */
  shade?: number;
  /** Width of the shadow it stands on. */
  base: { cx: number; rx: number };
  behind?: (palette: Palette) => ReactNode;
  front?: (palette: Palette) => ReactNode;
};

const DRAWINGS: Record<Exclude<Shape, "plate">, Drawing> = {
  mug: {
    body: "M108 162 L113 316 Q116 344 182 344 Q248 344 251 316 L256 162 Z",
    footY: 322,
    rim: { cx: 182, cy: 162, rx: 74, ry: 13 },
    base: { cx: 188, rx: 88 },
    behind: ({ body }) => (
      <Loop
        d="M250 200 C318 186 322 290 246 290"
        colour={body}
        width={20}
        shade
      />
    ),
  },
  cup: {
    body: "M130 188 C131 246 136 296 143 320 Q150 344 200 344 Q250 344 257 320 C264 296 269 246 270 188 Z",
    footY: 318,
    rim: { cx: 200, cy: 188, rx: 70, ry: 12 },
    base: { cx: 200, rx: 74 },
  },
  "rice-bowl": {
    body: "M92 206 C95 278 134 318 163 324 L160 340 Q200 348 240 340 L237 324 C266 318 305 278 308 206 Z",
    footY: 322,
    rim: { cx: 200, cy: 206, rx: 108, ry: 17 },
    base: { cx: 200, rx: 62 },
  },
  "serving-bowl": {
    body: "M34 226 C42 292 104 326 146 331 L143 341 Q200 349 257 341 L254 331 C296 326 358 292 366 226 Z",
    footY: 330,
    rim: { cx: 200, cy: 226, rx: 166, ry: 22 },
    base: { cx: 200, rx: 96 },
  },
  jug: {
    body: "M120 96 C142 116 153 148 141 190 C118 234 114 302 141 331 Q156 345 203 345 Q250 345 264 331 C290 302 286 234 264 190 C251 154 252 128 257 100 Z",
    footY: 328,
    base: { cx: 204, rx: 84 },
    behind: ({ body }) => (
      <Loop
        d="M254 122 C334 112 336 238 270 246"
        colour={body}
        width={18}
        shade
      />
    ),
    front: ({ inside }) => (
      <path
        d="M120 96 C150 84 246 84 257 100 C242 114 164 116 120 96 Z"
        fill={inside}
      />
    ),
  },
  teapot: {
    body: "M124 224 C92 262 102 314 146 336 Q200 350 254 336 C298 314 308 262 276 224 C256 200 144 200 124 224 Z",
    footY: 330,
    base: { cx: 200, rx: 78 },
    behind: ({ body }) => (
      <>
        <path
          d="M118 304 C76 292 84 238 54 214 L84 206 C106 222 102 246 130 250 Z"
          fill={body}
        />
        <path
          d="M118 304 C76 292 84 238 54 214 L62 212 C92 238 88 280 122 290 Z"
          fill="#000"
          opacity={0.12}
        />
      </>
    ),
    front: ({ body, inside }) => (
      <>
        <ellipse cx={200} cy={216} rx={54} ry={9} fill={inside} />
        <path
          d="M150 214 C156 194 244 194 250 214 Q200 226 150 214 Z"
          fill={body}
        />
        <path
          d="M214 199 C236 201 247 206 250 214 Q236 219 216 220 Q230 208 214 199 Z"
          fill="#000"
          opacity={0.12}
        />
        <ellipse cx={200} cy={192} rx={13} ry={10} fill={body} />
        <path
          d="M203 182 A13 10 0 0 1 203 202 Q211 192 203 182 Z"
          opacity={0.14}
        />
        <path
          d="M142 216 C124 96 276 96 258 216"
          fill="none"
          stroke={CANE}
          strokeWidth={10}
        />
        <path
          d="M141 198 l7 20 M259 198 l-7 20"
          stroke={GLAZES.charcoal.inside}
          strokeWidth={12}
          opacity={0.35}
        />
      </>
    ),
  },
  "moon-jar": {
    body: "M160 84 L157 104 C92 122 60 176 66 236 C72 292 112 328 154 340 Q200 348 246 340 C290 328 330 290 335 234 C340 174 306 120 243 104 L240 84 Z",
    rim: { cx: 200, cy: 84, rx: 40, ry: 7 },
    shade: 24,
    base: { cx: 200, rx: 84 },
    front: () => (
      // The seam where the two halves were joined.
      <path
        d="M66 222 Q200 252 335 220"
        fill="none"
        stroke="#000"
        strokeWidth={2}
        opacity={0.07}
      />
    ),
  },
  "salt-jar": {
    body: "M122 204 L122 316 Q126 344 200 344 Q274 344 278 316 L278 204 Z",
    footY: 324,
    base: { cx: 200, rx: 84 },
    front: () => (
      <>
        <path
          d="M114 182 L114 202 Q120 217 200 217 Q280 217 286 202 L286 182 Z"
          fill={WOOD}
        />
        <path
          d="M246 182 L246 213 Q282 210 286 202 L286 182 Z"
          fill="#000"
          opacity={0.1}
        />
        <ellipse cx={200} cy={182} rx={86} ry={14} fill={WOOD_TOP} />
        <path
          d="M186 160 Q183 180 190 183 Q200 186 210 183 Q217 180 214 160 Z"
          fill={WOOD}
        />
        <ellipse cx={200} cy={160} rx={14} ry={5} fill={WOOD_TOP} />
      </>
    ),
  },
  "bud-vase": {
    body: "M180 118 C180 160 126 184 126 250 C126 312 158 344 200 344 C242 344 274 312 274 250 C274 184 220 160 220 118 Z",
    rim: { cx: 200, cy: 118, rx: 20, ry: 4.5 },
    base: { cx: 200, rx: 62 },
    front: () => (
      <>
        <path
          d="M201 118 C200 84 210 58 228 30 M206 76 C194 66 186 58 182 44 M215 54 C228 54 238 50 246 42"
          fill="none"
          stroke={LEAF_DARK}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {[
          [229, 27, 9],
          [181, 40, 8],
          [249, 40, 8],
          [212, 92, 6],
        ].map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} fill="#d9a441" />
        ))}
      </>
    ),
  },
  planter: {
    body: "M104 208 L126 318 Q130 326 200 326 Q270 326 274 318 L296 208 Z",
    rim: { cx: 200, cy: 208, rx: 96, ry: 15 },
    base: { cx: 200, rx: 92 },
    behind: ({ body, inside }) => (
      <>
        <path
          d="M106 318 L112 334 Q118 345 200 345 Q282 345 288 334 L294 318 Z"
          fill={body}
        />
        <ellipse cx={200} cy={318} rx={94} ry={10} fill={inside} />
      </>
    ),
    front: () => (
      <>
        <path
          d="M196 212 C150 190 138 130 152 84 C186 118 202 164 200 212 Z"
          fill={LEAF}
        />
        <path
          d="M204 212 C214 160 238 120 274 102 C274 150 252 196 210 213 Z"
          fill={LEAF}
        />
        <path
          d="M196 212 C178 150 188 92 214 46 C238 96 236 160 206 212 Z"
          fill={LEAF_DARK}
        />
        <path
          d="M190 213 C150 212 112 188 100 154 C142 158 180 182 196 213 Z"
          fill={LEAF_DARK}
        />
        <path
          d="M210 213 C238 190 272 184 302 190 C284 212 246 222 210 214 Z"
          fill={LEAF_DARK}
        />
      </>
    ),
  },
  "candle-holder": {
    body: "M76 300 C84 328 128 344 200 344 C272 344 316 328 324 300 Z",
    rim: { cx: 200, cy: 300, rx: 124, ry: 17 },
    base: { cx: 200, rx: 104 },
    behind: ({ body }) => (
      <Loop
        d="M310 306 C364 290 366 336 306 326"
        colour={body}
        width={13}
        shade
      />
    ),
    front: ({ body, inside }) => (
      <>
        <path d="M168 262 L166 300 Q200 310 234 300 L232 262 Z" fill={body} />
        <path
          d="M212 262 L214 305 Q228 303 234 300 L232 262 Z"
          opacity={0.12}
        />
        <ellipse cx={200} cy={262} rx={32} ry={6} fill={inside} />
        <path
          d="M181 116 L181 262 Q200 268 219 262 L219 116 Z"
          fill="#f4ecdc"
        />
        <path
          d="M206 116 L206 266 Q215 265 219 262 L219 116 Z"
          opacity={0.08}
        />
        <ellipse cx={200} cy={116} rx={19} ry={4} fill="#e4d8c1" />
        <path
          d="M200 116 Q199 106 202 99"
          fill="none"
          stroke="#3d3a38"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </>
    ),
  },
};

const SPECKS = [
  [132, 196, 2.2],
  [158, 232, 1.6],
  [146, 284, 2.4],
  [176, 206, 1.5],
  [188, 262, 2.1],
  [170, 306, 1.7],
  [206, 226, 2.4],
  [214, 290, 1.5],
  [226, 196, 1.7],
  [238, 254, 2.2],
  [244, 302, 1.6],
  [196, 180, 1.6],
  [120, 248, 1.6],
  [262, 226, 1.9],
  [282, 262, 1.6],
  [98, 240, 2],
  [312, 248, 2.2],
  [72, 250, 1.6],
  [336, 244, 1.5],
  [160, 150, 1.9],
  [222, 138, 1.6],
  [252, 168, 2.1],
  [118, 170, 1.7],
  [290, 190, 2],
  [104, 290, 1.8],
  [270, 310, 2],
  [186, 128, 1.5],
  [204, 320, 1.8],
];

// Everything outside a shifted copy of the outline: clipped to the body, it
// leaves a flat crescent that follows the form.
const OUTSIDE = "M-400 -400 H800 V800 H-400 Z ";

function Loop({
  d,
  colour,
  width,
  shade,
}: {
  d: string;
  colour: string;
  width: number;
  shade?: boolean;
}) {
  return (
    <>
      <path d={d} fill="none" stroke={colour} strokeWidth={width} />
      {shade && (
        <path
          d={d}
          fill="none"
          stroke="#000"
          strokeWidth={width * 0.45}
          opacity={0.12}
          transform={`translate(${-width * 0.22} ${width * 0.18})`}
        />
      )}
    </>
  );
}

function Plate({ palette }: { palette: Palette }) {
  return (
    <>
      <ellipse cx={200} cy={344} rx={96} ry={8} opacity={0.1} />
      <circle cx={208} cy={200} r={140} opacity={0.1} />
      <circle cx={200} cy={200} r={140} fill={palette.body} />
      <circle cx={200} cy={200} r={132} fill="#fff" opacity={0.14} />
      <circle cx={200} cy={200} r={98} fill={palette.inside} />
      <circle cx={203} cy={204} r={94} fill={palette.body} />
      {palette.speckle &&
        SPECKS.map(([x = 0, y = 0, r], index) => (
          <circle
            key={index}
            cx={200 + (x - 200) * 0.92}
            cy={200 + (y - 232) * 1.3}
            r={r}
            fill={palette.speckle}
            opacity={0.75}
          />
        ))}
      <path d="M118 322 L132 322 L150 344 L104 344 Z" fill={WOOD} />
      <path d="M282 322 L268 322 L250 344 L296 344 Z" fill={WOOD} />
      <path d="M92 338 H308 V348 H92 Z" fill={WOOD_TOP} />
    </>
  );
}

/** One piece, in a 400 by 400 space, to place inside another drawing. */
export function VesselShape({
  shape,
  glaze,
}: {
  shape: Shape;
  glaze: GlazeId;
}) {
  const clipId = useId();
  const palette = GLAZES[glaze];
  if (shape === "plate") return <Plate palette={palette} />;

  const { body, footY, rim, shade = 38, base, behind, front } = DRAWINGS[shape];
  return (
    <>
      <ellipse
        cx={base.cx + 10}
        cy={343}
        rx={base.rx + 14}
        ry={9}
        opacity={0.12}
      />
      {behind?.(palette)}
      <clipPath id={clipId}>
        <path d={body} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect width={400} height={400} fill={palette.body} />
        {palette.speckle &&
          SPECKS.map(([x, y, r], index) => (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={r}
              fill={palette.speckle}
              opacity={0.75}
            />
          ))}
        {footY && (
          <path
            d={`M0 ${footY - 6} Q200 ${footY + 10} 400 ${footY - 6} V400 H0 Z`}
            fill={palette.foot}
          />
        )}
        <path
          d={OUTSIDE + body}
          fillRule="evenodd"
          fill="#fff"
          opacity={0.16}
          transform="translate(20 0)"
        />
        <path
          d={OUTSIDE + body}
          fillRule="evenodd"
          fill="#000"
          opacity={0.12}
          transform={`translate(${-shade} -4)`}
        />
      </g>
      {rim && (
        <>
          <ellipse {...rim} fill={palette.body} />
          <ellipse
            cx={rim.cx}
            cy={rim.cy + 0.5}
            rx={rim.rx - Math.min(5, rim.rx * 0.2)}
            ry={rim.ry - Math.min(3, rim.ry * 0.3)}
            fill={palette.inside}
          />
        </>
      )}
      {front?.(palette)}
    </>
  );
}

export function Vessel({
  shape,
  glaze,
  title,
  className,
}: {
  shape: Shape;
  glaze: GlazeId;
  /** Leave out where the name is already written beside the drawing. */
  title?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 400 400"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <VesselShape shape={shape} glaze={glaze} />
    </svg>
  );
}
