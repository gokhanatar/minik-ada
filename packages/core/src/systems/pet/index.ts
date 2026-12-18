import { ContentId, PetPathState, PetSlot, Uid, type PetState, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Reaction } from "../../commands/registry";
import type { Command, CommandHandler, DomainEvent } from "../../commands/types";
import { reject } from "../../commands/types";
import { evalCondition } from "../../conditions";
import { internId } from "../../shared/id-table";
import {
  activeOf,
  bondLevel,
  defIdOf,
  entryOf,
  freshEntry,
  ownedByUid,
  pathComplete,
  PET_RULES,
  petDef,
  petIds,
  SLOT_BOND_LEVEL,
  txSeq,
  visible,
  withActive,
  withPet,
} from "./model";
import { advancePath, samePath } from "./path";

/**
 * Pet system (docs/21, docs/47 §4.1.11 / §4.2.12). No gambling, no upkeep, no loss:
 * - The friendship path advances only through the reaction rule (`petReaction` -> `pet.befriendStep`);
 *   when the last stage ends, a derived `pet.adopt`. Counters are cumulative and never go back.
 * - A paid animal (`paid`) arrives directly when the entitlement is present (it has no path, docs/21 §3.3).
 * - At most 3 active animals on the island (`Island.activePets`), at most 2 of them following.
 * - Interaction is always free; only counting is gated by the action counter interval (no clock, K15).
 */

const Entry = z.object({ pet: ContentId, step: z.number().int().min(0).max(3), progress: PetPathState.shape.progress, seen: PetPathState.shape.seen });
const Befriend = z.object({ set: z.array(Entry).min(1).max(16) });
type Befriend = z.infer<typeof Befriend>;

const Adopt = z.object({ pet: ContentId, source: z.enum(["path", "paid", "reward"]) });
type Adopt = z.infer<typeof Adopt>;

const Mode = z.enum(["follow", "roam"]);
const SetActive = z.object({ uid: Uid, active: z.boolean(), mode: Mode.optional() });
type SetActive = z.infer<typeof SetActive>;

const Interact = z.object({ pet: ContentId, kind: z.enum(["pet", "play", "feed"]) });
type Interact = z.infer<typeof Interact>;

const SetCosmetic = z.object({ uid: Uid, slot: PetSlot, id: ContentId.nullable() });
type SetCosmetic = z.infer<typeof SetCosmetic>;

const COSMETIC_TAG = "pet_cosmetic";

// ---------------------------------------------------------------------------------------------
// Derived commands.

/** Writes path counters (produced by the reaction rule). One-way: friendship only grows (no inverse command). */
export const petBefriendStep: CommandHandler<Befriend> = {
  type: "pet.befriendStep",
  schema: Befriend,
  undoable: true,
  important: false,
  validate(root, p, ctx) {
    if (new Set(p.set.map((e) => e.pet)).size !== p.set.length) return reject("duplicate_pet");
    for (const e of p.set) {
      const def = petDef(ctx.content, e.pet);
      if (!def) return reject("unknown_pet", e.pet);
      if (def.paid) return reject("paid_pet", e.pet);
      if (e.step > def.friendship.steps.length) return reject("bad_step", e.pet);
      const cur = entryOf(root, e.pet);
      if (cur?.owned) return reject("already_owned", e.pet);
      // Yol geri gitmez (docs/21 ilke 3).
      if (cur && e.step < cur.friendship.step) return reject("path_backwards", e.pet);
    }
    return null;
  },
  apply(root, p, ctx) {
    let r = root;
    const events: DomainEvent[] = [];
    const derived: Command[] = [];
    for (const e of p.set) {
      const def = petDef(ctx.content, e.pet)!;
      const t = internId(r, e.pet);
      r = t.root;
      const cur = r.pets.find((x) => x.defIx === t.ix) ?? freshEntry(def, t.ix);
      const friendship = { step: e.step, progress: [...e.progress], ...(e.seen ? { seen: e.seen.map((s) => [...s]) } : {}) };
      r = withPet(r, { ...cur, friendship });
      events.push({ type: "pet.pathProgressed", data: { pet: e.pet, step: e.step, progress: [...e.progress] } });
      for (let s = cur.friendship.step; s < e.step; s++) events.push({ type: "pet.pathStepCompleted", data: { pet: e.pet, step: s } });
      if (e.step >= def.friendship.steps.length) derived.push({ type: "pet.adopt", payload: { pet: e.pet, source: "path" } });
    }
    return { root: r, events, inverse: [], derived };
  },
};

/**
 * Befriending (end of path, reward, paid entitlement). Idempotent: no effect for an animal that is already a friend
 * (so a second delivery of the same reward does not drop the transaction). Not undoable.
 */
