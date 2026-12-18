import type { NpcPictogram, SaveRoot } from "@minik/schema";
import type { z } from "zod";
import type { ContentLookup } from "../../ports";
import { actionCounter, anchorIndex, defIdOf, evalCondition, instanceKey, islandLevel, lastOfferSeq, NPC_RULES, npcDef, openRequestCount } from "./model";
import { coinReward, isMet, storyGateOpen, unmet } from "./objectives";

/** Pure selectors (docs/46 §3.6): the UI and shell read these instead of walking the raw NPC branch. */

/** NPCs whose condition is met but that are not unlocked yet (the shell/progression derives `npc.unlock`). */
export function npcUnlockable(root: SaveRoot, content: ContentLookup, candidates: readonly string[]): string[] {
  return candidates.filter((id) => {
    const def = npcDef(content, id);
    if (!def || anchorIndex(root, id) >= 0) return false;
    return !def.unlock || evalCondition(root, content, def.unlock);
  });
}

/** Whether it is time for a new request attempt (action counter, open request limit; no clock). */
export function npcOfferDue(root: SaveRoot): boolean {
  return openRequestCount(root) < NPC_RULES.maxOpen && actionCounter(root) - lastOfferSeq(root) >= NPC_RULES.offerEvery;
}

/** Illustrated request bubble (docs/20 §3.5 anatomy): image of the requested thing, condition pictogram, count dots, reward image. */
export interface NpcBubble {
  npc: string;
  def: string;
  rid: number;
  id: string;
  picture: string;
  pictogram?: z.infer<typeof NpcPictogram>;
  /** Count: 1-5 dots, a filling bar beyond that. */
  count: number;
  /** Current progress (in units of the count). */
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

/** Whether the resident's next story step can be advanced now. */
export function npcStoryReady(root: SaveRoot, content: ContentLookup, defId: string, islandIx = 0): boolean {
  const ix = anchorIndex(root, defId);
  const def = npcDef(content, defId);
  if (ix < 0 || !def?.story) return false;
  const e = root.npcs[ix]!;
  const step = def.story[e.storyStep];
  if (!step || !storyGateOpen(root, content, def, step, e, islandIx)) return false;
  return isMet(unmet(root, content, step, { homeId: def.home, islandIx }));
}
