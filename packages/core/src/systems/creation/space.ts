import type { Creation, PartPattern, SaveRoot, Spatial } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { encodePayload } from "../../save/codec";
import { sha256, toHex } from "../../save/hash";
import { rotY } from "../../shared/fixed";
import { creationIndex, defOfRef, FLAG, type V3 } from "./defs";
import { graphFor, movingCount, xfOf } from "./model";
import { flatMotion, type FlatMotion } from "./motion";

/**
 * Pişirme girdisi ve ada uzay tanımı (docs/14 §3.17.2 adım 12, docs/15 §3.1, §3.6 son not).
 * Ayak izi parça kutularının birleşimidir (hücreye yukarı yuvarlanır); çarpışma, kutuların
 * açgözlü birleştirilmesiyle <= 4 AABB'lik tutucu üst kümedir. Pivot taban-merkezdir.
 */

type Box6 = [number, number, number, number, number, number];

const vol = (b: Box6) => (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
const union = (a: Box6, b: Box6): Box6 => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[3], b[3]), Math.max(a[4], b[4]), Math.max(a[5], b[5])];
const contains = (a: Box6, b: Box6) => a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2] && a[3] >= b[3] && a[4] >= b[4] && a[5] >= b[5];

/** Kutuları en çok `max` kutuya indirir: her adımda hacim artışı en küçük çift birleşir (belirleyici). */
export function mergeBoxes(input: readonly Box6[], max = 4): Box6[] {
  const list: Box6[] = [];
  for (let i = 0; i < input.length; i++) {
    const b = input[i]!;
    // Başka bir kutunun içinde kalan kutu (eşitse yalnızca ilki tutulur) atılır.
    const inside = input.some((o, j) => j !== i && contains(o, b) && (!contains(b, o) || j < i));
    if (!inside) list.push(b);
  }
  const n = list.length;
  if (n <= max) return list;
  const alive = list.map(() => true);
  const cost = (i: number, j: number) => vol(union(list[i]!, list[j]!)) - vol(list[i]!) - vol(list[j]!);
  const best: Array<{ c: number; j: number }> = list.map(() => ({ c: Infinity, j: -1 }));
  const recompute = (i: number) => {
    let bc = Infinity;
    let bj = -1;
    for (let j = i + 1; j < n; j++) {
      if (!alive[j]) continue;
      const c = cost(i, j);
      if (c < bc) {
        bc = c;
        bj = j;
      }
    }
    best[i] = { c: bc, j: bj };
  };
  for (let i = 0; i < n; i++) recompute(i);
  let count = n;
  while (count > max) {
    let bi = -1;
    for (let i = 0; i < n; i++) if (alive[i] && best[i]!.j >= 0 && (bi < 0 || best[i]!.c < best[bi]!.c)) bi = i;
    const j = best[bi]!.j;
    list[bi] = union(list[bi]!, list[j]!);
    alive[j] = false;
    count--;
    recompute(bi);
    for (let k = 0; k < n; k++) {
      if (!alive[k] || k === bi) continue;
      if (best[k]!.j === j || best[k]!.j === bi) recompute(k);
      else if (k < bi) {
        const c = cost(k, bi);
        if (c < best[k]!.c || (c === best[k]!.c && bi < best[k]!.j)) best[k] = { c, j: bi };
      }
    }
  }
  return list.filter((_, i) => alive[i]);
}

export interface CreationSpace {
  /** Editör koordinatında pivot (taban-merkez); adadaki nesne konumu bu noktadır. */
  pivot: V3;
  spatial: Spatial;
}

/** Yaratımın ada uzay tanımı. Parça yoksa null. */
export function creationSpace(root: SaveRoot, content: ContentLookup, c: Creation): CreationSpace | null {
  const byId = creationIndex(root);
  const graph = graphFor(root, content, c, byId);
  const boxes: Box6[] = [];
  let grounded = false;
  let self = false;
  for (const g of graph.geoms.values()) {
    grounded ||= g.grounded;
    self ||= g.self;
    for (const b of g.boxes) boxes.push([Math.floor(b.minX / 2), b.y0, Math.floor(b.minZ / 2), Math.ceil(b.maxX / 2), b.y1, Math.ceil(b.maxZ / 2)]);
  }
  if (boxes.length === 0) return null;
  let all = boxes[0]!;
  for (const b of boxes) all = union(all, b);
  const px = Math.floor((all[0] + all[3]) / 2);
  const pz = Math.floor((all[2] + all[5]) / 2);
  const w = Math.min(16, Math.max(1, Math.ceil((all[3] - all[0]) / 16)));
  const d = Math.min(16, Math.max(1, Math.ceil((all[5] - all[2]) / 16)));
  const aabb = (b: Box6) => ({ min: [b[0] - px, b[1], b[2] - pz] as V3, size: [Math.max(1, b[3] - b[0]), Math.max(1, b[4] - b[1]), Math.max(1, b[5] - b[2])] as V3 });
  const selfSupported = !grounded && self;

  let tris = 0;
  let moduleCost = 0;
  const mods = new Set<number>();
  for (const t of c.parts) {
    const def = defOfRef(root, content, t[1], t[14], byId);
    if (!def) continue;
    if (def.module !== undefined) {
      mods.add(def.module);
      moduleCost += def.moduleCost ?? 1;
    } else tris += def.tris;
  }
  const moving = movingCount(c, byId);
  // Detay Puanı (docs/14 §3.15): ceil(üçgen/400) + 2 x çizim çağrısı + 3 x hareket düğümü.
  const cost = Math.max(1, Math.min(200, Math.ceil(tris / 400) + 2 * (1 + mods.size) + 3 * moving + moduleCost));

  const spatial: Spatial = {
    footprint: { w, d, origin: [all[0] - px, all[2] - pz] },
    collision: mergeBoxes(boxes, 4).map(aabb),
    visualBounds: aabb(all),
    height: Math.max(1, all[4]),
    placementRule: selfSupported ? "free" : "ground",
    layer: 2,
    rotation: { step: 1, axes: "yaw" },
    scaleClass: "FIXED",
    // docs/15 §3.6: ayak izi >= 2x2 hücre (veya oturma noktası, 1.1) solid; değilse deco.
    overlapClass: w >= 2 && d >= 2 ? "solid" : "deco",
    ...(selfSupported ? { selfSupported: true } : {}),
    cost,
  };
  return { pivot: [px, 0, pz], spatial };
}

