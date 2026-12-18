import { conflictAction, SLOT_INFO, SLOTS, type Action, type Slot } from "./regions";
import type { PartDef } from "./types";

/**
 * Conflict resolution (docs/13 §3.6): no prohibitions, only resolutions. First `hidesSlots`, then for each slot pair
 * whose masks intersect, the action from the matrix. An intersection undefined in the matrix (".") is a content error;
 * at runtime the lower-priority part is hidden.
 */

export interface ResolvedAction {
  readonly a: Slot;
  readonly b: Slot;
  readonly action: Action;
  readonly mask: number;
}

export interface Resolution {
  /** Visible parts. */
  readonly parts: Partial<Record<Slot, PartDef>>;
  /** Hidden slots (the selection stays saved). */
  readonly hidden: Slot[];
  readonly actions: ResolvedAction[];
  /** Undefined intersections (the content validator counts them as errors). */
  readonly undefinedConflicts: ResolvedAction[];
}

const ACTION_ORDER: readonly string[] = ["V", "R", "M", "Y", "Y/K", "K", "K/I", "I", "G"];

export function intersection(a: PartDef, b: PartDef): number {
  const occA = a.occupies ?? 0, occB = b.occupies ?? 0;
  return ((a.covers & (b.covers | b.needs | occB)) | (b.covers & (a.covers | a.needs | occA)) | (occA & occB)) >>> 0;
}

export function resolveOutfit(input: Partial<Record<Slot, PartDef>>): Resolution {
  const hidden = new Set<Slot>();
  for (const s of SLOTS) {
    const p = input[s];
    if (!p) continue;
    for (const h of p.hidesSlots) if (h !== s) hidden.add(h);
  }
  const parts: Partial<Record<Slot, PartDef>> = {};
  for (const s of SLOTS) if (input[s] && !hidden.has(s)) parts[s] = input[s];
  const actions: ResolvedAction[] = [];
  const undef: ResolvedAction[] = [];
  const present = SLOTS.filter((s) => parts[s]);
  for (let i = 0; i < present.length; i++) {
    for (let j = i + 1; j < present.length; j++) {
      const a = present[i]!, b = present[j]!;
      if (!parts[a] || !parts[b]) continue;
      const m = intersection(parts[a]!, parts[b]!);
      if (!m) continue;
      const act = conflictAction(a, b);
      if (act === "." || act === "G") {
        if (act === ".") undef.push({ a, b, action: ".", mask: m });
        // the lower-priority part is hidden; the game continues
        const lose = SLOT_INFO[a].priority <= SLOT_INFO[b].priority ? a : b;
        hidden.add(lose);
        delete parts[lose];
        actions.push({ a, b, action: "G", mask: m });
      } else actions.push({ a, b, action: act, mask: m });
    }
  }
  actions.sort((x, y) => ACTION_ORDER.indexOf(x.action) - ACTION_ORDER.indexOf(y.action));
  return { parts, hidden: [...hidden].sort(), actions, undefinedConflicts: undef };
}
