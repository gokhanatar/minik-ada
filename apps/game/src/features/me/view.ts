import { DEFAULT_HAIR, DEFAULT_SKIN, HAIR_IXS, SKIN_IXS, type OutfitInput, type PartDef, type Slot as CharSlot } from "@minik/character";
import { AFFINITY_THRESHOLDS, CHARACTER_REQUIRED_SLOTS, pet as petSys } from "@minik/core";
import { cellRgb, TONE_HEX, TONES } from "@minik/geo";
import { AffinityId, OUTFIT_SLOTS_MAX, type Outfit, type Pet, type SaveRoot } from "@minik/schema";

/**
 * Me panel view (docs/66 İP-05): save + content -> the panel's `MeView`. Pure (no Babylon);
 * structurally identical to the panel contract (`packages/ui/src/panels/me/me-model.ts`).
 * Thumbnail keys: `part:<id>` (part on the mannequin), `look:<signature>` (full outfit).
 */

export interface ContentLike {
  get<T = Record<string, unknown>>(id: string): T | undefined;
  withPrefix(prefix: string): string[];
}

interface Swatch {
  ix: number;
  css: string;
}
interface ChannelView {
  ix: number;
  options: readonly Swatch[];
}
export interface MeViewData {
  mirror: string;
  slots: {
    slot: string;
    required: boolean;
    equipped: string | null;
    thumb: string;
    parts: { id: string; thumb: string; nameKey: string; owned: boolean }[];
    channels: ChannelView[];
  }[];
  skin: ChannelView;
  outfits: { index: number; thumb: string | null; current: boolean }[];
  affinities: { id: string; level: number; fill: number; labelKey: string; tint: string }[];
  pets: {
    uid: number;
    nameKey: string;
    species: string;
    colors: string[];
    owned: boolean;
    mode: "follow" | "roam" | "rest";
    step: number;
    steps: number;
    bond: number;
    cosmetics: { slot: string; locked: boolean; equipped: string | null; options: { id: string; thumb: string }[] }[];
  }[];
  activeMax: number;
}

/** Order of the wardrobe strip (docs/13 §3.11); a slot with no part in content is not shown. */
export const SLOT_ORDER: readonly CharSlot[] = ["hair", "top", "bottom", "shoes", "jacket", "hat", "glasses", "bag", "necklace", "wrist", "earring", "beard", "mask", "back"];

/** Defaults for mandatory slots: the character wears these when the save has no outfit. */
export const DEFAULT_PARTS: Readonly<Partial<Record<CharSlot, string>>> = { top: "cpart.top.tee_01", bottom: "cpart.bottom.pants_01", hair: "cpart.hair.bob_01", shoes: "cpart.shoes.sneaker_01" };

/** House level -> outfit slots (docs/12 §3.3): L1 2 .. L5 10; 2 without a House. */
export const HOUSE_ID = "bld.home.house_01";
export function outfitSlotCount(root: SaveRoot): number {
  const ix = root.idTable.indexOf(HOUSE_ID);
  const lv = ix < 0 ? 0 : Math.max(0, ...root.buildings.filter((b) => b.defIx === ix).map((b) => b.level));
  return Math.min(OUTFIT_SLOTS_MAX, Math.max(2, Math.min(5, lv) * 2));
}

const css = (ix: number): string => {
  const [r, g, b] = cellRgb(ix & 15, ix >> 4);
  return `rgb(${r},${g},${b})`;
};
const swatches = (list: readonly number[]): Swatch[] => list.map((ix) => ({ ix, css: css(ix) }));
/** Clothing palette: zone A 12 hues x 4 values (value first: light tones on top). */
export const CLOTH_IXS: readonly number[] = [1, 2, 3, 4].flatMap((v) => TONES.map((_, t) => (v - 1) * 16 + t));
const SKIN_SW = swatches(SKIN_IXS);
const HAIR_SW = swatches(HAIR_IXS);
const CLOTH_SW = swatches(CLOTH_IXS);

