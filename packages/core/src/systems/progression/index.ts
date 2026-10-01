import { count, int, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { levelForCp } from "../../shared/progression";

/**
 * İlerleme (docs/24, plan §3.2): CP ve Ada Seviyesi. Komutlar yalnızca türetilmiş olarak gelir
 * (yerleştirme, kurma, keşif...). AS geri düşmez; CP ters komutla düşer (docs/46 §3.4).
 */

const Mark = z.object({ defIx: int().min(0), cp: count(), island: int().min(0).max(7).default(0) });
type Mark = z.infer<typeof Mark>;

function withIsland(root: SaveRoot, ix: number, fn: (i: SaveRoot["islands"][number]) => SaveRoot["islands"][number]): SaveRoot {
  return { ...root, islands: root.islands.map((isl, k) => (k === ix ? fn(isl) : isl)) };
}

export const progressionMarkUnique: CommandHandler<Mark> = {
  type: "progression.markUnique",
  schema: Mark,
  undoable: true,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    return null;
  },
  apply(root, p, ctx) {
    const isl = root.islands[p.island]!;
    if (isl.uniqueSeen.includes(p.defIx)) return { root, events: [], inverse: [] };
    const cp = isl.cp + p.cp;
    const level = Math.max(isl.level, levelForCp(cp, ctx.limits.asCap));
    const r = withIsland(root, p.island, (i) => ({ ...i, cp, level, uniqueSeen: [...i.uniqueSeen, p.defIx].sort((a, b) => a - b) }));
    const events = [{ type: "progression.cpGained", data: { n: p.cp, cp } }];
    if (level > isl.level) events.push({ type: "progression.levelUp", data: { n: level, cp } });
    return { root: r, events, inverse: [{ type: "progression.unmarkUnique", payload: p }] };
  },
};

export const progressionUnmarkUnique: CommandHandler<Mark> = {
  type: "progression.unmarkUnique",
  schema: Mark,
  undoable: true,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    return null;
  },
  apply(root, p) {
    const isl = root.islands[p.island]!;
    if (!isl.uniqueSeen.includes(p.defIx)) return { root, events: [], inverse: [] };
    const r = withIsland(root, p.island, (i) => ({ ...i, cp: Math.max(0, i.cp - p.cp), uniqueSeen: i.uniqueSeen.filter((x) => x !== p.defIx) }));
    return { root: r, events: [], inverse: [{ type: "progression.markUnique", payload: p }] };
  },
};

export const progressionHandlers = [progressionMarkUnique, progressionUnmarkUnique];
