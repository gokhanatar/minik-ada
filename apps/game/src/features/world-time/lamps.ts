import type { SaveRoot } from "@minik/schema";

export interface DefLite {
  tags?: string[];
  spatial?: { height?: number; light?: unknown };
}

export interface LampSpot {
  x: number;
  y: number;
  z: number;
  ground: number;
}

/** Işık veren nesneler (gece fenerleri): `light` etiketi ya da `spatial.light`. Konum U -> m (16 U = 1 m). */
export function lampPoints(root: SaveRoot, get: (id: string) => DefLite | undefined): LampSpot[] {
  const out: LampSpot[] = [];
  for (const o of root.islands[0]?.objects ?? []) {
    const id = root.idTable[o[1]];
    const def = id ? get(id) : undefined;
    if (!def || !(def.tags?.includes("light") || def.spatial?.light)) continue;
    const h = (def.spatial?.height ?? 8) / 16;
    out.push({ x: o[2] / 16, y: o[3] / 16 + Math.max(0.3, h * 0.85), z: o[4] / 16, ground: o[3] / 16 });
  }
  return out;
}
