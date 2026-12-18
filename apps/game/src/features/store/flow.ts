import { purchaseRecord, type ContentLookup } from "@minik/core";
import { checkSpendLimit, type FakeIap, type IapError, type IapResult, type ParentGate, type PurchaseOutcome, type RefreshOutcome, type StoreProduct } from "@minik/platform";
import type { GateQuestion, GateToken } from "@minik/platform";
import type { Result } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { EMPTY_STORE_VIEW, type StoreAction, type StoreCard, type StoreCardState, type StoreContentEntry, type StoreDevOp, type StoreDevScenario, type StoreDevView, type StoreGateView, type StoreNotice, type StoreProductRef, type StoreView, type StoreWhere } from "../../../../../packages/ui/src/panels/store/protocol";

/**
 * Store screen flow (docs/66 İP-03; state machine docs/25 §3.7): product cards, parent gate,
 * purchase result (success / cancel / pending / rejected), restore, monthly limit, no connection,
 * hiding products missing from the store. Pure logic; no Svelte/Babylon. Emits the view via `onChange`
 * and receives panel actions via `act`. No timers (K15): the gate wait time is the gate's own clock.
 */

/** The surface of StoreEntitlements that the flow uses (can be wrapped in tests). */
export interface EntitlementsPort {
  getProducts(ids: readonly string[]): IapResult<StoreProduct[]>;
  purchase(productId: string, gate: GateToken, limit: number | undefined): IapResult<PurchaseOutcome>;
  restore(gate: GateToken): Promise<Result<RefreshOutcome, IapError>>;
  refresh(): Promise<RefreshOutcome>;
  has(productId: string): boolean;
}

export interface StoreFlowDeps {
  entitlements: EntitlementsPort;
  gate: ParentGate;
  root: () => SaveRoot;
  /** Store change (updates the approve/refund/reconcile cards). */
  subscribe: (fn: () => void) => () => void;
  content: ContentLookup;
  /** IDs of products on sale (`iap.*` definitions in content), in display order. */
  productIds: readonly string[];
  now: () => number;
  tzOffsetMin: () => number;
  /** Whether a store is available on this device (Iap.isAvailable). */
  available?: () => Promise<boolean>;
  /** Developer error injection: enabled only when FakeIap is provided. */
  fake?: FakeIap | null;
  log?: (ev: string, data?: Record<string, string | number | boolean>) => void;
}

interface PurchaseDef {
  nameKey?: string;
  descKey?: string;
  section?: string;
  grants?: { kind: string; id: string }[];
}

