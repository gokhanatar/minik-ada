import { ContentId, int, type Npc, type NpcRequest, type NpcState, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { internId } from "../../shared/id-table";
import {
  actionCounter,
  anchorIndex,
  defIdOf,
  evalCondition,
  instanceKey,
  islandLevel,
  lastOfferSeq,
  NPC_RULES,
  npcDef,
  openRequestCount,
  recipeIsFree,
  requestIndex,
  visitorCap,
  visitorCount,
} from "./model";
import { coinCommand, coinReward, feasibleRequests, isMet, rewardCommands, spendCommands, storyGateOpen, unmet } from "./objectives";

/**
 * NPC sistemi (docs/20, docs/46 §3.7 `npc`): açılma, istek, dostluk, öykü. Yazdığı dal `npcs`.
 *
 * Kurallar: istekler eylem sayacıyla üretilir, süresi yoktur (K15); reddetmenin bedeli yoktur;
 * dostluk yalnızca artar. Ödül ve harcama türetilmiş komuttur (`economy.*`, `wallet.*`).
 * Hiçbir NPC komutu geri al yığınına girmez (ödül teslimi geri alınamaz, docs/46 §3.3);
 * tamamlama istek kimliğiyle idempotenttir: ikinci çağrı reddedilir, iz bırakmaz.
 */

const Island = int().min(0).max(7).default(0);
const Unlock = z.object({ npc: ContentId });
const Offer = z.object({ npc: ContentId.optional(), island: Island });
const Complete = z.object({ rid: int().min(1), island: Island });
const Decline = z.object({ rid: int().min(1) });
const Story = z.object({ npc: ContentId, island: Island });
type Unlock = z.infer<typeof Unlock>;
type Offer = z.infer<typeof Offer>;
type Complete = z.infer<typeof Complete>;
type Decline = z.infer<typeof Decline>;
type Story = z.infer<typeof Story>;

const REASON_REQUEST = "npc.request";
const REASON_STORY = "npc.story";

function setNpcs(root: SaveRoot, npcs: NpcState[]): SaveRoot {
  return { ...root, npcs };
}

function freshEntry(defIx: number): NpcState {
  return { defIx, met: true, friendship: 0, storyStep: 0, requestsDone: 0, lastOfferSeq: 0, recipesGiven: 0, recent: [] };
}

export const npcUnlock: CommandHandler<Unlock> = {
  type: "npc.unlock",
  schema: Unlock,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    const def = npcDef(ctx.content, p.npc);
    if (!def) return reject("unknown_npc", p.npc);
    if (anchorIndex(root, p.npc) >= 0) return reject("already_unlocked", p.npc);
    if (def.unlock && !evalCondition(root, ctx.content, def.unlock)) return reject("locked", p.npc);
    return null;
  },
  apply(root, p, ctx) {
    const def = npcDef(ctx.content, p.npc)!;
    const { root: r, ix } = internId(root, p.npc);
    return {
      root: setNpcs(r, [...r.npcs, freshEntry(ix)]),
      events: [{ type: "npc.unlocked", data: { npc: p.npc, kind: def.kind } }],
      inverse: [],
    };
  },
};

interface Requester {
  defId: string;
  def: Npc;
  anchor: number;
  visitor: boolean;
  templates: NpcRequest[];
}

/** İstek sunabilecek NPC'ler; `payload.npc` verilmişse yalnızca o. */
function requesters(root: SaveRoot, content: ContentLookup, p: Offer): Requester[] {
  const out: Requester[] = [];
  const visitorRoom = visitorCount(root) < visitorCap(islandLevel(root, p.island));
  root.npcs.forEach((e, anchor) => {
    if (e.visit || !e.met) return;
    const defId = defIdOf(root, e);
    if (p.npc && defId !== p.npc) return;
    const def = npcDef(content, defId);
    if (!def || !defId) return;
    const visitor = def.kind === "visitor";
    if (visitor ? !visitorRoom : e.request) return;
    const templates = feasibleRequests(root, content, def, p.island);
    if (templates.length) out.push({ defId, def, anchor, visitor, templates });
  });
  return out;
}

function offerGate(root: SaveRoot, content: ContentLookup, p: Offer): Reject | Requester[] {
  if (openRequestCount(root) >= NPC_RULES.maxOpen) return reject("open_full", String(NPC_RULES.maxOpen));
  if (actionCounter(root) - lastOfferSeq(root) < NPC_RULES.offerEvery) return reject("too_soon", String(NPC_RULES.offerEvery));
  const list = requesters(root, content, p);
  if (!list.length) return reject("no_requester", p.npc ?? "");
  return list;
}

function weightedPick(templates: readonly NpcRequest[], ctx: Ctx): NpcRequest {
  const total = templates.reduce((s, t) => s + t.weight, 0);
  let r = ctx.rng.int(total);
  for (const t of templates) {
    r -= t.weight;
    if (r < 0) return t;
  }
  return templates[templates.length - 1]!;
}

