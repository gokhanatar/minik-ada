import { at, bounds, capsule, cylinder, merge, paint, rotate, roundedBox, scale, sphere, toneColor, translate, wedge, type Mesh as GeoMesh, type ToneId, type ToneValue } from "@minik/geo";

/**
 * Request bubble geometry (docs/20 §3.5 anatomy, K18 text-free): `[render of the requested thing]
 * [condition pictogram] [count: 1–5 dots, a filling bar beyond that]` and below it `[reward picture]`.
 * Pure geo: the bubble plane is local XY, front face -z (the billboard turns it to the camera). Units: meters.
 */

export type Pictogram = "water" | "home" | "npc" | "hand" | "together" | "camera" | "sparkle" | "flower" | "note";

export interface BubbleSpec {
  readonly kind: "request" | "story";
  readonly count: number;
  readonly have: number;
  readonly ready: boolean;
  readonly pictogram?: Pictogram | undefined;
  readonly reward: { readonly coin: boolean; readonly recipe: boolean };
}

export const BUBBLE_W = 0.9;
export const BUBBLE_H = 0.52;
/** Edge length and position of the cube the requested object's model fits into. */
export const MODEL_SLOT = { x: -0.2, y: 0.02, z: -0.1, size: 0.34 } as const;
const FRONT = -0.045;
const DOT_MAX = 5;

const col = (t: ToneId, v: ToneValue) => toneColor(t, v);
// The kit's minimum bevel (BEVEL_MIN 4 cm) is for object scale: bubble parts are built 10x larger and scaled down.
const K = 10;
const down = (m: GeoMesh) => scale(m, 1 / K);
const rbox = (size: [number, number, number], r: number) => down(roundedBox([size[0] * K, size[1] * K, size[2] * K], Math.max(0.04, r * K), { detail: 2 }));
/** Cylinder/cone along the Y axis; if `rt` is 0, the cone points up. */
const cyl = (rt: number, rb: number, h: number) => down(cylinder(rt * K, rb * K, h * K, undefined, { detail: 2 }));
const caps = (r: number, h: number) => down(capsule(r * K, h * K, { detail: 2 }));
const ball = (r: number, t: ToneId, v: ToneValue, p: [number, number, number], s: [number, number, number] = [1, 1, 1]) =>
  translate(scale(paint(down(sphere(r * K, { detail: 2 })), col(t, v)), s), p);

export type DotLayout = { mode: "dots"; filled: boolean[] } | { mode: "bar"; fill: number };

/** 1–5 count dots; a filling bar beyond that (no digits). */
export function dotLayout(count: number, have: number): DotLayout {
  const n = Math.max(1, Math.floor(count));
  const h = Math.max(0, Math.min(n, Math.floor(have)));
  if (n <= DOT_MAX) return { mode: "dots", filled: Array.from({ length: n }, (_, i) => i < h) };
  return { mode: "bar", fill: h / n };
}

export function pictogramMesh(p: Pictogram): GeoMesh {
  switch (p) {
    case "water":
      return merge(...[-0.045, 0, 0.045].flatMap((x, i) => [ball(0.018, "lagoon", 3, [x, i === 1 ? 0.012 : 0, 0]), ball(0.016, "sky", 3, [x, i === 1 ? -0.026 : -0.038, 0])]));
    case "home":
      return merge(paint(rbox([0.08, 0.06, 0.02], 0.006), col("clay", 2)), at(paint(down(wedge([1, 0.5, 0.22], 0.5)), col("coral", 3)), [0, 0.03, 0]));
    case "npc":
      return merge(ball(0.022, "apricot", 2, [0, 0.035, 0]), at(paint(caps(0.022, 0.05), col("sky", 3)), [0, -0.025, 0]));
    case "hand":
      return merge(ball(0.036, "apricot", 2, [0, -0.005, 0], [1, 0.85, 0.45]), ball(0.014, "apricot", 2, [0.035, 0.012, 0], [1, 1.6, 0.8]));
    case "together":
      return merge(
        ball(0.018, "apricot", 2, [-0.03, 0.04, 0]),
        at(paint(caps(0.018, 0.04), col("coral", 3)), [-0.03, -0.015, 0]),
        ball(0.018, "apricot", 3, [0.03, 0.04, 0]),
        at(paint(caps(0.018, 0.04), col("sky", 3)), [0.03, -0.015, 0]),
      );
    case "camera":
      return merge(paint(rbox([0.1, 0.065, 0.03], 0.01), col("pebble", 4)), at(paint(cyl(0.022, 0.022, 0.02), col("sky", 2)), [0, 0, -0.02], [90, 0, 0]));
    case "flower":
      return merge(ball(0.016, "honey", 2, [0, 0, -0.004]), ...[0, 72, 144, 216, 288].map((a) => ball(0.016, "coral", 2, [Math.cos((a * Math.PI) / 180) * 0.026, Math.sin((a * Math.PI) / 180) * 0.026, 0])));
    case "note":
      return merge(ball(0.02, "lavender", 4, [-0.012, -0.03, 0], [1.2, 0.9, 0.6]), translate(paint(rbox([0.01, 0.08, 0.01], 0.003), col("lavender", 4)), [0.008, 0.01, 0]));
    default:
      return sparkle("honey", 3, 0.03);
  }
}

function sparkle(t: ToneId, v: ToneValue, r: number): GeoMesh {
  return merge(ball(r * 0.6, t, v, [0, 0, 0]), ...[0, 90, 180, 270].map((a) => ball(r * 0.32, t, v, [Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r, 0])));
}

