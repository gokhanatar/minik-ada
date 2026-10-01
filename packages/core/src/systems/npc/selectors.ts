import type { NpcPictogram, SaveRoot } from "@minik/schema";
import type { z } from "zod";
import type { ContentLookup } from "../../ports";
import { actionCounter, anchorIndex, defIdOf, evalCondition, instanceKey, islandLevel, lastOfferSeq, NPC_RULES, npcDef, openRequestCount } from "./model";
import { coinReward, isMet, storyGateOpen, unmet } from "./objectives";

/** Saf seçiciler (docs/46 §3.6): UI ve kabuk bunları okur, ham NPC dalında gezinmez. */

/** Koşulu sağlanmış ama henüz açılmamış NPC'ler (kabuk/ilerleme `npc.unlock` türetir). */
export function npcUnlockable(root: SaveRoot, content: ContentLookup, candidates: readonly string[]): string[] {
  return candidates.filter((id) => {
    const def = npcDef(content, id);
    if (!def || anchorIndex(root, id) >= 0) return false;
    return !def.unlock || evalCondition(root, content, def.unlock);
  });
}

/** Yeni istek denemesi zamanı geldi mi (eylem sayacı, açık istek sınırı; saat yok). */
export function npcOfferDue(root: SaveRoot): boolean {
  return openRequestCount(root) < NPC_RULES.maxOpen && actionCounter(root) - lastOfferSeq(root) >= NPC_RULES.offerEvery;
}

/** Resimli istek balonu (docs/20 §3.5 anatomi): istenen şeyin resmi, koşul piktogramı, adet noktaları, ödül resmi. */
export interface NpcBubble {
  npc: string;
  def: string;
  rid: number;
  id: string;
  picture: string;
  pictogram?: z.infer<typeof NpcPictogram>;
  /** Adet: 1-5 nokta, fazlası dolan çubuk. */
  count: number;
  /** Şu anki ilerleme (adet cinsinden). */
  have: number;
  ready: boolean;
  reward: { coin: number };
  labelKey: string;
}

export function npcOpenRequests(root: SaveRoot, content: ContentLookup, islandIx = 0): NpcBubble[] {
  const out: NpcBubble[] = [];
  for (const e of root.npcs) {
    if (!e.request) continue;
    const defId = defIdOf(root, e) ?? "";
    const def = npcDef(content, defId);
    const t = def?.requests?.find((r) => r.id === e.request!.id);
    if (!def || !t) continue;
    const u = unmet(root, content, t, { homeId: def.home, progress: e.request.progress, islandIx });
    const count = t.objectives.reduce((s, o) => s + o.count, 0) + (t.give ?? []).reduce((s, g) => s + g.n, 0);
    const missing = u.objectives.length + u.give.length;
    const parts = t.objectives.length + (t.give?.length ?? 0);
    out.push({
      npc: instanceKey(root, e),
      def: defId,
      rid: e.request.rid,
      id: t.id,
      picture: t.picture,
      ...(t.pictogram ? { pictogram: t.pictogram } : {}),
      count,
      have: parts === 0 ? count : Math.floor((count * (parts - missing)) / parts),
      ready: isMet(u),
      reward: { coin: coinReward(islandLevel(root, islandIx), t.coinMul ?? 100) },
      labelKey: t.labelKey,
    });
  }
  return out.sort((a, b) => a.rid - b.rid);
}

/** Sakinin sıradaki öykü adımı şimdi ilerletilebilir mi. */
export function npcStoryReady(root: SaveRoot, content: ContentLookup, defId: string, islandIx = 0): boolean {
  const ix = anchorIndex(root, defId);
  const def = npcDef(content, defId);
  if (ix < 0 || !def?.story) return false;
  const e = root.npcs[ix]!;
  const step = def.story[e.storyStep];
  if (!step || !storyGateOpen(root, content, def, step, e, islandIx)) return false;
  return isMet(unmet(root, content, step, { homeId: def.home, islandIx }));
}
