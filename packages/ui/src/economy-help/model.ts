/**
 * "Where to find it" contract (resource/Coins/Inspiration help). The UI knows no content IDs: the game feature
 * (`apps/game/src/features/economy-help`) derives the ways from content and provides them via `registerEconomyHelp`.
 * The explanation is pictorial (way type pictogram + thumbnail + arrow); text is supplementary.
 */

export type WayKind = "gather" | "craft" | "npc" | "market" | "quest" | "daily" | "collection" | "explore" | "event" | "activity" | "social";

export interface HelpWay {
  kind: WayKind;
  /** Definition ID that has a thumbnail (building, decor, resource); pictogram only if missing. */
  ref?: string;
  /** Crafting inputs: material IDs (drawn with the catalog icon). */
  inputs?: readonly string[];
  /** Whether it is ready on the island (building built / spot exists); drawn faded if false. */
  here?: boolean;
}

export interface EconomyHelpSource {
  /** Ways to earn the resource (or currency); ordered, at most a few. */
  ways(id: string): readonly HelpWay[];
}

let source: EconomyHelpSource | null = null;

/** Provided by the game feature at setup (like a panel registration; without touching bootstrap). */
export function registerEconomyHelp(s: EconomyHelpSource | null): void {
  source = s;
}

export function economyWays(id: string): readonly HelpWay[] {
  return source?.ways(id) ?? [];
}

export const MAX_WAYS = 8;

/** Drops duplicates, keeps at most `MAX_WAYS` ways. */
export function trimWays(ways: readonly HelpWay[]): HelpWay[] {
  const seen = new Set<string>();
  const out: HelpWay[] = [];
  for (const w of ways) {
    const key = `${w.kind}|${w.ref ?? ""}|${(w.inputs ?? []).join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(w);
    if (out.length >= MAX_WAYS) break;
  }
  return out;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bubble position: centered below the anchor (above it if it does not fit), clamped to the visible area.
 * The returned `below` sets the arrow direction.
 */
export function bubblePlace(anchor: Box, size: { w: number; h: number }, view: { w: number; h: number }, gap = 8, edge = 8): { left: number; top: number; below: boolean; arrow: number } {
  const cx = anchor.x + anchor.w / 2;
  let left = cx - size.w / 2;
  left = Math.max(edge, Math.min(view.w - size.w - edge, left));
  const spaceBelow = view.h - (anchor.y + anchor.h) - gap - edge;
  const below = spaceBelow >= size.h || spaceBelow >= anchor.y - gap - edge;
  let top = below ? anchor.y + anchor.h + gap : anchor.y - gap - size.h;
  top = Math.max(edge, Math.min(view.h - size.h - edge, top));
  const arrow = Math.max(14, Math.min(size.w - 14, cx - left));
  return { left, top, below, arrow };
}