/** Affinity color: the hue order rotates with the affinity order (D2 main value). */
const AFF_TINT = (i: number): string => TONE_HEX[TONES[i % TONES.length]!][2];

type PartDefLike = PartDef & { origin?: string; unlock?: unknown; for?: string[]; nameKey?: string };

export function partIds(content: ContentLike): string[] {
  return content.withPrefix("cpart").filter((id) => {
    const d = content.get<PartDefLike>(id);
    return d !== undefined && (d.for === undefined || d.for.includes("player"));
  });
}

export function ownsPart(root: SaveRoot, content: ContentLike, id: string): boolean {
  const d = content.get<PartDefLike>(id);
  if (!d) return false;
  if (d.origin === "base" && d.unlock === undefined) return true;
  const ix = root.idTable.indexOf(id);
  return ix >= 0 && root.inventory.cparts.includes(ix);
}

/** ID form of the current outfit (mandatory slots filled with defaults). */
export function wornParts(root: SaveRoot, content: ContentLike, outfit: Outfit | undefined = root.character.current): Partial<Record<CharSlot, string>> {
  const out: Partial<Record<CharSlot, string>> = {};
  const parts = outfit?.parts ?? {};
  for (const [slot, ix] of Object.entries(parts) as [CharSlot, number][]) {
    const id = root.idTable[ix];
    if (id && content.get(id)) out[slot] = id;
  }
  // If there is no outfit entry at all, the starting look; otherwise only the mandatory slots are filled in.
  const fill = outfit === undefined ? (Object.keys(DEFAULT_PARTS) as CharSlot[]) : (CHARACTER_REQUIRED_SLOTS as readonly CharSlot[]);
  for (const s of fill) if (!out[s] && DEFAULT_PARTS[s] && content.get(DEFAULT_PARTS[s]!)) out[s] = DEFAULT_PARTS[s]!;
  return out;
}

function channelsOf(def: PartDefLike, slot: CharSlot, colors: readonly number[] | undefined): ChannelView[] {
  const n = Math.max(1, Math.min(3, def.colorChannels ?? 1));
  const opts = slot === "hair" ? HAIR_SW : CLOTH_SW;
  return Array.from({ length: n }, (_, k) => ({ ix: colors?.[k] ?? def.defaultColors?.[k] ?? (slot === "hair" ? DEFAULT_HAIR : CLOTH_IXS[0]!), options: k === 0 ? opts : CLOTH_SW }));
}

/** Assembler input (the outfit in the save or a saved slot). */
export function outfitInput(root: SaveRoot, content: ContentLike, outfit: Outfit | undefined = root.character.current): OutfitInput {
  const ids = wornParts(root, content, outfit);
  const parts: Partial<Record<CharSlot, PartDef>> = {};
  for (const [slot, id] of Object.entries(ids) as [CharSlot, string][]) parts[slot] = content.get<PartDef>(id)!;
  const colors: Partial<Record<CharSlot, readonly number[]>> = {};
  for (const [slot, list] of Object.entries(outfit?.colors ?? {}) as [CharSlot, number[]][]) if (list?.length) colors[slot] = list;
  return { parts, colors, skin: root.character.body?.skin ?? DEFAULT_SKIN };
}

/** View signature: same signature, same render (thumbnail cache key). */
export function lookKey(input: OutfitInput): string {
  const parts = Object.entries(input.parts)
    .map(([s, d]) => `${s}=${(d as PartDef).id}`)
    .sort();
  const colors = Object.entries(input.colors ?? {})
    .map(([s, c]) => `${s}=${(c as number[]).join(".")}`)
    .sort();
  return `look:${parts.join(",")}|${colors.join(",")}|${input.skin ?? DEFAULT_SKIN}`;
}

export const partKey = (id: string): string => `part:${id}`;

