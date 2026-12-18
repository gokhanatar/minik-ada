import type { Mesh } from "./mesh";
import { ATLAS_CELLS, TONES, uvToCell } from "./palette";

/**
 * Player color channels (docs/35 §3.2): channel k paints the hue column `defaultColors[k]` of the definition.
 * No channel number is written into vertex data; recoloring changes only the UV column (hue),
 * the value row (D1..D4) and band are preserved. The atlas and material do not change.
 */
const TONE_COUNT = TONES.length;

/** Surface area of the mesh per hue (m^2); only hue columns (0..11), only painted vertices. */
export function meshToneAreas(mesh: Mesh): number[] {
  const area = new Array<number>(TONE_COUNT).fill(0);
  const P = mesh.positions;
  const T = mesh.uvs;
  const I = mesh.indices;
  for (let t = 0; t + 2 < I.length; t += 3) {
    const a = I[t]!;
    const b = I[t + 1]!;
    const c = I[t + 2]!;
    const cell = uvToCell(T[a * 2]!, T[a * 2 + 1]!);
    if (!cell || cell.cx >= TONE_COUNT || cell.cy >= ATLAS_CELLS) continue;
    const ux = P[b * 3]! - P[a * 3]!;
    const uy = P[b * 3 + 1]! - P[a * 3 + 1]!;
    const uz = P[b * 3 + 2]! - P[a * 3 + 2]!;
    const vx = P[c * 3]! - P[a * 3]!;
    const vy = P[c * 3 + 1]! - P[a * 3 + 1]!;
    const vz = P[c * 3 + 2]! - P[a * 3 + 2]!;
    const cx = uy * vz - uz * vy;
    const cy = uz * vx - ux * vz;
    const cz = ux * vy - uy * vx;
    area[cell.cx]! += 0.5 * Math.hypot(cx, cy, cz);
  }
  return area;
}

/** Dominant hue columns (descending by area); those below `minShare` do not count as channels. At least one channel. */
export function dominantTones(mesh: Mesh, maxChannels = 3, minShare = 0.15): number[] {
  const area = meshToneAreas(mesh);
  const total = area.reduce((s, a) => s + a, 0);
  if (total <= 0) return [0];
  const order = area.map((a, i) => ({ a, i })).filter((x) => x.a > 0).sort((x, y) => y.a - x.a || x.i - y.i);
  const picked = order.filter((x, n) => n === 0 || x.a / total >= minShare).slice(0, Math.max(1, maxChannels));
  return picked.map((x) => x.i);
}

/** Channel -> hue mapping; colors equal to the default or off-palette are filtered out. null if nothing changes. */
export function colorSwaps(defaults: readonly number[], colors: readonly number[]): Array<[number, number]> | null {
  let out: Array<[number, number]> | null = null;
  const taken = new Set<number>();
  for (let k = 0; k < defaults.length; k++) {
    const from = defaults[k]!;
    const to = colors[k];
    if (to === undefined || to === from || to < 0 || to >= TONE_COUNT || from < 0 || from >= TONE_COUNT || taken.has(from)) continue;
    taken.add(from);
    (out ??= []).push([from, to]);
  }
  return out;
}

const cache = new WeakMap<Mesh, Map<string, Mesh>>();

/** Changes the mesh's hue columns (only UV gets a new array; other buffers are shared). Cached. */
export function recolorMesh(mesh: Mesh, swaps: ReadonlyArray<readonly [number, number]>): Mesh {
  if (swaps.length === 0) return mesh;
  const key = swaps.map((s) => `${s[0]}>${s[1]}`).join(",");
  let per = cache.get(mesh);
  if (!per) cache.set(mesh, (per = new Map()));
  const hit = per.get(key);
  if (hit) return hit;
  const map = new Map(swaps.map((s) => [s[0], s[1]] as const));
  const T = mesh.uvs;
  const uvs = new Float32Array(T.length);
  for (let i = 0; i < T.length; i += 2) {
    const u = T[i]!;
    const v = T[i + 1]!;
    const cell = uvToCell(u, v);
    const to = cell ? map.get(cell.cx) : undefined;
    // Only bands A..D (cx < 12); lit/skin/UI cells are left untouched.
    uvs[i] = to === undefined || !cell || cell.cx >= TONE_COUNT ? u : (to + 0.5) / ATLAS_CELLS;
    uvs[i + 1] = v;
  }
  const out: Mesh = { ...mesh, uvs };
  per.set(key, out);
  return out;
}
