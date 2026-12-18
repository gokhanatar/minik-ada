import { STROKE_MAX, TERRAIN_UNLOCK, type Command } from "@minik/core";

/**
 * Terrain brush (docs/17 §3.6): pure helpers. Brush sizes 1, 3x3, 5x5 (with rounded
 * corners); stroke cells are deduplicated and capped at 256 cells. When the stroke ends,
 * a SINGLE `terrain.*` command is produced per tool kind (a single undo step).
 */

export type ToolId = "paint" | "path" | "erase" | "raise" | "lower" | "flatten" | "water" | "land";

export const TOOLS: readonly ToolId[] = ["paint", "path", "erase", "raise", "lower", "flatten", "water", "land"];
export const SIZES: readonly number[] = [1, 3, 5];

export const TOOL_ICON: Readonly<Record<ToolId, string>> = {
  paint: "icon.terrain.paint",
  path: "icon.terrain.path",
  erase: "icon.terrain.erase",
  raise: "icon.edit.height_up",
  lower: "icon.edit.height_down",
  flatten: "icon.terrain.flatten",
  water: "icon.terrain.water",
  land: "icon.terrain.land",
};

/** Tool gates (AS): paint 9, height 14, water 16 (same as core `TERRAIN_UNLOCK`). */
export function toolNeed(t: ToolId): number {
  if (t === "paint" || t === "path" || t === "erase") return TERRAIN_UNLOCK.paint;
  if (t === "water" || t === "land") return TERRAIN_UNLOCK.water;
  return TERRAIN_UNLOCK.height;
}

/** Water brush at most 3x3; flatten at least 3x3 (docs/17 §3.6 table). */
export function sizesFor(t: ToolId): readonly number[] {
  if (t === "water" || t === "land") return [1, 3];
  if (t === "flatten") return [3, 5];
  return SIZES;
}

export function clampSize(t: ToolId, size: number): number {
  const s = sizesFor(t);
  return s.includes(size) ? size : s.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a));
}

/** Brush cells around the center cell; at 5x5 the four corners are dropped. */
export function brushCells(cx: number, cz: number, size: number): Array<[number, number]> {
  const r = Math.floor(size / 2);
  const out: Array<[number, number]> = [];
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      if (r >= 2 && Math.abs(dx) === r && Math.abs(dz) === r) continue;
      out.push([cx + dx, cz + dz]);
    }
  }
  return out;
}

/** Fills in cell by cell between two centers (so fast drags leave no gaps). */
export function lineCells(ax: number, az: number, bx: number, bz: number): Array<[number, number]> {
  const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = n === 0 ? 0 : i / n;
    out.push([Math.round(ax + (bx - ax) * k), Math.round(az + (bz - az) * k)]);
  }
  return out;
}

/** Stroke: unique cells, `full` once the limit is exceeded. */
export class Stroke {
  private readonly map = new Map<string, [number, number]>();
  full = false;
  last: [number, number] | null = null;

  add(cells: Iterable<readonly [number, number]>): boolean {
    let grew = false;
    for (const [x, z] of cells) {
      const k = `${x},${z}`;
      if (this.map.has(k)) continue;
      if (this.map.size >= STROKE_MAX) {
        this.full = true;
        break;
      }
      this.map.set(k, [x, z]);
      grew = true;
    }
    return grew;
  }

  get cells(): Array<[number, number]> {
    return [...this.map.values()];
  }

  get size(): number {
    return this.map.size;
  }

  has(x: number, z: number): boolean {
    return this.map.has(`${x},${z}`);
  }
}

/**
 * The stroke's command. `firstLevel`: the flatten tool levels to the height of the stroke's first cell.
 * null if there are no cells.
 */
export function strokeCommand(tool: ToolId, cells: Array<[number, number]>, opts: { paint: number; firstLevel: number; island?: number }): Command | null {
  if (cells.length === 0) return null;
  const island = opts.island ?? 0;
  const c = cells.slice(0, STROKE_MAX);
  switch (tool) {
    case "paint":
      return { type: "terrain.paint", payload: { island, cells: c, layer: "base", paint: opts.paint } };
    case "path":
      return { type: "terrain.paint", payload: { island, cells: c, layer: "over", paint: 1 } };
    case "erase":
      return { type: "terrain.paint", payload: { island, cells: c, layer: "over", paint: 0 } };
    case "raise":
      return { type: "terrain.setLevel", payload: { island, cells: c, delta: 1 } };
    case "lower":
      return { type: "terrain.setLevel", payload: { island, cells: c, delta: -1 } };
    case "flatten":
      return { type: "terrain.flatten", payload: { island, cells: c, level: Math.max(0, opts.firstLevel) } };
    case "water":
      return { type: "terrain.setLevel", payload: { island, cells: c, level: -1 } };
    case "land":
      return { type: "terrain.setLevel", payload: { island, cells: c, level: 0 } };
  }
}

/** Dominant reason among the skipped cell lists (most cells). */
export function dominantSkip(skipped: unknown): string | null {
  if (!Array.isArray(skipped)) return null;
  let best: string | null = null;
  let n = -1;
  for (const s of skipped) {
    const code = (s as { code?: unknown })?.code;
    const cells = (s as { cells?: unknown })?.cells;
    const k = Array.isArray(cells) ? cells.length : 0;
    if (typeof code === "string" && k > n) {
      best = code;
      n = k;
    }
  }
  return best;
}

/** Rejection reason: if `TERRAIN_NO_CHANGE`, the first of the skipped codes, otherwise the code itself. */
export function rejectSkip(code: string, reasons: readonly string[]): string {
  if (code === "TERRAIN_NO_CHANGE") return reasons[0] ?? "TERRAIN_RANGE";
  return code;
}

/** Intersects the screen ray with the terrain (stepped march; `height` is the cell top surface, m). */
export function rayGround(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, height: (x: number, z: number) => number, maxY = 3, minY = -0.6): { x: number; z: number } | null {
  if (d.y > -1e-4) return null;
  let t = Math.max(0, (maxY - o.y) / d.y);
  const tEnd = (minY - o.y) / d.y;
  const step = 0.08 / Math.max(0.2, -d.y);
  for (; t <= tEnd; t += step) {
    const x = o.x + d.x * t;
    const y = o.y + d.y * t;
    const z = o.z + d.z * t;
    if (y <= height(x, z)) return { x, z };
  }
  return { x: o.x + d.x * tEnd, z: o.z + d.z * tEnd };
}
