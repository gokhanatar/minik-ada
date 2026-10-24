import type { ContentLookup } from "@minik/core";
import { npc, pet } from "@minik/core";
import type { Npc, Pet, SaveRoot } from "@minik/schema";

/**
 * NPC/hayvan özelliğinin saf parçaları (Babylon ve DOM yok; test edilir): sim çıktısı -> görünüm
 * girdisi, balon tanımı, ödül önizlemesi, otomatik açılma/istek sunumu kararı, dokunuş çözümü.
 */

/** Görünür hücre dikdörtgeni (core `ViewRect`): ekran köşelerinin zemin izdüşümü + pay. */
export function viewRectFrom(corners: ReadonlyArray<{ x: number; z: number } | null>, focus: { x: number; z: number }, fallbackR: number, margin = 2): npc.ViewRect {
  const pts = corners.filter((p): p is { x: number; z: number } => !!p);
  if (pts.length < corners.length || pts.length === 0) {
    return { x0: Math.floor(focus.x - fallbackR), z0: Math.floor(focus.z - fallbackR), x1: Math.ceil(focus.x + fallbackR), z1: Math.ceil(focus.z + fallbackR) };
  }
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    z0 = Math.min(z0, p.z);
    x1 = Math.max(x1, p.x);
    z1 = Math.max(z1, p.z);
  }
  return { x0: Math.floor(x0) - margin, z0: Math.floor(z0) - margin, x1: Math.ceil(x1) + margin, z1: Math.ceil(z1) + margin };
}

/** Sim konumu U -> metre (1 hücre = 16 U = 1 m). */
export const uToM = (u: number): number => u / 16;
export const cellCenterM = (c: number): number => c + 0.5;

/** Ziyaretçi anahtarı `kimlik#sıra`. */
export const isVisitorKey = (key: string): boolean => key.includes("#");
export const defOfKey = (key: string): string => key.split("#")[0] ?? key;

/** Görünüm varyasyon tohumu: ziyaretçide ziyaret tohumu (her gelen farklı görünür), sakinde 0. */
export function variantOf(root: SaveRoot, key: string): number {
  if (!isVisitorKey(key)) return 0;
  const seq = Number(key.split("#")[1]);
  const e = root.npcs.find((n) => n.visit?.seq === seq);
  return e?.visit?.seed ?? seq;
}

/** Oturma programı (`sit`/`eat`) hedefindeki NPC varınca oturur. */
export const sitsAt = (a: npc.NpcActor): boolean => a.target.want === "sit" || a.target.want === "eat";

/**
 * Ödül resmi: Sikke her zaman; tarif, sakinin bu isteği her 3. istekse ve havuzda verilecek
 * tarif kaldıysa (core `npc.completeRequest` ile aynı kural).
 */
export function rewardPreview(root: SaveRoot, content: ContentLookup, key: string): { coin: boolean; recipe: boolean } {
  if (isVisitorKey(key)) return { coin: true, recipe: false };
  const ix = root.idTable.indexOf(key);
  const e = root.npcs.find((n) => n.defIx === ix && !n.visit);
  const def = content.get<Npc>(key);
  if (!e || !def) return { coin: true, recipe: false };
  const due = (e.requestsDone + 1) % npc.NPC_RULES.recipeEvery === 0;
  const pool = def.recipePool ?? [];
  let given = e.recipesGiven;
  while (given < pool.length) {
    const r = content.get<{ origin?: string; unlock?: unknown }>(pool[given]!);
    if (!(r && r.origin === "base" && !r.unlock)) break;
    given++;
  }
  return { coin: true, recipe: due && given < pool.length };
}

/** Açılabilir NPC'ler (koşulu sağlanmış, henüz açılmamış). */
export function unlockable(root: SaveRoot, content: ContentLookup & { withPrefix(p: string): readonly string[] }): string[] {
  return npc.npcUnlockable(root, content, content.withPrefix("npc"));
}

/** İstek sunumu denemesi zamanı: eylem sayacı aralığı doldu ve son denemeden beri durum değişti. */
export function offerDue(root: SaveRoot, lastTriedSeq: number): boolean {
  return root.meta.seq !== lastTriedSeq && npc.npcOfferDue(root);
}

export interface PetInput {
  uid: number;
  pet: string;
  species: string;
  colors: readonly number[];
  x: number;
  z: number;
  state: pet.PetSimState;
  flies: boolean;
  speed: number;
}

/** Hayvan sim çıktısı -> görünüm girdisi (hücre merkezi, m/sn hız, renk kanalları). */
export function petInputs(root: SaveRoot, content: ContentLookup, poses: readonly pet.PetActor[]): PetInput[] {
  return poses.map((p) => {
    const def = content.get<Pet>(p.pet);
    const sx = pet.strangerDefIx(p.uid);
    const e = sx === null ? root.pets.find((x) => x.owned && x.uid === p.uid) : root.pets.find((x) => !x.owned && x.defIx === sx);
    const colors = e?.colors.length ? e.colors : (def?.defaultColors ?? []);
    const flies = def?.move.mode === "fly";
    return {
      uid: p.uid,
      pet: p.pet,
      species: p.species,
      colors,
      x: cellCenterM(p.cell[0]),
      z: cellCenterM(p.cell[1]),
      state: p.state,
      flies,
      speed: Math.max(0.6, ((def?.move.speed ?? 14) / 16) * 1.3),
    };
  });
}

/** Görünen (sahiplenilmemiş ama dostluk yolunda) ya da sahip olunan hayvanın tanımı; uid -> kimlik. */
export function petIdOfUid(root: SaveRoot, uid: number): string | null {
  const sx = pet.strangerDefIx(uid);
  const e = sx === null ? root.pets.find((x) => x.owned && x.uid === uid) : root.pets.find((x) => !x.owned && x.defIx === sx);
  return e ? (root.idTable[e.defIx] ?? null) : null;
}

export interface ScreenTarget {
  kind: "npc" | "pet" | "bubble";
  key: string;
  x: number;
  y: number;
  /** Ekranda dokunma yarıçapı (px). */
  r: number;
}

/** Dokunuş noktasına en yakın hedef (yarıçap içinde); balon önceliklidir. */
export function pickTarget(targets: readonly ScreenTarget[], x: number, y: number): ScreenTarget | null {
  let best: ScreenTarget | null = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d > t.r) continue;
    const score = d / t.r - (t.kind === "bubble" ? 1 : 0);
    if (score < bestD) {
      bestD = score;
      best = t;
    }
  }
  return best;
}

/** Basma sınıflandırması: kısa dokunuş -> ver/tamamla; uzun basış -> "şimdi değil". */
export const HOLD_MS = 650;
export const TAP_MAX_MS = 450;
export const TAP_MAX_PX = 14;

export function classifyPress(durationMs: number, movedPx: number): "tap" | "hold" | "none" {
  if (movedPx > TAP_MAX_PX * 2) return "none";
  if (durationMs >= HOLD_MS) return "hold";
  if (durationMs <= TAP_MAX_MS && movedPx <= TAP_MAX_PX) return "tap";
  return "none";
}

/** Ada merkezi -> Varış Noktası yönü (tekne bu yönden gelir). */
export function seaDirection(arrival: { x: number; z: number }, center: { x: number; z: number }): { x: number; z: number } {
  const dx = arrival.x - center.x;
  const dz = arrival.z - center.z;
  const l = Math.hypot(dx, dz);
  return l < 1e-3 ? { x: 0, z: -1 } : { x: dx / l, z: dz / l };
}
