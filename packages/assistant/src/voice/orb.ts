/*!
 * Ported from Strands by React Bits (https://reactbits.dev).
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, see THIRD_PARTY_LICENSES.md.
 */
import { createElement } from "../dom.js";

const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec3 uMotion;
uniform float uLevel;
uniform vec3 uColors[8];
uniform int uCount;
uniform float uAmplitude;
uniform float uWaviness;
uniform float uThickness;
uniform float uGlow;
uniform float uTaper;
uniform float uSpread;
uniform float uHueShift;
uniform float uIntensity;
uniform float uSaturation;
uniform float uScale;
uniform float uGlass;
uniform float uRadius;
uniform float uRefraction;
uniform float uDispersion;
uniform float uRim;
uniform vec2 uLean;
uniform float uIntro;
uniform float uPulse;
uniform float uLight;
uniform float uOpacity;
uniform vec3 uGlassTop;
uniform vec3 uGlassBottom;
uniform vec3 uGlassDeep;

out vec4 fragColor;

const int NB = 10;
const float PI = 3.14159265;

vec3 hueRotate(vec3 c, float a) {
  const mat3 toYiq = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312);
  const mat3 toRgb = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
  vec3 yiq = toYiq * c;
  float ca = cos(a);
  float sa = sin(a);
  yiq.yz = mat2(ca, sa, -sa, ca) * yiq.yz;
  return max(toRgb * yiq, 0.0);
}

vec3 grade(vec3 c) {
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(mix(vec3(g), c, 1.5 * uSaturation), 0.0, 1.0);
  return hueRotate(c, uHueShift * 6.2831853);
}

vec3 lightInk(vec3 L, float halo, vec3 body) {
  vec3 Lg = grade(L);
  float lum = dot(Lg, vec3(0.2126, 0.7152, 0.0722));
  float cov = 1.0 - exp(-lum * 2.6);
  vec3 hue = Lg / max(max(Lg.r, max(Lg.g, Lg.b)), 1e-4);
  float white = pow(clamp(min(hue.r, min(hue.g, hue.b)), 0.0, 1.0), 1.4);
  vec3 ink = pow(hue, vec3(1.35)) * 0.94;
  float coreAmt = white * smoothstep(0.3, 2.6, lum) * 0.5;
  vec3 core = mix(mix(uColors[3], vec3(1.0), 0.3), vec3(1.0), smoothstep(1.2, 3.5, lum));
  vec3 c = mix(body, uGlassBottom, halo * 0.32);
  c = mix(c, ink, cov * (1.0 - white));
  return mix(c, core, clamp(coreAmt, 0.0, 1.0));
}

