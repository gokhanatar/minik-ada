import { ContentId, count, int, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx, DomainEvent, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import {
  balanceOf,
  buildingBuilt,
  discoveryMarks,
  frontier,
  inField,
  isOpen,
  islandSeed,
  milestoneOf,
  milestoneStatus,
  nextRow,
  PARCEL_HARD_MAX,
  PARCEL_HARD_MIN,
  PARCEL_MAX,
  parcelKey,
  parcelRules,
  SIKKE,
  unlockedKey,
  type Amount,
  type MilestoneProgress,
  type MilestoneRule,
  type ParcelRules,
} from "./model";

/**
 * Island expansion (docs/09): parcel unlocking, milestone projects, discovery markers.
 *
 * Not undoable (docs/46 §3.3 "parcel unlock"; docs/09 §1-4 "irreversible but harmless") and important
 * (spends Coins; immediate fsync in the journal). The cost is a derived `economy.spend`, the reward a derived
 * `economy.grant` / `progression.grantCp`. Project steps have no timers (K15).
 */

const Unlock = z.object({
  island: int().min(0).max(7).default(0),
  px: int().min(PARCEL_HARD_MIN).max(PARCEL_HARD_MAX),
  pz: int().min(PARCEL_HARD_MIN).max(PARCEL_HARD_MAX),
  /** Double-tap protection (docs/09 §5): rejected if the open parcel count differs from this. */
  expected: count().optional(),
});
type Unlock = z.infer<typeof Unlock>;

const Claim = z.object({
  island: int().min(0).max(7).default(0),
  px: int().min(PARCEL_HARD_MIN).max(PARCEL_HARD_MAX),
  pz: int().min(PARCEL_HARD_MIN).max(PARCEL_HARD_MAX),
});
type Claim = z.infer<typeof Claim>;

const MilestoneKey = z.string().regex(/^[a-z][a-z0-9_]{0,15}$/);

const Deliver = z.object({ island: int().min(0).max(7).default(0), key: MilestoneKey, id: ContentId, n: count().min(1) });
type Deliver = z.infer<typeof Deliver>;

const Advance = z.object({
  island: int().min(0).max(7).default(0),
  key: MilestoneKey,
  /** Index of the step to complete (idempotency). */
  step: int().min(0).max(7),
});
type Advance = z.infer<typeof Advance>;

const spend = (list: readonly Amount[] | undefined, reason: string): Command[] => (list ?? []).map((m) => ({ type: "economy.spend", payload: { id: m.id, n: m.n, reason } }));
const grant = (list: readonly Amount[] | undefined, reason: string): Command[] => (list ?? []).map((m) => ({ type: "economy.grant", payload: { id: m.id, n: m.n, reason } }));

function lacking(root: SaveRoot, list: readonly Amount[]): string | undefined {
  return list.find((m) => balanceOf(root, m.id) < m.n)?.id;
}

function withIsland(root: SaveRoot, ix: number, fn: (i: SaveRoot["islands"][number]) => SaveRoot["islands"][number]): SaveRoot {
  return { ...root, islands: root.islands.map((isl, k) => (k === ix ? fn(isl) : isl)) };
}

function putMilestone(root: SaveRoot, ix: number, m: MilestoneProgress): SaveRoot {
  return withIsland(root, ix, (i) => {
    const list = (i.milestones ?? []).filter((x) => x.key !== m.key);
    return { ...i, milestones: [...list, m].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)) };
  });
}

function rulesOr(ctx: Ctx): ParcelRules | null {
  return parcelRules(ctx.content) ?? null;
}

