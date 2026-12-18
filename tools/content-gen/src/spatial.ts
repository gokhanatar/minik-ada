/**
 * The part of a decor space definition derived from geometry (shared by gen-decor.ts and gen-variants.ts):
 * footprint, collision, visual bounds, sockets, interaction points. Hand-written gameplay fields
 * (placement rule, layer, overlap class) are not here.
 */
import type { Derived, Recipe } from "@minik/geo";

export const IP_KINDS = new Set(["sit", "use", "sleep", "read", "eat", "play", "look", "stand"]);
const NORMAL: Record<string, [number, number, number]> = { "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0], "-y": [0, -1, 0], "+z": [0, 0, 1], "-z": [0, 0, -1] };
const SOCKET_TYPES = new Set(["flat", "edge", "post", "hole", "hinge", "rail", "hang"]);

export const aabb = (b: { min: readonly number[]; max: readonly number[] }) => ({
  min: [b.min[0]!, b.min[1]!, b.min[2]!],
  size: [Math.max(1, b.max[0]! - b.min[0]!), Math.max(1, b.max[1]! - b.min[1]!), Math.max(1, b.max[2]! - b.min[2]!)],
});

/** Points from the recipe's interaction markers (docs/16 §3.10); sitting height comes from geometry. */
export function pointsFromMarks(marks: Derived["marks"]) {
  return marks
    .filter((k) => k.kind === "interaction")
    .slice(0, 8)
    .map((k) => {
      const raw = String(k.data?.["kind"] ?? "use");
      const kind = IP_KINDS.has(raw) ? raw : "use";
      const yaw = ((Math.round(Number(k.data?.["yaw"] ?? 0)) % 360) + 360) % 360;
      const who = kind === "sit" || kind === "play" ? ["player", "npc", "pet"] : ["player", "npc"];
      return { id: k.id, kind, pos: [k.pos[0], k.pos[1], k.pos[2]], yaw, animKey: `anim.${kind}`, for: who };
    });
}

export function maskRows(fp: Derived["footprint"]): string[] {
  const rows: string[] = [];
  for (let z = 0; z < fp.d; z++) rows.push(fp.mask.slice(z * fp.w, z * fp.w + fp.w).map((v) => (v ? "1" : "0")).join(""));
  return rows;
}

/** Fields derived from geometry; placement / layer / rotation / overlap class belong to the caller. */
export function derivedSpatial(recipe: Recipe, meta: Derived) {
  const fp = meta.footprint;
  const origin = (fp as unknown as { origin?: readonly [number, number] }).origin;
  return {
    footprint: { w: fp.w, d: fp.d, ...(fp.full ? {} : { mask: maskRows(fp) }), ...(origin ? { origin: [origin[0], origin[1]] } : {}) },
    collision: meta.collision.slice(0, 4).map(aabb),
    visualBounds: aabb(meta.visualBounds),
    height: Math.max(1, meta.height),
    sockets: meta.sockets
      .slice(0, 24)
      .map((s) => ({ id: s.id, type: SOCKET_TYPES.has(s.type) ? s.type : "flat", pos: [s.pos[0], s.pos[1], s.pos[2]], normal: NORMAL[s.normal] ?? [0, 1, 0] })),
    // Detail Points (plan §4.8): by size class; a rough measure proportional to render cost.
    cost: recipe.sizeClass === "small" ? 1 : recipe.sizeClass === "medium" ? 2 : recipe.sizeClass === "large" ? 4 : 12,
  };
}

/** docs/24 §3.1: 1 cell small, 2-4 medium, 5+ large; CP 15 / 20 / 30. */
export const SIZE_BY_CELLS = (cells: number) => (cells <= 1 ? (["small", 15] as const) : cells <= 4 ? (["medium", 20] as const) : (["large", 30] as const));
export const cellsOf = (fp: Derived["footprint"]): number => (fp.full ? fp.w * fp.d : fp.mask.filter(Boolean).length);
