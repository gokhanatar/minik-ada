import { hasEntitlement, purchaseRecord, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { StoreEntitlements, storeHost } from "../../platform/src/iap";
import { ParentGate, type GateToken } from "../../platform/src/parent-gate";
import { FakeIap, fakeCatalog } from "../../platform/src/web/fake-iap";
import { loadRepoContent, newGameStore } from "./content-fixture";

/**
 * Headless contract tests with the fake store (docs/25 §6-2, docs/42 §3.5.3 edge cases):
 * cancel, pending -> approve/decline, refund, double tap, restore, no network -> entitlement from cache,
 * duplicate notification, unverified transaction, acknowledge error -> retry.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const FOUNDER = "iap.pack.founder_01";
const SEASIDE = "iap.deco.seaside_01";
const T0 = 1_790_000_000_000;

interface Rig {
  store: Store;
  iap: FakeIap;
  ent: StoreEntitlements;
  gate: ParentGate;
  token(): GateToken;
  persisted: number;
}

function rig(store?: Store, iap?: FakeIap): Rig {
  const s = store ?? newGameStore(content);
  const fake = iap ?? new FakeIap(fakeCatalog([{ id: FOUNDER, tier: "K6" }, { id: SEASIDE, tier: "K4" }, { id: "iap.outfit.explorer_01", tier: "K2" }]), { now: () => T0 });
  let n = 0;
  const gate = new ParentGate({ now: () => T0, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  const r: Rig = {
    store: s,
    iap: fake,
    gate,
    persisted: 0,
    ent: undefined as unknown as StoreEntitlements,
    token() {
      const q = gate.ask("purchase")!;
      const a = gate.answer(String(q.a * q.b));
      if (a.kind !== "pass") throw new Error("kapı");
      return a.token;
    },
  };
  r.ent = new StoreEntitlements(fake, storeHost(s), { now: () => T0, tzOffsetMin: () => 180, persist: async () => void r.persisted++ });
  return r;
}

const flush = () => new Promise<void>((r) => queueMicrotask(r)).then(() => new Promise<void>((r) => queueMicrotask(r)));

describe("FakeIap + StoreEntitlements", () => {
  it("başarılı satın alma: teslim -> kalıcı kayıt -> finish sırası", async () => {
    const r = rig();
    await r.ent.start();
    const out = await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(out).toMatchObject({ ok: true, value: { kind: "purchased" } });
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.persisted).toBeGreaterThan(0);
    expect(r.iap.finished).toHaveLength(1);
    expect(r.iap.storeSide(FOUNDER)?.needsFinish).toBe(false);
    expect(purchaseRecord(r.store.getRoot(), FOUNDER)).toMatchObject({ price: 14999, currency: "TRY", state: "owned" });
  });

  it("kapı belirteci olmadan veya ikinci kez aynı belirteçle satın alma reddedilir", async () => {
    const r = rig();
    const t = r.token();
    expect((await r.ent.purchase(SEASIDE, t, undefined)).ok).toBe(true);
    expect(await r.ent.purchase(FOUNDER, t, undefined)).toMatchObject({ ok: false, error: { code: "denied" } });
    expect(await r.iap.purchase(FOUNDER, t)).toMatchObject({ ok: false, error: { code: "denied" } });
    r.gate.close();
    const t2 = r.token();
    r.gate.close();
    expect(await r.ent.purchase(FOUNDER, t2, undefined)).toMatchObject({ ok: false, error: { code: "denied" } });
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("iptal sessizdir: yetki yok, kayıt yok", async () => {
    const r = rig();
    r.iap.script("cancel");
    expect(await r.ent.purchase(FOUNDER, r.token(), undefined)).toMatchObject({ ok: true, value: { kind: "cancelled" } });
    expect(r.ent.has(FOUNDER)).toBe(false);
    expect(r.store.getRoot().purchases).toEqual([]);
  });

  it("bekleyen (Ask to Buy) -> onay dinleyiciden gelir ve teslim edilir", async () => {
    const r = rig();
    await r.ent.start();
    r.iap.script("pending");
    expect(await r.ent.purchase(FOUNDER, r.token(), undefined)).toMatchObject({ ok: true, value: { kind: "pending" } });
    expect(r.ent.has(FOUNDER)).toBe(false);
    expect(purchaseRecord(r.store.getRoot(), FOUNDER)?.state).toBe("pending");
    r.iap.approvePending(FOUNDER);
    await flush();
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.storeSide(FOUNDER)?.needsFinish).toBe(false);
  });

  it("bekleyen -> reddedildi: açılış uzlaştırması kaydı temizler", async () => {
    const r = rig();
    r.iap.script("pending");
    await r.ent.purchase(SEASIDE, r.token(), undefined);
    r.iap.declinePending(SEASIDE);
    await r.ent.refresh();
    expect(purchaseRecord(r.store.getRoot(), SEASIDE)).toBeUndefined();
    expect(r.ent.has(SEASIDE)).toBe(false);
  });

  it("iade: dinleyici yetkiyi düşürür; adadaki nesneler yerinde kalır", async () => {
    const r = rig();
    await r.ent.start();
    await r.ent.purchase(SEASIDE, r.token(), undefined);
    const islands = r.store.getRoot().islands;
    r.iap.refund(SEASIDE);
    await flush();
    expect(r.ent.has(SEASIDE)).toBe(false);
    expect(r.store.getRoot().islands).toBe(islands);
    expect(purchaseRecord(r.store.getRoot(), SEASIDE)?.state).toBe("revoked");
  });

  it("iade uygulama kapalıyken olduysa sonraki açılışta uzlaştırma geri alır", async () => {
    const r = rig();
    await r.ent.purchase(SEASIDE, r.token(), undefined);
    r.ent.stop();
    r.iap.refund(SEASIDE);
    const r2 = rig(r.store, r.iap);
    expect(await r2.ent.start()).toEqual({ changed: true, source: "store" });
    expect(r2.ent.has(SEASIDE)).toBe(false);
    expect(purchaseRecord(r.store.getRoot(), SEASIDE)?.state).toBe("refunded");
  });

  it("çift dokunma: askıdaki satın alma sürerken ikinci istek meşgul döner; tek teslim", async () => {
    const r = rig();
    r.iap.hold();
    const first = r.ent.purchase(FOUNDER, r.token(), undefined);
    const second = await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(second).toMatchObject({ ok: false, error: { code: "busy" } });
    r.iap.release();
    expect((await first).ok).toBe(true);
    expect(r.store.getRoot().wallet.entitlements).toHaveLength(1);
    expect(r.iap.finished).toHaveLength(1);
  });

  it("çift bildirim ve sahip olunan ürünü yeniden satın alma etkisizdir", async () => {
    const r = rig();
    await r.ent.start();
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    const root = r.store.getRoot();
    r.iap.emitDuplicate(FOUNDER);
    await flush();
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(r.store.getRoot().wallet).toBe(root.wallet);
    expect(r.store.getRoot().purchases).toBe(root.purchases);
  });

  it("geri yükleme: başka cihazdaki ve aile paylaşımlı yetkiler gelir; kapı gerekir", async () => {
    const r = rig();
    r.iap.grantExternally(FOUNDER, "purchased", false);
    r.iap.grantExternally(SEASIDE, "family_shared", false);
    const bare = { scope: "purchase" } as unknown as GateToken;
    expect(await r.ent.restore(bare)).toMatchObject({ ok: false, error: { code: "denied" } });
    const q = r.gate.ask("settings")!;
    const a = r.gate.answer(String(q.a * q.b));
    if (a.kind !== "pass") throw new Error("kapı");
    expect(await r.ent.restore(a.token)).toMatchObject({ ok: true, value: { changed: true, source: "store" } });
    expect(r.ent.list()).toEqual([SEASIDE, FOUNDER].sort());
    expect(r.iap.finished).toHaveLength(2);
    // Restore with no purchases: no change.
    const empty = rig();
    const q2 = empty.gate.ask("settings")!;
    const a2 = empty.gate.answer(String(q2.a * q2.b));
    if (a2.kind !== "pass") throw new Error("kapı");
    expect(await empty.ent.restore(a2.token)).toMatchObject({ ok: true, value: { changed: false } });
  });

  it("ağ yok: yetki önbellekten geçerli kalır, satın alma çevrimdışı hatası verir", async () => {
    const r = rig();
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    r.iap.setOnline(false);
    expect(await r.ent.refresh()).toEqual({ changed: false, source: "cache" });
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(await r.ent.purchase(SEASIDE, r.token(), undefined)).toMatchObject({ ok: false, error: { code: "offline" } });
  });

  it("doğrulanmamış işlem teslim edilmez", async () => {
    const r = rig();
    r.iap.script("unverified");
    expect(await r.ent.purchase(FOUNDER, r.token(), undefined)).toMatchObject({ ok: false, error: { code: "unverified" } });
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("onay (acknowledge) başarısızsa yetki korunur ve sonraki açılışta yeniden denenir", async () => {
    const r = rig();
    r.iap.failFinish(1);
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.storeSide(FOUNDER)?.needsFinish).toBe(true);
    await r.ent.refresh();
    expect(r.iap.storeSide(FOUNDER)?.needsFinish).toBe(false);
    expect(r.ent.has(FOUNDER)).toBe(true);
  });

  it("ödeme alındı, yanıt gelmeden uygulama kapandı: açılışta teslim edilir", async () => {
    const r = rig();
    r.iap.grantExternally(FOUNDER, "purchased", false);
    await r.ent.start();
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(hasEntitlement(r.store.getRoot(), FOUNDER)).toBe(true);
    expect(r.iap.finished).toHaveLength(1);
  });

  it("aylık harcama sınırı aşılacaksa satın alma başlamaz", async () => {
    const r = rig();
    expect((await r.ent.purchase(FOUNDER, r.token(), 200)).ok).toBe(true);
    expect(await r.ent.purchase(SEASIDE, r.token(), 200)).toMatchObject({ ok: false, error: { code: "limit" } });
    expect(r.iap.storeSide(SEASIDE)).toBeUndefined();
    expect((await r.ent.purchase(SEASIDE, r.token(), 0)).ok).toBe(true);
  });
});

describe("iade ve çevrimdışı uzlaştırma", () => {
  it("mağazaya ulaşılamazken (önbellek) yetki geri alınmaz; mağaza yanıtlayıp ürün yoksa alınır", async () => {
    const r = rig();
    // No listener (start is not called): as if the refund notification was missed, only the refresh sees it.
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    r.iap.refund(FOUNDER);
    r.iap.setOnline(false);
    expect(await r.ent.refresh()).toEqual({ changed: false, source: "cache" });
    expect(r.ent.has(FOUNDER)).toBe(true);
    r.iap.setOnline(true);
    expect(await r.ent.refresh()).toEqual({ changed: true, source: "store" });
    expect(r.ent.has(FOUNDER)).toBe(false);
    expect(purchaseRecord(r.store.getRoot(), FOUNDER)?.state).toBe("refunded");
  });

  it("iOS kipi: listede olmayan ürün geri alınmaz, revoked bildirimi geri alır", async () => {
    const fake = new FakeIap(fakeCatalog([{ id: FOUNDER, tier: "K6" }]), { now: () => T0 });
    const ios = Object.create(fake, { store: { value: "appstore" } }) as FakeIap;
    const r = rig(undefined, ios);
    await r.ent.start();
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(r.ent.has(FOUNDER)).toBe(true);
    fake.refund(FOUNDER);
    expect(r.ent.has(FOUNDER)).toBe(false);
  });
});