export const unlockParcel: CommandHandler<Unlock> = {
  type: "island.unlockParcel",
  schema: Unlock,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const rules = rulesOr(ctx);
    if (!rules) return reject("no_rules", "parcels");
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    if (p.expected !== undefined && island.parcels.length !== p.expected) return reject("count_mismatch", String(island.parcels.length));
    if (!inField(rules, p.px, p.pz)) return reject("out_of_field", parcelKey(p.px, p.pz));
    if (isOpen(island, p.px, p.pz)) return reject("already_open", parcelKey(p.px, p.pz));
    if (island.parcels.length >= Math.min(rules.cap, PARCEL_MAX)) return reject("parcel_cap", String(island.parcels.length));
    if (!frontier(root, rules, p.island).some(([x, z]) => x === p.px && z === p.pz)) return reject("not_frontier", parcelKey(p.px, p.pz));
    const row = nextRow(root, rules, p.island);
    if (!row) return reject("no_row", String(island.parcels.length + 1));
    if (island.level < row.as) return reject("as_gate", String(row.as));
    if (row.milestone && milestoneStatus(root, rules, row.milestone, p.island) !== "READY") return reject("milestone_pending", row.milestone);
    const cost: Amount[] = [...(row.sikke > 0 ? [{ id: SIKKE, n: row.sikke }] : []), ...(row.materials ?? [])];
    const miss = lacking(root, cost);
    if (miss) return reject("insufficient", miss);
    return null;
  },
  apply(root, p, ctx) {
    const rules = rulesOr(ctx)!;
    const island = root.islands[p.island]!;
    const row = nextRow(root, rules, p.island)!;
    const order = island.parcels.length;
    const mark = discoveryMarks(islandSeed(root), rules).get(parcelKey(p.px, p.pz));
    const parcel = { px: p.px, pz: p.pz, order, ...(mark !== undefined ? { discovery: { defIx: mark, found: false } } : {}) };
    const r = withIsland(root, p.island, (i) => ({ ...i, parcels: [...i.parcels, parcel] }));
    const events: DomainEvent[] = [{ type: "island.parcelUnlocked", data: { island: p.island, px: p.px, pz: p.pz, order } }];
    if (mark !== undefined) events.push({ type: "island.discoveryRevealed", data: { island: p.island, px: p.px, pz: p.pz, kind: rules.discovery.kinds[mark]?.key ?? "" } });
    if (row.milestone) events.push({ type: "expansion.milestoneDone", data: { island: p.island, key: row.milestone, px: p.px, pz: p.pz } });
    const derived = [
      ...spend(row.sikke > 0 ? [{ id: SIKKE, n: row.sikke }] : [], "parcel"),
      ...spend(row.materials, "parcel"),
      // Effort Points (docs/24 §3.8): unlocking a parcel is 5 EP.
      { type: "gather.effort", payload: { n: 5, cat: "expand", island: p.island } },
    ];
    return { root: r, events, inverse: [], derived };
  },
};

/**
 * Discovery action (docs/09 §3.8): the marker appears when the parcel opens; the player discovers it whenever they like.
 * The reward depends on which discovery of that type it is (no positional luck); CP once per discovery (`cp.discovery`).
 */
export const claimDiscovery: CommandHandler<Claim> = {
  type: "island.claimDiscovery",
  schema: Claim,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const rules = rulesOr(ctx);
    if (!rules) return reject("no_rules", "parcels");
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const parcel = island.parcels.find((x) => x.px === p.px && x.pz === p.pz);
    if (!parcel) return reject("not_open", parcelKey(p.px, p.pz));
    if (!parcel.discovery) return reject("no_discovery", parcelKey(p.px, p.pz));
    if (parcel.discovery.found) return reject("already_found", parcelKey(p.px, p.pz));
    if (!rules.discovery.kinds[parcel.discovery.defIx]) return reject("unknown_kind", String(parcel.discovery.defIx));
    return null;
  },
  apply(root, p, ctx) {
    const rules = rulesOr(ctx)!;
    const island = root.islands[p.island]!;
    const kindIx = island.parcels.find((x) => x.px === p.px && x.pz === p.pz)!.discovery!.defIx;
    const kind = rules.discovery.kinds[kindIx]!;
    const order = island.parcels.filter((x) => x.discovery?.found && x.discovery.defIx === kindIx).length + 1;
    const r = withIsland(root, p.island, (i) => ({
      ...i,
      parcels: i.parcels.map((x) => (x.px === p.px && x.pz === p.pz ? { ...x, discovery: { defIx: kindIx, found: true } } : x)),
    }));
    const sikke = rules.discovery.sikkeByAs.table[Math.min(island.level, rules.discovery.sikkeByAs.table.length) - 1] ?? 0;
    const derived: Command[] = [
      ...grant(sikke > 0 ? [{ id: SIKKE, n: sikke }] : [], "discovery"),
      ...grant(kind.rewards[order - 1], "discovery"),
      ...(rules.discovery.cp > 0 ? [{ type: "progression.grantCp", payload: { n: rules.discovery.cp, island: p.island, reason: "cp.discovery" } }] : []),
      // Effort Points (docs/24 §3.8): a discovery is 3 EP.
      { type: "gather.effort", payload: { n: 3, cat: "discover", island: p.island } },
    ];
    return { root: r, events: [{ type: "island.discoveryFound", data: { island: p.island, px: p.px, pz: p.pz, kind: kind.key, order } }], inverse: [], derived };
  },
};

type Gate = { err: Reject } | { err?: undefined; m: MilestoneRule; progress: MilestoneProgress };