const PICTURE: Record<string, string> = {
  decor: "icon.cat.decor",
  outfit: "icon.nav.me",
  skin: "icon.nav.build",
  creator: "icon.cat.paths_fences",
  cosmetic: "icon.cat.lights",
  bundle: "icon.cat.furniture",
};

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export class StoreFlow {
  private v: StoreView = EMPTY_STORE_VIEW;
  private readonly listeners = new Set<(v: StoreView) => void>();
  private products = new Map<string, StoreProduct>();
  private status: StoreView["status"] = "loading";
  private gate: StoreGateView | null = null;
  private target: string | null = null;
  private notice: StoreNotice | null = null;
  private busy = false;
  private readonly hidden = new Set<string>();
  private unsub: (() => void) | null = null;
  private loadSeq = 0;

  constructor(private readonly d: StoreFlowDeps) {}

  get view(): StoreView {
    return this.v;
  }

  onChange(fn: (v: StoreView) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Panel opened: listen to the store, query products from the app store. */
  async open(): Promise<void> {
    this.unsub ??= this.d.subscribe(() => this.publish());
    this.notice = null;
    await this.load();
  }

  /** Panel closed: the gate closes, all tokens are dropped (docs/42 §3.3). */
  close(): void {
    this.d.gate.close();
    this.gate = null;
    this.target = null;
    this.notice = null;
    this.unsub?.();
    this.unsub = null;
    this.publish();
  }

  async act(a: StoreAction): Promise<void> {
    switch (a.kind) {
      case "sync":
        return this.publish(true);
      case "retry":
        this.notice = null;
        return this.load();
      case "buy":
        return this.buy(a.id);
      case "gate_answer":
        return this.answer(a.input);
      case "gate_cancel":
        this.d.gate.close();
        this.gate = null;
        this.target = null;
        return this.publish();
      case "restore":
        return this.beginRestore();
      case "dismiss":
        this.notice = null;
        return this.publish();
      case "open_parent":
        return;
      case "dev":
        return this.dev(a.dev);
    }
  }

  // --- Loading ---------------------------------------------------------------------------------

  private async load(): Promise<void> {
    const seq = ++this.loadSeq;
    this.status = "loading";
    this.publish();
    if (this.d.available && !(await this.d.available())) {
      if (seq === this.loadSeq) this.setStatus("unavailable");
      return;
    }
    const ids = this.d.productIds.filter((id) => this.d.content.get(id));
    const r = await this.d.entitlements.getProducts(ids);
    if (seq !== this.loadSeq) return;
    if (!r.ok) {
      this.d.log?.("load_failed", { code: r.error.code });
      this.setStatus(r.error.code === "unsupported" ? "unavailable" : "offline");
      return;
    }
    // A product the store did not return (disabled / wrong ID) is not shown (T-15).
    this.products = new Map(r.value.map((p) => [p.id, p]));
    // Reconciliation is silent; its result reaches the cards through the store subscription.
    void this.d.entitlements.refresh().catch(() => undefined);
    this.setStatus("ready");
  }

  private setStatus(s: StoreView["status"]): void {
    this.status = s;
    this.publish();
  }

  // --- Purchase --------------------------------------------------------------------------------

  private async buy(id: string): Promise<void> {
    // A double tap, or an open gate, does not start a second flow (T-09).
    if (this.busy || this.gate || this.status !== "ready") return;
    const card = this.cards().find((c) => c.id === id);
    if (!card) return;
    if (card.state === "limit") {
      this.notice = { kind: "limit" };
      return this.publish();
    }
    if (card.state !== "buy") return;
    this.askGate("purchase", id);
  }

  private askGate(purpose: StoreGateView["purpose"], target: string | null): void {
    const q = this.d.gate.ask(purpose === "purchase" ? "purchase" : "settings");
    if (!q) {
      this.notice = { kind: "gate_locked" };
      return this.publish();
    }
    this.target = target;
    this.gate = toGateView(purpose, q, 0);
    this.notice = null;
    this.publish();
  }

  private async answer(input: string): Promise<void> {
    const g = this.gate;
    if (!g) return;
    const r = this.d.gate.answer(input);
    if (r.kind === "retry") {
      // Wrong answer: the purchase window does not open, a new question (T-14).
      this.gate = toGateView(g.purpose, r.question, r.wrong);
      return this.publish();
    }
    if (r.kind !== "pass") {
      this.gate = null;
      this.target = null;
      this.notice = r.kind === "cooldown" ? { kind: "gate_locked" } : null;
      return this.publish();
    }
    this.gate = null;
    const target = this.target;
    this.target = null;
    if (g.purpose === "restore") return this.restore(r.token);
    if (target) return this.purchase(target, r.token);
  }

  private async purchase(id: string, token: GateToken): Promise<void> {
    this.busy = true;
    this.publish();
    let r: Awaited<IapResult<PurchaseOutcome>>;
    try {
      r = await this.d.entitlements.purchase(id, token, this.limitSetting());
    } catch {
      r = { ok: false, error: { code: "internal" } };
    } finally {
      this.busy = false;
    }
    this.notice = this.outcome(id, r);
    this.d.log?.("purchase", { id, result: r.ok ? r.value.kind : r.error.code });
    this.publish();
  }

  private outcome(id: string, r: Awaited<IapResult<PurchaseOutcome>>): StoreNotice | null {
    if (r.ok) {
      switch (r.value.kind) {
        case "purchased":
          return { kind: "success", product: this.ref(id), where: this.where(id) };
        case "pending":
          return { kind: "pending", product: this.ref(id) };
        case "cancelled":
          // User cancellation: nothing changes, no error screen (T-02).
          return null;
      }
    }
    switch (r.error.code) {
      case "busy":
      case "denied":
        return null;
      case "limit":
        return { kind: "limit" };
      case "offline":
        return { kind: "offline" };
      case "not_found":
        // The store no longer knows the product: the card is silently hidden (T-15).
        this.products.delete(id);
        return null;
      default:
        // Rejected / unverified / timeout: a calm "didn't work", no money was charged (T-03).
        return { kind: "failed" };
    }
  }

  // --- Restore ---------------------------------------------------------------------------------

  private async beginRestore(): Promise<void> {
    if (this.busy || this.gate) return;
    this.askGate("restore", null);
  }

  private async restore(token: GateToken): Promise<void> {
    this.busy = true;
    this.publish();
    let r: Result<RefreshOutcome, IapError>;
    try {
      r = await this.d.entitlements.restore(token);
    } catch {
      r = { ok: false, error: { code: "internal" } };
    } finally {
      this.busy = false;
    }
    if (r.ok) {
      const owned = this.d.productIds.filter((id) => this.d.entitlements.has(id) && this.d.content.get(id));
      this.notice = { kind: "restored", products: owned.map((id) => this.ref(id)) };
    } else this.notice = r.error.code === "offline" ? { kind: "offline" } : { kind: "restore_failed" };
    this.d.log?.("restore", { result: r.ok ? r.value.source : r.error.code });
    this.publish();
  }

  // --- Developer error injection ---------------------------------------------------------------

  private async dev(op: StoreDevOp): Promise<void> {
    const f = this.d.fake;
    if (!f) return;
    switch (op.op) {
      case "script":
        f.script(op.scenario);
        break;
      case "online":
        f.setOnline(op.on);
        break;
      case "approve":
        f.approvePending(op.id);
        break;
      case "decline":
        f.declinePending(op.id);
        await this.d.entitlements.refresh();
        break;
      case "refund":
        f.refund(op.id);
        break;
      case "hide":
        this.hidden.add(op.id);
        break;
      case "unhide":
        this.hidden.clear();
        break;
      case "failFinish":
        f.failFinish(1);
        break;
    }
    if (op.op === "online" || op.op === "hide" || op.op === "unhide") return this.load();
    this.publish();
  }

  private devView(): StoreDevView | null {
    const f = this.d.fake;
    if (!f) return null;
    const queue = (f as unknown as { queue?: StoreDevScenario[] }).queue ?? [];
    const side = this.d.productIds.map((id) => f.storeSide(id)).filter((t) => t !== undefined);
    return {
      online: f.online,
      queue: [...queue],
      pending: side.filter((t) => t.state === "pending").map((t) => t.productId),
      owned: side.filter((t) => t.state === "purchased").map((t) => t.productId),
      hidden: [...this.hidden],
    };
  }

  // --- View ------------------------------------------------------------------------------------

  private limitSetting(): number | undefined {
    return this.d.root().player.settings.monthlySpendLimit;
  }

  private def(id: string): PurchaseDef | undefined {
    return this.d.content.get<PurchaseDef>(id);
  }

  private ref(id: string): StoreProductRef {
    const def = this.def(id);
    return { id, nameKey: def?.nameKey ?? id, picture: PICTURE[def?.section ?? ""] ?? PICTURE["bundle"]! };
  }

  private where(id: string): StoreWhere {
    return this.def(id)?.section === "outfit" ? "wardrobe" : "build";
  }

  private cardState(id: string, p: StoreProduct, root: SaveRoot): StoreCardState {
    if (this.d.entitlements.has(id)) return "owned";
    if (purchaseRecord(root, id)?.state === "pending") return "pending";
    const spend = checkSpendLimit({ limit: root.player.settings.monthlySpendLimit, records: root.purchases, priceMinor: p.priceMinor, currency: p.currencyCode, nowMs: this.d.now(), tzOffsetMin: this.d.tzOffsetMin() });
    return spend.ok ? "buy" : "limit";
  }

  private cards(): StoreCard[] {
    if (this.status !== "ready") return [];
    const root = this.d.root();
    const out: StoreCard[] = [];
    for (const id of this.d.productIds) {
      const p = this.products.get(id);
      const def = this.def(id);
      if (!p || !def || this.hidden.has(id)) continue;
      const contents: StoreContentEntry[] = (def.grants ?? []).map((g) => ({ ref: g.id, nameKey: this.d.content.get<{ nameKey?: string }>(g.id)?.nameKey ?? g.id, kind: g.kind }));
      out.push({ id, nameKey: def.nameKey ?? id, descKey: def.descKey ?? null, picture: this.ref(id).picture, price: p.displayPrice, state: this.cardState(id, p, root), contents });
    }
    return out;
  }

  private publish(force = false): void {
    const next: StoreView = { status: this.status, cards: this.cards(), busy: this.busy, gate: this.gate, notice: this.notice, dev: this.devView() };
    if (!force && sameJson(next, this.v)) return;
    this.v = next;
    for (const fn of this.listeners) fn(next);
  }
}

function toGateView(purpose: StoreGateView["purpose"], q: GateQuestion, wrong: number): StoreGateView {
  return { purpose, a: q.a, b: q.b, wrong };
}
