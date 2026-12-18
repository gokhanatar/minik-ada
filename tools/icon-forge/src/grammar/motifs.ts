// Shared motifs (docs/35 §3.9 motif table) and paint shortcuts.
import type { ColorRef, RampRef, ToneId } from "./palette.ts";
import { burst, capsule, disc, dome, rbox, wedge, type Shape } from "./shapes.ts";
import type { Paint, Part, Recipe } from "../recipe.ts";

export const clay = (tone: ToneId, v: 1 | 2 | 3 = 2): Paint => ({ style: "clay", ramp: { tone, v } });
export const sig = (s: "valid" | "warn" | "block" | "float"): Paint => ({ style: "clay", ramp: { signal: s } });
export const uiClay = (u: Extract<RampRef, { ui: string }>["ui"]): Paint => ({ style: "clay", ramp: { ui: u } });
export const paper: Paint = { style: "clay", ramp: { ui: "paper" } };
export const accent: Paint = { style: "clay", ramp: { ui: "accent" } };
export const flat = (c: ColorRef): Paint => ({ style: "flat", color: c });
export const line = (c: ColorRef, dash?: readonly [number, number]): Paint => (dash ? { style: "line", color: c, dash } : { style: "line", color: c });

/** Rounds to the 0.5-unit grid. */
export const h2 = (v: number): number => Math.round(v * 2) / 2;

export function part(id: string, shapes: Shape | Shape[], paint: Paint, extra: Omit<Partial<Part>, "id" | "shapes" | "paint"> = {}): Part {
  return { id, shapes: Array.isArray(shapes) ? shapes : [shapes], paint, ...extra };
}

/** Block: rbox 20 x 20, corner 4. (x, y) = center. */
export const blokShape = (x: number, y: number): Shape => rbox({ w: 20, h: 20, r: 4 }).at(x, y);
export function blok(id: string, x: number, y: number, paint: Paint = clay("clay"), extra: Omit<Partial<Part>, "id" | "shapes" | "paint"> = {}): Part {
  return part(id, blokShape(x, y), paint, extra);
}

/** Small block: rbox 12 x 12, corner 2. */
export const kblokShape = (x: number, y: number): Shape => rbox({ w: 12, h: 12, r: 2 }).at(x, y);
export function kblok(id: string, x: number, y: number, paint: Paint = clay("clay"), extra: Omit<Partial<Part>, "id" | "shapes" | "paint"> = {}): Part {
  return part(id, kblokShape(x, y), paint, extra);
}

/** Figure: head disc 12 + body dome 18 (cut 0.55). (x, y) = middle of the body base. k = scale. */
export function figur(pre: string, x: number, baseY: number, k = 1, body: Paint = clay("coral")): [Part, Part] {
  const bodyD = h2(18 * k);
  const bodyH = bodyD * 0.55;
  const headD = h2(12 * k);
  const g = Math.max(1.5, 2 * k);
  return [
    part(`${pre}body`, dome({ d: bodyD, cut: 0.55 }).at(x, baseY - bodyH / 2), body),
    part(`${pre}head`, disc({ d: headD }).at(x, baseY - bodyH - g - headD / 2), clay("clay", 1)),
  ];
}

/** Island: inverted dome (soil) + a grass strip on top. (x, y) = center of the grass strip. w = width (36). */
/** Island: grass sprout D2, soil clay D3 (so the two touching tones with no gap stay distinct in the color-blind simulation, Q4). */
export function ada(pre: string, x: number, y: number, w = 36, grass: Paint = clay("sprout"), soil: Paint = clay("clay", 3)): [Part, Part] {
  const k = w / 36;
  const gh = Math.max(4, Math.round(8 * k));
  const soilShape = dome({ d: w, cut: 0.35 }).rot(180);
  const sh = 0.35 * w;
  return [
    part(`${pre}soil`, soilShape.at(x, y + gh / 2 + sh / 2 - 1.5), soil),
    part(`${pre}grass`, rbox({ w, h: gh, r: gh >= 8 ? 4 : 2 }).at(x, y), grass),
  ];
}

/** House: body rbox 24 x 18 + roof wedge 30 x 14 + door 6 x 9. (x, y) = body center. k = scale. */
export function ev(pre: string, x: number, y: number, k = 1, roof: Paint = clay("coral"), wall: Paint = clay("clay", 1)): [Part, Part, Part] {
  const bw = h2(24 * k);
  const bh = h2(18 * k);
  const rh = h2(14 * k);
  const rw = h2(30 * k);
  const doorW = h2(Math.max(4, 6 * k));
  const doorH = h2(Math.max(6, 9 * k));
  return [
    part(`${pre}wall`, rbox({ w: bw, h: bh, r: k >= 0.9 ? 4 : 2 }).at(x, y), wall),
    part(`${pre}roof`, wedge({ base: rw, h: rh, r: k >= 0.9 ? 4 : 2 }).at(x, y - bh / 2 - rh / 2 + 3 * k), roof, { gap: 1.5 }),
    part(`${pre}door`, rbox({ w: doorW, h: doorH, r: 2 }).at(x, y + bh / 2 - doorH / 2), clay("clay", 3)),
  ];
}

/** Box: rbox 28 x 20 (body) + lid rbox 32 x 6. (x, y) = body center. lidAngle: lid angle. */
export function kutu(pre: string, x: number, y: number, lidAngle = 0, tone: ToneId = "apricot"): [Part, Part] {
  const lid = rbox({ w: 32, h: 6, r: 2 }).at(x, y - 10 - 3 - 1);
  return [
    part(`${pre}box`, rbox({ w: 28, h: 20, r: 4 }).at(x, y), clay(tone)),
    part(`${pre}lid`, lidAngle ? lid.rot(lidAngle, x - 16, y - 11) : lid, clay(tone, 3), { gap: 1.5 }),
  ];
}

/** Sparkle: burst with 4 lobes, outer 10, inner 3. */
export const parilti = (x: number, y: number, d = 10): Shape => burst({ n: 4, d, di: h2(d * 0.3), profile: "star" }).at(x, y);

/** Motion trail: a series of short capsules. */
export function iz(x: number, y: number, n: 2 | 3 = 3, step = 5, angle = 0): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < n; i++) out.push(capsule({ len: 6, t: 2 }).at(x, y + i * step).rot(angle));
  return out;
}

/** Translates the whole recipe (optical centering): shapes, clip/cut-out shapes and animation pivots. */
export function shiftRecipe(r: Recipe, dx: number, dy: number): Recipe {
  const mv = (ss: Shape[] | undefined): Shape[] | undefined => ss?.map((s) => s.move(dx, dy));
  return {
    ...r,
    parts: r.parts.map((p) => {
      const q: Part = { ...p, shapes: p.shapes.map((s) => s.move(dx, dy)) };
      const clip = mv(p.clip);
      const cut = mv(p.cut);
      if (clip) q.clip = clip;
      if (cut) q.cut = cut;
      return q;
    }),
    anim: { ...r.anim, parts: r.anim.parts.map((a) => (a.origin ? { ...a, origin: [a.origin[0] + dx, a.origin[1] + dy] as const } : a)) },
  };
}
