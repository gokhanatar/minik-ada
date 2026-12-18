import { ContentId, count, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { idIndex, internId } from "../../shared/id-table";
import { entitlementHandlers } from "./entitlements";

/**
 * Wallet (docs/47 §4.2.5): Pearls and entitlements are isolated, with a single write path. Local authority in 1.0;
 * in the online era this module's implementation becomes server-authoritative, the rest of core does not change.
 * Spending Pearls does not go on the undo stack; it has its own safety window (K15 exemption).
 */

const PEARL = /^cur\.premium\.[a-z0-9_]+_[0-9]{2}$/;
const PEARL_UNDO_WINDOW_MS = 3 * 60 * 1000;

const Earn = z.object({ id: ContentId.regex(PEARL), n: count().min(1), reason: z.string().min(1).max(64) });
const Spend = Earn;
type Earn = z.infer<typeof Earn>;

function pearls(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  return ix < 0 ? 0 : root.wallet.currencies[String(ix)] ?? 0;
}

export const walletEarnPearls: CommandHandler<Earn> = {
  type: "wallet.earnPearls",
  schema: Earn,
  undoable: false,
  important: true,
  validate(root) {
    if (root.wallet.authority !== "local") return reject("authority_server");
    return null;
  },
  apply(root, p, ctx) {
    const { root: r0, ix } = internId(root, p.id);
    const key = String(ix);
    const integ = r0.meta.integrity;
    const r: SaveRoot = {
      ...r0,
      wallet: {
        ...r0.wallet,
        currencies: { ...r0.wallet.currencies, [key]: pearls(r0, p.id) + p.n },
        ledger: [...r0.wallet.ledger, { seq: r0.meta.seq + 1, kind: "earn" as const, cur: ix, n: p.n, reason: p.reason, at: ctx.now }].slice(-ctx.limits.ledgerMax),
      },
      meta: { ...r0.meta, integrity: { ...integ, earned: { ...integ.earned, [p.id]: (integ.earned[p.id] ?? 0) + p.n } } },
    };
    return { root: r, events: [{ type: "wallet.pearlsEarned", data: { n: p.n } }], inverse: [] };
  },
};

export const walletSpendPearls: CommandHandler<Earn> = {
  type: "wallet.spendPearls",
  schema: Spend,
  undoable: false,
  important: true,
  validate(root, p) {
    if (root.wallet.authority !== "local") return reject("authority_server");
    if (pearls(root, p.id) < p.n) return reject("insufficient", p.id);
    return null;
  },
  apply(root, p, ctx) {
    const ix = idIndex(root, p.id);
    const key = String(ix);
    const ledgerSeq = root.meta.seq + 1;
    const integ = root.meta.integrity;
    const r: SaveRoot = {
      ...root,
      wallet: {
        ...root.wallet,
        currencies: { ...root.wallet.currencies, [key]: pearls(root, p.id) - p.n },
        ledger: [...root.wallet.ledger, { seq: ledgerSeq, kind: "spend" as const, cur: ix, n: p.n, reason: p.reason, at: ctx.now }].slice(-ctx.limits.ledgerMax),
        pendingUndo: { ledgerSeq, untilPlayMs: ctx.now + PEARL_UNDO_WINDOW_MS },
      },
      meta: { ...root.meta, integrity: { ...integ, spent: { ...integ.spent, [p.id]: (integ.spent[p.id] ?? 0) + p.n } } },
    };
    return { root: r, events: [{ type: "wallet.pearlsSpent", data: { n: p.n } }], inverse: [] };
  },
};

export const walletHandlers = [walletEarnPearls, walletSpendPearls, ...entitlementHandlers];