export const petAdopt: CommandHandler<Adopt> = {
  type: "pet.adopt",
  schema: Adopt,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = petDef(ctx.content, p.pet);
    if (!def) return reject("unknown_pet", p.pet);
    const cur = entryOf(root, p.pet);
    if (cur?.owned) return null;
    if (p.source === "path" && !pathComplete(def, cur)) return reject("path_incomplete", p.pet);
    if (p.source === "paid" && (!def.paid || !evalCondition(root, { type: "entitlement", id: def.paid }, ctx.content))) return reject("not_entitled", p.pet);
    if (p.source === "reward" && def.paid) return reject("paid_pet", p.pet);
    return null;
  },
  apply(root, p, ctx) {
    const def = petDef(ctx.content, p.pet)!;
    if (entryOf(root, p.pet)?.owned) return { root, events: [], inverse: [] };
    const t = internId(root, p.pet);
    let r = t.root;
    const uid = r.meta.nextUid;
    r = { ...r, meta: { ...r.meta, nextUid: uid + 1 } };
    const cur = r.pets.find((x) => x.defIx === t.ix) ?? freshEntry(def, t.ix);
    const active = [...activeOf(r)];
    const goesActive = active.length < PET_RULES.activeMax;
    // Default mode: the first animal is "benimle gel" ("come with me"), later ones "serbest gez" ("roam free") (docs/21 §3.5 rule 1).
    const following = r.pets.filter((x) => x.owned && x.mode === "follow" && x.uid !== undefined && active.includes(x.uid)).length;
    const mode = goesActive && following === 0 ? "follow" : "roam";
    r = withPet(r, { ...cur, owned: true, uid, source: p.source, mode });
    if (goesActive) r = withActive(r, [...active, uid]);
    return { root: r, events: [{ type: "pet.adopted", data: { pet: p.pet, uid, source: p.source, active: goesActive } }], inverse: [] };
  },
};

// ---------------------------------------------------------------------------------------------
// Player commands.

function followersExcept(root: SaveRoot, uid: number): number {
  const active = activeOf(root);
  return root.pets.filter((x) => x.owned && x.uid !== uid && x.mode === "follow" && x.uid !== undefined && active.includes(x.uid)).length;
}

/** Bring out onto the island / rest in the corner, mode selection. At most 3 active; at most 2 following (the rest roam free). */
export const petSetActive: CommandHandler<SetActive> = {
  type: "pet.setActive",
  schema: SetActive,
  undoable: true,
  important: false,
  labelKey: "undo.pet_active",
  validate(root, p) {
    if (!ownedByUid(root, p.uid)) return reject("unknown_pet_uid", String(p.uid));
    const active = activeOf(root);
    if (p.active && !active.includes(p.uid) && active.length >= PET_RULES.activeMax) return reject("active_full", String(PET_RULES.activeMax));
    return null;
  },
  apply(root, p) {
    const pet = ownedByUid(root, p.uid)!;
    const before = activeOf(root);
    const wasActive = before.includes(p.uid);
    const active = p.active ? (wasActive ? [...before] : [...before, p.uid]) : before.filter((u) => u !== p.uid);
    let mode = p.mode ?? pet.mode ?? "roam";
    if (mode === "follow" && followersExcept(root, p.uid) >= PET_RULES.followMax) mode = "roam";
    let r = withActive(root, active);
    r = withPet(r, { ...pet, mode });
    const inverse: Command[] = [{ type: "pet.setActive", payload: { uid: p.uid, active: wasActive, ...(pet.mode ? { mode: pet.mode } : {}) } }];
    return {
      root: r,
      events: [{ type: "pet.activeChanged", data: { pet: defIdOf(root, pet), uid: p.uid, active: p.active, mode } }],
      inverse,
    };
  },
};

/**
 * Pet / play / gift. Always free (reaction clip); if within the counting interval `pet.interacted`
 * is emitted: if not a friend, the path counter (action counter +3); if a friend, bond points +1 (action counter +5).
 * Points never decrease on any path; not doing it changes nothing (no upkeep requirement).
 */
export const petInteract: CommandHandler<Interact> = {
  type: "pet.interact",
  schema: Interact,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    if (!petDef(ctx.content, p.pet)) return reject("unknown_pet", p.pet);
    if (!visible(entryOf(root, p.pet))) return reject("not_visible", p.pet);
    return null;
  },
  apply(root, p) {
    const cur = entryOf(root, p.pet)!;
    const seq = txSeq(root);
    const react: DomainEvent = { type: "pet.reacted", data: { pet: p.pet, kind: p.kind } };
    if (!cur.owned) {
      if (cur.pathSeq !== undefined && seq - cur.pathSeq < PET_RULES.pathEvery) return { root, events: [react], inverse: [] };
      return { root: withPet(root, { ...cur, pathSeq: seq }), events: [react, { type: "pet.interacted", data: { pet: p.pet, kind: p.kind, uid: 0 } }], inverse: [] };
    }
    if (cur.bondSeq !== undefined && seq - cur.bondSeq < PET_RULES.bondEvery) return { root, events: [react], inverse: [] };
    const bond = cur.bond + 1;
    const events: DomainEvent[] = [react, { type: "pet.interacted", data: { pet: p.pet, kind: p.kind, uid: cur.uid ?? 0 } }];
    const lv = bondLevel(bond);
    if (lv > bondLevel(cur.bond)) events.push({ type: "pet.bondLevelUp", data: { pet: p.pet, uid: cur.uid ?? 0, level: lv } });
    return { root: withPet(root, { ...cur, bond, bondSeq: seq }), events, inverse: [] };
  },
};

