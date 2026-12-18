import { ContentId, Emblem, int, OUTFIT_SLOTS_MAX, Outfit, Slot, type Character, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler, Ctx } from "../../commands/types";
import { reject } from "../../commands/types";
import { idIndex, internId } from "../../shared/id-table";

/**
 * Character appearance (docs/12 §3.3, docs/13 §3.11): wear/remove parts, color, save to an outfit slot
 * and wear from a slot. All undoable; the inverse command carries the previous value (`mode: "undo"` raw path).
 * Geometry is not this system's job; the state is only the part ID (defIx) and palette index.
 * The number of outfit slots depends on the House level; until the House system is wired in, the max slot count comes in the payload.
 */

/** Required slots: cannot be emptied (docs/13 §3.6). */
export const REQUIRED_SLOTS: readonly Slot[] = ["top", "bottom"];
/** Slots that can wear a geometry part (eyes/brows/face are textures and skin is a color channel). */
const EQUIPPABLE = new Set<Slot>(["hair", "beard", "top", "jacket", "bottom", "shoes", "hat", "glasses", "earring", "necklace", "wrist", "bag", "mask", "back", "effect"]);

const CharColor = int().min(0).max(63);
const Mode = z.enum(["normal", "undo"]).default("normal");

const Equip = z.object({ slot: Slot, part: ContentId.nullable(), mode: Mode });
type Equip = z.infer<typeof Equip>;
const SetColor = z.object({ slot: z.union([Slot, z.literal("skin")]), colors: z.array(CharColor).min(1).max(3).nullable(), mode: Mode });
type SetColor = z.infer<typeof SetColor>;
const SaveOutfit = z.object({
  index: int().min(0).max(OUTFIT_SLOTS_MAX - 1),
  maxSlots: int().min(1).max(OUTFIT_SLOTS_MAX),
  emblem: Emblem.optional(),
  /** Undo path only: the slot's previous state (null = remove the slot). */
  restore: Outfit.nullable().optional(),
});
type SaveOutfit = z.infer<typeof SaveOutfit>;
const ApplyOutfit = z.object({ index: int().min(0).max(OUTFIT_SLOTS_MAX - 1).optional(), restore: Outfit.optional() });
type ApplyOutfit = z.infer<typeof ApplyOutfit>;

interface PartDefLike {
  slot?: string;
  origin?: string;
  unlock?: unknown;
}

const EMPTY: Outfit = { parts: {}, colors: {} };

function current(root: SaveRoot): Outfit {
  return root.character.current ?? EMPTY;
}

function withChar(root: SaveRoot, patch: Partial<Character>): SaveRoot {
  return { ...root, character: { ...root.character, ...patch } };
}

function owns(root: SaveRoot, ctx: Ctx, id: string): boolean {
  const def = ctx.content.get<PartDefLike>(id);
  if (!def) return false;
  if (def.origin === "base" && def.unlock === undefined) return true;
  const ix = idIndex(root, id);
  return ix >= 0 && root.inventory.cparts.includes(ix);
}

function cloneOutfit(o: Outfit): Outfit {
  const out: Outfit = { parts: { ...o.parts }, colors: Object.fromEntries(Object.entries(o.colors).map(([k, v]) => [k, [...(v ?? [])]])) };
  if (o.name !== undefined) out.name = o.name;
  if (o.emblem) out.emblem = [...o.emblem] as [number, number, number];
  if (o.print) out.print = { ...o.print };
  return out;
}

export const characterEquip: CommandHandler<Equip> = {
  type: "character.equip",
  schema: Equip,
  undoable: true,
  stack: "island",
  important: false,
  labelKey: "undo.character.equip",
  validate(root, p, ctx) {
    if (!EQUIPPABLE.has(p.slot)) return reject("slot_not_equippable", p.slot);
    if (p.part === null) {
      if (p.mode === "normal" && REQUIRED_SLOTS.includes(p.slot)) return reject("slot_required", p.slot);
      return null;
    }
    const def = ctx.content.get<PartDefLike>(p.part);
    if (!def) return reject("unknown_part", p.part);
    if (def.slot !== p.slot) return reject("wrong_slot", p.part);
    if (p.mode === "normal" && !owns(root, ctx, p.part)) return reject("not_owned", p.part);
    return null;
  },
  apply(root, p) {
    const cur = current(root);
    const prevIx = cur.parts[p.slot];
    const prev = prevIx !== undefined ? (root.idTable[prevIx] ?? null) : null;
    let r = root;
    const parts = { ...cur.parts };
    if (p.part === null) delete parts[p.slot];
    else {
      const { root: r0, ix } = internId(root, p.part);
      r = r0;
      parts[p.slot] = ix;
    }
    r = withChar(r, { current: { ...cur, parts } });
    return {
      root: r,
      events: [{ type: "character.equipped", data: { slot: p.slot, part: p.part } }],
      inverse: [{ type: "character.equip", payload: { slot: p.slot, part: prev, mode: "undo" } }],
    };
  },
};

