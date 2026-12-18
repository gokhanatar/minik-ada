import { ContentId, count, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx } from "../../commands/types";
import { reject } from "../../commands/types";
import {
  boughtThisCycle,
  buyUnit,
  marketAccess,
  marketCycleIx,
  marketRules,
  resourceClass,
  sellUnit,
  shelfQty,
  SIKKE,
  stock,
  storageCap,
  traderOffer,
} from "./model";

/**
 * Market (docs/24 §3.10-3.11, docs/11 Market, docs/46 §3.7): the inflation valve.
 * - `market.sell`: material -> Coins, low rate, no quantity limit (L1 raw, L3 processed too).
 * - `market.buy`: Coins -> material (L3 "order", shelf stock limited per cycle) or a rotating
 *   merchant's product (L2, cosmetic recipe; once per cycle).
 * Currency and materials belong to economy's branch (derived `economy.spend/grant`), the recipe to rewards
 * (`inventory.grantRecipe`); this system writes only the `inventory.marketCycle` branch.
 * Both are undoable (docs/46 §3.4): the inverse commands are the inverses of the derived ones + the previous state
 * of the cycle record (`market.restore`). If the Coins from a sale were spent or the bought material was used, undo
 * stops (economy validation). Buying and selling give no Effort Points (docs/24 §3.8).
 */

const Trade = z.object({ id: ContentId, n: count().min(1).max(10_000).default(1) });
type Trade = z.infer<typeof Trade>;

/** Inverse command only: writes the cycle record back as is. */
const Restore = z.object({ refreshIx: count(), bought: z.record(z.string(), count()) });
type Restore = z.infer<typeof Restore>;

const snapshot = (root: SaveRoot): Restore => ({ refreshIx: root.inventory.marketCycle.refreshIx, bought: { ...root.inventory.marketCycle.bought } });

function sellCheck(root: SaveRoot, p: Trade, ctx: Ctx) {
  const rules = marketRules(ctx.content);
  const acc = marketAccess(root, ctx.content, rules);
  if (acc.level <= 0) return reject("no_market");
  // Pearls and other currencies are never converted into anything (docs/24 §3.10).
  const cls = resourceClass(ctx.content, rules, p.id);
  if (!cls) return reject("not_sellable", p.id);
  if (cls === "processed" ? !acc.sellProcessed : !acc.sellRaw) return reject("market_level", p.id);
  if (stock(root, p.id) < p.n) return reject("insufficient", p.id);
  if (sellUnit(ctx.content, root, p.id, rules) <= 0) return reject("not_sellable", p.id);
  return null;
}

export const marketSell: CommandHandler<Trade> = {
  type: "market.sell",
  schema: Trade,
  undoable: true,
  important: false,
  labelKey: "undo.market.sell",
  validate: sellCheck,
  apply(root, p, ctx) {
    const coin = sellUnit(ctx.content, root, p.id) * p.n;
    const derived: Command[] = [
      { type: "economy.spend", payload: { id: p.id, n: p.n, reason: "market.sell" } },
      { type: "economy.grant", payload: { id: SIKKE, n: coin, reason: "market.sell" } },
    ];
    return { root, events: [{ type: "market.sold", data: { id: p.id, n: p.n, coin } }], inverse: [], derived };
  },
};

type BuyPlan = { kind: "material"; coin: number } | { kind: "trader"; coin: number };

function planBuy(root: SaveRoot, p: Trade, ctx: Ctx): BuyPlan | ReturnType<typeof reject> {
  const rules = marketRules(ctx.content);
  const acc = marketAccess(root, ctx.content, rules);
  if (acc.level <= 0) return reject("no_market");
  const cls = resourceClass(ctx.content, rules, p.id);
  if (cls) {
    if (!acc.order) return reject("market_level", p.id);
    const left = shelfQty(ctx.content, rules, p.id) - boughtThisCycle(root, rules, p.id);
    if (left < p.n) return reject("shelf_empty", p.id);
    if (stock(root, p.id) + p.n > storageCap(root, ctx.content, p.id)) return reject("storage_full", p.id);
    const coin = buyUnit(ctx.content, root, p.id, rules) * p.n;
    if (coin <= 0) return reject("not_buyable", p.id);
    if (stock(root, SIKKE) < coin) return reject("insufficient", SIKKE);
    return { kind: "material", coin };
  }
  if (!acc.trader) return reject("market_level", p.id);
  const item = traderOffer(root, ctx.content, rules).find((t) => t.id === p.id);
  if (!item) return reject("not_on_shelf", p.id);
  if (p.n !== 1) return reject("bad_qty");
  if (item.sold) return reject("sold_out", p.id);
  if (stock(root, SIKKE) < item.price) return reject("insufficient", SIKKE);
  return { kind: "trader", coin: item.price };
}

export const marketBuy: CommandHandler<Trade> = {
  type: "market.buy",
  schema: Trade,
  undoable: true,
  important: false,
  labelKey: "undo.market.buy",
  validate(root, p, ctx) {
    const plan = planBuy(root, p, ctx);
    return "ok" in plan ? plan : null;
  },
  apply(root, p, ctx) {
    const plan = planBuy(root, p, ctx) as BuyPlan;
    const rules = marketRules(ctx.content);
    const cycle = marketCycleIx(root, rules);
    const prev = snapshot(root);
    // The old cycle's record is discarded: unbought stock does not accumulate (docs/24 §3.10).
    const bought = prev.refreshIx === cycle ? { ...prev.bought } : {};
    bought[p.id] = (bought[p.id] ?? 0) + p.n;
    const next: SaveRoot = { ...root, inventory: { ...root.inventory, marketCycle: { ...root.inventory.marketCycle, refreshIx: cycle, bought } } };
    const derived: Command[] = [{ type: "economy.spend", payload: { id: SIKKE, n: plan.coin, reason: "market.buy" } }];
    if (plan.kind === "material") derived.push({ type: "economy.grant", payload: { id: p.id, n: p.n, reason: "market.buy" } });
    else derived.push({ type: "inventory.grantRecipe", payload: { id: p.id } });
    return {
      root: next,
      events: [{ type: "market.bought", data: { id: p.id, n: p.n, coin: plan.coin, kind: plan.kind } }],
      inverse: [{ type: "market.restore", payload: prev }],
      derived,
    };
  },
};

export const marketRestore: CommandHandler<Restore> = {
  type: "market.restore",
  schema: Restore,
  undoable: true,
  important: false,
  validate: () => null,
  apply(root, p) {
    const prev = snapshot(root);
    return {
      root: { ...root, inventory: { ...root.inventory, marketCycle: { ...root.inventory.marketCycle, refreshIx: p.refreshIx, bought: { ...p.bought } } } },
      events: [],
      inverse: [{ type: "market.restore", payload: prev }],
    };
  },
};

export const marketHandlers = [marketSell, marketBuy, marketRestore];
export { buyUnit, marketAccess, marketCycleIx, marketRules, marketShelf, sellUnit, traderOffer, traderPrice, type MarketAccess, type MarketRules, type ShelfRow, type TraderItem } from "./model";
