import { STROKE_MAX, TERRAIN_UNLOCK, type Command } from "@minik/core";

/**
 * Arazi fırçası (docs/17 §3.6): saf yardımcılar. Fırça boyutu 1, 3x3, 5x5 (köşeleri
 * yuvarlatılmış); darbe hücreleri tekilleşir ve en çok 256 hücreyle sınırlıdır. Darbe bitince
 * araç türüne göre TEK `terrain.*` komutu üretilir (tek geri al adımı).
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

/** Araç kapıları (AS): boya 9, yükseklik 14, su 16 (core `TERRAIN_UNLOCK` ile aynı). */
export function toolNeed(t: ToolId): number {
  if (t === "paint" || t === "path" || t === "erase") return TERRAIN_UNLOCK.paint;
  if (t === "water" || t === "land") return TERRAIN_UNLOCK.water;
  return TERRAIN_UNLOCK.height;
}

/** Su fırçası en çok 3x3; düzle en az 3x3 (docs/17 §3.6 tablosu). */
export function sizesFor(t: ToolId): readonly number[] {
  if (t === "water" || t === "land") return [1, 3];
  if (t === "flatten") return [3, 5];
  return SIZES;
}

export function clampSize(t: ToolId, size: number): number {
  const s = sizesFor(t);
  return s.includes(size) ? size : s.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a));
}

/** Merkez hücre etrafındaki fırça hücreleri; 5x5'te dört köşe çıkar. */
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

/** İki merkez arasını hücre hücre doldurur (hızlı sürüklemede boşluk kalmasın). */
export function lineCells(ax: number, az: number, bx: number, bz: number): Array<[number, number]> {
  const n = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = n === 0 ? 0 : i / n;
    out.push([Math.round(ax + (bx - ax) * k), Math.round(az + (bz - az) * k)]);
  }
  return out;
}

/** Darbe: tekil hücreler, sınır aşılınca `full`. */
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
 * Darbenin komutu. `firstLevel`: düzle aracı darbenin ilk hücresinin seviyesine eşitler.
 * Hücre yoksa null.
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

/** Atlanan hücre listelerinden baskın neden (en çok hücre). */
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

/** Reddin nedeni: `TERRAIN_NO_CHANGE` ise atlanan kodlardan ilki, değilse kodun kendisi. */
export function rejectSkip(code: string, reasons: readonly string[]): string {
  if (code === "TERRAIN_NO_CHANGE") return reasons[0] ?? "TERRAIN_RANGE";
  return code;
}

/** Ekran ışınını araziyle kesiştirir (adımlı yürüyüş; `height` hücre üst yüzeyi, m). */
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