/** Put on/remove a cosmetic (docs/21 §3.6). The slot unlocks with bond level; the part must be in inventory. */
export const petSetCosmetic: CommandHandler<SetCosmetic> = {
  type: "pet.setCosmetic",
  schema: SetCosmetic,
  undoable: true,
  important: false,
  labelKey: "undo.pet_cosmetic",
  validate(root, p, ctx) {
    const pet = ownedByUid(root, p.uid);
    if (!pet) return reject("unknown_pet_uid", String(p.uid));
    const def = petDef(ctx.content, defIdOf(root, pet) ?? "");
    if (!def) return reject("unknown_pet");
    if (!def.accessorySlots.includes(p.slot)) return reject("no_slot", p.slot);
    if (bondLevel(pet.bond) < SLOT_BOND_LEVEL[p.slot]) return reject("slot_locked", String(SLOT_BOND_LEVEL[p.slot]));
    if (p.id === null) return null;
    const item = ctx.content.get<{ tags?: string[]; excludeSpecies?: string[] }>(p.id);
    if (!item?.tags?.includes(COSMETIC_TAG)) return reject("not_pet_cosmetic", p.id);
    if (item.excludeSpecies?.includes(def.species)) return reject("species_excluded", p.id);
    const ix = root.idTable.indexOf(p.id);
    if (ix < 0 || !(root.inventory.items.includes(ix) || root.inventory.cparts.includes(ix))) return reject("not_owned", p.id);
    return null;
  },
  apply(root, p) {
    const pet = ownedByUid(root, p.uid)!;
    const prevIx = pet.accessories[p.slot];
    const prev = prevIx === undefined ? null : (root.idTable[prevIx] ?? null);
    let r = root;
    const accessories: PetState["accessories"] = { ...pet.accessories };
    if (p.id === null) delete accessories[p.slot];
    else {
      const t = internId(r, p.id);
      r = t.root;
      accessories[p.slot] = t.ix;
    }
    r = withPet(r, { ...pet, accessories });
    return {
      root: r,
      events: [{ type: "pet.cosmeticChanged", data: { uid: p.uid, slot: p.slot, id: p.id } }],
      inverse: [{ type: "pet.setCosmetic", payload: { uid: p.uid, slot: p.slot, id: prev } }],
    };
  },
};

// ---------------------------------------------------------------------------------------------
// Reaction rule.

/**
 * Friendship path progress and paid animal delivery from transaction events (docs/46 §3.5). Pure and
 * deterministic. A record is opened for every animal with a path that has been unlocked (Animal Corner etc.).
 */
export const petReaction: Reaction = (root, events, ctx) => {
  const ids = petIds(ctx.content);
  if (ids.length === 0) return [];
  if (events.length > 0 && events.every((e) => e.type.startsWith("world."))) return [];
  const set: Befriend["set"] = [];
  const out: Command[] = [];
  for (const id of ids) {
    const def = petDef(ctx.content, id);
    if (!def) continue;
    const cur = entryOf(root, id);
    if (cur?.owned) continue;
    if (def.paid) {
      if (evalCondition(root, { type: "entitlement", id: def.paid }, ctx.content)) out.push({ type: "pet.adopt", payload: { pet: id, source: "paid" } });
      continue;
    }
    if (!cur && !evalCondition(root, def.unlock, ctx.content)) continue;
    const base = cur?.friendship ?? freshEntry(def, 0).friendship;
    if (base.step >= def.friendship.steps.length) continue;
    const next = advancePath(root, ctx.content, def, base, events);
    if (!cur || !samePath(base, next)) set.push({ pet: id, step: next.step, progress: next.progress, ...(next.seen ? { seen: next.seen } : {}) });
  }
  if (set.length > 0) out.unshift({ type: "pet.befriendStep", payload: { set: set.slice(0, 16) } });
  return out;
};

export const petHandlers = [petBefriendStep, petAdopt, petSetActive, petInteract, petSetCosmetic];
export const petReactions: readonly Reaction[] = [petReaction];

export { activeOf, bondLevel, entryOf, PET_RULES, petIds, SLOT_BOND_LEVEL, visible } from "./model";
export { advancePath, PATH_EVENT_MAP, PATH_STATE_TYPES } from "./path";
export { petPoses, PET_SIM_TICK_MS, strangerDefIx, strangerUid, type PetActor, type PetSimInput, type PetSimState } from "./sim";
