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
 * Pazar (docs/24 §3.10-3.11, docs/11 Pazar, docs/46 §3.7): enflasyon valfi.
 * - `market.sell`: malzeme -> Sikke, düşük kur, miktar sınırı yok (L1 ham, L3 işlenmiş de).
 * - `market.buy`: Sikke -> malzeme (L3 "sipariş", raf stoğu döngü başına sınırlı) veya dönen
 *   tüccarın ürünü (L2, kozmetik tarif; döngüde bir kez).
 * Para ve malzeme economy'nin dalıdır (türetilmiş `economy.spend/grant`), tarif ödülün
 * (`inventory.grantRecipe`); bu sistem yalnızca `inventory.marketCycle` dalını yazar.
 * İkisi de geri alınır (docs/46 §3.4): ters komutlar türetilmişlerin tersleri + döngü kaydının
 * önceki hali (`market.restore`). Satılan Sikke harcanmışsa ya da alınan malzeme kullanılmışsa geri
 * al durur (economy doğrulaması). Alım-satım Emek Puanı vermez (docs/24 §3.8).
 */

const Trade = z.object({ id: ContentId, n: count().min(1).max(10_000).default(1) });
type Trade = z.infer<typeof Trade>;

/** Yalnızca ters komut: döngü kaydını aynen geri yazar. */
const Restore = z.object({ refreshIx: count(), bought: z.record(z.string(), count()) });
type Restore = z.infer<typeof Restore>;

const snapshot = (root: SaveRoot): Restore => ({ refreshIx: root.inventory.marketCycle.refreshIx, bought: { ...root.inventory.marketCycle.bought } });

function sellCheck(root: SaveRoot, p: Trade, ctx: Ctx) {
  const rules = marketRules(ctx.content);
  const acc = marketAccess(root, ctx.content, rules);
  if (acc.level <= 0) return reject("no_market");
  // İnci ve diğer para birimleri hiçbir şeye çevrilmez (docs/24 §3.10).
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
    // Eski döngünün kaydı atılır: alınmayan stok birikmez (docs/24 §3.10).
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
