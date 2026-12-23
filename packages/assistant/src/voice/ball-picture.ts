export type BallPalette = {
  /** The glass where the light falls on it. */
  light: string;
  /** The air inside it, down to the water. */
  sky: string;
  /** The bottom of the water. */
  deep: string;
  /** The folds of the silk between the two. */
  fold: string;
  /** Where the light shines through a fold. */
  glint: string;
};

export type BallMoment = {
  /** How far everything has run, in seconds at rest. */
  flow: number;
  /** From 0 at rest to 1 for a loud voice. */
  motion: number;
};

const COLOURS = ["light", "sky", "deep", "fold", "glint"] as const;

const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() { at = corner; gl_Position = vec4(corner, 0.0, 1.0); }`;

// `at` runs from -1 to 1 both ways, with the ball filling it.
const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform float flow, motion, pixel;
uniform vec3 light, sky, deep, fold, glint;

/* A band of silk hangs from one line to another. Where the lines cross it turns
   over, which is what makes it look folded. */
vec2 band(float x, float seed, float pace) {
  float run = flow * pace + seed;
  float held = 1.0 - x * x;
  float lift = 0.1 + 0.17 * motion;
  float top = held * lift * (sin(x * 2.3 + run) + 0.45 * sin(x * 4.1 - run * 1.3));
  float drop = held * (0.15 + 0.14 * motion) * sin(x * 2.9 - run * 0.8 + seed * 2.0);
  return vec2(top, top - drop);
}

vec4 silk(vec2 p, float seed, float pace, float level) {
  vec2 edge = band(p.x, seed, pace) + level;
  float size = edge.x - edge.y;
  float depth = (edge.x - p.y) / (abs(size) < 0.012 ? 0.012 * (size < 0.0 ? -1.0 : 1.0) : size);
  float soft = max(pixel * 1.5, 0.012) / max(abs(size), 0.012);
  float inside = smoothstep(-soft, soft, depth) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, depth));
  float shade = pow(clamp(1.0 - depth, 0.0, 1.0), 1.7);
  float side = 0.5 + 0.5 * sin(p.x * 3.4 + seed * 1.9 + flow * pace * 0.7);
  vec3 colour = mix(fold, glint, smoothstep(0.62, 1.0, side) * 0.85);
  float ends = smoothstep(1.0, 0.72, abs(p.x));
  return vec4(colour, inside * (0.16 + 0.84 * shade) * ends);
}

void main() {
  vec2 p = at;
  float r = length(p);
  float x = p.x;

  /* Air: almost white where the light falls, and the colour of the sky below. */
  vec3 colour = mix(light, sky, smoothstep(0.66, 0.02, p.y + 0.1 * x * x));

  /* Water: clear at its surface, deepest at the bottom of the ball. */
  float wave = 0.035 * sin(x * 2.6 - flow * 0.5) * (1.0 + 2.0 * motion);
  float bowl = 0.93 - 0.3 * pow(abs(x), 6.0);
  float surface = -0.13 + wave - 0.24 * pow(abs(x), 7.0);
  float water = smoothstep(0.05, -0.06, p.y - surface) * smoothstep(0.03, -0.05, r - bowl - 0.05);
  float reach = length(vec2(x * 0.5, p.y + 1.0));
  vec3 body = mix(deep, mix(sky, light, 0.12), smoothstep(0.3, 0.9, reach));
  colour = mix(colour, body, water);
  colour = mix(colour, light, 0.3 * smoothstep(0.05, 0.0, abs(p.y - surface + 0.02)) * water);
  colour = mix(colour, deep, 0.7 * smoothstep(-0.2, -0.9, p.y) * (1.0 - water));

  /* The light the silk lets through, on the water under it. */
  vec2 lit = band(x, 4.6, 0.55) - 0.09;
  float under = smoothstep(0.02, -0.03, p.y - lit.x) * smoothstep(-0.2, -0.08, p.y - lit.x);
  colour = mix(colour, mix(sky, light, 0.45), under * 0.7 * smoothstep(0.95, 0.35, abs(x)));

  /* Silk, from the back to the front. */
  vec4 sheet = silk(p, 0.4, 0.42, -0.02);
  colour = mix(colour, sheet.rgb, sheet.a * 0.75);
  sheet = silk(p, 2.7, -0.34, -0.06);
  colour = mix(colour, sheet.rgb, sheet.a * 0.8);
  sheet = silk(p, 4.6, 0.55, -0.09);
  colour = mix(colour, sheet.rgb, sheet.a);

  /* Glass: a bright ring inside a fine edge, and the light on its shoulder. */
  float ring = smoothstep(0.84, 0.94, r) * smoothstep(1.0, 0.95, r);
  colour = mix(colour, light, ring * (0.22 + 0.4 * smoothstep(-0.2, 0.9, p.y)));
  float rim = smoothstep(0.955, 1.0, r);
  colour = mix(colour, mix(sky, fold, 0.5), rim * 0.75);
  float shoulder = smoothstep(0.5, 0.0, length((p - vec2(-0.16, 0.62)) * vec2(0.75, 1.3)));
  colour = mix(colour, vec3(1.0), shoulder * 0.28);

  float shape = smoothstep(1.0, 1.0 - pixel * 1.5, r);
  gl_FragColor = vec4(colour * shape, shape);
}`;

function toShares(hex: string) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
}

function createPainter() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true });
  const program = gl?.createProgram();
  if (!gl || !program) return null;

  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the whole square.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const place = (name: string) => gl.getUniformLocation(program, name);

  return {
    isLost: () => gl.isContextLost(),
    paint(pixels: number, palette: BallPalette, moment: BallMoment) {
      if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
      gl.viewport(0, 0, pixels, pixels);
      gl.uniform1f(place("flow"), moment.flow);
      gl.uniform1f(place("motion"), moment.motion);
      gl.uniform1f(place("pixel"), 2 / pixels);
      for (const name of COLOURS) {
        gl.uniform3fv(place(name), toShares(palette[name]));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  };
}

// One for all balls: a browser takes the oldest WebGL away from a page that
// asks for many, and that one may be the site's own.
let painter: ReturnType<typeof createPainter> | undefined;

/** Answers false where there is no WebGL to draw with. */
export function drawBall(
  pen: CanvasRenderingContext2D,
  pixels: number,
  palette: BallPalette,
  moment: BallMoment,
) {
  if (painter === undefined || painter?.isLost()) painter = createPainter();
  if (!painter) return false;
  const picture = painter.paint(pixels, palette, moment);
  pen.clearRect(0, 0, pixels, pixels);
  pen.drawImage(picture, 0, 0);
  return true;
}
