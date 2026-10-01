import type { IslandObjectTuple, SaveRoot, Spatial } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { boxesIntersect, cellOf, intersectionVolume, occupiesCells, parcelOfCell, worldShape, type Transform, type WorldShape } from "./geometry";

/**
 * Yerleştirme doğrulayıcı (docs/15 §3.4–3.6): saf fonksiyon. Kısa devre yok; her adım
 * nedenini ekler, `status` en ağır nedendir. Reddedilen aday hiçbir zaman duruma yazılmaz.
 */

export type PlacementStatus =
  | "VALID"
  | "WARNING"
  | "OVERLAPPING"
  | "UNSUPPORTED"
  | "FLOATING"
  | "BLOCKED"
  | "INTERSECTING"
  | "OCCUPIED"
  | "RESERVED"
  | "OUTSIDE_ISLAND";

/** Ağırdan hafife (docs/15 §3.4.1). */
const WEIGHT: Record<PlacementStatus, number> = {
  OUTSIDE_ISLAND: 9,
  RESERVED: 8,
  OCCUPIED: 7,
  INTERSECTING: 6,
  BLOCKED: 5,
  FLOATING: 4,
  UNSUPPORTED: 3,
  OVERLAPPING: 2,
  WARNING: 1,
  VALID: 0,
};

export const CONFIRMABLE: ReadonlySet<PlacementStatus> = new Set(["VALID", "WARNING", "OVERLAPPING"]);

export interface Reason {
  code: string;
  status: PlacementStatus;
  otherUid?: number;
  cells?: number[];
  ratio?: number;
}

export interface Fix {
  kind: "nudgeToValid" | "dropToGround" | "rotate90";
  transform: Transform;
}

export interface Candidate {
  ref: string;
  transform: Transform;
  /** Taşınan mevcut nesneler; kendileriyle çakışma sayılmaz. */
  movingUids?: readonly number[];
}

export interface ValidationResult {
  status: PlacementStatus;
  reasons: Reason[];
  fixes: Fix[];
}

type MatrixCell = "DENY" | "FREE" | "JOIN" | "LAYER" | number;
interface OverlapRule {
  matrix: Record<string, Record<string, MatrixCell>>;
}

/** Tanımın uzay bloğu: dekor/parça `spatial`, bina `levels[0].spatial`; yaratım (`-<id>`, ada `ref < 0`) bitmiş kaydın `space`i. */
export function spatialOf(content: ContentLookup, ref: string, level = 1, root?: SaveRoot): Spatial | undefined {
  if (/^-[1-9][0-9]*$/.test(ref)) return root?.creations.find((c) => c.id === -Number(ref))?.space;
  const def = content.get<{ spatial?: Spatial; levels?: { spatial: Spatial }[] }>(ref);
  if (!def) return undefined;
  return def.spatial ?? def.levels?.[level - 1]?.spatial;
}

export interface IslandIndex {
  shapes: Map<number, { tuple: IslandObjectTuple; sp: Spatial; shape: WorldShape; ref: string }>;
  byCell: Map<number, number[]>;
}

const indexCache = new WeakMap<readonly IslandObjectTuple[], IslandIndex>();

/** Türetilmiş indeks (kaydedilmez, docs/46 §3.6): hücre -> nesneler. Nesne dizisi kimliğiyle önbellekli. */
export function islandIndex(root: SaveRoot, content: ContentLookup, islandIx = 0): IslandIndex {
  const objects = root.islands[islandIx]!.objects;
  const cached = indexCache.get(objects);
  if (cached) return cached;
  const idx: IslandIndex = { shapes: new Map(), byCell: new Map() };
  for (const o of objects) {
    const ref = o[1] >= 0 ? root.idTable[o[1]] : String(o[1]);
    if (!ref) continue;
    const sp = spatialOf(content, ref, 1, root);
    if (!sp) continue;
    const shape = worldShape(sp, { pos: [o[2], o[3], o[4]], yaw: o[5], scale: [o[7], o[8], o[9]] });
    idx.shapes.set(o[0], { tuple: o, sp, shape, ref });
    for (const c of broadCells(shape)) {
      const list = idx.byCell.get(c);
      if (list) list.push(o[0]);
      else idx.byCell.set(c, [o[0]]);
    }
  }
  indexCache.set(objects, idx);
  return idx;
}

