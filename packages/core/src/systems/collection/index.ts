import { ContentId, int, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Reaction } from "../../commands/registry";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { internId } from "../../shared/id-table";
import { SEEN_SETS, achievementDef, achievementProgress, foundIds, lockedEntries, pageDef, pageProgress, stateOf } from "./read";

/**
 * Island Notebook (docs/26): collection entries, page rewards, achievements, Creations portfolio.
 *
 * Marking is done by a reaction rule (docs/46 §3.5): `collection.mark` is derived from the transaction's
 * events; since only the root command is in the journal, replay produces the same marks.
 *
 * Undo decision: like the CP uniqueness record (`uniqueSeen`, docs/46 §3.4), a mark goes into the inverse
 * commands of the same gesture. Undo means "treat it as never happened"; if the mark stayed, place -> undo
 * could fill a page without spending materials. docs/26 §3.2-1 ("stays marked even if removed")
 * is about removing/storing and is preserved: removal does not erase a mark. Entries of a page whose reward
 * was claimed stay marked on undo too (a completed page stays completed, §1.3); the inverse command skips them.
 *
 * Page and achievement rewards are not undoable (like quest rewards, docs/46 §3.3). No gambling: the RNG is never called.
 */

const PEARL = "cur.premium.inci_01";
const MARK_MAX = 32;

/** Event -> prefix of the ID to mark (docs/26 §3.2). Currencies are not entries. */
const ON_PLACE = /^(deco|bld|item)\./;
const ON_GRANT = /^res\./;
const ON_CRAFT = /^rcp\./;
const ON_TOKEN = /^item\./;
const ON_PART = /^cpart\./;
const ON_PET = /^pet\./;
/** Cap on the "distinct" sets (save-root `seen`). */
const SEEN_MAX = 200;

const Ids = z.object({ ids: z.array(ContentId).min(1).max(MARK_MAX) });
type Ids = z.infer<typeof Ids>;
const Count = z.object({ key: z.string().regex(/^[a-z][a-z_]{1,31}$/), n: int().refine((n) => n !== 0) });
type Count = z.infer<typeof Count>;
const See = z.object({ set: z.enum(SEEN_SETS), op: z.enum(["add", "remove"]).default("add"), keys: z.array(z.string().min(1).max(64)).min(1).max(32) });
type See = z.infer<typeof See>;
const Portfolio = z.object({ op: z.enum(["add", "remove"]), uid: Uid, finished: int().min(-1).max(1) });
type Portfolio = z.infer<typeof Portfolio>;
const ClaimPage = z.object({ page: ContentId });
type ClaimPage = z.infer<typeof ClaimPage>;
const ClaimAch = z.object({ id: ContentId });
type ClaimAch = z.infer<typeof ClaimAch>;

type CollectionsBranch = SaveRoot["collections"];
const withCollections = (root: SaveRoot, patch: Partial<CollectionsBranch>): SaveRoot => ({ ...root, collections: { ...root.collections, ...patch } });

export const collectionMark: CommandHandler<Ids> = {
  type: "collection.mark",
  schema: Ids,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    let r = root;
    const found = new Set(stateOf(root).found);
    const added: string[] = [];
    for (const id of p.ids) {
      const res = internId(r, id);
      r = res.root;
      if (found.has(res.ix)) continue;
      found.add(res.ix);
      added.push(id);
    }
    if (added.length === 0) return { root, events: [], inverse: [] };
    r = withCollections(r, { found: [...found].sort((a, b) => a - b) });
    return { root: r, events: [{ type: "collection.entriesFound", data: { ids: added } }], inverse: [{ type: "collection.unmark", payload: { ids: added } }] };
  },
};

/** Inverse command only. An entry of a claimed page is not removed. */
export const collectionUnmark: CommandHandler<Ids> = {
  type: "collection.unmark",
  schema: Ids,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p, ctx) {
    const locked = lockedEntries(root, ctx.content);
    const drop = new Set<number>();
    const removed: string[] = [];
    for (const id of p.ids) {
      const ix = root.idTable.indexOf(id);
      if (ix < 0 || locked.has(id) || !stateOf(root).found.includes(ix)) continue;
      drop.add(ix);
      removed.push(id);
    }
    if (removed.length === 0) return { root, events: [], inverse: [] };
    const r = withCollections(root, { found: stateOf(root).found.filter((ix) => !drop.has(ix)) });
    return { root: r, events: [{ type: "collection.entriesLost", data: { ids: removed } }], inverse: [{ type: "collection.mark", payload: { ids: removed } }] };
  },
};

