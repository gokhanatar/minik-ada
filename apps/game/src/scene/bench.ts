import { validatePlacement, CONFIRMABLE, type ContentLookup, type Store } from "@minik/core";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";

/**
 * Developer benchmark (similar to docs/37 §3.14 S-1K / S-5K). Two paths:
 *  - `addRealObjects`: placement validated through real commands (first, plenty of materials with `debug` origin).
 *    Limited by the Detail Points cap (starting at 300) and the number of open parcels.
 *  - `benchRoot`: a synthetic root not written to the store, for render benchmarks (36 parcels, N objects,
 *    no validation). Nothing goes to the save/log.
 */

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Zipf-like: a few kinds are common, most are rare (like real islands; same distribution as the spike). */
function zipfPicker(n: number, r: () => number): () => number {
  const w = Array.from({ length: n }, (_, i) => 1 / Math.pow(i + 1, 0.9));
  const total = w.reduce((a, b) => a + b, 0);
  return () => {
    let x = r() * total;
    for (let i = 0; i < n; i++) {
      x -= w[i]!;
      if (x <= 0) return i;
    }
    return n - 1;
  };
}

export function benchRoot(base: SaveRoot, decoIds: readonly string[], n: number, seed = 42): SaveRoot {
  const r = rng(seed);
  const idTable = [...base.idTable];
  const ix = decoIds.map((id) => {
    const k = idTable.indexOf(id);
    if (k >= 0) return k;
    idTable.push(id);
    return idTable.length - 1;
  });
  const pick = zipfPicker(ix.length, r);
  const objects: IslandObjectTuple[] = [];
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * 736) - 368; // 48x48 area, 1 cell in from the edge
    const z = Math.floor(r() * 736) - 368;
    objects.push([i + 1, ix[pick()]!, x, 0, z, Math.floor(r() * 24) * 15, 0, 4, 4, 4, 0, 0, 0, 0]);
  }
  const parcels = [];
  let order = 0;
  for (let pz = -3; pz <= 2; pz++) for (let px = -3; px <= 2; px++) parcels.push({ px, pz, order: order++ });
  const island = { ...base.islands[0]!, parcels, objects, detail: { used: n, cap: Math.max(n, 300) } };
  return { ...base, idTable, islands: [island, ...base.islands.slice(1)] };
}

const MATERIALS = ["cur.soft.sikke_01", "res.raw.wood_01", "res.raw.stone_01", "res.raw.fiber_01", "res.raw.clay_01", "res.raw.metal_01", "res.raw.crystal_01", "res.proc.plank_01", "res.proc.brick_01", "res.proc.cloth_01", "res.proc.glass_01"];

/** Skip the economy: plenty of materials with `debug` origin (leaves a debug mark in the save, docs/51 §3.6). */
export function grantPlenty(store: Store, n = 50_000): void {
  for (const id of MATERIALS) store.dispatch({ type: "economy.grant", payload: { id, n, reason: "debug" } }, "debug");
}

/** N objects via real commands (random valid positions). Returns the number placed and the stop reason. */
export function addRealObjects(store: Store, content: ContentLookup, decoIds: readonly string[], n: number, seed = Date.now()): { placed: number; stop: string } {
  grantPlenty(store);
  const r = rng(seed);
  const pick = zipfPicker(decoIds.length, r);
  let placed = 0;
  let tries = 0;
  let stop = "ok";
  while (placed < n) {
    if (++tries > n * 30) {
      stop = "no_space";
      break;
    }
    const root = store.getRoot();
    const isl = root.islands[0]!;
    if (isl.detail.used >= isl.detail.cap) {
      stop = "budget_full";
      break;
    }
    const p = isl.parcels[Math.floor(r() * isl.parcels.length)]!;
    const ref = decoIds[pick()]!;
    const pos: [number, number, number] = [p.px * 128 + 8 + Math.floor(r() * 112), 0, p.pz * 128 + 8 + Math.floor(r() * 112)];
    const yaw = Math.floor(r() * 4) * 90;
    const v = validatePlacement(root, content, { ref, transform: { pos, yaw, scale: [4, 4, 4] } }, { fast: true });
    if (!CONFIRMABLE.has(v.status)) continue;
    const res = store.dispatch({ type: "island.placeObject", payload: { ref, pos, yaw } });
    if (res.ok) placed++;
    else if (res.code === "budget_full") {
      stop = "budget_full";
      break;
    }
  }
  return { placed, stop };
}
