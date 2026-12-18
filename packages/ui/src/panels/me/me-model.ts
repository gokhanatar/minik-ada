import type { UiCommand } from "../../types";

/**
 * Me panel contract (docs/66 İP-05, plan §5.3). The UI knows no content IDs: the game feature
 * (`apps/game/src/features/me`) turns state and content into this view and passes it as the panel
 * argument `source`. IDs are opaque to the UI; the panel only puts them back into command payloads.
 * Thumbnails are requested by key (part renders bake offscreen and are announced when ready).
 */

export interface Swatch {
  /** Character color index (ColorIx 0..63). */
  ix: number;
  /** CSS color. */
  css: string;
}

export interface ChannelView {
  /** Current color of the channel. */
  ix: number;
  options: readonly Swatch[];
}

export interface PartView {
  id: string;
  /** Thumbnail key. */
  thumb: string;
  nameKey: string;
  owned: boolean;
}

export interface SlotView {
  slot: string;
  /** Required slot: no "empty" tile (docs/13 §3.6). */
  required: boolean;
  equipped: string | null;
  /** Picture of the strip tile: the worn part or the slot's first part. */
  thumb: string;
  parts: readonly PartView[];
  /** Color channels of the worn part (1..3); no color button if empty. */
  channels: readonly ChannelView[];
}

export interface OutfitSlotView {
  index: number;
  /** Thumbnail of the saved slot; null = empty slot. */
  thumb: string | null;
  /** The slot matches the outfit currently worn. */
  current: boolean;
}

export interface AffinityView {
  id: string;
  /** 1..10. */
  level: number;
  /** Progress to the next level, per mille (0..1000); 1000 at level 10. */
  fill: number;
  labelKey: string;
  /** CSS color. */
  tint: string;
}

export type PetMode = "follow" | "roam" | "rest";

export interface CosmeticSlotView {
  slot: string;
  locked: boolean;
  equipped: string | null;
  options: readonly { id: string; thumb: string }[];
}

export interface PetView {
  /** uid of the adopted pet; 0 if not befriended. */
  uid: number;
  nameKey: string;
  species: string;
  /** CSS colors (body, secondary, accent). */
  colors: readonly string[];
  owned: boolean;
  mode: PetMode;
  /** Friendship path: completed / total stages (a dot row for a pet not yet befriended). */
  step: number;
  steps: number;
  /** Bond level 1..5. */
  bond: number;
  cosmetics: readonly CosmeticSlotView[];
}

export interface MeView {
  /** Thumbnail key of the character in the mirror (changes when the outfit changes). */
  mirror: string;
  slots: readonly SlotView[];
  skin: ChannelView;
  outfits: readonly OutfitSlotView[];
  affinities: readonly AffinityView[];
  pets: readonly PetView[];
  /** Max active pets on the island at once. */
  activeMax: number;
}

export interface MeSource {
  view(): MeView;
  /** Called when the view changes (once immediately on subscribe). */
  subscribe(fn: (v: MeView) => void): () => void;
  /** Picture URL if ready; null otherwise (the picture enters the bake queue). */
  thumb(key: string): string | null;
  onThumb(fn: () => void): () => void;
}

export function isMeSource(v: unknown): v is MeSource {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Record<string, unknown>;
  return typeof s["view"] === "function" && typeof s["subscribe"] === "function" && typeof s["thumb"] === "function" && typeof s["onThumb"] === "function";
}

// --- Commands (the payload format belongs to the core systems: character.*, pet.*) ---

export const equipCmd = (slot: string, part: string | null): UiCommand => ({ type: "character.equip", payload: { slot, part } });
export const colorCmd = (slot: string, colors: readonly number[]): UiCommand => ({ type: "character.setColor", payload: { slot, colors: [...colors] } });
export const saveOutfitCmd = (index: number, maxSlots: number): UiCommand => ({ type: "character.saveOutfit", payload: { index, maxSlots } });
export const applyOutfitCmd = (index: number): UiCommand => ({ type: "character.applyOutfit", payload: { index } });
export const cosmeticCmd = (uid: number, slot: string, id: string | null): UiCommand => ({ type: "pet.setCosmetic", payload: { uid, slot, id } });

/** Mode picker: "rest" removes it from active; the others bring it out onto the island and write the mode (docs/21 §3.5). */
export function petModeCmd(uid: number, mode: PetMode): UiCommand {
  return mode === "rest" ? { type: "pet.setActive", payload: { uid, active: false } } : { type: "pet.setActive", payload: { uid, active: true, mode } };
}

/** A new color for one channel: the other channels are kept. */
export function withChannel(channels: readonly ChannelView[], k: number, ix: number): number[] {
  return channels.map((c, i) => (i === k ? ix : c.ix));
}

/**
 * Target of the save button: the first empty slot (slots fill without gaps); null if all are full
 * (the player holds a full one to overwrite it). Also null if the current outfit is already saved.
 */
export function nextSaveIndex(outfits: readonly OutfitSlotView[]): number | null {
  if (outfits.some((o) => o.current)) return null;
  const free = outfits.find((o) => o.thumb === null);
  return free ? free.index : null;
}

/** Affinity level pips (10): the filled count. */
export const levelPips = (level: number): boolean[] => Array.from({ length: 10 }, (_, i) => i < level);

/** Whether the pet has an active cosmetic slot (at least one unlocked and with options). */
export const hasCosmetics = (p: PetView): boolean => p.cosmetics.length > 0;