function coin(x: number, y: number): GeoMesh {
  return merge(
    at(paint(cyl(0.055, 0.055, 0.022), col("honey", 3)), [x, y, 0], [90, 0, 0]),
    at(paint(cyl(0.038, 0.038, 0.026), col("honey", 2)), [x, y, 0], [90, 0, 0]),
  );
}

function recipeCard(x: number, y: number): GeoMesh {
  return merge(
    translate(paint(rbox([0.09, 0.115, 0.014], 0.01), col("pebble", 1)), [x, y, 0]),
    translate(paint(rbox([0.06, 0.012, 0.016], 0.004), col("lavender", 3)), [x, y + 0.025, 0]),
    translate(paint(rbox([0.05, 0.012, 0.016], 0.004), col("lavender", 3)), [x, y, 0]),
    translate(paint(rbox([0.06, 0.012, 0.016], 0.004), col("lavender", 3)), [x, y - 0.025, 0]),
  );
}

/** The static parts of the bubble (plate, tail, dots, pictogram, reward strip) as a single mesh. */
export function bubbleMesh(spec: BubbleSpec): GeoMesh {
  const plateTone: [ToneId, ToneValue] = spec.ready ? ["mint", 1] : ["pebble", 1];
  const parts: GeoMesh[] = [];
  if (spec.kind === "story") {
    // Story step ready: small bubble + sparkle (advances when the resident is tapped).
    parts.push(paint(rbox([0.36, 0.3, 0.06], 0.1), col("honey", 1)));
    parts.push(at(paint(rotate(cyl(0, 0.06, 0.12), [180, 0, 0]), col("honey", 1)), [0, -0.19, 0]));
    parts.push(translate(sparkle("honey", 3, 0.075), [0, 0.005, FRONT]));
    return merge(...parts);
  }
  parts.push(paint(rbox([BUBBLE_W, BUBBLE_H, 0.06], 0.12), col(...plateTone)));
  parts.push(at(paint(rotate(cyl(0, 0.07, 0.14), [180, 0, 0]), col(...plateTone)), [-0.2, -BUBBLE_H / 2 - 0.06, 0]));
  const d = dotLayout(spec.count, spec.have);
  const on: [ToneId, ToneValue] = spec.ready ? ["grass", 3] : ["honey", 3];
  if (d.mode === "dots") {
    const step = 0.068;
    const x0 = 0.2 - ((d.filled.length - 1) * step) / 2;
    d.filled.forEach((f, i) => parts.push(f ? ball(0.026, on[0], on[1], [x0 + i * step, -0.11, FRONT], [1, 1, 0.6]) : ball(0.02, "pebble", 3, [x0 + i * step, -0.11, FRONT], [1, 1, 0.5])));
  } else {
    const w = 0.3;
    parts.push(translate(paint(rbox([w, 0.05, 0.02], 0.02), col("pebble", 3)), [0.2, -0.11, FRONT]));
    if (d.fill > 0) parts.push(translate(paint(rbox([Math.max(0.05, w * d.fill), 0.054, 0.024], 0.02), col(...on)), [0.2 - (w - Math.max(0.05, w * d.fill)) / 2, -0.11, FRONT - 0.004]));
  }
  if (spec.pictogram) parts.push(translate(scale(pictogramMesh(spec.pictogram), 1.5), [0.2, 0.08, FRONT]));
  else if (spec.ready) parts.push(translate(sparkle("grass", 3, 0.05), [0.2, 0.08, FRONT]));
  // Reward strip: Coins (Sikke) (+ recipe card).
  const chipW = spec.reward.recipe ? 0.36 : 0.22;
  parts.push(translate(paint(rbox([chipW, 0.17, 0.04], 0.07), col("honey", 1)), [0.2, -BUBBLE_H / 2 - 0.08, 0.01]));
  if (spec.reward.coin) parts.push(translate(coin(spec.reward.recipe ? 0.13 : 0.2, -BUBBLE_H / 2 - 0.08), [0, 0, FRONT + 0.01]));
  if (spec.reward.recipe) parts.push(translate(recipeCard(0.28, -BUBBLE_H / 2 - 0.08), [0, 0, FRONT + 0.01]));
  return merge(...parts);
}

/** Model of the requested object: centered and scaled to fit the model slot. */
export function fitModel(mesh: GeoMesh, size: number = MODEL_SLOT.size): GeoMesh {
  const b = bounds(mesh);
  const ext = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2], 1e-3);
  const s = size / ext;
  const c: [number, number, number] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
  return scale(translate(mesh, [-c[0], -c[1], -c[2]]), s);
}

/** Resource (material) picture: a small procedural symbol for `res.*` without a recipe. */
export function resourceMesh(ref: string): GeoMesh | null {
  if (ref.includes("wood")) {
    return merge(
      at(paint(cyl(0.05, 0.05, 0.22), col("clay", 3)), [0, 0, 0.05], [0, 0, 90]),
      at(paint(cyl(0.05, 0.05, 0.22), col("clay", 2)), [0, 0, -0.06], [0, 0, 90]),
      at(paint(cyl(0.05, 0.05, 0.22), col("clay", 3)), [0, 0.085, 0], [0, 0, 90]),
    );
  }
  if (ref.includes("stone")) return merge(ball(0.08, "pebble", 3, [0, 0, 0], [1.2, 0.8, 1]), ball(0.055, "pebble", 2, [0.09, -0.02, 0.03], [1.1, 0.8, 1]));
  if (ref.startsWith("res.")) return merge(ball(0.07, "sprout", 3, [0, 0, 0]), ball(0.05, "grass", 3, [0.07, 0.03, 0]));
  return null;
}