export const npcOfferRequest: CommandHandler<Offer> = {
  type: "npc.offerRequest",
  schema: Offer,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    const g = offerGate(root, ctx.content, p);
    return Array.isArray(g) ? null : g;
  },
  apply(root, p, ctx) {
    const list = offerGate(root, ctx.content, p) as Requester[];
    // İsteyen: önce yeni ziyaretçi (adanın çekiciliği yer veriyorsa), yoksa en uzun süredir istemeyen sakin.
    const visitors = list.filter((c) => c.visitor);
    const who = visitors.length
      ? visitors[ctx.rng.int(visitors.length)]!
      : [...list].sort((a, b) => root.npcs[a.anchor]!.lastOfferSeq - root.npcs[b.anchor]!.lastOfferSeq || root.npcs[a.anchor]!.defIx - root.npcs[b.anchor]!.defIx)[0]!;
    const anchor = root.npcs[who.anchor]!;
    const fresh = who.templates.filter((t) => !anchor.recent.includes(t.id));
    const template = weightedPick(fresh.length ? fresh : who.templates, ctx);
    const seq = root.meta.seq + 1;
    const request = { rid: seq, id: template.id, progress: template.objectives.map(() => 0), offeredSeq: seq };
    const recent = [...anchor.recent.filter((id) => id !== template.id), template.id].slice(-NPC_RULES.recent);
    const npcs = root.npcs.map((e, i) => (i === who.anchor ? { ...e, lastOfferSeq: seq, recent, ...(who.visitor ? {} : { request }) } : e));
    let key = who.defId;
    if (who.visitor) {
      npcs.push({ ...freshEntry(anchor.defIx), lastOfferSeq: seq, visit: { seq, seed: ctx.rng.nextU32() }, request });
      key = `${who.defId}#${seq}`;
    }
    return {
      root: setNpcs(root, npcs),
      events: [{ type: "npc.requestOffered", data: { npc: key, def: who.defId, rid: seq, id: template.id, picture: template.picture } }],
      inverse: [],
    };
  },
};

function requestContext(root: SaveRoot, content: ContentLookup, rid: number) {
  const idx = requestIndex(root, rid);
  if (idx < 0) return null;
  const entry = root.npcs[idx]!;
  const defId = defIdOf(root, entry);
  const def = npcDef(content, defId);
  const template = def?.requests?.find((t) => t.id === entry.request!.id);
  return { idx, entry, defId: defId ?? "", def, template };
}

export const npcCompleteRequest: CommandHandler<Complete> = {
  type: "npc.completeRequest",
  schema: Complete,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const c = requestContext(root, ctx.content, p.rid);
    if (!c) return reject("no_request", String(p.rid));
    if (!c.def || !c.template) return reject("unknown_template", c.entry.request!.id);
    const u = unmet(root, ctx.content, c.template, { homeId: c.def.home, progress: c.entry.request!.progress, islandIx: p.island });
    if (!isMet(u)) return { ok: false, code: u.give.length && !u.objectives.length ? "insufficient" : "not_met", reasons: [...u.objectives.map(String), ...u.give] };
    return null;
  },
  apply(root, p, ctx) {
    const c = requestContext(root, ctx.content, p.rid)!;
    const def = c.def!;
    const t = c.template!;
    const coin = coinReward(islandLevel(root, p.island), t.coinMul ?? 100);
    const derived: Command[] = [
      ...spendCommands(t.give, REASON_REQUEST),
      coinCommand(coin, REASON_REQUEST),
      ...rewardCommands(root, ctx.content, t.rewards ?? [], REASON_REQUEST),
      // Emek Puanı (docs/24 §3.8): istek tamamlamak 3 EP.
      { type: "gather.effort", payload: { n: NPC_RULES.requestEp, cat: "request", island: p.island } },
    ];
    const key = instanceKey(root, c.entry);
    let npcs: NpcState[];
    let recipe: string | undefined;
    if (c.entry.visit) {
      // Ziyaretçi isteğini bitirince ayrılır; sayaç tanımın çapa kaydında.
      const anchor = anchorIndex(root, c.defId);
      npcs = root.npcs.flatMap((e, i) => (i === c.idx ? [] : i === anchor ? [{ ...e, requestsDone: e.requestsDone + 1 }] : [e]));
    } else {
      const done = c.entry.requestsDone + 1;
      let given = c.entry.recipesGiven;
      if (done % NPC_RULES.recipeEvery === 0) {
        // Sakinin her 3. isteğinde tarif havuzundan sıradaki (zaten açık olanlar atlanır).
        const pool = def.recipePool ?? [];
        while (given < pool.length && recipeIsFree(ctx.content, pool[given]!)) given++;
        if (given < pool.length) {
          recipe = pool[given]!;
          given++;
          derived.push(...rewardCommands(root, ctx.content, [{ kind: "recipe", id: recipe }], REASON_REQUEST));
        }
      }
      npcs = root.npcs.map((e, i) => {
        if (i !== c.idx) return e;
        const { request: _r, ...rest } = e;
        return { ...rest, requestsDone: done, recipesGiven: given, friendship: Math.min(NPC_RULES.friendshipMax, e.friendship + NPC_RULES.friendshipPerRequest) };
      });
    }
    return {
      root: setNpcs(root, npcs),
      events: [{ type: "npc.requestCompleted", data: { npc: key, def: c.defId, rid: p.rid, id: t.id, coin, ...(recipe ? { recipe } : {}) } }],
      inverse: [],
      derived,
    };
  },
};