float sstep(float a, float b, float x) {
  float t = clamp((x - a) / (b - a), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float erfa(float x) {
  float a = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * a);
  float y = 1.0 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
  return x < 0.0 ? -y : y;
}

vec3 grad4(vec3 c0, vec3 c1, vec3 c2, vec3 c3, float p1, float p2, float f) {
  vec3 c = mix(c0, c1, sstep(0.0, p1, f));
  c = mix(c, c2, sstep(p1, p2, f));
  return mix(c, c3, sstep(p2, 1.0, f));
}

float smaxk(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(a, b, h) + k * h * (1.0 - h);
}

vec2 sheetW(float tt, float H, float sig, float sigB, float ridges) {
  float ew = 0.04 * uThickness;
  float res0;
  float res1;
  for (int pass = 0; pass < 2; pass++) {
    float sg = pass == 0 ? sig : sigB;
    float fill = 0.5 * (erfa(tt / sg) - erfa((tt - H) / sg)) / H;
    float se = sqrt(sg * sg + 0.25 * ew * ew * H * H);
    float de = (tt - H + 0.5 * ew * H) / se;
    float eg = exp(-de * de) / (se * 1.7724539);
    float rgw = sqrt(sg * sg + 0.0025 * H * H);
    float d1 = (tt - 0.45 * H) / rgw;
    float d2 = (tt - 0.241 * H) / rgw;
    float rid = 0.04 * (exp(-d1 * d1) * step(1.5, ridges) + 0.7 * exp(-d2 * d2) * step(2.5, ridges)) / (rgw * 1.7724539);
    float v = 0.6 * fill * (1.0 - 0.55 * uLight) + (1.6 * ew * 0.886 * eg + rid) * (1.0 + 1.3 * uLight);
    if (pass == 0) res0 = v;
    else res1 = v;
  }
  return vec2(res0, res1);
}

float axis(float x) {
  float a = uAmplitude;
  return -0.2318 + uLean.y * 0.06 + (-0.2394 + uLean.x * 0.1) * x + 0.2815 * a * x * x + 0.3368 * a * x * x * x;
}

float softp(float z) {
  return 0.03 * log(1.0 + exp(clamp(z / 0.03, -60.0, 60.0)));
}

vec3 light(vec2 u, float fp, float bend, float level, out float halo) {
  float amp = level < 0.65 ? mix(0.25, 1.0, sstep(0.0, 0.65, level)) : mix(1.0, 1.12, (level - 0.65) / 0.35);
  float grow = clamp((amp - 0.25) / 0.75, 0.0, 1.25);
  float x = u.x / uScale;
  float uy = u.y;
  float ya = axis(x);
  float taper = max(uTaper, 0.05);
  float bx = 0.0437 + uMotion.z + uLean.x * 0.08;
  float bump = exp(-pow((x - bx) / (0.6879 * taper), 2.0));
  float hW = 0.02 + softp(-0.12 + 0.5324 * uAmplitude * grow * uMotion.y * bump - 0.02);
  float k = 1.0 * uWaviness;
  float cphi = cos(0.5 * PI + k * (x + 0.0664) + uMotion.x);
  float envC = (0.0886 + 0.3 * exp(-pow((x - 0.0634) / 0.6873, 2.0))) * uSpread * grow;
  float hC = -envC * tanh(cphi / 0.6);
  float th = 0.051 * uThickness * exp(-pow(cphi / 0.5, 2.0));
  float sig = sqrt(pow(0.005 + 0.05 * bend, 2.0) + fp * fp + th * th);
  float sigB = sqrt(0.0064 * max(uGlow, 0.05) * max(uGlow, 0.05) + fp * fp + th * th);
  float mend = exp(-pow(abs((x + 0.0421) / (0.4235 * taper)), 2.2689));
  vec3 red = uColors[0];
  vec3 orange = uColors[1];
  vec3 amber = uColors[2];
  vec3 warmWhite = uColors[3];
  vec3 cyan = uColors[4];
  vec3 blue = uColors[5];
  vec3 deep = uColors[6];
  vec3 orangeEdge = orange * 0.88;
  vec3 coolCore = mix(warmWhite, vec3(1.0), 0.6);
  vec3 mint = mix(cyan, warmWhite, 0.35);
  float ridges = float(uCount);
  float glow = max(uGlow, 0.0);
  vec3 L = vec3(0.0);
  vec3 Lb = vec3(0.0);
  {
    float H = max(abs(hW), 1e-4);
    float tt = uy - ya;
    vec2 w = sheetW(tt, H, sig, sigB, ridges);
    float f = clamp(tt / H, 0.0, 1.0);
    vec3 c = grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, f);
    c = mix(c, red, sstep(0.75, 1.0, f) * sstep(0.196, 0.3376, hW));
    vec3 mean = (grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.1) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.35) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.6) + grad4(warmWhite, amber, orange, orangeEdge, 0.2351, 0.5643, 0.9)) * 0.25;
    L += mix(c, mean, sstep(0.3, 1.2, sig / H)) * (w.x * 0.2101 * mend);
    Lb += mix(c, mean, sstep(0.3, 1.2, sigB / H)) * (w.y * 0.2101 * mend);
  }
  {
    float H = max(abs(hC), 1e-4);
    float tt = (uy - ya) * (hC >= 0.0 ? 1.0 : -1.0);
    vec2 w = sheetW(tt, H, sig, sigB, 1.0);
    float f = clamp(tt / H, 0.0, 1.0);
    vec3 c = grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, f);
    vec3 mean = (grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.1) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.35) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.6) + grad4(coolCore, cyan, blue, deep, 0.15, 0.7931, 0.9)) * 0.25;
    L += mix(c, mean, sstep(0.3, 1.2, sig / H)) * (w.x * 0.28 * mend);
    Lb += mix(c, mean, sstep(0.3, 1.2, sigB / H)) * (w.y * 0.28 * mend);
  }
  vec3 G = vec3(0.0);
  float wh = sqrt(0.0256 + envC * envC * cphi * cphi);
  float dg = (uy - ya) / wh;
  G += vec3(1.0) * (exp(-dg * dg) * 0.0315 / wh * mend * glow);
  float nx = -0.0664 - uMotion.x / k + 0.2168;
  float bxx = (x - nx) / 0.1849;
  float byy = (uy - axis(nx) - 0.0333) / (0.0544 * mix(0.7, 1.0, min(amp, 1.0)));
  G += mint * (exp(-bxx * bxx - byy * byy) * 1.4 * glow * sstep(0.0, 0.6, amp));
  float hb = (uy - ya - 0.3 * hW) / (0.07 + 0.45 * hW + 0.3 * envC);
  halo = exp(-hb * hb) * mend * smoothstep(0.0, 0.3, uIntro);
  vec3 total = L + 0.16 * glow * Lb + 1.16 * G;
  return total * 2.4 * uIntensity * smoothstep(0.0, 0.3, uIntro) * sstep(uIntro * 1.6, uIntro * 1.6 - 0.5, abs(x));
}