export interface FlatPart {
  recipeId: string;
  params: Record<string, number>;
  /** Yaratım pivotuna göre (U; döndürülmüş modül içi konumlar Q14 ile yuvarlanır). */
  transform: { pos: V3; yaw: number; tilt: number; scale: V3 };
  colors: number[];
  moving: boolean;
  placeholder: boolean;
  /** Üst yaratımdan yaprağa pid yolu (modül içi parçalar için birden çok). */
  path: number[];
  /** Canlandır davranışları (çözülmüş; yalnızca hareketli parçada). */
  motion?: FlatMotion[];
  /** Baskı: çizimin kayıt metni (pişirme çalışanı kök görmez, veriyi taşır). */
  drawing?: string;
  /** Parametrik desen (parça yerel uzayında). */
  pattern?: PartPattern;
}

export interface FlatCreation {
  pivot: V3;
  parts: FlatPart[];
}

interface Frame {
  pos: V3;
  yaw: number;
}

/** Pişirme girdisi: modüller açılmış düz parça listesi (render/geo birleştirmesi). */
export function flattenCreation(root: SaveRoot, content: ContentLookup, c: Creation): FlatCreation {
  const byId = creationIndex(root);
  const pivot = creationSpace(root, content, c)?.pivot ?? [0, 0, 0];
  const parts: FlatPart[] = [];
  const walk = (cr: Creation, origin: V3, frame: Frame, path: number[], depth: number) => {
    if (depth > 4) return;
    for (const t of cr.parts) {
      const lx = t[2] - origin[0];
      const lz = t[4] - origin[2];
      const [rx, rz] = rotY(lx, lz, frame.yaw);
      const pos: V3 = [frame.pos[0] + rx, frame.pos[1] + t[3] - origin[1], frame.pos[2] + rz];
      const yaw = (frame.yaw + t[5]) % 360;
      if (t[1] < 0) {
        const m = byId.get(-t[1]);
        const mp = m ? creationSpace(root, content, m)?.pivot : undefined;
        if (m && mp) walk(m, mp, { pos, yaw }, [...path, t[0]], depth + 1);
        continue;
      }
      const def = defOfRef(root, content, t[1], t[14], byId);
      if (!def) continue;
      const handles = cr.partExtra[String(t[0])]?.handles ?? {};
      const params: Record<string, number> = { ...def.geoParams };
      for (const h of def.handles) params[h.id] = handles[h.id] ?? h.default;
      const sorted: Record<string, number> = {};
      for (const k of Object.keys(params).sort()) sorted[k] = params[k]!;
      const xf = xfOf(t);
      const ex = cr.partExtra[String(t[0])];
      const motion = (ex?.behaviors ?? []).flatMap((b) => {
        const m = flatMotion(root.idTable[b.defIx] ?? "", b.trigger, b.params);
        return m ? [m] : [];
      });
      const drawing = ex?.drawingId !== undefined ? root.drawings.find((d) => d.id === ex.drawingId)?.data : undefined;
      parts.push({
        recipeId: def.recipeId,
        params: sorted,
        transform: { pos, yaw, tilt: xf.tilt, scale: xf.scale },
        colors: [t[10], t[11], t[12]].slice(0, Math.max(1, def.colorChannels)),
        moving: (t[14] & FLAG.moving) !== 0,
        placeholder: def.placeholder,
        path: [...path, t[0]],
        ...(motion.length > 0 ? { motion } : {}),
        ...(drawing !== undefined ? { drawing } : {}),
        ...(ex?.pattern ? { pattern: ex.pattern } : {}),
      });
    }
  };
  walk(c, pivot, { pos: [0, 0, 0], yaw: 0 }, [], 0);
  return { pivot, parts };
}

/** Pişirme önbellek anahtarı: kanonik kaynak + kullanılan tanım sürümleri (docs/14 §3.17.2 adım 1). */
export function bakedHashOf(root: SaveRoot, content: ContentLookup, c: Creation): string {
  const byId = creationIndex(root);
  const parts = c.parts.map((t) => {
    if (t[1] < 0) return [`-${byId.get(-t[1])?.rev ?? 0}`, ...t.slice(2)];
    const def = defOfRef(root, content, t[1], t[14], byId);
    return [`${root.idTable[t[1]] ?? "?"}@${def?.ver ?? 0}`, ...t.slice(2)];
  });
  // Baskı verisi karmaya girer: aynı çizim kimliği başka pikselle gelirse pişirme yenilenir.
  const draws = Object.values(c.partExtra).flatMap((e) => (e.drawingId === undefined ? [] : [[e.drawingId, root.drawings.find((d) => d.id === e.drawingId)?.data ?? ""]]));
  return "b1:" + toHex(sha256(encodePayload(draws.length > 0 ? [parts, c.partExtra, c.edges, draws] : [parts, c.partExtra, c.edges]))).slice(0, 32);
}
