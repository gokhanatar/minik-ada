import type { AxisDir } from "./derive";
import type { Vec3 } from "./math";
import { addMark, bounds, type Mesh } from "./mesh";
import { BEVEL_FAMILY, BEVEL_MIN, U_PER_M } from "./quality";

/**
 * Yapı parçası yardımcıları (docs/14 §3.6, §3.22; docs/15 §3.7). Parçalar 1 hücre = 1 m = 16 U
 * ızgarasına oturur; ölçüler reçete parametresinde U cinsinden tamsayıdır.
 */

/** Şekil tutamacı türleri (docs/47 `Handle.kind`). */
export type HandleKind = "length" | "width" | "height" | "bend" | "taper" | "round" | "pitch" | "span" | "steps";
export const HANDLE_KINDS: readonly HandleKind[] = ["length", "width", "height", "bend", "taper", "round", "pitch", "span", "steps"];

/** Parça soket tipleri: docs/15 §3.7.2 (uyum tablosu `content/rules/socket-compat.json`) + menteşe. */
export const PART_SOCKET_TYPES = ["flat", "edge", "peg", "hole", "rail", "frame", "insert", "ridge", "eave", "hang", "hook", "axle", "hub", "magic", "hinge"] as const;
export type PartSocketType = (typeof PART_SOCKET_TYPES)[number];

/** U -> m. */
export const um = (u: number): number => u / U_PER_M;

/** FREE ölçek: çeyrek adım q = 1..12 (0.25..3.0), eksen başına (docs/15 §3.12). Ölçek reçete parametresidir; pah gerilmez. */
export const FREE_Q = { min: 1, max: 12, step: 1, default: 4 } as const;
/** LIMITED ölçek: tekdüze q = 3..6 (0.75..1.5). */
export const LIMITED_Q = { min: 3, max: 6, step: 1, default: 4 } as const;

/**
 * Köşe yuvarlaklığı kademesi (docs/14 R, docs/35 §3.6): 0..3 = P1..P4, 4 = tam yuvarlak.
 * Kısa kenarın yarısını aşan değer `roundedBox` içinde kıstırılır. "Tam yuvarlak" yarı kenardan
 * 1 cm kısa tutulur: düz yüz yaması kalır, LOD1 kaba vekilden (12 üçgen) aşağı düşmez.
 */
export function roundRadius(step: number, shortEdge: number): number {
  const s = Math.max(0, Math.min(4, Math.round(step)));
  if (s === 4) return Math.max(BEVEL_MIN, shortEdge / 2 - 0.01);
  return BEVEL_FAMILY[s]!;
}

export interface PartSocket {
  readonly id: string;
  readonly type: PartSocketType;
  /** Reçetenin kurduğu mesh uzayında (m); pivot normalleştirmesi işaretlerle birlikte taşır. */
  readonly pos: Vec3;
  readonly normal: AxisDir;
}

/** Soketleri mesh işareti olarak ekler (dönüşümlerden sonra çağrılmalı; normal metni dönmez). */
export function withSockets(m: Mesh, list: readonly PartSocket[]): Mesh {
  let out = m;
  for (const s of list) out = addMark(out, { kind: "socket", id: s.id, pos: s.pos, data: { type: s.type, normal: s.normal } });
  return out;
}

const AXIS_OF: Readonly<Record<AxisDir, [0 | 1 | 2, 1 | -1]>> = {
  "+x": [0, 1],
  "-x": [0, -1],
  "+y": [1, 1],
  "-y": [1, -1],
  "+z": [2, 1],
  "-z": [2, -1],
};

/** Soket sınır kutusunun normal yönündeki yüzünde mi (tolerans yarım U)? */
export function socketOnHull(b: { min: Vec3; max: Vec3 }, s: { pos: Vec3; normal: AxisDir }, tol = 0.5 / U_PER_M): boolean {
  const [a, sg] = AXIS_OF[s.normal];
  const face = sg > 0 ? b.max[a] : b.min[a];
  if (Math.abs(s.pos[a] - face) > tol) return false;
  for (let k = 0; k < 3; k++) if (s.pos[k]! < b.min[k]! - tol || s.pos[k]! > b.max[k]! + tol) return false;
  return true;
}

/**
 * Sınır kutusu yüz merkezlerine soket (yuvarlak gövdeler için: çokgen yaklaşımı analitik uç
 * noktaya varmadığından konum ölçülen kutudan alınır). Yan yüzlerde yükseklik kutu ortası.
 */