vec2 remap(vec2 p, float f, out float r, out float bend) {
  r = min(length(p), 0.9995);
  bend = pow(r, 5.17);
  float k = clamp(uRefraction, 0.0, 1.8);
  float sc = (1.0 - 0.278 * k * (1.0 - bend)) * (1.0 - 0.632 * k * bend) / (1.0 - 0.278 * k);
  return p * sc * f;
}

void main() {
  vec2 res = uResolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * res) / min(res.x, res.y);
  float level = clamp(uLevel, 0.0, 1.0);
  float appear = smoothstep(0.0, 0.35, uIntro);

  if (uGlass > 0.5) {
    float R = uRadius * mix(0.94, 1.0, uIntro) * (1.0 + 0.03 * uPulse);
    float px = 1.0 / (min(res.x, res.y) * R);
    vec2 pc = p / R;
    float rho = length(pc);
    if (rho > 1.0 + 2.0 * px) {
      float sh = uLight * 0.07 * exp(-pow((rho - 0.985) / 0.07, 2.0)) * smoothstep(-0.6, 0.4, -pc.y) * appear * uOpacity;
      fragColor = vec4(0.0, 0.0, 0.0, sh);
      return;
    }
    float r;
    float bend;
    vec2 u = remap(pc, 1.0, r, bend);
    float fp = 0.5 * max(length(dFdx(u)), length(dFdy(u)));
    float halo;
    float skip;
    vec3 L = light(u, fp, bend, level, halo);
    float ca = 0.02 * uDispersion * bend;
    if (ca > 0.0015) {
      float r2;
      float b2;
      L.r = light(remap(pc, 1.0 - ca, r2, b2), fp, bend, level, skip).r;
      L.b = light(remap(pc, 1.0 + ca, r2, b2), fp, bend, level, skip).b;
    }
    vec3 col = 1.0 - exp(-L);
    vec2 d = pc / max(rho, 1e-6);
    float key = 0.4 * pow(max(0.0, d.x * 0.94 - d.y * 0.34), 6.0) + 0.2 * pow(max(0.0, -d.x * 0.5 + d.y * 0.87), 6.0);
    float ring = exp(-pow((r - 0.985) / 0.011, 2.0));
    float hzk = 0.25 + 0.7 * pow(max(0.0, -d.x * 0.6 + d.y * 0.8), 2.0) + pow(max(0.0, d.x * 0.8 - d.y * 0.6), 2.0);
    float haze = exp(-pow((1.0 - r) / 0.09, 2.0)) * hzk * 0.13 * uRim;
    vec3 orb;
    if (uLight > 0.5) {
      float lz = dot(d * r, vec2(-0.55, 0.83));
      float shore = u.y - axis(u.x / uScale) - 0.05 * level * sin(4.0 * u.x + 6.0 * uMotion.x);
      float above = smoothstep(0.0, 0.85, shore + 0.25 * lz);
      vec3 body = mix(uGlassBottom, uGlassTop, above);
      body = mix(body, uGlassDeep, smoothstep(0.06, -0.62 + 0.14 * level, shore));
      float fres = smoothstep(0.8, 1.0, r);
      body = mix(body, mix(uGlassBottom, uGlassDeep, 0.35), fres * fres * 0.3);
      orb = lightInk(L, halo, body);
      float spec = exp(-pow((r - 0.955) / 0.03, 2.0)) * pow(max(0.0, dot(d, vec2(-0.55, 0.83))), 3.0);
      orb = mix(orb, vec3(1.0), clamp(spec * 0.85 * uRim + haze * 0.6, 0.0, 1.0));
      float edge = exp(-pow((1.0 - r) / (0.01 + 1.2 * px), 2.0));
      orb *= 1.0 - 0.12 * edge;
    } else {
      orb = vec3(0.04) + col * (1.0 + 0.1 * bend * uRim) + ring * key * uRim * (1.0 + 0.4 * level) + haze * vec3(1.0, 1.02, 1.04);
      orb = grade(clamp(orb, 0.0, 1.0));
    }
    float inside = clamp((1.0 - rho) / px + 0.5, 0.0, 1.0) * appear;
    vec3 rgb = orb * inside;
    fragColor = vec4(rgb, max(inside * mix(0.92, 1.0, uLight), max(max(rgb.r, rgb.g), rgb.b))) * uOpacity;
  } else {
    float span = 0.5 * res.x / min(res.x, res.y);
    vec2 u = p * (0.78 / span) + vec2(0.0, -0.15);
    float fp = 0.5 * max(length(dFdx(u)), length(dFdy(u)));
    float halo;
    float fade = sstep(0.82, 0.55, abs(u.x));
    vec3 L = light(u, fp, 0.0, level, halo) * fade;
    vec3 col = grade(1.0 - exp(-L)) * appear;
    if (uLight > 0.5) {
      vec3 c = lightInk(L, halo * fade * 0.6, vec3(1.0));
      float a = clamp(1.0 - min(c.r, min(c.g, c.b)), 0.0, 1.0) * appear;
      fragColor = vec4((c - (1.0 - a)) * appear, a) * uOpacity;
    } else {
      fragColor = vec4(col, max(max(col.r, col.g), col.b)) * uOpacity;
    }
  }
}
`;

export type OrbPalette = {
  /**
   * Seven colours: four for the first sheet of light, from its edge to its
   * bright core, and three for the second, from its core outwards.
   */
  strands: readonly [string, string, string, string, string, string, string];
  /** The glass: above the strands, around them and under them. */
  glass: readonly [top: string, middle: string, deep: string];
};

export const ORB_PALETTES = {
  /** The Consultant, which is the assistant of today. */
  blue: {
    strands: [
      "#2258e0",
      "#2f7bf6",
      "#7dbbff",
      "#f2faff",
      "#8cc2ff",
      "#2f74f7",
      "#1a44c9",
    ],
    glass: ["#f7fbff", "#a9d6ff", "#2b6ff5"],
  },
  orange: {
    strands: [
      "#d9520f",
      "#f97316",
      "#ffa95f",
      "#fffaf2",
      "#ffa566",
      "#fb7c1c",
      "#c8460d",
    ],
    glass: ["#fffbf6", "#ffd3a3", "#f2700f"],
  },
} as const satisfies Record<string, OrbPalette>;

const MAX_COLORS = 8;
const MAX_DENSITY = 2;
const INTRO_MS = 1400;
/** The share of the canvas the glass takes, its shadow left room. */
const RADIUS = 0.47;
/** How much wider the ball gets for the loudest voice. */
const SWELL = 0.3;

/** Everything the panel never changes. The light glass suits a white panel. */
const FIXED = {
  uAmplitude: 1,
  uWaviness: 1,
  uThickness: 1,
  uGlow: 1,
  uTaper: 1,
  uSpread: 1,
  uHueShift: 0,
  uIntensity: 1,
  uSaturation: 0.7,
  uScale: 1,
  uGlass: 1,
  uRadius: RADIUS,
  uRefraction: 1,
  uDispersion: 1,
  uRim: 1,
  uPulse: 0,
  uLight: 1,
  uOpacity: 1,
};

export type Orb = {
  element: HTMLElement;
  /**
   * `motion` is how lively the strands are and `size` how far the ball swells,
   * both from 0 at rest to 1 for a loud voice.
   */
  setLevel: (level: { motion: number; size: number }) => void;
  /** Asleep, it holds still and costs nothing. */
  setAwake: (awake: boolean) => void;
  destroy: () => void;
};

function toRgb(hex: string) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function prepare(gl: WebGL2RenderingContext, colors: OrbPalette) {
  const program = createProgram(gl);
  if (!program) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const triangle = new Float32Array([-1, -1, 3, -1, -1, 3]);
  gl.bufferData(gl.ARRAY_BUFFER, triangle, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  for (const [name, value] of Object.entries(FIXED)) {
    gl.uniform1f(at(name), value);
  }
  const strands = new Float32Array(MAX_COLORS * 3);
  strands.set(colors.strands.flatMap(toRgb));
  gl.uniform3fv(at("uColors"), strands);
  gl.uniform3fv(at("uGlassTop"), toRgb(colors.glass[0]));
  gl.uniform3fv(at("uGlassBottom"), toRgb(colors.glass[1]));
  gl.uniform3fv(at("uGlassDeep"), toRgb(colors.glass[2]));
  gl.uniform1i(at("uCount"), 3);
  gl.uniform2f(at("uLean"), 0, 0);
  return {
    resolution: at("uResolution"),
    motion: at("uMotion"),
    level: at("uLevel"),
    intro: at("uIntro"),
  };
}

/**
 * The assistant's face: strands of light in a glass ball, which swells with the
 * voice. Where WebGL is missing, a plain ball of the same colours does.
 */
export function createOrb({ palette }: { palette: OrbPalette }): Orb {
  const canvas = createElement("canvas");
  const element = createElement(
    "span",
    { className: "orb", attributes: { "aria-hidden": "true" } },
    [canvas],
  );
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
  });
  let uniforms = gl && prepare(gl, palette);
  if (!uniforms) {
    canvas.remove();
    element.style.background = `linear-gradient(170deg, ${palette.glass.join(", ")})`;
  }

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listening = new AbortController();
  const goal = { motion: 0, size: 0 };
  let activity = 0;
  let pace = 0;
  let swell = 0;
  let clock = 0;
  let last = 0;
  let introFrom = 0;
  let isVisible = false;
  let isAwake = true;
  let raf = 0;

  function resize() {
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
    canvas.width = Math.max(1, Math.round(element.clientWidth * density));
    canvas.height = Math.max(1, Math.round(element.clientHeight * density));
    // A new size empties the canvas.
    wake();
  }

  function paint(now: number) {
    if (!gl || !uniforms) return;
    introFrom ||= now;
    const share = calm.matches ? 1 : Math.min((now - introFrom) / INTRO_MS, 1);
    const sway = 0.75 + 0.45 * pace;
    const wave = (size: number, speed: number, from = 0) =>
      size * Math.sin(speed * clock + from);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform3f(
      uniforms.motion,
      (wave(0.26, 0.53) + wave(0.1, 1.19, 1.3)) * sway,
      1 + (wave(0.06, 0.71) + wave(0.035, 1.37, 0.4)) * sway,
      wave(0.06, 0.41, 2) * sway,
    );
    gl.uniform1f(uniforms.level, activity);
    gl.uniform1f(uniforms.intro, 1 - (1 - share) ** 3);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now: number) {
    raf = 0;
    if (!isVisible) return;
    const passed = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    // Up at once with a voice, down more slowly after it.
    const ease = (seconds: number) => 1 - Math.exp(-passed / seconds);
    activity +=
      (goal.motion - activity) * ease(goal.motion > activity ? 0.12 : 0.4);
    pace += (activity - pace) * ease(0.8);
    swell += (goal.size - swell) * ease(goal.size > swell ? 0.05 : 0.14);
    if (!calm.matches) {
      clock += passed * (0.6 + 1.6 * pace);
      element.style.transform = `scale(${(1 + SWELL * swell).toFixed(4)})`;
    }
    paint(now);
    const isArriving = uniforms !== null && now - introFrom < INTRO_MS;
    if (isAwake || isArriving) raf = requestAnimationFrame(frame);
  }

  function wake() {
    last = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // Seen again after it moved between the panel and the button, too.
  const sight = new IntersectionObserver((entries) => {
    isVisible = entries.at(-1)?.isIntersecting ?? false;
    if (isVisible) wake();
  });
  sight.observe(element);
  const measure = new ResizeObserver(resize);
  measure.observe(element);
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      uniforms = null;
    },
    { signal: listening.signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      uniforms = gl && prepare(gl, palette);
      wake();
    },
    { signal: listening.signal },
  );

  return {
    element,
    setLevel({ motion, size }) {
      goal.motion = Math.min(Math.max(motion, 0), 1);
      goal.size = Math.min(Math.max(size, 0), 1);
    },
    setAwake(awake) {
      isAwake = awake;
      if (awake) wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      listening.abort();
      sight.disconnect();
      measure.disconnect();
      // A page may only hold a few contexts.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      element.remove();
    },
  };
}
