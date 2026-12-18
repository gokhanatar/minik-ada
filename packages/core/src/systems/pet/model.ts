import { PET_ACTIVE_MAX, type Pet, type PetSlot, type PetState, type SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Shared reads of the animal system (docs/21). Pure; state changes only through commands.
 */

export const PET_RULES = {
  /** Animals visible on the island at the same time (plan §3.7). */
  activeMax: PET_ACTIVE_MAX,
  /** Max animals walking along behind; the rest fall into "roam free" mode (docs/21 §3.5 rule 2). */
  followMax: 2,
  /** Path interaction counting interval: action counter +3 (cap rule, docs/21 §3.2). */
  pathEvery: 3,
  /** Bond points counting interval: action counter +5 (docs/21 §3.4). */
  bondEvery: 5,
  /** Bond level thresholds L1..L5 (docs/21 §3.4). */
  bondThresholds: [0, 5, 12, 22, 35] as const,
  /** Upper limit on total gifts (path interactions) (docs/21 §3.3 rule 2). */
  giftMax: 10,
} as const;

/** Bond level at which the cosmetic slot unlocks (docs/21 §3.6). */
export const SLOT_BOND_LEVEL: Readonly<Record<PetSlot, number>> = { neck: 1, head: 3, back: 3 };

/** Action counter (docs/12 §3.5): same definition as the NPC system, the applied command sequence. */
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

/** Replaces the record by ID or appends it (record order is insertion order). */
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

/** Bond level 1..5 (points only grow). */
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

/** Whether the path is complete (a paid animal has no path). */
export const pathComplete = (def: Pet, e: PetState | undefined): boolean => !!e && def.friendship.steps.length > 0 && e.friendship.step >= def.friendship.steps.length;

/** Whether the animal is visible on the island: a friend, or the first stage of the path (Trace) is complete. */
export const visible = (e: PetState | undefined): boolean => !!e && (e.owned || e.friendship.step >= 1);
