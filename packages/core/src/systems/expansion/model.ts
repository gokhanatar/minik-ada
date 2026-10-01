import type { SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";
import { hash32 } from "../../shared/rng";

/**
 * Genişleme modeli (docs/09): kural dosyası `content/rules/parcels.json` okuyucuları ve saf seçiciler.
 * Maliyetler tablodan okunur (derleyici formülle karşılaştırır); çekirdekte kayan nokta yok.
 */

export interface Amount {
  id: string;
  n: number;
}

export interface ParcelRow {
  /** Açıldıktan sonraki toplam parsel sayısı (5..36). */
  total: number;
  as: number;
  sikke: number;
  materials?: Amount[];
  milestone?: string;
}

export type StepKind = "deliver" | "component" | "assemble";
export interface MilestoneStep {
  kind: StepKind;
  materials?: Amount[];
  /** Bileşen adımının yapıldığı bina (gevşek okuma: kurulu olması yeter). */
  station?: string;
}
export interface MilestoneRule {
  key: string;
  total: number;
  steps: MilestoneStep[];
}

export interface DiscoveryKind {
  key: string;
  count: number;
  /** Bu türün k. keşfinin ödülü (k = dizin + 1). */
  rewards: Amount[][];
}

export interface ParcelRules {
  field: { min: number; max: number };
  start: [number, number][];
  cap: number;
  rows: ParcelRow[];
  milestones: MilestoneRule[];
  discovery: {
    cp: number;
    sikkeByAs: { table: number[] };
    rings: { innerEdge: number; innerCorner: number; outer: number };
    kinds: DiscoveryKind[];
  };
}

/** Kayıt şemasının parsel aralığı (2.0 alanı, docs/08 §1); kural dosyasının alanı bunun içinde kalır. */
export const PARCEL_HARD_MIN = -6;
export const PARCEL_HARD_MAX = 5;
export const PARCEL_MAX = 36;
export const SIKKE = "cur.soft.sikke_01";
const ISLAND_SALT = 0x15a4d5ee;

export const parcelRules = (content: ContentLookup): ParcelRules | undefined => content.rule<ParcelRules>("parcels");

export const parcelKey = (px: number, pz: number): string => `${px},${pz}`;

type Island = SaveRoot["islands"][number];

export function isOpen(island: Island, px: number, pz: number): boolean {
  return island.parcels.some((p) => p.px === px && p.pz === pz);
}

const N4: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function inField(rules: ParcelRules, px: number, pz: number): boolean {
  const lo = Math.max(rules.field.min, PARCEL_HARD_MIN);
  const hi = Math.min(rules.field.max, PARCEL_HARD_MAX);
  return px >= lo && px <= hi && pz >= lo && pz <= hi;
}

/** Sınır parselleri (docs/09 §3.1): alan içinde, açılmamış, açık bir parsele kenar komşusu. Sıralı (pz, px). */
export function frontier(root: SaveRoot, rules: ParcelRules, islandIx = 0): [number, number][] {
  const island = root.islands[islandIx];
  if (!island) return [];
  const open = new Set(island.parcels.map((p) => parcelKey(p.px, p.pz)));
  const out = new Map<string, [number, number]>();
  for (const p of island.parcels) {
    for (const [dx, dz] of N4) {
      const x = p.px + dx;
      const z = p.pz + dz;
      const k = parcelKey(x, z);
      if (!open.has(k) && inField(rules, x, z)) out.set(k, [x, z]);
    }
  }
  return [...out.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

export const rowFor = (rules: ParcelRules, total: number): ParcelRow | undefined => rules.rows.find((r) => r.total === total);

/** Sıradaki açılışın satırı (maliyet konuma değil sıraya bağlı, docs/09 §1-1). */
export function nextRow(root: SaveRoot, rules: ParcelRules, islandIx = 0): ParcelRow | undefined {
  const island = root.islands[islandIx];
  return island ? rowFor(rules, island.parcels.length + 1) : undefined;
}

export function balanceOf(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  const table = id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials;
  return table[String(ix)] ?? 0;
}

interface LevelLike {
  unlocks?: { kind: string; key?: string }[];
}

/** Kurulu binaların açtığı anahtarlar (bina sistemine bağımlı olmadan gevşek okuma). */
export function unlockedKey(root: SaveRoot, content: ContentLookup, kind: string, key: string): boolean {
  for (const b of root.buildings) {
    const id = root.idTable[b.defIx];
    const def = id ? content.get<{ levels?: LevelLike[] }>(id) : undefined;
    for (const lv of def?.levels?.slice(0, b.level) ?? []) if (lv.unlocks?.some((u) => u.kind === kind && u.key === key)) return true;
  }
  return false;
}

export function buildingBuilt(root: SaveRoot, id: string): boolean {
  const ix = idIndex(root, id);
  return ix >= 0 && root.buildings.some((b) => b.defIx === ix);
}

/** Ada tohumu (docs/09 §3.6): kayıt tohumundan türetilir, ayrıca saklanmaz. */
export const islandSeed = (root: SaveRoot): number => hash32(root.meta.rng.seed, ISLAND_SALT);

/** Keşif işareti halkaları (docs/09 §3.8): başlangıç bloğuna göre. */
function rings(rules: ParcelRules): { innerEdge: [number, number][]; innerCorner: [number, number][]; outer: [number, number][] } {
  const start = new Set(rules.start.map(([x, z]) => parcelKey(x, z)));
  const xs = rules.start.map((s) => s[0]);
  const zs = rules.start.map((s) => s[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const lo = Math.max(rules.field.min, PARCEL_HARD_MIN);
  const hi = Math.min(rules.field.max, PARCEL_HARD_MAX);
  const innerEdge: [number, number][] = [];
  const innerCorner: [number, number][] = [];
  const outer: [number, number][] = [];
  for (let z = lo; z <= hi; z++) {
    for (let x = lo; x <= hi; x++) {
      if (start.has(parcelKey(x, z))) continue;
      const dx = x < x0 ? x0 - x : x > x1 ? x - x1 : 0;
      const dz = z < z0 ? z0 - z : z > z1 ? z - z1 : 0;
      if (dx + dz === 1) innerEdge.push([x, z]);
      else if (dx === 1 && dz === 1) innerCorner.push([x, z]);
      else if (x === lo || x === hi || z === lo || z === hi) outer.push([x, z]);
    }
  }
  return { innerEdge, innerCorner, outer };
}

/**
 * Keşif işaretleri (docs/09 §3.8): `islandSeed` ile belirleyici dağıtım. Değer = tür dizini
 * (`discovery.kinds` sırası). Kısıtlar: aynı tür kenar komşusu olmaz; iç halka kenar işaretleri farklı türdür.
 * Kısıtı sağlamayan deneme bir sonraki sayaçla yeniden çekilir (en çok 256 deneme).
 */
export function discoveryMarks(seed: number, rules: ParcelRules): Map<string, number> {
  const r = rings(rules);
  const want = rules.discovery.rings;
  const bag: number[] = [];
  rules.discovery.kinds.forEach((k, i) => {
    for (let j = 0; j < k.count; j++) bag.push(i);
  });
  let last = new Map<string, number>();
  for (let attempt = 0; attempt < 256; attempt++) {
    let c = attempt * 256;
    const pick = <T>(list: readonly T[], n: number): T[] => {
      const a = [...list];
      const m = Math.min(n, a.length);
      for (let i = 0; i < m; i++) {
        const j = i + (hash32(seed, c++) % (a.length - i));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a.slice(0, m);
    };
    const spots = [...pick(r.innerEdge, want.innerEdge), ...pick(r.innerCorner, want.innerCorner), ...pick(r.outer, want.outer)];
    const kinds = pick(bag, bag.length);
    const marks = new Map<string, number>();
    spots.forEach(([x, z], i) => {
      const k = kinds[i];
      if (k !== undefined) marks.set(parcelKey(x, z), k);
    });
    last = marks;
    if (marksValid(marks, r.innerEdge.slice(0))) return marks;
  }
  return last;
}

function marksValid(marks: Map<string, number>, innerEdge: [number, number][]): boolean {
  for (const [k, kind] of marks) {
    const [x, z] = k.split(",").map(Number) as [number, number];
    for (const [dx, dz] of N4) if (marks.get(parcelKey(x + dx, z + dz)) === kind) return false;
  }
  const inner = innerEdge.map(([x, z]) => marks.get(parcelKey(x, z))).filter((v): v is number => v !== undefined);
  return new Set(inner).size === inner.length;
}

/** Proje ilerlemesi (kayıt şeması): `step` tamamlanan adım sayısı (`steps.length` = hazır), `delivered` teslim adımındaki miktarlar. */
export type MilestoneProgress = NonNullable<Island["milestones"]>[number];

export function milestoneOf(root: SaveRoot, key: string, islandIx = 0): MilestoneProgress {
  const list = root.islands[islandIx]?.milestones ?? [];
  return list.find((m) => m.key === key) ?? { key, step: 0, delivered: {} };
}

export type MilestoneStatus = "LOCKED" | "VISIBLE" | "ACTIVE" | "READY" | "DONE";

/** docs/09 §4: `LOCKED -> VISIBLE -> ACTIVE -> READY -> DONE`. */
export function milestoneStatus(root: SaveRoot, rules: ParcelRules, key: string, islandIx = 0): MilestoneStatus {
  const m = rules.milestones.find((x) => x.key === key);
  const island = root.islands[islandIx];
  if (!m || !island) return "LOCKED";
  if (island.parcels.length >= m.total) return "DONE";
  if (island.parcels.length < m.total - 1) return "LOCKED";
  const p = milestoneOf(root, key, islandIx);
  if (p.step >= m.steps.length) return "READY";
  return p.step > 0 || Object.keys(p.delivered).length > 0 ? "ACTIVE" : "VISIBLE";
}
