// Converts a specific moment of the animation into a static recipe (for the animation strip and visual checks).
import { about, mul, rotateM, scaleM, translate, type Mat } from "../grammar/geom.ts";
import type { Shape } from "../grammar/shapes.ts";
import type { Key, Part, Recipe } from "../recipe.ts";

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function sample(keys: readonly Key[], t: number, hidden: boolean): Required<Pick<Key, "x" | "y" | "r" | "sx" | "sy" | "o">> {
  const val = (k: Key) => ({ x: k.x ?? 0, y: k.y ?? 0, r: k.r ?? 0, sx: k.sx ?? k.s ?? 1, sy: k.sy ?? k.s ?? 1, o: k.o ?? (hidden ? 0 : 1) });
  let a = keys[0] as Key;
  let b = keys[keys.length - 1] as Key;
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i] as Key;
    const k1 = keys[i + 1] as Key;
    if (t >= k0.t && t <= k1.t) {
      a = k0;
      b = k1;
      break;
    }
  }
  const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const va = val(a);
  const vb = val(b);
  return { x: lerp(va.x, vb.x, u), y: lerp(va.y, vb.y, u), r: lerp(va.r, vb.r, u), sx: lerp(va.sx, vb.sx, u), sy: lerp(va.sy, vb.sy, u), o: lerp(va.o, vb.o, u) };
}

/** Returns the pose at time t as a static recipe; parts with opacity below 0.5 are hidden. */
export function frameRecipe(r: Recipe, t: number): Recipe {
  const anims = new Map(r.anim.parts.map((a) => [a.part, a]));
  const matOf = (id: string): { m: Mat; o: number } | null => {
    const a = anims.get(id);
    if (!a) return null;
    const p = r.parts.find((x) => x.id === id);
    const v = sample(a.keys, t, !!p?.hidden);
    const [ox, oy] = a.origin ?? [24, 24];
    return { m: mul(translate(v.x, v.y), about(mul(rotateM(v.r), scaleM(v.sx, v.sy)), ox, oy)), o: v.o };
  };
  const parts: Part[] = [];
  for (const p of r.parts) {
    const own = matOf(p.id);
    const follow = p.clipFollows ? matOf(p.clipFollows) : null;
    let q: Part = p;
    if (own) {
      if (own.o < 0.5) continue;
      const tf = (s: Shape): Shape => s.transform(own.m);
      q = { ...p, shapes: p.shapes.map(tf), hidden: false };
      if (p.cut) q.cut = p.cut.map(tf);
    } else if (p.hidden) continue;
    if (follow && p.clip) q = { ...q, clip: p.clip.map((s) => s.transform(follow.m)) };
    parts.push(q);
  }
  return { ...r, parts };
}