function milestoneGate(root: SaveRoot, rules: ParcelRules, key: string, island: number, ctx: Ctx): Gate {
  const m = rules.milestones.find((x) => x.key === key);
  if (!m) return { err: reject("unknown_milestone", key) };
  if (!root.islands[island]) return { err: reject("no_island") };
  const status = milestoneStatus(root, rules, key, island);
  if (status === "LOCKED" || status === "DONE" || status === "READY") return { err: reject("milestone_" + status.toLowerCase(), key) };
  // The project is run by the Master's Hut (docs/09 §3.7): the `milestone.<key>` feature of the relevant level.
  if (!unlockedKey(root, ctx.content, "feature", `milestone.${key}`)) return { err: reject("locked", `milestone.${key}`) };
  return { m, progress: milestoneOf(root, key, island) };
}

/** Delivery step: partial delivery allowed, delivered items are not refunded (docs/09 §3.7-1). */
export const deliver: CommandHandler<Deliver> = {
  type: "expansion.deliver",
  schema: Deliver,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const rules = rulesOr(ctx);
    if (!rules) return reject("no_rules", "parcels");
    const g = milestoneGate(root, rules, p.key, p.island, ctx);
    if (g.err) return g.err;
    const step = g.m.steps[g.progress.step];
    if (step?.kind !== "deliver") return reject("wrong_step", String(g.progress.step));
    const need = step.materials?.find((x) => x.id === p.id);
    if (!need) return reject("not_needed", p.id);
    if ((g.progress.delivered[p.id] ?? 0) + p.n > need.n) return reject("over_delivery", p.id);
    if (balanceOf(root, p.id) < p.n) return reject("insufficient", p.id);
    return null;
  },
  apply(root, p, ctx) {
    const rules = rulesOr(ctx)!;
    const m = rules.milestones.find((x) => x.key === p.key)!;
    const cur = milestoneOf(root, p.key, p.island);
    const delivered = { ...cur.delivered, [p.id]: (cur.delivered[p.id] ?? 0) + p.n };
    const step = m.steps[cur.step]!;
    const complete = (step.materials ?? []).every((x) => (delivered[x.id] ?? 0) >= x.n);
    const next: MilestoneProgress = { key: p.key, step: complete ? cur.step + 1 : cur.step, delivered };
    const events: DomainEvent[] = [{ type: "expansion.delivered", data: { island: p.island, key: p.key, id: p.id, n: p.n } }];
    if (complete) events.push(stepEvent(p.island, p.key, cur.step, m.steps.length));
    return { root: putMilestone(root, p.island, next), events, inverse: [], derived: spend([{ id: p.id, n: p.n }], `milestone.${p.key}`) };
  },
};

function stepEvent(island: number, key: string, step: number, total: number): DomainEvent {
  return step + 1 >= total
    ? { type: "expansion.milestoneReady", data: { island, key } }
    : { type: "expansion.stepDone", data: { island, key, step } };
}

/** Component (Workshop) and build-together steps; the delivery step advances only via `expansion.deliver`. */
export const advance: CommandHandler<Advance> = {
  type: "expansion.advance",
  schema: Advance,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    const rules = rulesOr(ctx);
    if (!rules) return reject("no_rules", "parcels");
    const g = milestoneGate(root, rules, p.key, p.island, ctx);
    if (g.err) return g.err;
    if (g.progress.step !== p.step) return reject("step_mismatch", String(g.progress.step));
    const step = g.m.steps[p.step];
    if (!step || step.kind === "deliver") return reject("wrong_step", String(p.step));
    if (step.station && !buildingBuilt(root, step.station)) return reject("station_missing", step.station);
    const miss = lacking(root, step.materials ?? []);
    if (miss) return reject("insufficient", miss);
    return null;
  },
  apply(root, p, ctx) {
    const rules = rulesOr(ctx)!;
    const m = rules.milestones.find((x) => x.key === p.key)!;
    const cur = milestoneOf(root, p.key, p.island);
    const step = m.steps[p.step]!;
    return {
      root: putMilestone(root, p.island, { ...cur, step: p.step + 1 }),
      events: [stepEvent(p.island, p.key, p.step, m.steps.length)],
      inverse: [],
      derived: spend(step.materials, `milestone.${p.key}`),
    };
  },
};

export const expansionHandlers = [unlockParcel, claimDiscovery, deliver, advance];

export {
  discoveryMarks,
  frontier,
  islandSeed,
  milestoneOf,
  milestoneStatus,
  nextRow,
  parcelRules,
  PARCEL_MAX,
  type MilestoneProgress,
  type MilestoneStatus,
  type ParcelRow,
  type ParcelRules,
} from "./model";
