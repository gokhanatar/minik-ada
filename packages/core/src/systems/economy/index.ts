import { ContentId, count, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler, Ctx } from "../../commands/types";
import { reject } from "../../commands/types";
import { idIndex, internId } from "../../shared/id-table";

/**
 * Economy system (docs/24, docs/46 §3.7): Coins (Sikke)/Inspiration and material movement.
 * Pearls do not go through this system (`wallet.*`, K11). Stock exists only for currencies and materials.
 */

const PREMIUM_PREFIX = "cur.premium.";

const Amount = z.object({
  id: ContentId,
  n: count().min(1),
  reason: z.string().min(1).max(64),
});
type Amount = z.infer<typeof Amount>;

const isCurrency = (id: string) => id.startsWith("cur.");
const balanceKey = (id: string) => (isCurrency(id) ? "currencies" : "materials");

function balance(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  const table = isCurrency(id) ? root.wallet.currencies : root.inventory.materials;
  return table[String(ix)] ?? 0;
}

function move(root: SaveRoot, a: Amount, sign: 1 | -1, ctx: Ctx): SaveRoot {
  const interned = internId(root, a.id);
  let r = interned.root;
  const key = String(interned.ix);
  const next = (balance(r, a.id) + sign * a.n) | 0;
  if (balanceKey(a.id) === "currencies") {
    const ledger = [
      ...r.wallet.ledger,
      { seq: r.meta.seq + 1, kind: sign > 0 ? ("earn" as const) : ("spend" as const), cur: interned.ix, n: a.n, reason: a.reason, at: ctx.now },
    ].slice(-ctx.limits.ledgerMax);
    r = { ...r, wallet: { ...r.wallet, currencies: { ...r.wallet.currencies, [key]: next }, ledger } };
    const bucket = sign > 0 ? "earned" : "spent";
    const integ = r.meta.integrity;
    r = { ...r, meta: { ...r.meta, integrity: { ...integ, [bucket]: { ...integ[bucket], [a.id]: (integ[bucket][a.id] ?? 0) + a.n } } } };
  } else {
    r = { ...r, inventory: { ...r.inventory, materials: { ...r.inventory.materials, [key]: next } } };
  }
  return r;
}

export const economyGrant: CommandHandler<Amount> = {
  type: "economy.grant",
  schema: Amount,
  undoable: true,
  important: false,
  labelKey: "undo.economy.grant",
  validate(_root, p) {
    if (p.id.startsWith(PREMIUM_PREFIX)) return reject("premium_via_wallet", "İnci yalnızca wallet.* ile değişir");
    return null;
  },
  apply(root, p, ctx) {
    return {
      root: move(root, p, 1, ctx),
      events: [{ type: "economy.granted", data: { id: p.id, n: p.n } }],
      inverse: [{ type: "economy.spend", payload: { id: p.id, n: p.n, reason: "undo" } }],
    };
  },
};

export const economySpend: CommandHandler<Amount> = {
  type: "economy.spend",
  schema: Amount,
  undoable: true,
  important: false,
  labelKey: "undo.economy.spend",
  validate(root, p) {
    if (p.id.startsWith(PREMIUM_PREFIX)) return reject("premium_via_wallet", "İnci yalnızca wallet.* ile değişir");
    if (balance(root, p.id) < p.n) return reject("insufficient", p.id);
    return null;
  },
  apply(root, p, ctx) {
    return {
      root: move(root, p, -1, ctx),
      events: [{ type: "economy.spent", data: { id: p.id, n: p.n } }],
      inverse: [{ type: "economy.grant", payload: { id: p.id, n: p.n, reason: "undo" } }],
    };
  },
};

export const economyHandlers = [economyGrant, economySpend];
export { balance as economyBalance };
