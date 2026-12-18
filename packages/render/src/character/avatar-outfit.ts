import { compileOutfit, SLOTS, type CharacterMesh, type OutfitInput, type PartDef, type Slot } from "@minik/character";

/**
 * Character branch in the save -> input for the dress-up compiler (docs/13 §3.10, docs/47 §4.2.3).
 * Parts are stored as idTable indices (defIx); a part missing from the content or with a mismatched
 * slot is skipped (the game goes on). With no outfit at all (first profile), the default look is used;
 * required slots (top, bottom) are always filled with the default part when empty. Pure: knows nothing of Babylon.
 */

export interface AvatarState {
  body?: { skin: number } | undefined;
  current?: { parts: Partial<Record<string, number>>; colors: Partial<Record<string, readonly number[]>> } | undefined;
}

export interface PartLookup {
  get<T = unknown>(id: string): T | undefined;
}

/** First profile look (same as the Geo Studio default). */
export const DEFAULT_LOOK: Readonly<Partial<Record<Slot, string>>> = {
  hair: "cpart.hair.bob_01",
  top: "cpart.top.tee_01",
  bottom: "cpart.bottom.pants_01",
  shoes: "cpart.shoes.sneaker_01",
};
const REQUIRED: readonly Slot[] = ["top", "bottom"];
const SLOT_SET = new Set<string>(SLOTS);

function partOf(content: PartLookup, id: string | undefined, slot: Slot): PartDef | undefined {
  if (!id) return undefined;
  const d = content.get<PartDef>(id);
  return d && d.slot === slot && d.fit ? d : undefined;
}

export function avatarOutfit(ch: AvatarState, idTable: readonly string[], content: PartLookup): OutfitInput {
  const parts: Partial<Record<Slot, PartDef>> = {};
  const colors: Partial<Record<Slot, readonly number[]>> = {};
  const cur = ch.current;
  if (!cur) {
    for (const [s, id] of Object.entries(DEFAULT_LOOK) as [Slot, string][]) {
      const p = partOf(content, id, s);
      if (p) parts[s] = p;
    }
  } else {
    for (const [s, ix] of Object.entries(cur.parts)) {
      if (!SLOT_SET.has(s) || ix === undefined) continue;
      const p = partOf(content, idTable[ix], s as Slot);
      if (p) parts[s as Slot] = p;
    }
    for (const [s, c] of Object.entries(cur.colors)) if (SLOT_SET.has(s) && c && c.length) colors[s as Slot] = c;
  }
  for (const s of REQUIRED) if (!parts[s]) {
    const p = partOf(content, DEFAULT_LOOK[s], s);
    if (p) parts[s] = p;
  }
  const out: { parts: typeof parts; colors: typeof colors; skin?: number } = { parts, colors };
  if (ch.body) out.skin = ch.body.skin;
  return out;
}

/** Compile key: same key = same mesh (avoids needless recompiles). */
export function avatarKey(ch: AvatarState): string {
  return JSON.stringify([ch.body?.skin ?? null, ch.current?.parts ?? null, ch.current?.colors ?? null]);
}

export function compileAvatar(ch: AvatarState, idTable: readonly string[], content: PartLookup): CharacterMesh {
  return compileOutfit(avatarOutfit(ch, idTable, content));
}