export const npcDeclineRequest: CommandHandler<Decline> = {
  type: "npc.declineRequest",
  schema: Decline,
  undoable: false,
  important: false,
  validate(root, p) {
    return requestIndex(root, p.rid) < 0 ? reject("no_request", String(p.rid)) : null;
  },
  apply(root, p) {
    const idx = requestIndex(root, p.rid);
    const entry = root.npcs[idx]!;
    const id = entry.request!.id;
    const defId = defIdOf(root, entry) ?? "";
    const key = instanceKey(root, entry);
    const anchor = entry.visit ? anchorIndex(root, defId) : idx;
    // "Sonra" bedelsizdir: dostluk, Sikke, sayaç değişmez; şablon havuza döner.
    const npcs = root.npcs.flatMap((e, i) => {
      if (i === idx && e.visit) return [];
      let next = e;
      if (i === idx) {
        const { request: _r, ...rest } = e;
        next = rest;
      }
      if (i === anchor) next = { ...next, recent: next.recent.filter((r) => r !== id) };
      return [next];
    });
    return { root: setNpcs(root, npcs), events: [{ type: "npc.requestDeclined", data: { npc: key, def: defId, rid: p.rid, id } }], inverse: [] };
  },
};

function storyContext(root: SaveRoot, content: ContentLookup, defId: string) {
  const idx = anchorIndex(root, defId);
  const def = npcDef(content, defId);
  if (idx < 0 || !def) return null;
  const entry = root.npcs[idx]!;
  return { idx, entry, def, step: def.story?.[entry.storyStep] };
}

export const npcAdvanceStory: CommandHandler<Story> = {
  type: "npc.advanceStory",
  schema: Story,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const c = storyContext(root, ctx.content, p.npc);
    if (!c) return reject("locked", p.npc);
    if (!c.def.story) return reject("no_story", p.npc);
    if (!c.step) return reject("story_done", p.npc);
    if (!storyGateOpen(root, ctx.content, c.def, c.step, c.entry, p.island)) return reject("gate_closed", String(c.entry.storyStep + 1));
    const u = unmet(root, ctx.content, c.step, { homeId: c.def.home, islandIx: p.island });
    if (!isMet(u)) return { ok: false, code: u.give.length && !u.objectives.length ? "insufficient" : "not_met", reasons: [...u.objectives.map(String), ...u.give] };
    return null;
  },
  apply(root, p, ctx) {
    const c = storyContext(root, ctx.content, p.npc)!;
    const step = c.step!;
    const n = c.entry.storyStep + 1;
    const npcs = root.npcs.map((e, i) => (i === c.idx ? { ...e, storyStep: n, friendship: Math.min(NPC_RULES.friendshipMax, e.friendship + NPC_RULES.friendshipPerStory) } : e));
    return {
      root: setNpcs(root, npcs),
      events: [{ type: "npc.storyAdvanced", data: { npc: p.npc, step: n, ...(step.quest ? { quest: step.quest } : {}) } }],
      inverse: [],
      derived: [...spendCommands(step.give, REASON_STORY), ...rewardCommands(root, ctx.content, step.rewards, REASON_STORY)],
    };
  },
};

export const npcHandlers = [npcUnlock, npcOfferRequest, npcCompleteRequest, npcDeclineRequest, npcAdvanceStory];

export { npcOfferDue, npcOpenRequests, npcStoryReady, npcUnlockable, type NpcBubble } from "./selectors";
export { NPC_RULES, phaseAt, visitorCap, type DayPhase } from "./model";
export { coinReward, NPC_REWARD_KINDS, REQUEST_COIN, requestFeasible, STATE_OBJECTIVES } from "./objectives";
export {
  ANIMATED_MAX,
  createNpcSim,
  npcPoseAt,
  npcSimulate,
  prioritizeAnimated,
  SIM_TICK_MS,
  SLOT_MS,
  slotOf,
  type NpcActor,
  type NpcSim,
  type NpcSimState,
  type SimClock,
  type SimFrame,
  type ViewRect,
} from "./sim";