export function faceCenterSockets(m: Mesh, spec: Partial<Record<AxisDir, PartSocketType>>, ids: Partial<Record<AxisDir, string>> = {}): PartSocket[] {
  const b = bounds(m);
  const c: Vec3 = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
  const name: Record<AxisDir, string> = { "+y": "top", "-y": "bottom", "+x": "e", "-x": "w", "+z": "s", "-z": "n" };
  const out: PartSocket[] = [];
  for (const [n, type] of Object.entries(spec) as [AxisDir, PartSocketType][]) {
    const [a, sg] = AXIS_OF[n];
    const pos: [number, number, number] = [c[0], c[1], c[2]];
    pos[a] = sg > 0 ? b.max[a] : b.min[a];
    out.push({ id: ids[n] ?? name[n], type, pos, normal: n });
  }
  return out;
}

/**
 * Sınır kutusu yüzeyinden çekilmiş soket işaretlerini atar (bükme gibi deformasyonlardan sonra).
 */
export function keepHullSockets(m: Mesh): Mesh {
  const b = bounds(m);
  return {
    ...m,
    marks: m.marks.filter((k) => k.kind !== "socket" || socketOnHull(b, { pos: k.pos, normal: k.data?.["normal"] as AxisDir })),
  };
}

/**
 * Yalnızca sınır kutusu yüzeyinde kalan soketleri ekler. Değişken şekilli parçalarda (bükülmüş
 * panel, kısmi yay) bir yüz kutu yüzeyinden çekilince ona bağlı soket de düşer.
 */
export function withHullSockets(m: Mesh, list: readonly PartSocket[]): Mesh {
  const b = bounds(m);
  return withSockets(
    m,
    list.filter((s) => socketOnHull(b, s)),
  );
}

/**
 * Bir boy boyunca hücre ortası konumları (m, merkezli). 1 hücreden kısa boyda yalnız merkez;
 * adet `maxN`'i aşarsa aralık büyür (en çok `maxN` nokta). Uzun yüzlerde ızgara soketleri için (docs/15 §3.7.1).
 */
export function cellCenters(lenM: number, maxN = 4): number[] {
  const cells = Math.floor(lenM + 1e-9);
  if (cells < 2) return [0];
  const step = cells > maxN ? Math.ceil(cells / maxN) : 1;
  const n = Math.floor((cells - 1) / step) + 1;
  const span = (n - 1) * step;
  return Array.from({ length: n }, (_, i) => -span / 2 + i * step);
}

/**
 * Kutu biçimli parçanın altı yüzüne hücre ızgarası soketleri (yüz başına en çok 4; 1 hücrelik
 * yüzde yalnız merkez). `types[yön] = null` o yüzü atlar. Taban y = 0, x/z merkezli.
 */
export function boxGridSockets(w: number, h: number, d: number, types: Partial<Record<AxisDir, PartSocketType | null>> = {}): PartSocket[] {
  const t = (k: AxisDir): PartSocketType | null => (types[k] === undefined ? "flat" : types[k]!);
  const out: PartSocket[] = [];
  const face = (n: AxisDir, id: string, pts: Vec3[]) => {
    const type = t(n);
    if (!type) return;
    pts.forEach((pos, i) => out.push({ id: i === 0 ? id : `${id}${i}`, type, pos, normal: n }));
  };
  const xs = cellCenters(w, 2), ys = cellCenters(h, 2).map((y) => y + h / 2), zs = cellCenters(d, 2);
  face("+y", "top", xs.flatMap((x) => zs.map((z): Vec3 => [x, h, z])));
  face("-y", "bottom", xs.flatMap((x) => zs.map((z): Vec3 => [x, 0, z])));
  face("+x", "e", ys.flatMap((y) => zs.map((z): Vec3 => [w / 2, y, z])));
  face("-x", "w", ys.flatMap((y) => zs.map((z): Vec3 => [-w / 2, y, z])));
  face("+z", "s", xs.flatMap((x) => ys.map((y): Vec3 => [x, y, d / 2])));
  face("-z", "n", xs.flatMap((x) => ys.map((y): Vec3 => [x, y, -d / 2])));
  return out;
}

/** Kutu biçimli parçanın altı yüz merkezine soket (w x h x d, taban y = 0, x/z merkezli). */
export function boxSockets(
  w: number,
  h: number,
  d: number,
  types: Partial<Record<AxisDir, PartSocketType | null>> = {},
  prefix = "",
): PartSocket[] {
  const t = (k: AxisDir): PartSocketType | null => (types[k] === undefined ? "flat" : types[k]!);
  const list: [AxisDir, string, Vec3][] = [
    ["+y", "top", [0, h, 0]],
    ["-y", "bottom", [0, 0, 0]],
    ["+x", "e", [w / 2, h / 2, 0]],
    ["-x", "w", [-w / 2, h / 2, 0]],
    ["+z", "s", [0, h / 2, d / 2]],
    ["-z", "n", [0, h / 2, -d / 2]],
  ];
  const out: PartSocket[] = [];
  for (const [n, id, pos] of list) {
    const type = t(n);
    if (type) out.push({ id: prefix + id, type, pos, normal: n });
  }
  return out;
}
