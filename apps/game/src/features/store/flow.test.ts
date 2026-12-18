import { createProfile, createRegistry, purchaseRecord, Store, type ContentLookup } from "@minik/core";
import { FakeIap, fakeCatalog, ParentGate, StoreEntitlements, storeHost, type GateToken } from "@minik/platform";
import { describe, expect, it } from "vitest";
import type { StoreView } from "../../../../../packages/ui/src/panels/store/protocol";
import { StoreFlow, type EntitlementsPort } from "./flow";

/**
 * Store screen flow, docs/64 §3.10 web scenarios (T-01..T-09, T-11..T-15): FakeIap +
 * real StoreEntitlements + real core store; the content is only the purchase definitions.
 */

const T0 = 1_790_000_000_000;
const FOUNDER = "iap.pack.founder_01";
const SEASIDE = "iap.deco.seaside_01";
const EXPLORER = "iap.outfit.explorer_01";
const ARCHES = "iap.parts.arches_01";

const def = (id: string, section: string, extra: Record<string, unknown> = {}) => ({ id, nameKey: `item.${id}.name`, descKey: `item.${id}.desc`, type: "non_consumable", section, giftCopies: 0, grants: [], ...extra });
const DEFS: Record<string, Record<string, unknown>> = {
  [FOUNDER]: def(FOUNDER, "bundle", { grants: [{ kind: "item", id: "deco.lamp.paper_01" }] }),
  [SEASIDE]: def(SEASIDE, "decor"),
  [EXPLORER]: def(EXPLORER, "outfit"),
  [ARCHES]: def(ARCHES, "creator"),
  "deco.lamp.paper_01": { id: "deco.lamp.paper_01", nameKey: "item.deco.lamp.paper_01.name" },
};
const content: ContentLookup = { get: <T,>(id: string) => DEFS[id] as T | undefined, rule: () => undefined };
const IDS = [FOUNDER, SEASIDE, EXPLORER, ARCHES];

function newStore(): Store {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: T0, seed: 11, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
  return new Store(createRegistry(), root, { dev: true, content });
}

/** ARCHES is not in the store catalog (disabled product, T-15). */
const newIap = () => new FakeIap(fakeCatalog([{ id: FOUNDER, tier: "K6" }, { id: SEASIDE, tier: "K4" }, { id: EXPLORER, tier: "K2" }]), { now: () => T0 });

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise<void>((r) => queueMicrotask(r));
};

interface Rig {
  store: Store;
  iap: FakeIap;
  ent: StoreEntitlements;
  flow: StoreFlow;
  calls: { purchase: number };
  views: StoreView[];
  /** Answers the gate question in the view correctly. */
  pass(): Promise<void>;
  card(id: string): StoreView["cards"][number] | undefined;
}