/** "How many times" counters (e.g. completed visitor requests). The inverse command is the negative of the same command. */
export const collectionCount: CommandHandler<Count> = {
  type: "collection.count",
  schema: Count,
  undoable: true,
  important: false,
  validate(root, p) {
    if ((stateOf(root).counters[p.key] ?? 0) + p.n < 0) return reject("negative_counter", p.key);
    return null;
  },
  apply(root, p) {
    const counters = stateOf(root).counters;
    const r = withCollections(root, { counters: { ...counters, [p.key]: (counters[p.key] ?? 0) + p.n } });
    return { root: r, events: [], inverse: [{ type: "collection.count", payload: { key: p.key, n: -p.n } }] };
  },
};

/**
 * "Distinct" sets (photo subject, outfit slot, behavior, part type, drawing): keys that are not
 * content IDs are kept under `collections.seen`. The inverse command removes what was added (same reasoning as marks).
 */
export const collectionSee: CommandHandler<See> = {
  type: "collection.see",
  schema: See,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const cur = stateOf(root).seen[p.set] ?? [];
    const changed: string[] = [];
    let next = cur;
    if (p.op === "add") {
      for (const k of p.keys) {
        if (next.includes(k) || next.length >= SEEN_MAX) continue;
        next = [...next, k];
        changed.push(k);
      }
    } else {
      next = cur.filter((k) => {
        if (!p.keys.includes(k)) return true;
        changed.push(k);
        return false;
      });
    }
    if (changed.length === 0) return { root, events: [], inverse: [] };
    const seen = { ...stateOf(root).seen, [p.set]: next };
    return { root: withCollections(root, { seen }), events: [], inverse: [{ type: "collection.see", payload: { set: p.set, op: p.op === "add" ? "remove" : "add", keys: changed } }] };
  },
};

/** Portfolio reference (docs/26 §3.5). `finished` is the completed creation counter; deletion does not decrement it. */
export const collectionPortfolio: CommandHandler<Portfolio> = {
  type: "collection.portfolio",
  schema: Portfolio,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const cur = stateOf(root).portfolio ?? { uids: [], finished: 0 };
    // Finishing the same creation again does not count a second time.
    if ((p.op === "add") === cur.uids.includes(p.uid)) return { root, events: [], inverse: [] };
    const uids = p.op === "add" ? [...cur.uids, p.uid] : cur.uids.filter((u) => u !== p.uid);
    const finished = Math.max(0, cur.finished + p.finished);
    const r = withCollections(root, { portfolio: { ...cur, uids, finished } });
    const back: Portfolio = { op: p.op === "add" ? "remove" : "add", uid: p.uid, finished: -p.finished };
    return { root: r, events: [], inverse: [{ type: "collection.portfolio", payload: back }] };
  },
};

function rewardCommands(rewards: readonly { kind: string; id?: string; n?: number }[]): Command[] {
  const out: Command[] = [];
  for (const rw of rewards) {
    if (rw.kind === "cp") out.push({ type: "progression.grantCp", payload: { n: rw.n, island: 0, reason: "cp.collection.page" } });
    else if (rw.kind === "currency" && rw.id?.startsWith("cur.premium.")) out.push({ type: "wallet.earnPearls", payload: { id: rw.id, n: rw.n, reason: "collection.page" } });
    else if (rw.kind === "currency" || rw.kind === "material") out.push({ type: "economy.grant", payload: { id: rw.id, n: rw.n, reason: "collection.page" } });
  }
  return out;
}

/** Reward types that can be delivered today; cosmetic delivery is added once the relevant systems land. */
const DELIVERABLE = new Set(["cp", "currency", "material"]);