export const characterSetColor: CommandHandler<SetColor> = {
  type: "character.setColor",
  schema: SetColor,
  undoable: true,
  stack: "island",
  important: false,
  labelKey: "undo.character.color",
  validate(_root, p) {
    if (p.slot === "skin" && p.colors === null && p.mode === "normal") return reject("skin_required");
    return null;
  },
  apply(root, p) {
    if (p.slot === "skin") {
      const prev = root.character.body?.skin;
      const r =
        p.colors === null
          ? { ...root, character: Object.fromEntries(Object.entries(root.character).filter(([k]) => k !== "body")) as Character }
          : withChar(root, { body: { skin: p.colors[0]!, proportions: 0 } });
      return {
        root: r,
        events: [{ type: "character.colored", data: { slot: "skin" } }],
        inverse: [{ type: "character.setColor", payload: { slot: "skin", colors: prev === undefined ? null : [prev], mode: "undo" } }],
      };
    }
    const cur = current(root);
    const slot = p.slot;
    const prev = cur.colors[slot];
    const colors = { ...cur.colors };
    if (p.colors === null) delete colors[slot];
    else colors[slot] = [...p.colors];
    return {
      root: withChar(root, { current: { ...cur, colors } }),
      events: [{ type: "character.colored", data: { slot } }],
      inverse: [{ type: "character.setColor", payload: { slot, colors: prev ? [...prev] : null, mode: "undo" } }],
    };
  },
};

export const characterSaveOutfit: CommandHandler<SaveOutfit> = {
  type: "character.saveOutfit",
  schema: SaveOutfit,
  undoable: true,
  stack: "island",
  important: false,
  labelKey: "undo.character.saveOutfit",
  validate(root, p) {
    const list = root.character.outfits ?? [];
    if (p.restore !== undefined) {
      if (p.index > list.length || (p.restore === null && p.index !== list.length - 1)) return reject("bad_restore");
      return null;
    }
    if (p.index >= p.maxSlots) return reject("slot_locked", String(p.maxSlots));
    if (p.index > list.length) return reject("slot_gap");
    return null;
  },
  apply(root, p) {
    const list = [...(root.character.outfits ?? [])];
    const prev = list[p.index] ?? null;
    if (p.restore !== undefined) {
      if (p.restore === null) list.splice(p.index, 1);
      else list[p.index] = cloneOutfit(p.restore);
      return { root: withChar(root, { outfits: list }), events: [], inverse: [] };
    }
    const snap = cloneOutfit(current(root));
    if (p.emblem) snap.emblem = [...p.emblem] as [number, number, number];
    list[p.index] = snap;
    return {
      root: withChar(root, { outfits: list }),
      events: [{ type: "character.outfitSaved", data: { index: p.index } }],
      inverse: [{ type: "character.saveOutfit", payload: { index: p.index, maxSlots: p.maxSlots, restore: prev ? cloneOutfit(prev) : null } }],
    };
  },
};

export const characterApplyOutfit: CommandHandler<ApplyOutfit> = {
  type: "character.applyOutfit",
  schema: ApplyOutfit,
  undoable: true,
  stack: "island",
  important: false,
  labelKey: "undo.character.applyOutfit",
  validate(root, p) {
    if (p.restore) return null;
    if (p.index === undefined) return reject("no_index");
    if (!(root.character.outfits ?? [])[p.index]) return reject("empty_slot", String(p.index));
    return null;
  },
  apply(root, p, ctx) {
    const prev = cloneOutfit(current(root));
    let next: Outfit;
    if (p.restore) next = cloneOutfit(p.restore);
    else {
      // a part no longer owned or missing from content drops from the slot (the default is worn)
      next = cloneOutfit(root.character.outfits![p.index!]!);
      for (const [slot, ix] of Object.entries(next.parts) as [Slot, number][]) {
        const id = root.idTable[ix];
        if (!id || !owns(root, ctx, id)) delete next.parts[slot];
      }
    }
    return {
      root: withChar(root, { current: next }),
      events: [{ type: "character.outfitApplied", data: { index: p.index ?? -1 } }],
      inverse: [{ type: "character.applyOutfit", payload: { restore: prev } }],
    };
  },
};

export const characterHandlers = [characterEquip, characterSetColor, characterSaveOutfit, characterApplyOutfit];
