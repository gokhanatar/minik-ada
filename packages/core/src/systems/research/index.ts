import { ContentId, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex, internId } from "../../shared/id-table";

/**
 * Kütüphane araştırması (docs/65). Bedel yalnızca İlham (türetilmiş `economy.spend`). Şartlar:
 * AS >= minAs, kademe <= Kütüphane kademesi, aynı daldaki ön koşul düğümleri. Anında (K15);
 * geri alınmaz (docs/46 §3.3). Açılım yalnızca ekler; `research.done` yalnızca büyür.
 */

const ILHAM = "cur.unlock.ilham_01";
const RESEARCH_EP = 3;

interface ResearchDef {
  branch: string;
  tier: number;
  requires: string[];
  minAs: number;
  cost: { inspire: number };
  unlocks: unknown[];
}

const Unlock = z.object({ id: ContentId });
type Unlock = z.infer<typeof Unlock>;

const nodeOf = (content: ContentLookup, id: string) => {
  const d = content.get<ResearchDef>(id);
  return d && typeof d.tier === "number" && typeof d.branch === "string" ? d : undefined;
};

/** Araştırılabilir en yüksek kademe: kurulu binaların seviye `capacity["research.tier"]` en büyüğü (Kütüphane). */
export function researchTier(root: SaveRoot, content: ContentLookup): number {
  let tier = 0;
  for (const b of root.buildings) {
    const cap = content.get<{ levels?: { capacity?: Record<string, number> }[] }>(root.idTable[b.defIx] ?? "")?.levels?.[b.level - 1]?.capacity;
    tier = Math.max(tier, cap?.["research.tier"] ?? 0);
  }
  return tier;
}

const isDone = (root: SaveRoot, id: string) => {
  const ix = idIndex(root, id);
  return ix >= 0 && root.research.done.includes(ix);
};

export const researchUnlock: CommandHandler<Unlock> = {
  type: "research.unlock",
  schema: Unlock,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const d = nodeOf(ctx.content, p.id);
    if (!d) return reject("unknown_research", p.id);
    if (isDone(root, p.id)) return reject("already_done");
    if ((root.islands[0]?.level ?? 1) < d.minAs) return reject("as_low", String(d.minAs));
    if (researchTier(root, ctx.content) < d.tier) return reject("library_tier", String(d.tier));
    for (const req of d.requires) if (!isDone(root, req)) return reject("requires", req);
    const ix = idIndex(root, ILHAM);
    if ((ix < 0 ? 0 : root.wallet.currencies[String(ix)] ?? 0) < d.cost.inspire) return reject("insufficient", ILHAM);
    return null;
  },
  apply(root, p, ctx) {
    const d = nodeOf(ctx.content, p.id)!;
    const { root: r0, ix } = internId(root, p.id);
    const r: SaveRoot = { ...r0, research: { ...r0.research, done: [...r0.research.done, ix].sort((a, b) => a - b) } };
    return {
      root: r,
      events: [{ type: "research.unlocked", data: { id: p.id, branch: d.branch, tier: d.tier } }],
      inverse: [],
      derived: [
        { type: "economy.spend", payload: { id: ILHAM, n: d.cost.inspire, reason: "research" } },
        { type: "gather.effort", payload: { n: RESEARCH_EP, cat: "research" } },
      ],
    };
  },
};

export const researchHandlers = [researchUnlock];