/** Page reward (docs/26 §3.3 `ClaimCollectionPageCommand`). A second call is rejected and leaves no trace. */
export const collectionClaimPage: CommandHandler<ClaimPage> = {
  type: "collection.claimPage",
  schema: ClaimPage,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const def = pageDef(ctx.content, p.page);
    if (!def) return reject("unknown_page", p.page);
    if (def.dynamic) return reject("not_claimable");
    if (!def.frozen) return reject("draft_page");
    const prog = pageProgress(root, ctx.content, p.page)!;
    if (prog.claimed) return reject("already_claimed");
    if (!prog.complete) return reject("incomplete", `${prog.found}/${prog.total}`);
    for (const rw of def.rewards) if (!DELIVERABLE.has(rw.kind)) return reject("reward_unsupported", rw.kind);
    return null;
  },
  apply(root, p, ctx) {
    const def = pageDef(ctx.content, p.page)!;
    const { root: r0, ix } = internId(root, p.page);
    const claimed = [...stateOf(r0).pagesClaimed, ix].sort((a, b) => a - b);
    return {
      root: withCollections(r0, { pagesClaimed: claimed }),
      events: [{ type: "collection.pageClaimed", data: { page: p.page } }],
      inverse: [],
      derived: rewardCommands(def.rewards),
    };
  },
};

/** Achievement reward: all reached and unclaimed tiers are claimed with one tap (Pearls only). */
export const collectionClaimAchievement: CommandHandler<ClaimAch> = {
  type: "collection.claimAchievement",
  schema: ClaimAch,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const prog = achievementProgress(root, ctx.content, p.id);
    if (!prog) return reject("unknown_achievement", p.id);
    if (prog.claimed >= prog.reached) return reject(prog.claimed >= 3 ? "already_claimed" : "not_reached", String(prog.next ?? 0));
    return null;
  },
  apply(root, p, ctx) {
    const def = achievementDef(ctx.content, p.id)!;
    const prog = achievementProgress(root, ctx.content, p.id)!;
    const { root: r0, ix } = internId(root, p.id);
    let inci = 0;
    for (let t = prog.claimed; t < prog.reached; t++) inci += def.tiers[t]!.inci;
    const r = withCollections(r0, { achievements: { ...stateOf(r0).achievements, [String(ix)]: prog.reached } });
    return {
      root: r,
      events: [{ type: "collection.achievementClaimed", data: { id: p.id, tier: prog.reached } }],
      inverse: [],
      derived: inci > 0 ? [{ type: "wallet.earnPearls", payload: { id: PEARL, n: inci, reason: "collection.achievement" } }] : [],
    };
  },
};

/**
 * Reaction rule: marks entries seen for the first time, updates counters and the portfolio.
 * Pure and deterministic (event order + root state). An ID with no definition in content is not marked.
 * Events from future systems are listened to by their docs/46 names: `creation.finished`, `discovery.found`, `record.found`, `minigame.caught`, `seed.found`, `card.finished`, `theme.applied`.
 */
