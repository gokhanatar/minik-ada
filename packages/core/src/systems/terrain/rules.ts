import type { SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { LEVEL_MAX, LEVEL_WATER, paintBase, paintByte, paintOver, RAMP_STEP, rampValid } from "../../shared/terrain";
import { TerrainEdit } from "./encode";
import { cellKey, occupancy, type Occupant } from "./occupancy";

/**
 * Arazi darbe doğrulayıcı (docs/17 §3.9): geçersiz hücreler darbeden çıkarılır, kalanlar
 * uygulanır; hiç değişen hücre yoksa komut oluşmaz. Kodlar docs/17 T1..T11.
 */

export type TerrainCode =
  | "TERRAIN_OUTSIDE"
  | "TERRAIN_UNDER_BUILDING"
  | "TERRAIN_SPLITS_OBJECT"
  | "TERRAIN_WATER_UNDER_OBJECT"
  | "TERRAIN_RANGE"
  | "TERRAIN_SLOPE"
  | "RAMP_INVALID"
  | "PAINT_OVER_WATER";

export interface Skipped {
  code: TerrainCode;
  cells: Array<[number, number]>;
}

export interface Plan {
  edit: TerrainEdit;
  changed: number;
  skipped: Skipped[];
  /** Darbe yüzünden geçersizleşip aynı komutta kaldırılan rampalar: [cx, cz, yön]. */
  removedRamps: Array<[number, number, number]>;
}

type Cell = readonly [number, number];

function dedupe(cells: readonly Cell[]): Array<[number, number]> {
  const seen = new Set<number>();
  const out: Array<[number, number]> = [];
  for (const [x, z] of cells) {
    const k = cellKey(x, z);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push([x, z]);
  }
  return out;
}

class SkipLog {
  private readonly m = new Map<TerrainCode, Array<[number, number]>>();
  add(code: TerrainCode, x: number, z: number): void {
    const l = this.m.get(code);
    if (l) l.push([x, z]);
    else this.m.set(code, [[x, z]]);
  }
  list(): Skipped[] {
    return [...this.m.entries()].map(([code, cells]) => ({ code, cells }));
  }
}

/** Değişen hücrelerin çevresindeki rampaları yeniden doğrular; geçersizleri kaldırır. */
function sweepRamps(edit: TerrainEdit, touched: Array<[number, number]>, removed: Array<[number, number, number]>): void {
  const check = new Map<number, [number, number]>();
  for (const [x, z] of touched) {
    for (const [dx, dz] of RAMP_STEP) check.set(cellKey(x + dx, z + dz), [x + dx, z + dz]);
  }
  for (const [x, z] of check.values()) {
    const r = edit.ramp(x, z);
    if (r && !rampValid(edit, x, z, r)) {
      edit.setRamp(x, z, 0);
      removed.push([x, z, r]);
    }
  }
}

/**
 * Seviye darbesi. `targetOf` hücrenin yeni seviyesini veya aralık hatasını döndürür.
 * Nesne ayak izi altındaki hücrenin seviyesi değişmez (docs/17 T2/T3/T4).
 */
export function planLevels(
  root: SaveRoot,
  content: ContentLookup,
  islandIx: number,
  cells: readonly Cell[],
  targetOf: (cur: number) => number | "range",
): Plan {
  const island = root.islands[islandIx]!;
  const edit = new TerrainEdit(island);
  const occ = occupancy(root, content, islandIx);
  const skip = new SkipLog();
  const touched: Array<[number, number]> = [];
  const removedRamps: Array<[number, number, number]> = [];
  for (const [x, z] of dedupe(cells)) {
    if (!edit.open(x, z)) {
      skip.add("TERRAIN_OUTSIDE", x, z);
      continue;
    }
    const cur = edit.level(x, z);
    const next = targetOf(cur);
    if (next === "range" || next < LEVEL_WATER || next > LEVEL_MAX) {
      skip.add("TERRAIN_RANGE", x, z);
      continue;
    }
    if (next === cur) continue;
    const on: Occupant[] = occ.get(cellKey(x, z)) ?? [];
    if (on.length) {
      skip.add(next === LEVEL_WATER ? "TERRAIN_WATER_UNDER_OBJECT" : on.some((o) => o.building) ? "TERRAIN_UNDER_BUILDING" : "TERRAIN_SPLITS_OBJECT", x, z);
      continue;
    }
    edit.setLevel(x, z, next);
    const r = edit.ramp(x, z);
    if (r) {
      edit.setRamp(x, z, 0);
      removedRamps.push([x, z, r]);
    }
    // Suya çevrilen hücrede üst boya silinir (docs/17 §3.9); undo chunk'la geri gelir.
    if (next === LEVEL_WATER) edit.setPaint(x, z, paintBase(edit.paint(x, z)));
    touched.push([x, z]);
  }
  sweepRamps(edit, touched, removedRamps);
  return { edit, changed: touched.length, skipped: skip.list(), removedRamps };
}

/** Boya darbesi: taban veya üst katman. Üst katman 0 = silgi. */
export function planPaint(root: SaveRoot, islandIx: number, cells: readonly Cell[], layer: "base" | "over", value: number): Plan {
  const edit = new TerrainEdit(root.islands[islandIx]!);
  const skip = new SkipLog();
  let changed = 0;
  for (const [x, z] of dedupe(cells)) {
    if (!edit.open(x, z)) {
      skip.add("TERRAIN_OUTSIDE", x, z);
      continue;
    }
    const cur = edit.paint(x, z);
    if (layer === "over" && value > 0 && edit.level(x, z) === LEVEL_WATER) {
      skip.add("PAINT_OVER_WATER", x, z);
      continue;
    }
    const next = layer === "base" ? paintByte(value, paintOver(cur)) : paintByte(paintBase(cur), value);
    if (next === cur) continue;
    edit.setPaint(x, z, next);
    changed++;
  }
  return { edit, changed, skipped: skip.list(), removedRamps: [] };
}

/** Tek hücre rampa koy/kaldır (docs/17 §3.3). Geçersizse `skipped` dolu, `changed` 0. */
export function planRamp(root: SaveRoot, content: ContentLookup, islandIx: number, cell: Cell, dir: number): Plan {
  const edit = new TerrainEdit(root.islands[islandIx]!);
  const skip = new SkipLog();
  const removedRamps: Array<[number, number, number]> = [];
  const [x, z] = cell;
  const out = (code: TerrainCode): Plan => {
    skip.add(code, x, z);
    return { edit, changed: 0, skipped: skip.list(), removedRamps };
  };
  if (!edit.open(x, z)) return out("TERRAIN_OUTSIDE");
  const cur = edit.ramp(x, z);
  if (cur === dir) return { edit, changed: 0, skipped: [], removedRamps };
  if (dir > 0) {
    // Eğimde yalnızca katman 0 (yol kaplaması) durabilir (docs/17 T10).
    const on = occupancy(root, content, islandIx).get(cellKey(x, z)) ?? [];
    if (on.some((o) => o.layer > 0)) return out("TERRAIN_SLOPE");
    if (!rampValid(edit, x, z, dir)) return out("RAMP_INVALID");
  }
  edit.setRamp(x, z, dir);
  sweepRamps(edit, [[x, z]], removedRamps);
  return { edit, changed: 1, skipped: [], removedRamps };
}
