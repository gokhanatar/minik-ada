import { event, quest, type ContentLookup } from "@minik/core";
import type { Quest, SaveRoot } from "@minik/schema";

/**
 * Foto yenilik anahtarı için etkin görev/tema (docs/24 §3.2 kural 8, docs/31 §3.13; saf).
 * Anahtar, tanımın içerik indeksidir (içerik listesindeki sıra; kayıtta kimlik tablosuna bağlı değil).
 * Öncelik: açık bir `photo_take` görevi (oyuncunun o an yaptığı iş), yoksa bu haftanın teması.
 * İkisi de yoksa undefined: core karedeki baskın konu etiketini kullanır.
 */

/** Tema anahtarları görev indekslerinden ayrı aralıkta (görev sayısı bunun çok altında). */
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
