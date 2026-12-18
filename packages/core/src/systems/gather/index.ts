import { ContentId, count, int, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { applyEffort, charge, gatherNodes, stock, storageCap, type EffortDelta } from "./read";

/**
 * Gathering and replenishment through play (docs/23 §3.3–3.4, docs/24 §3.8). A resource node is a decor item
 * or building level carrying a `gather` field; charges live in `Inventory.nodes`, Effort Points in `Inventory.effort`.
 * No counter advances with time (K15): charges are refilled only by the Effort Points of other actions.
 * Materials belong to economy's branch: derived `economy.grant`. Gathering does not start while at the cap.
 */

const EP_CATS = ["harvest", "place", "craft", "activity", "request", "discover", "research", "create", "build", "expand", "photo"] as const;

const Collect = z.object({
  uid: Uid,
  /** Type and slot for building nodes; empty for decor nodes. */
  res: ContentId.optional(),
  k: int().min(0).max(15).default(0),
  island: int().min(0).max(7).default(0),
});
type Collect = z.infer<typeof Collect>;

const Effort = z.object({ n: count().max(1000), cat: z.enum(EP_CATS), island: int().min(0).max(7).default(0) });
type Effort = z.infer<typeof Effort>;

/** Inverse command only: applies a signed delta to the counters (never below 0). */
const Adjust = z.object({
  total: int(),
  work: int(),
  acc: z.array(z.tuple([ContentId, int()])).max(32),
  nodes: z.array(z.tuple([z.string().min(1).max(96), int()])).max(2048),
});
type Adjust = z.infer<typeof Adjust>;

const negate = (d: EffortDelta): Adjust => ({
  total: -d.total,
  work: -d.work,
  acc: d.acc.map(([k, v]) => [k, -v] as [string, number]),
  nodes: d.nodes.map(([k, v]) => [k, -v] as [string, number]),
});

function findNode(root: SaveRoot, p: Collect, content: Parameters<typeof gatherNodes>[1]) {
  return gatherNodes(root, content, p.island).find((n) => n.uid === p.uid && (p.res === undefined ? n.ord === 0 && n.key === String(p.uid) : n.res === p.res && n.key === `${p.uid}#${p.res}#${p.k}`));
}

export const gatherCollect: CommandHandler<Collect> = {
  type: "gather.collect",
  schema: Collect,
  undoable: true,
  important: false,
  labelKey: "undo.gather",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    const n = findNode(root, p, ctx.content);
    if (!n) return reject("not_a_node", String(p.uid));
    if (charge(root, n) <= 0) return reject("empty");
    if (stock(root, n.res) >= storageCap(root, ctx.content, n.res)) return reject("storage_full", n.res);
    return null;
  },
  apply(root, p, ctx) {
    const n = findNode(root, p, ctx.content)!;
    const c = charge(root, n);
    const was = root.inventory.nodes[n.key] ?? 0;
    const left = { ...root.inventory.nodes, [n.key]: c - 1 };
    if (c - 1 === 0) delete left[n.key]; // missing = 0 charges; zeros are not stored
    const taken: SaveRoot = { ...root, inventory: { ...root.inventory, nodes: left } };
    const { root: r, delta } = applyEffort(taken, ctx.content, p.island, 1, "harvest", n.res);
    const self = c - 1 - was;
    const nodes = delta.nodes.some(([k]) => k === n.key) ? delta.nodes : [...delta.nodes, [n.key, 0] as [string, number]];
    const full: EffortDelta = { ...delta, nodes: nodes.map(([k, v]) => [k, k === n.key ? v + self : v]) };
    // Clipped to the cap; if the cap is full, gathering does not start anyway (validate).
    const give = Math.min(n.yield, storageCap(root, ctx.content, n.res) - stock(root, n.res));
    return {
      root: r,
      events: [{ type: "gather.collected", data: { uid: p.uid, res: n.res, n: give } }],
      inverse: [{ type: "gather.adjust", payload: negate(full) }],
      derived: [{ type: "economy.grant", payload: { id: n.res, n: give, reason: "gather" } }],
    };
  },
};

/** Effort Points derived by other systems (building, crafting, research, events...). */
export const gatherEffort: CommandHandler<Effort> = {
  type: "gather.effort",
  schema: Effort,
  undoable: true,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    return null;
  },
  apply(root, p, ctx) {
    const { root: r, delta } = applyEffort(root, ctx.content, p.island, p.n, p.cat);
    const inverse: Command[] = delta.total || delta.work || delta.acc.length || delta.nodes.length ? [{ type: "gather.adjust", payload: negate(delta) }] : [];
    return { root: r, events: [], inverse };
  },
};

export const gatherAdjust: CommandHandler<Adjust> = {
  type: "gather.adjust",
  schema: Adjust,
  undoable: true,
  important: false,
  validate() {
    return null;
  },
  apply(root, p) {
    const inv = root.inventory;
    const effort = inv.effort ?? { total: 0, work: 0, acc: {} };
    const applied: EffortDelta = { total: 0, work: 0, acc: [], nodes: [] };
    const total = Math.max(0, effort.total + p.total);
    const work = Math.max(0, effort.work + p.work);
    applied.total = total - effort.total;
    applied.work = work - effort.work;
    const acc = { ...effort.acc };
    for (const [k, d] of p.acc) {
      const v = Math.max(0, (acc[k] ?? 0) + d);
      applied.acc.push([k, v - (acc[k] ?? 0)]);
      if (v === 0) delete acc[k];
      else acc[k] = v;
    }
    const nodes = { ...inv.nodes };
    for (const [k, d] of p.nodes) {
      const v = Math.max(0, (nodes[k] ?? 0) + d);
      applied.nodes.push([k, v - (nodes[k] ?? 0)]);
      if (v === 0) delete nodes[k];
      else nodes[k] = v;
    }
    return {
      root: { ...root, inventory: { ...inv, nodes, effort: { ...effort, total, work, acc } } },
      events: [],
      inverse: [{ type: "gather.adjust", payload: negate(applied) }],
    };
  },
};

export const gatherHandlers = [gatherCollect, gatherEffort, gatherAdjust];
export { gatherNodes, storageCap, type NodeRef } from "./read";