/** Kutuların AABB'sinin örttüğü hücreler (geniş faz anahtarları). */
function broadCells(s: WorldShape): number[] {
  const out: number[] = [...s.cells];
  if (Number.isFinite(s.minX)) {
    const x0 = Math.floor(s.minX / 32);
    const x1 = Math.floor(s.maxX / 32);
    const z0 = Math.floor(s.minZ / 32);
    const z1 = Math.floor(s.maxZ / 32);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push((x + 32768) * 65536 + (z + 32768));
  }
  return [...new Set(out)];
}

function numericOk(sp: Spatial, t: Transform): string | null {
  const ints = [...t.pos, t.yaw, ...t.scale].every(Number.isSafeInteger);
  if (!ints) return "not_integer";
  if (t.yaw < 0 || t.yaw > 359 || t.yaw % sp.rotation.step !== 0) return "bad_yaw";
  if (t.scale.some((q) => q < 1 || q > 12)) return "bad_scale";
  if (sp.scaleClass === "FIXED" && t.scale.some((q) => q !== 4)) return "scale_fixed";
  if (sp.scaleClass === "LIMITED" && (t.scale[0] !== t.scale[1] || t.scale[1] !== t.scale[2] || t.scale[0] < 3 || t.scale[0] > 6)) return "scale_limited";
  return null;
}

export interface ValidateOptions {
  islandIx?: number;
  /** Sürükleme sırasında pahalı adımlar (düzeltme üretimi) atlanır (docs/15 §3.4.3). */
  fast?: boolean;
}

export function validatePlacement(root: SaveRoot, content: ContentLookup, cand: Candidate, opts: ValidateOptions = {}): ValidationResult {
  const run = (t: Transform) => evaluate(root, content, { ...cand, transform: t }, opts);
  const res = run(cand.transform);
  if (!opts.fast && !CONFIRMABLE.has(res.status)) res.fixes = findFixes(cand.transform, res, run);
  return res;
}

function evaluate(root: SaveRoot, content: ContentLookup, cand: Candidate, opts: ValidateOptions): ValidationResult {
  const reasons: Reason[] = [];
  const sp = spatialOf(content, cand.ref, 1, root);
  if (!sp) return { status: "INTERSECTING", reasons: [{ code: "UNKNOWN_REF", status: "INTERSECTING" }], fixes: [] };
  const t = cand.transform;

  // 0) Sayısal denetim (UI'dan gelemez; içe aktarma/bozuk girdi).
  const bad = numericOk(sp, t);
  if (bad) return { status: "INTERSECTING", reasons: [{ code: `INVALID_INPUT:${bad}`, status: "INTERSECTING" }], fixes: [] };

  const islandIx = opts.islandIx ?? 0;
  const island = root.islands[islandIx]!;
  const shape = worldShape(sp, t);
  const moving = new Set(cand.movingUids ?? []);

  // 2) Sınır: ayak izi hücreleri açık parsellerde mi.
  const open = new Set(island.parcels.map((p) => `${p.px},${p.pz}`));
  const outside = shape.cells.filter((c) => {
    const [cx, cz] = cellOf(c);
    return !open.has(`${parcelOfCell(cx)},${parcelOfCell(cz)}`);
  });
  if (outside.length) reasons.push({ code: "OUT_OF_PARCEL", status: "OUTSIDE_ISLAND", cells: outside });

  // 3) Ayrılmış alan: Varış Noktası, kilometre taşı alanı, keşif işareti (veri Faz 7/9; kanca hazır).

  // 4) Yüzey uygunluğu: arazi düz seviye 0 (arazi sistemi docs/17 gelene kadar).
  if (!sp.selfSupported) {
    if (sp.placementRule === "ground" && t.pos[1] !== 0) {
      reasons.push({ code: t.pos[1] > 0 ? "NO_CONTACT" : "IN_TERRAIN", status: t.pos[1] > 0 ? "FLOATING" : "INTERSECTING" });
    } else if (sp.placementRule === "water") {
      reasons.push({ code: "WRONG_SURFACE", status: "FLOATING" });
    }
  }

  // 5–6) Hücre işgali + hacim çakışması.
  const idx = islandIndex(root, content, islandIx);
  const rule = content.rule<OverlapRule>("overlap-matrix");
  const neighbors = new Set<number>();
  for (const c of broadCells(shape)) for (const uid of idx.byCell.get(c) ?? []) if (!moving.has(uid)) neighbors.add(uid);
  const myOcc = occupiesCells(sp);
  const myCells = new Set(shape.cells);
  let totalRatio = 0;
  for (const uid of [...neighbors].sort((a, b) => a - b)) {
    const other = idx.shapes.get(uid)!;
    if (myOcc && occupiesCells(other.sp) && other.sp.layer === sp.layer) {
      const shared = other.shape.cells.filter((c) => myCells.has(c));
      if (shared.length) reasons.push({ code: "CELL_TAKEN", status: "OCCUPIED", otherUid: uid, cells: shared });
    }
    const cell: MatrixCell = rule?.matrix[sp.overlapClass]?.[other.sp.overlapClass] ?? "DENY";
    if (cell === "FREE" || cell === "LAYER") continue;
    let inter = 0;
    let hit = false;
    for (const a of shape.boxes) {
      for (const b of other.shape.boxes) {
        if (!boxesIntersect(a, b, 2)) continue;
        hit = true;
        inter += intersectionVolume(a, b);
      }
    }
    if (!hit) continue;
    const volA = shape.boxes.reduce((s, b) => s + b.vol, 0);
    const volB = other.shape.boxes.reduce((s, b) => s + b.vol, 0);
    const ratio = Math.floor((100 * inter) / Math.max(1, Math.min(volA, volB)));
    if (cell === "DENY" || cell === "JOIN") {
      reasons.push({ code: "HARD_OVERLAP", status: "INTERSECTING", otherUid: uid, ratio });
    } else if (ratio > cell) {
      reasons.push({ code: "OVER_LIMIT", status: "INTERSECTING", otherUid: uid, ratio });
    } else if (ratio > 0) {
      totalRatio += ratio;
      reasons.push({ code: "SOFT_OVERLAP", status: "OVERLAPPING", otherUid: uid, ratio });
    }
  }
  if (totalRatio > 80) reasons.push({ code: "OVER_LIMIT_TOTAL", status: "INTERSECTING", ratio: totalRatio });

  // 7) Erişim (bina kapısı / etkileşim noktası yaklaşması): binalar Faz 7'de; kanca hazır.

  // 9) Uyarılar: bütçe ve yerinde birebir kopya.
  const cost = sp.cost;
  if ((island.detail.used + cost) * 10 >= island.detail.cap * 9) reasons.push({ code: "BUDGET_90", status: "WARNING" });
  for (const uid of neighbors) {
    const o = idx.shapes.get(uid)!;
    const tu = o.tuple;
    if (o.ref === cand.ref && tu[2] === t.pos[0] && tu[3] === t.pos[1] && tu[4] === t.pos[2] && tu[5] === t.yaw) {
      reasons.push({ code: "DUPLICATE_IN_PLACE", status: "WARNING", otherUid: uid });
    }
  }

  let status: PlacementStatus = "VALID";
  for (const r of reasons) if (WEIGHT[r.status] > WEIGHT[status]) status = r.status;
  return { status, reasons, fixes: [] };
}

