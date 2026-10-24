import { CELL_U, type Pet, type SaveRoot } from "@minik/schema";
import { dayPhaseOf } from "../../conditions";
import { buildIslandNav, cellIx, cellXZ, islandFootprints, nearestWalkable, type Cell, type Footprint, type IslandNav } from "../../pathing";
import type { ContentLookup } from "../../ports";
import { rotY } from "../../shared/fixed";
import { hash32 } from "../../shared/rng";
import { activeOf, defIdOf, petDef } from "./model";

/**
 * Hayvan görünüm konumu (docs/21 §3.5). NPC sim deseninin küçük kardeşi: saf fonksiyon, kalıcı
 * duruma yazmaz; konum ve anlık durum kaydedilmez, kipten, ev noktasından ve oyun saatinden
 * hesaplanır. Yürüyüş/uçuş animasyonu görünüm katmanının işidir; burada hedef hücre seçilir.
 *
 * - `follow`: karakterin 2-3 hücre gerisi (sıradaki ikinci hayvan bir hücre daha geride); kuş omuza konar.
 * - `roam`: ev noktası çevresinde (8 hücre) ilgi noktası; yoksa gezinme hücresi. Seçim tohumludur:
 *   özet(uid, gün, dilim) -> aynı saatte aynı sonuç.
 * - gece: `pet` uyku noktası, yoksa ev noktası (Hayvan Köşesi kapısı) -> `Sleep`.
 */

export const PET_SIM_TICK_MS = 250;
const ROAM_RADIUS = 8;
const FOLLOW_BACK = 2;
/** Roam hedefi dilimi: 5 oyun dakikası (NPC program dilimiyle aynı). */
const SLOT_MS = 5 * 60 * 1000;
const PET_CORNER = "bld.nature.pet_corner_01";

export type PetSimState = "Follow" | "Roam" | "Interact" | "Sleep";

export interface PetSimInput {
  /** Oyuncu karakterinin hücresi ve baktığı yön (0 K, 1 D, 2 G, 3 B). */
  player?: { cell: Cell; facing?: 0 | 1 | 2 | 3 };
  /** Verilmezse kökteki saat. */
  clock?: { dayCount: number; cycleMs: number };
  islandIx?: number;
  /** Hazır gezinme ızgarası (NPC sim'iyle paylaşılabilir); yoksa kurulur. */
  nav?: IslandNav;
}

export interface PetActor {
  /** Sahip olunan hayvanda kayıt uid'i; dostluk yolundaki yabancıda `strangerUid(defIx)` (negatif). */
  uid: number;
  pet: string;
  species: string;
  state: PetSimState;
  /** Hedef hücre (görünüm katmanı buraya yürür/uçar). */
  cell: Cell;
  /** İlgi/uyku noktasının ada nesnesi. */
  objectUid?: number;
  /** Kuş: karakterin omzunda. */
  onShoulder?: boolean;
}

/** Dostluk yolundaki (henüz edinilmemiş) hayvanın görünüm anahtarı: kayıt uid'i yoktur, negatif tanım indeksi. */
export const strangerUid = (defIx: number): number => -(defIx + 1);
export const strangerDefIx = (uid: number): number | null => (uid < 0 ? -uid - 1 : null);

const BACK: Readonly<Record<0 | 1 | 2 | 3, Cell>> = { 0: [0, -1], 1: [-1, 0], 2: [0, 1], 3: [1, 0] };

function fpCenter(fp: Footprint): Cell {
  let x = 0;
  let z = 0;
  for (const [cx, cz] of fp.cells) {
    x += cx;
    z += cz;
  }
  const n = Math.max(1, fp.cells.length);
  return [Math.floor(x / n), Math.floor(z / n)];
}

function pointCell(fp: Footprint, pos: readonly [number, number, number]): Cell {
  const [rx, rz] = rotY(pos[0], pos[2], fp.tuple[5]);
  return [Math.floor((fp.tuple[2] + rx) / CELL_U), Math.floor((fp.tuple[4] + rz) / CELL_U)];
}

function walkCell(nav: IslandNav, c: Cell, flies: boolean): Cell {
  if (flies) return c;
  const i = nearestWalkable(nav.grid, c, 4);
  return i >= 0 ? cellXZ(nav.grid, i) : c;
}

/** Ev noktası: Hayvan Köşesi kapısı; yoksa ilk açık parselin ortası. */
function homeCell(root: SaveRoot, nav: IslandNav, fps: readonly Footprint[], islandIx: number): Cell {
  const ix = root.idTable.indexOf(PET_CORNER);
  const row = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
  const fp = row ? fps.find((f) => f.uid === row.objectUid) : undefined;
  if (fp) return walkCell(nav, fp.sp.door ? pointCell(fp, fp.sp.door.pos) : fpCenter(fp), false);
  const p = root.islands[islandIx]?.parcels[0];
  const c: Cell = p ? [p.px * 8 + 4, p.pz * 8 + 4] : [0, 0];
  return walkCell(nav, c, false);
}

interface Spot {
  cell: Cell;
  uid: number;
  sleep: boolean;
}