function rig(opts: { store?: Store; iap?: FakeIap; fake?: boolean; start?: boolean } = {}): Rig {
  const store = opts.store ?? newStore();
  const iap = opts.iap ?? newIap();
  const ent = new StoreEntitlements(iap, storeHost(store), { now: () => T0, tzOffsetMin: () => 180, persist: async () => undefined });
  const calls = { purchase: 0 };
  const port: EntitlementsPort = {
    getProducts: (ids) => ent.getProducts(ids),
    purchase: (id, gate: GateToken, limit) => {
      calls.purchase++;
      return ent.purchase(id, gate, limit);
    },
    restore: (gate) => ent.restore(gate),
    refresh: () => ent.refresh(),
    has: (id) => ent.has(id),
  };
  let n = 7;
  const gate = new ParentGate({ now: () => T0, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  const flow = new StoreFlow({ entitlements: port, gate, root: () => store.getRoot(), subscribe: (fn) => store.subscribe(() => fn()), content, productIds: IDS, now: () => T0, tzOffsetMin: () => 180, available: () => iap.isAvailable(), fake: opts.fake ? iap : null });
  const views: StoreView[] = [];
  flow.onChange((v) => views.push(v));
  if (opts.start !== false) void ent.start();
  return {
    store,
    iap,
    ent,
    flow,
    calls,
    views,
    async pass() {
      const g = flow.view.gate;
      if (!g) throw new Error("kapı açık değil");
      await flow.act({ kind: "gate_answer", input: String(g.a * g.b) });
      await flush();
    },
    card: (id) => flow.view.cards.find((c) => c.id === id),
  };
}

async function buy(r: Rig, id: string): Promise<void> {
  await r.flow.act({ kind: "buy", id });
  await r.pass();
}

describe("Mağaza ekranı akışı (docs/64 §3.10)", () => {
  it("kartlar: içerik sırası, mağaza fiyat dizgisi, resimli içerik listesi; mağazada olmayan ürün gizli (T-15)", async () => {
    const r = rig();
    await r.flow.open();
    expect(r.flow.view.status).toBe("ready");
    expect(r.flow.view.cards.map((c) => c.id)).toEqual([FOUNDER, SEASIDE, EXPLORER]);
    expect(r.card(FOUNDER)).toMatchObject({ price: "149,99 TL", state: "buy", picture: "icon.cat.furniture", contents: [{ ref: "deco.lamp.paper_01", nameKey: "item.deco.lamp.paper_01.name", kind: "item" }] });
    // The view has no discount/counter/stock field (docs/25 §3.10-2, 3).
    expect(JSON.stringify(r.flow.view)).not.toMatch(/discount|countdown|expires|stock|original/i);
  });

  it("T-01 başarılı satın alma: kapı -> içerik anında açılır, yetki önbellekte, acknowledge yapılır (T-12)", async () => {
    const r = rig();
    await r.flow.open();
    await r.flow.act({ kind: "buy", id: SEASIDE });
    expect(r.flow.view.gate).toMatchObject({ purpose: "purchase", wrong: 0 });
    expect(r.calls.purchase).toBe(0);
    await r.pass();
    expect(r.flow.view.gate).toBeNull();
    expect(r.flow.view.notice).toEqual({ kind: "success", product: { id: SEASIDE, nameKey: `item.${SEASIDE}.name`, picture: "icon.cat.decor" }, where: "build" });
    expect(r.card(SEASIDE)?.state).toBe("owned");
    expect(r.ent.has(SEASIDE)).toBe(true);
    expect(r.iap.finished).toHaveLength(1);
    expect(r.iap.storeSide(SEASIDE)?.needsFinish).toBe(false);
    await r.flow.act({ kind: "dismiss" });
    expect(r.flow.view.notice).toBeNull();
  });

  it("kıyafet satın alımında 'nerede bulunur' gardırop", async () => {
    const r = rig();
    await r.flow.open();
    await buy(r, EXPLORER);
    expect(r.flow.view.notice).toMatchObject({ kind: "success", where: "wardrobe" });
  });

  it("T-02 kullanıcı iptali: hiçbir şey değişmez, hata ekranı yok", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.script("cancel");
    await buy(r, FOUNDER);
    expect(r.flow.view.notice).toBeNull();
    expect(r.card(FOUNDER)?.state).toBe("buy");
    expect(r.store.getRoot().purchases).toEqual([]);
  });

  it("T-03 ödeme reddi: sakin 'olmadı', yetki yok, yeniden denenebilir", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.script("fail");
    await buy(r, FOUNDER);
    expect(r.flow.view.notice).toEqual({ kind: "failed" });
    expect(r.card(FOUNDER)?.state).toBe("buy");
    expect(r.ent.has(FOUNDER)).toBe(false);
    // An unverified transaction falls into the same calm state.
    r.iap.script("unverified");
    await buy(r, FOUNDER);
    expect(r.flow.view.notice).toEqual({ kind: "failed" });
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("T-04 bekleyen: 'işleniyor'; onay gelince içerik açılır", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.script("pending");
    await buy(r, SEASIDE);
    expect(r.flow.view.notice).toMatchObject({ kind: "pending", product: { id: SEASIDE } });
    expect(r.card(SEASIDE)?.state).toBe("pending");
    // A pending card does not open a new gate.
    await r.flow.act({ kind: "buy", id: SEASIDE });
    expect(r.flow.view.gate).toBeNull();
    r.iap.approvePending(SEASIDE);
    await flush();
    expect(r.card(SEASIDE)?.state).toBe("owned");
    expect(r.ent.has(SEASIDE)).toBe(true);
  });

  it("T-04 bekleyen -> ret: uzlaştırmada kart yeniden satın alınabilir olur", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.script("pending");
    await buy(r, SEASIDE);
    r.iap.declinePending(SEASIDE);
    await r.ent.refresh();
    await flush();
    expect(r.card(SEASIDE)?.state).toBe("buy");
    expect(r.ent.has(SEASIDE)).toBe(false);
  });

  it("T-05 satın alma sırasında uygulama kapandı: açılış uzlaştırması teslim eder, çift teslim yok", async () => {
    const store = newStore();
    const iap = newIap();
    // The transaction completed on the store side but the app never saw the response.
    iap.grantExternally(FOUNDER, "purchased", false);
    const r = rig({ store, iap });
    await flush();
    await r.flow.open();
    await flush();
    expect(r.card(FOUNDER)?.state).toBe("owned");
    expect(iap.finished).toHaveLength(1);
    // Second launch: the same store response changes nothing.
    const r2 = rig({ store, iap });
    await flush();
    await r2.flow.open();
    await flush();
    expect(store.getRoot().purchases.filter((p) => p.productId === FOUNDER)).toHaveLength(1);
    expect(store.getRoot().wallet.entitlements).toHaveLength(1);
    expect(iap.finished).toHaveLength(1);
  });

  it("T-06 yanıt gecikir / ağ kopar: ön plana dönüşte uzlaştırma", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.setOnline(false);
    r.iap.grantExternally(EXPLORER, "purchased", false);
    expect((await r.ent.refresh()).source).toBe("cache");
    expect(r.ent.has(EXPLORER)).toBe(false);
    r.iap.setOnline(true);
    await r.ent.refresh();
    await flush();
    expect(r.card(EXPLORER)?.state).toBe("owned");
  });

  it("T-07 geri yükleme (temiz kurulum): kapı -> bütün ürünler geri gelir, resimli liste", async () => {
    const iap = newIap();
    iap.grantExternally(FOUNDER, "purchased", false);
    iap.grantExternally(EXPLORER, "purchased", false);
    const r = rig({ iap, start: false });
    await r.flow.open();
    await r.flow.act({ kind: "restore" });
    expect(r.flow.view.gate).toMatchObject({ purpose: "restore" });
    await r.pass();
    expect(r.flow.view.notice).toEqual({
      kind: "restored",
      products: [
        { id: FOUNDER, nameKey: `item.${FOUNDER}.name`, picture: "icon.cat.furniture" },
        { id: EXPLORER, nameKey: `item.${EXPLORER}.name`, picture: "icon.nav.me" },
      ],
    });
    expect(r.ent.has(FOUNDER) && r.ent.has(EXPLORER)).toBe(true);
  });

  it("geri yükleme çevrimdışı: 'bağlantı yok' bildirimi", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.setOnline(false);
    await r.flow.act({ kind: "restore" });
    await r.pass();
    expect(r.flow.view.notice).toEqual({ kind: "offline" });
  });

  it("T-08 iade: yetki kalkar, kayıt 'refunded/revoked', kart yeniden satın alınabilir", async () => {
    const r = rig();
    await r.flow.open();
    await buy(r, SEASIDE);
    r.iap.refund(SEASIDE);
    await flush();
    expect(r.ent.has(SEASIDE)).toBe(false);
    expect(purchaseRecord(r.store.getRoot(), SEASIDE)?.state).not.toBe("owned");
    expect(r.card(SEASIDE)?.state).toBe("buy");
  });

  it("T-09 çift dokunma: tek satın alma akışı", async () => {
    const r = rig();
    await r.flow.open();
    r.iap.hold();
    await r.flow.act({ kind: "buy", id: FOUNDER });
    const g = r.flow.view.gate!;
    const inFlight = r.flow.act({ kind: "gate_answer", input: String(g.a * g.b) });
    await flush();
    expect(r.flow.view.busy).toBe(true);
    await r.flow.act({ kind: "buy", id: FOUNDER });
    await r.flow.act({ kind: "buy", id: SEASIDE });
    expect(r.flow.view.gate).toBeNull();
    r.iap.release();
    await inFlight;
    await flush();
    expect(r.calls.purchase).toBe(1);
    expect(r.flow.view.busy).toBe(false);
    expect(r.store.getRoot().purchases).toHaveLength(1);
  });

  it("T-11 çevrimdışı açılış: önceden alınan içerik açık, mağaza ekranı sakin 'bağlantı yok'", async () => {
    const r = rig();
    await r.flow.open();
    await buy(r, SEASIDE);
    r.iap.setOnline(false);
    const r2 = rig({ store: r.store, iap: r.iap });
    await flush();
    await r2.flow.open();
    expect(r2.flow.view.status).toBe("offline");
    expect(r2.flow.view.cards).toEqual([]);
    expect(r2.ent.has(SEASIDE)).toBe(true);
    // Retry when the connection comes back.
    r.iap.setOnline(true);
    await r2.flow.act({ kind: "retry" });
    expect(r2.flow.view.status).toBe("ready");
    expect(r2.card(SEASIDE)?.state).toBe("owned");
  });

  it("satın alma anında bağlantı koparsa 'bağlantı yok' bildirimi, yetki yok", async () => {
    const r = rig();
    await r.flow.open();
    await r.flow.act({ kind: "buy", id: FOUNDER });
    r.iap.setOnline(false);
    await r.pass();
    expect(r.flow.view.notice).toEqual({ kind: "offline" });
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("T-13 harcama sınırı dolu: düğme uyur, kapı açılmaz, ebeveyn alanına yönlendirir", async () => {
    const r = rig();
    expect(r.store.dispatch({ type: "settings.set", payload: { set: { monthlySpendLimit: 100 } } }).ok).toBe(true);
    await r.flow.open();
    expect(r.card(FOUNDER)?.state).toBe("limit");
    expect(r.card(SEASIDE)?.state).toBe("buy");
    await r.flow.act({ kind: "buy", id: FOUNDER });
    expect(r.flow.view.gate).toBeNull();
    expect(r.flow.view.notice).toEqual({ kind: "limit" });
    expect(r.calls.purchase).toBe(0);
    // When the month's total reaches the limit, the remaining cards go dormant too.
    await r.flow.act({ kind: "dismiss" });
    await buy(r, SEASIDE);
    expect(r.card(EXPLORER)?.state).toBe("limit");
  });

  it("T-14 kapı yanlış cevap: satın alma penceresi açılmaz, yeni soru; 3 yanlışta kapı bekler", async () => {
    const r = rig();
    await r.flow.open();
    await r.flow.act({ kind: "buy", id: FOUNDER });
    const g1 = r.flow.view.gate!;
    await r.flow.act({ kind: "gate_answer", input: String(g1.a * g1.b + 1) });
    const g2 = r.flow.view.gate!;
    expect(g2.wrong).toBe(1);
    expect([g2.a, g2.b]).not.toEqual([g1.a, g1.b]);
    expect(r.calls.purchase).toBe(0);
    await r.flow.act({ kind: "gate_answer", input: "0" });
    await r.flow.act({ kind: "gate_answer", input: "" });
    expect(r.flow.view.gate).toBeNull();
    expect(r.flow.view.notice).toEqual({ kind: "gate_locked" });
    await r.flow.act({ kind: "buy", id: FOUNDER });
    expect(r.flow.view.gate).toBeNull();
    expect(r.flow.view.notice).toEqual({ kind: "gate_locked" });
    expect(r.calls.purchase).toBe(0);
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("kapıdan vazgeç ve panel kapanışı belirteci düşürür; yeni satın alma yeni kapı ister", async () => {
    const r = rig();
    await r.flow.open();
    await r.flow.act({ kind: "buy", id: FOUNDER });
    await r.flow.act({ kind: "gate_cancel" });
    expect(r.flow.view.gate).toBeNull();
    expect(r.calls.purchase).toBe(0);
    await buy(r, FOUNDER);
    await r.flow.act({ kind: "buy", id: SEASIDE });
    expect(r.flow.view.gate).not.toBeNull();
    r.flow.close();
    expect(r.flow.view.gate).toBeNull();
  });

  it("T-15 mağaza ürünü satın alma anında tanımıyor: kart gizlenir, çökme yok", async () => {
    const r = rig();
    await r.flow.open();
    // A product dropped from the store catalog: FakeIap does not know it.
    (r.iap as unknown as { products: Map<string, unknown> }).products.delete(SEASIDE);
    await buy(r, SEASIDE);
    expect(r.flow.view.notice).toBeNull();
    expect(r.card(SEASIDE)).toBeUndefined();
    await r.flow.act({ kind: "retry" });
    expect(r.flow.view.cards.map((c) => c.id)).toEqual([FOUNDER, EXPLORER]);
  });

  it("mağaza bu cihazda yoksa 'unavailable'", async () => {
    const iap = newIap();
    iap.available = false;
    const r = rig({ iap });
    await r.flow.open();
    expect(r.flow.view.status).toBe("unavailable");
  });

  it("geliştirici hata enjeksiyonu: kuyruk, çevrimdışı, onay/ret, iade, gizle", async () => {
    const r = rig({ fake: true });
    await r.flow.open();
    expect(r.flow.view.dev).toMatchObject({ online: true, queue: [], pending: [], owned: [], hidden: [] });
    await r.flow.act({ kind: "dev", dev: { op: "script", scenario: "pending" } });
    expect(r.flow.view.dev?.queue).toEqual(["pending"]);
    await buy(r, SEASIDE);
    expect(r.flow.view.dev?.pending).toEqual([SEASIDE]);
    await r.flow.act({ kind: "dev", dev: { op: "approve", id: SEASIDE } });
    await flush();
    expect(r.card(SEASIDE)?.state).toBe("owned");
    await r.flow.act({ kind: "dev", dev: { op: "refund", id: SEASIDE } });
    await flush();
    expect(r.card(SEASIDE)?.state).toBe("buy");
    await r.flow.act({ kind: "dev", dev: { op: "hide", id: FOUNDER } });
    expect(r.card(FOUNDER)).toBeUndefined();
    await r.flow.act({ kind: "dev", dev: { op: "unhide" } });
    expect(r.card(FOUNDER)).toBeDefined();
    await r.flow.act({ kind: "dev", dev: { op: "online", on: false } });
    expect(r.flow.view.status).toBe("offline");
    // No developer section if no fake store is provided.
    expect(rig().flow.view.dev).toBeNull();
  });
});