function petView(root: SaveRoot, content: ContentLike, st: SaveRoot["pets"][number], partsOwned: (id: string) => boolean): MeViewData["pets"][number] | null {
  const id = root.idTable[st.defIx];
  const def = id ? content.get<Pet>(id) : undefined;
  if (!id || !def) return null;
  const active = root.islands[0]?.activePets ?? [];
  const bond = petSys.bondLevel(st.bond);
  const colorIx = st.colors.length ? st.colors : def.defaultColors;
  const cosmetics = st.owned
    ? def.accessorySlots.map((slot) => {
        const eqIx = st.accessories[slot];
        const options = [...root.inventory.items, ...root.inventory.cparts]
          .map((ix) => root.idTable[ix])
          .filter((cid): cid is string => {
            if (!cid) return false;
            const c = content.get<{ tags?: string[]; excludeSpecies?: string[] }>(cid);
            return !!c?.tags?.includes("pet_cosmetic") && !c.excludeSpecies?.includes(def.species) && partsOwned(cid);
          })
          .map((cid) => ({ id: cid, thumb: `item:${cid}` }));
        return { slot, locked: bond < petSys.SLOT_BOND_LEVEL[slot], equipped: eqIx === undefined ? null : (root.idTable[eqIx] ?? null), options };
      })
    : [];
  const isActive = st.uid !== undefined && active.includes(st.uid);
  return {
    uid: st.uid ?? 0,
    nameKey: def.nameKey,
    species: def.species,
    colors: colorIx.map(css),
    owned: st.owned,
    mode: isActive ? (st.mode ?? "roam") : "rest",
    step: st.friendship.step,
    steps: def.friendship.steps.length,
    bond,
    cosmetics,
  };
}

export function buildMeView(root: SaveRoot, content: ContentLike): MeViewData {
  const worn = wornParts(root, content);
  const cur = root.character.current;
  const ids = partIds(content);
  const owned = (id: string) => ownsPart(root, content, id);

  const slots: MeViewData["slots"] = [];
  for (const slot of SLOT_ORDER) {
    const list = ids.filter((id) => content.get<PartDefLike>(id)?.slot === slot);
    if (list.length === 0) continue;
    const equipped = worn[slot] ?? null;
    const eqDef = equipped ? content.get<PartDefLike>(equipped) : undefined;
    slots.push({
      slot,
      required: (CHARACTER_REQUIRED_SLOTS as readonly string[]).includes(slot),
      equipped,
      thumb: partKey(equipped ?? list[0]!),
      parts: list.map((id) => ({ id, thumb: partKey(id), nameKey: content.get<PartDefLike>(id)?.nameKey ?? id, owned: owned(id) })),
      channels: eqDef ? channelsOf(eqDef, slot, cur?.colors[slot]) : [],
    });
  }

  const curKey = lookKey(outfitInput(root, content));
  const saved = root.character.outfits ?? [];
  const max = Math.max(outfitSlotCount(root), saved.length);
  const outfits = Array.from({ length: max }, (_, index) => {
    const o = saved[index];
    if (!o) return { index, thumb: null, current: false };
    const k = lookKey(outfitInput(root, content, o));
    return { index, thumb: k, current: k === curKey };
  });

  const aff = root.character.affinities ?? {};
  const affinities = AffinityId.options.map((id, i) => {
    const st = aff[id];
    const level = st?.level ?? 1;
    const xp = st?.xp ?? 0;
    const lo = AFFINITY_THRESHOLDS[level - 1] ?? 0;
    const hi = AFFINITY_THRESHOLDS[level];
    const fill = hi === undefined ? 1000 : Math.max(0, Math.min(1000, Math.floor(((xp - lo) * 1000) / Math.max(1, hi - lo))));
    return { id, level, fill, labelKey: `ui.me.affinity.${id}`, tint: AFF_TINT(i) };
  });

  const pets = root.pets.map((p) => petView(root, content, p, () => true)).filter((p): p is NonNullable<typeof p> => p !== null);
  // Friends first (save order), then those on the path.
  pets.sort((a, b) => Number(b.owned) - Number(a.owned));

  return {
    mirror: curKey,
    slots,
    skin: { ix: root.character.body?.skin ?? DEFAULT_SKIN, options: SKIN_SW },
    outfits,
    affinities,
    pets,
    activeMax: 3,
  };
}