export const collectionReaction: Reaction = (root, events, ctx) => {
  const have = foundIds(root);
  const ids: string[] = [];
  const add = (raw: unknown, re: RegExp) => {
    if (typeof raw !== "string" || !re.test(raw)) return;
    // A variant marks its family's entry (collection pages are per family).
    const id = ctx.content.get<{ variantOf?: string }>(raw)?.variantOf ?? raw;
    if (have.has(id) || ids.includes(id)) return;
    if (ctx.content.get(id) === undefined) return;
    ids.push(id);
  };
  const seen = new Map<(typeof SEEN_SETS)[number], string[]>();
  const see = (set: (typeof SEEN_SETS)[number], key: unknown) => {
    if (typeof key !== "string" || key === "" || key.length > 64) return;
    const list = seen.get(set) ?? [];
    if (!list.includes(key)) seen.set(set, [...list, key]);
  };
  const creationOf = (uid: unknown) => (typeof uid === "number" ? root.creations.find((c) => c.id === uid) : undefined);
  const uidOf = (d: Record<string, unknown>) => (typeof d["creation"] === "number" ? d["creation"] : d["uid"]);
  let requests = 0;
  let plans = 0;
  const port: Command[] = [];
  for (const e of events) {
    const d = (e.data ?? {}) as Record<string, unknown>;
    switch (e.type) {
      case "island.objectPlaced":
        add(d["ref"], ON_PLACE);
        break;
      case "building.built":
        add(d["id"], ON_PLACE);
        break;
      case "economy.granted":
        add(d["id"], ON_GRANT);
        break;
      case "craft.done":
        add(d["recipe"], ON_CRAFT);
        break;
      // Part acquire/wear: since all basic parts are owned from the start, the entry is marked on first wear (docs/26 §3.2).
      case "character.equipped":
        add(d["part"], ON_PART);
        if (d["part"] !== null) see("outfit_change", d["slot"]);
        break;
      case "character.outfitApplied":
        for (const [slot, ix] of Object.entries(root.character.current?.parts ?? {})) {
          add(root.idTable[ix], ON_PART);
          see("outfit_change", slot);
        }
        break;
      case "reward.granted":
        add(d["id"], /^(cpart|item)\./);
        break;
      case "pet.adopted":
        if (d["source"] !== "paid") add(d["pet"], ON_PET);
        break;
      // Small content sets (record, fish/shell, seed, discovery, Inspiration card, theme): the producing system's event carries the ID.
      case "discovery.found":
      case "record.found":
      case "minigame.caught":
      case "seed.found":
      case "card.finished":
      case "theme.applied":
        add(d["id"], ON_TOKEN);
        break;
      // Parcel secrets: the type + which discovery of that type it is determine the ID (item.disc.wreck_01 ...).
      case "island.discoveryFound":
        if (typeof d["kind"] === "string" && typeof d["order"] === "number") add(`item.disc.${d["kind"]}_${String(d["order"]).padStart(2, "0")}`, ON_TOKEN);
        break;
      case "terrain.paintApplied":
        if (d["layer"] === "base" && typeof d["paint"] === "string") add(`item.theme.${d["paint"].split(".").pop()}_01`, ON_TOKEN);
        break;
      case "photo.taken":
        if (Array.isArray(d["subjects"])) for (const s of d["subjects"]) see("photo_take", s);
        break;
      case "drawing.saved":
        see("drawing_make", String(d["drawing"]));
        break;
      case "blueprint.saved":
        plans++;
        break;
      case "creation.behaviorChanged": {
        const c = creationOf(d["creation"]);
        const extra = c?.partExtra[String(d["pid"])];
        for (const b of extra?.behaviors ?? []) see("behavior_attach", root.idTable[b.defIx]);
        break;
      }
      case "npc.requestCompleted":
        requests++;
        break;
      case "creation.finished": {
        const uid = uidOf(d);
        if (typeof uid === "number") port.push({ type: "collection.portfolio", payload: { op: "add", uid, finished: 1 } });
        for (const t of creationOf(uid)?.parts ?? []) if (t[1] >= 0) see("creation_finish", root.idTable[t[1]]);
        break;
      }
      case "creation.deleted": {
        const uid = uidOf(d);
        if (typeof uid === "number") port.push({ type: "collection.portfolio", payload: { op: "remove", uid, finished: 0 } });
        break;
      }
      case "creation.restored": {
        const uid = uidOf(d);
        if (typeof uid === "number") port.push({ type: "collection.portfolio", payload: { op: "add", uid, finished: 0 } });
        break;
      }
    }
  }
  const out: Command[] = [];
  for (let i = 0; i < ids.length; i += MARK_MAX) out.push({ type: "collection.mark", payload: { ids: ids.slice(i, i + MARK_MAX) } });
  if (requests > 0) out.push({ type: "collection.count", payload: { key: "npc_request_done", n: requests } });
  if (plans > 0) out.push({ type: "collection.count", payload: { key: "blueprint_save", n: plans } });
  for (const [set, keys] of seen) out.push({ type: "collection.see", payload: { set, op: "add", keys: keys.slice(0, 32) } });
  out.push(...port);
  return out;
};

export const collectionHandlers = [collectionMark, collectionUnmark, collectionCount, collectionSee, collectionPortfolio, collectionClaimPage, collectionClaimAchievement];

export {
  achievementProgress,
  categoryRings,
  DISTINCT_PREFIX,
  EVENT_COUNTERS,
  foundIds,
  ledgerBadge,
  pageProgress,
  portfolio,
  PORTFOLIO_STAMPS,
  SEEN_SETS,
  SUPPORTED_COUNTERS,
  type AchievementProgress,
  type ContentCatalog,
  type LedgerBadge,
  type PageProgress,
} from "./read";