/** Tek dokunuş düzeltmeler (docs/15 §3.5): her biri kendi doğrulamasından geçmiş dönüşümdür. */
function findFixes(t: Transform, res: ValidationResult, run: (t: Transform) => ValidationResult): Fix[] {
  const fixes: Fix[] = [];
  const has = (...codes: PlacementStatus[]) => res.reasons.some((r) => codes.includes(r.status));
  if (has("FLOATING", "UNSUPPORTED") || res.reasons.some((r) => r.code === "IN_TERRAIN")) {
    const down: Transform = { ...t, pos: [t.pos[0], 0, t.pos[2]] };
    if (CONFIRMABLE.has(run(down).status)) fixes.push({ kind: "dropToGround", transform: down });
  }
  if (has("INTERSECTING", "OCCUPIED", "RESERVED", "BLOCKED", "OUTSIDE_ISLAND")) {
    // Spiral: yarım hücre (8 U) adım, yarıçap <= 3 hücre, <= 120 aday.
    let tried = 0;
    outer: for (let ring = 1; ring <= 6; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dz = -ring; dz <= ring; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          if (++tried > 120) break outer;
          const n: Transform = { ...t, pos: [t.pos[0] + dx * 8, t.pos[1], t.pos[2] + dz * 8] };
          if (CONFIRMABLE.has(run(n).status)) {
            fixes.push({ kind: "nudgeToValid", transform: n });
            break outer;
          }
        }
      }
    }
  }
  if (has("OCCUPIED", "BLOCKED", "INTERSECTING")) {
    for (const add of [90, 180, 270]) {
      const r: Transform = { ...t, yaw: (t.yaw + add) % 360 };
      if (CONFIRMABLE.has(run(r).status)) {
        fixes.push({ kind: "rotate90", transform: r });
        break;
      }
    }
  }
  return fixes.slice(0, 3);
}
