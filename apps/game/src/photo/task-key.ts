import { event, quest, type ContentLookup } from "@minik/core";
import type { Quest, SaveRoot } from "@minik/schema";

/**
 * Active quest/theme for the photo novelty key (docs/24 §3.2 rule 8, docs/31 §3.13; pure).
 * The key is the definition's content index (its position in the content list; not tied to the ID table in the save).
 * Priority: an open `photo_take` quest (what the player is doing right now), otherwise this week's theme.
 * If neither exists, undefined: core uses the dominant subject tag in the frame.
 */

/** Theme keys are in a range separate from quest indices (the quest count is far below it). */
export const THEME_KEY_BASE = 1 << 16;

export function photoTaskKey(root: SaveRoot, content: ContentLookup, date: event.EventDate): number | undefined {
  const list = content.withPrefix?.("qst") ?? [];
  for (const e of quest.questsOf(root).active) {
    const def = content.get<Quest>(e.id);
    const step = def?.steps?.[e.step];
    if (!step) continue;
    const open = step.objectives.some((o, i) => o.type === "photo_take" && (e.progress[i] ?? 0) < o.count);
    const ix = list.indexOf(e.id);
    if (open && ix >= 0) return ix;
  }
  const theme = event.weeklyTheme(content, date);
  return theme ? THEME_KEY_BASE + theme.slot : undefined;
}