/** İlgi noktaları: `pet` için açık etkileşim noktaları + etiketi türün ilgisine uyan nesneler. */
function spots(content: ContentLookup, def: Pet, fps: readonly Footprint[], nav: IslandNav, flies: boolean): Spot[] {
  const out: Spot[] = [];
  for (const fp of fps) {
    const pts = (fp.sp.interactionPoints ?? []).filter((p) => p.for.includes("pet"));
    for (const p of pts) out.push({ cell: walkCell(nav, pointCell(fp, p.pos), flies), uid: fp.uid, sleep: p.kind === "sleep" });
    if (pts.length) continue;
    const tags = content.get<{ tags?: string[] }>(fp.ref)?.tags ?? [];
    if (!tags.some((t) => def.interests.includes(t))) continue;
    out.push({ cell: walkCell(nav, fpCenter(fp), flies), uid: fp.uid, sleep: tags.includes("pet_sleep") });
  }
  return out;
}

const cheb = (a: Cell, b: Cell) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

/** Aktif hayvanların hedef konumları (activePets sırasıyla). Durumu değiştirmez. */
export function petPoses(root: SaveRoot, content: ContentLookup, input: PetSimInput = {}): PetActor[] {
  const islandIx = input.islandIx ?? 0;
  const active = activeOf(root, islandIx);
  // Dostluk yolunun 1. aşamasını geçmiş yabancılar da adada görünür (docs/21 §3.2 A2: yaklaşır, sevilmesine izin verir).
  const strangers = root.pets.filter((p) => !p.owned && p.friendship.step >= 1);
  if (active.length === 0 && strangers.length === 0) return [];
  const nav = input.nav ?? buildIslandNav(root, content, { islandIx });
  const fps = islandFootprints(root, content, islandIx);
  const home = homeCell(root, nav, fps, islandIx);
  const clock = input.clock ?? root.meta.clock;
  const slot = Math.floor(clock.cycleMs / SLOT_MS);
  const night = dayPhaseOf(root) === "night";
  const out: PetActor[] = [];
  let followers = 0;
  for (const uid of active) {
    const e = root.pets.find((p) => p.owned && p.uid === uid);
    const id = e ? defIdOf(root, e) : undefined;
    const def = id ? petDef(content, id) : undefined;
    if (!e || !id || !def) continue;
    const flies = def.move.mode === "fly";
    const base = { uid, pet: id, species: def.species };
    if (e.mode === "follow" && input.player) {
      followers++;
      if (flies && followers === 1) {
        out.push({ ...base, state: "Follow", cell: [input.player.cell[0], input.player.cell[1]], onShoulder: true });
        continue;
      }
      const [bx, bz] = BACK[input.player.facing ?? 2];
      const back = FOLLOW_BACK + followers - 1;
      out.push({ ...base, state: "Follow", cell: walkCell(nav, [input.player.cell[0] + bx * back, input.player.cell[1] + bz * back], flies) });
      continue;
    }
    const near = spots(content, def, fps, nav, flies).filter((s) => cheb(s.cell, home) <= ROAM_RADIUS);
    if (night) {
      const bed = near.filter((s) => s.sleep).sort((a, b) => cheb(a.cell, home) - cheb(b.cell, home) || a.uid - b.uid)[0];
      out.push({ ...base, state: "Sleep", cell: bed ? bed.cell : home, ...(bed ? { objectUid: bed.uid } : {}) });
      continue;
    }
    const seed = hash32(uid, clock.dayCount * 64 + slot);
    if (near.length > 0 && seed % 3 !== 0) {
      const s = near[seed % near.length]!;
      out.push({ ...base, state: "Interact", cell: s.cell, objectUid: s.uid });
      continue;
    }
    // Gezinme: ev çevresinde tohumlu bir hücre (yürünebilir olana çekilir).
    const dx = (hash32(seed, 1) % (2 * ROAM_RADIUS + 1)) - ROAM_RADIUS;
    const dz = (hash32(seed, 2) % (2 * ROAM_RADIUS + 1)) - ROAM_RADIUS;
    const c = walkCell(nav, [home[0] + dx, home[1] + dz], flies);
    out.push({ ...base, state: "Roam", cell: cellIx(nav.grid, c[0], c[1]) >= 0 ? c : home });
  }
  for (const e of strangers) {
    const id = defIdOf(root, e);
    const def = id ? petDef(content, id) : undefined;
    if (!id || !def) continue;
    const uid = strangerUid(e.defIx);
    const base = { uid, pet: id, species: def.species };
    if (night) {
      out.push({ ...base, state: "Sleep", cell: home });
      continue;
    }
    // Ev noktasının yakınında kalır (yabancı uzağa gitmez): 3 hücre çevresinde tohumlu gezinme.
    const seed = hash32(uid, clock.dayCount * 64 + slot);
    const dx = (hash32(seed, 1) % 7) - 3;
    const dz = (hash32(seed, 2) % 7) - 3;
    const c = walkCell(nav, [home[0] + dx, home[1] + dz], def.move.mode === "fly");
    out.push({ ...base, state: "Roam", cell: cellIx(nav.grid, c[0], c[1]) >= 0 ? c : home });
  }
  return out;
}
