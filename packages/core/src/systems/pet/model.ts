import { PET_ACTIVE_MAX, type Pet, type PetSlot, type PetState, type SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Hayvan sistemi ortak okumaları (docs/21). Saf; durum yalnızca komutlarla değişir.
 */

export const PET_RULES = {
  /** Aynı anda adada görünen hayvan (plan §3.7). */
  activeMax: PET_ACTIVE_MAX,
  /** Peşte yürüyen en çok hayvan; fazlası "serbest gez" kipine düşer (docs/21 §3.5 kural 2). */
  followMax: 2,
  /** Yol etkileşimi sayım aralığı: eylem sayacı +3 (kap kuralı, docs/21 §3.2). */
  pathEvery: 3,
  /** Bağ puanı sayım aralığı: eylem sayacı +5 (docs/21 §3.4). */
  bondEvery: 5,
  /** Bağ düzeyi eşikleri L1..L5 (docs/21 §3.4). */
  bondThresholds: [0, 5, 12, 22, 35] as const,
  /** Toplam armağan (yol etkileşimi) üst sınırı (docs/21 §3.3 kural 2). */
  giftMax: 10,
} as const;

/** Kozmetik yuvasının açıldığı bağ düzeyi (docs/21 §3.6). */
export const SLOT_BOND_LEVEL: Readonly<Record<PetSlot, number>> = { neck: 1, head: 3, back: 3 };

/** Eylem sayacı (docs/12 §3.5): NPC sistemiyle aynı tanım, uygulanmış komut sırası. */
export const txSeq = (root: SaveRoot): number => root.meta.seq + 1;

const idCache = new WeakMap<ContentLookup, readonly string[]>();
export function petIds(content: ContentLookup): readonly string[] {
  let ids = idCache.get(content);
  if (!ids) {
    ids = content.withPrefix ? content.withPrefix("pet") : [];
    idCache.set(content, ids);
  }
  return ids;
}

export const petDef = (content: ContentLookup, id: string): Pet | undefined => (id.startsWith("pet.") ? content.get<Pet>(id) : undefined);

export function entryOf(root: SaveRoot, id: string): PetState | undefined {
  const ix = idIndex(root, id);
  return ix < 0 ? undefined : root.pets.find((p) => p.defIx === ix);
}

export function ownedByUid(root: SaveRoot, uid: number): PetState | undefined {
  return root.pets.find((p) => p.owned && p.uid === uid);
}

export const defIdOf = (root: SaveRoot, p: PetState): string | undefined => root.idTable[p.defIx];

/** Kaydı kimliğe göre değiştirir ya da sona ekler (kayıt sırası eklenme sırasıdır). */
export function withPet(root: SaveRoot, next: PetState): SaveRoot {
  const i = root.pets.findIndex((p) => p.defIx === next.defIx);
  const pets = i < 0 ? [...root.pets, next] : root.pets.map((p, k) => (k === i ? next : p));
  return { ...root, pets };
}

export function activeOf(root: SaveRoot, island = 0): readonly number[] {
  return root.islands[island]?.activePets ?? [];
}

export function withActive(root: SaveRoot, active: number[], island = 0): SaveRoot {
  return { ...root, islands: root.islands.map((isl, k) => (k === island ? { ...isl, activePets: active } : isl)) };
}

/** Bağ düzeyi 1..5 (puan yalnız artar). */
export function bondLevel(points: number): number {
  let lv = 1;
  PET_RULES.bondThresholds.forEach((t, i) => {
    if (points >= t) lv = i + 1;
  });
  return lv;
}

export function freshEntry(def: Pet, defIx: number): PetState {
  return {
    defIx,
    owned: false,
    friendship: { step: 0, progress: def.friendship.steps[0]?.objectives.map(() => 0) ?? [], seen: def.friendship.steps[0]?.objectives.map(() => []) ?? [] },
    bond: 0,
    accessories: {},
    colors: [...def.defaultColors],
  };
}

/** Yol tamam mı (ücretli hayvanın yolu yoktur). */
export const pathComplete = (def: Pet, e: PetState | undefined): boolean => !!e && def.friendship.steps.length > 0 && e.friendship.step >= def.friendship.steps.length;

/** Hayvan adada görünür mü: dost ya da yolun ilk aşaması (İz) tamam. */
export const visible = (e: PetState | undefined): boolean => !!e && (e.owned || e.friendship.step >= 1);
