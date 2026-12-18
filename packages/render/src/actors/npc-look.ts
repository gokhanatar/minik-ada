import { HAIR_IXS, SKIN_IXS, type OutfitInput, type PartDef, type Slot } from "@minik/character";

/**
 * NPC appearance (plan §3.6 "same as the character part system + seeded random variation",
 * docs/20 §3.1): the `appearance` seed in the content (+ the visit seed for visitors) picks parts
 * and colors. Pure and deterministic: the same seed gives the same outfit on every device. Only
 * parts whose `for` field contains `npc` (or that have no such field) are used.
 */

export interface NpcAppearance {
  readonly appearanceSeed: number;
  readonly palette: readonly number[];
  /** Percentage scale (50..120); child types are small. */
  readonly scale?: number | undefined;
}

export interface NpcLook {
  readonly input: OutfitInput;
  /** Cache key: the same key gives the same mesh. */
  readonly key: string;
  /** World scale (1 = adult character). */
  readonly scale: number;
}

type PartLike = PartDef & { readonly for?: readonly string[] };

function rng(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Required slots always, optional ones by probability. */
const PLAN: ReadonlyArray<readonly [Slot, number]> = [
  ["hair", 0.92],
  ["top", 1],
  ["bottom", 1],
  ["shoes", 1],
  ["hat", 0.3],
  ["glasses", 0.2],
  ["bag", 0.22],
];

export function npcLook(parts: readonly PartLike[], app: NpcAppearance, variant = 0): NpcLook {
  const r = rng((app.appearanceSeed ^ Math.imul(variant >>> 0, 0x85ebca6b)) >>> 0);
  const pal = app.palette.length ? app.palette : [24];
  const usable = parts.filter((p) => !p.for || p.for.includes("npc"));
  const chosen: Partial<Record<Slot, PartDef>> = {};
  const colors: Partial<Record<Slot, readonly number[]>> = {};
  const keyParts: string[] = [];
  let pi = Math.floor(r() * pal.length);
  for (const [slot, chance] of PLAN) {
    const pool = usable.filter((p) => p.slot === slot).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const roll = r();
    if (!pool.length || roll >= chance) continue;
    const part = pool[Math.floor(r() * pool.length)]!;
    chosen[slot] = part;
    let cols: number[];
    if (slot === "hair") cols = [HAIR_IXS[Math.floor(r() * HAIR_IXS.length)]!];
    else {
      cols = [];
      for (let c = 0; c < part.colorChannels; c++) cols.push(pal[pi++ % pal.length]!);
    }
    colors[slot] = cols;
    keyParts.push(`${part.id}:${cols.join(".")}`);
  }
  const skin = SKIN_IXS[Math.floor(r() * SKIN_IXS.length)]!;
  const scale = Math.max(50, Math.min(120, app.scale ?? 100)) / 100;
  return { input: { parts: chosen, colors, skin, detail: 1 }, key: `${skin}|${keyParts.join("|")}`, scale };
}
