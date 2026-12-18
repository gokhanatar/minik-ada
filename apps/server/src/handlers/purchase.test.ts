import { describe, expect, it } from "vitest";
import { MS } from "../config";
import { txKey, type VerifiedPurchase } from "../pure/purchase";
import { caller, makeEnv, PLAYER_A, PLAYER_B, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { EntitlementsDoc, PearlBalanceDoc, PearlLedgerEntry } from "../types";
import { applyRefund, purchaseVerify } from "./purchase";

const UID = "uid-parent";
const UID_B = "uid-other";

const tx = (o: Partial<VerifiedPurchase> & { txId: string; productId: string }): VerifiedPurchase => ({
  store: "appstore",
  purchasedAtMs: 1,
  state: "purchased",
  needsAck: false,
  environment: "production",
  ...o,
});

async function setup(): Promise<TestEnv> {
  const t = makeEnv();
  await seedPlayer(t, { uid: UID, pid: PLAYER_A });
  await seedPlayer(t, { uid: UID_B, pid: PLAYER_B });
  return t;
}
const pay = (t: TestEnv, requestId: string, jws: string, uid = UID, pid = PLAYER_A) => purchaseVerify(t.env, caller(uid, pid), { requestId, platform: "appstore", proof: jws });

describe("purchaseVerify: Inci teslimi (idempotent)", () => {
  it("dogrulanan paket Inci'yi bir kez teslim eder; defter kaydi islem anahtariyla", async () => {
    const t = await setup();
    t.appStore.txs.set("jws1", tx({ txId: "T1", productId: "iap.inci.medium_01" }));
    const r = await pay(t, "req00001", "jws1");
    expect(r).toMatchObject({ ok: true, value: { status: "delivered", pearls: 200, balance: 200 } });
    const key = txKey("appstore", "T1");
    expect(await t.db.get<PearlLedgerEntry>(`pearlLedger/${PLAYER_A}/entries/${key}`)).toMatchObject({ kind: "purchase", amount: 200 });
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(200);
  });
  it("ayni requestId tekrar: ilk sonuc doner, magaza yeniden sorulmaz, bakiye degismez", async () => {
    const t = await setup();
    t.appStore.txs.set("jws1", tx({ txId: "T1", productId: "iap.inci.small_01" }));
    const a = await pay(t, "req00001", "jws1");
    const calls = t.appStore.calls;
    const b = await pay(t, "req00001", "jws1");
    expect(b).toEqual(a);
    expect(t.appStore.calls).toBe(calls);
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(80);
  });
  it("ayni islem farkli requestId ile (cift dokunma, yeniden oynatma): already_delivered, ikinci teslim yok", async () => {
    const t = await setup();
    t.appStore.txs.set("jws1", tx({ txId: "T1", productId: "iap.inci.small_01" }));
    await pay(t, "req00001", "jws1");
    const again = await pay(t, "req00002", "jws1");
    expect(again).toMatchObject({ ok: true, value: { status: "already_delivered", balance: 80 } });
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(80);
    expect(await t.db.query(`pearlLedger/${PLAYER_A}/entries`)).toHaveLength(1);
  });
  it("ayni islem baska oyuncuya teslim edilmez", async () => {
    const t = await setup();
    t.appStore.txs.set("jws1", tx({ txId: "T1", productId: "iap.inci.small_01" }));
    await pay(t, "req00001", "jws1");
    const steal = await pay(t, "req00003", "jws1", UID_B, PLAYER_B);
    expect(steal).toMatchObject({ ok: false, code: "tx_owned_by_other" });
    expect(await t.db.get(`pearlLedger/${PLAYER_B}`)).toBeUndefined();
  });
  it("eszamanli iki istek yalnizca bir teslim uretir", async () => {
    const t = await setup();
    t.appStore.txs.set("jws1", tx({ txId: "T1", productId: "iap.inci.large_01" }));
    const [a, b] = await Promise.all([pay(t, "reqAAAA1", "jws1"), pay(t, "reqBBBB2", "jws1")]);
    const statuses = [a, b].map((r) => (r.ok ? r.value.status : r.code)).sort();
    expect(statuses.filter((s) => s === "delivered")).toHaveLength(1);
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(450);
  });
  it("her yeni islem Inci ekler", async () => {
    const t = await setup();
    t.appStore.txs.set("j1", tx({ txId: "T1", productId: "iap.inci.small_01" }));
    t.appStore.txs.set("j2", tx({ txId: "T2", productId: "iap.inci.small_01" }));
    await pay(t, "req00001", "j1");
    const r = await pay(t, "req00002", "j2");
    expect(r).toMatchObject({ ok: true, value: { balance: 160 } });
  });
});

describe("purchaseVerify: dogrulama ve katalog", () => {
  it("sahte imza, bilinmeyen urun, App Check yok, aktif profil yok", async () => {
    const t = await setup();
    expect(await pay(t, "req00001", "kotu")).toMatchObject({ ok: false, code: "bad_signature" });
    t.appStore.txs.set("j", tx({ txId: "T9", productId: "iap.hile.hile_01" }));
    expect(await pay(t, "req00002", "j")).toMatchObject({ ok: false, code: "unknown_product" });
    expect(await purchaseVerify(t.env, caller(UID, PLAYER_A, { appCheck: false }), { requestId: "req00003", platform: "appstore", proof: "j" })).toMatchObject({ ok: false, code: "app_check_required" });
    expect(await purchaseVerify(t.env, caller(UID, null), { requestId: "req00004", platform: "appstore", proof: "j" })).toMatchObject({ ok: false, code: "no_active_profile" });
    expect(await purchaseVerify(t.env, caller(UID_B, PLAYER_A), { requestId: "req00005", platform: "appstore", proof: "j" })).toMatchObject({ ok: false, code: "not_owner" });
    expect(await t.db.get(`pearlLedger/${PLAYER_A}`)).toBeUndefined();
  });
  it("gecersiz requestId reddedilir", async () => {
    const t = await setup();
    expect(await pay(t, "x", "j")).toMatchObject({ ok: false, code: "bad_request_id" });
  });
  it("bekleyen islem (Ask to Buy) teslim edilmez ve sonuc onbelleklenmez; onaylaninca ayni requestId ile teslim olur", async () => {
    const t = await setup();
    t.appStore.txs.set("j", tx({ txId: "T1", productId: "iap.inci.small_01", state: "pending" }));
    expect(await pay(t, "req00001", "j")).toMatchObject({ ok: true, value: { status: "pending" } });
    expect(await t.db.get(`pearlLedger/${PLAYER_A}`)).toBeUndefined();
    t.appStore.txs.set("j", tx({ txId: "T1", productId: "iap.inci.small_01" }));
    expect(await pay(t, "req00001", "j")).toMatchObject({ ok: true, value: { status: "delivered" } });
  });
  it("hiz siniri: saatte 30", async () => {
    const t = await setup();
    let last: unknown;
    for (let i = 0; i < 31; i++) last = await pay(t, `req${String(i).padStart(6, "0")}`, "kotu");
    expect(last).toMatchObject({ ok: false, code: "rate_limited" });
    t.clock.advance(MS.hour + 1);
    expect(await pay(t, "reqlater1", "kotu")).toMatchObject({ code: "bad_signature" });
  });
});

describe("purchaseVerify: Android", () => {
  it("Play urunu teslim edilir, Inci icin consume, kalici urun icin acknowledge", async () => {
    const t = await setup();
    t.play.txs.set("iap.inci.small_01:tok1", tx({ store: "play", txId: "GPA.1", productId: "iap.inci.small_01", needsAck: true }));
    const r = await purchaseVerify(t.env, caller(UID, PLAYER_A), { requestId: "req00001", platform: "play", proof: JSON.stringify({ productId: "iap.inci.small_01", token: "tok1" }) });
    expect(r).toMatchObject({ ok: true, value: { status: "delivered", pearls: 80 } });
    expect(t.play.acks).toEqual(["consume:iap.inci.small_01:tok1"]);
  });
  it("acknowledge basarisizsa teslim kalir, ackPending isaretlenir; istemci yeniden cagirinca tekrar denenir", async () => {
    const t = await setup();
    t.play.txs.set("iap.inci.small_01:tok1", tx({ store: "play", txId: "GPA.1", productId: "iap.inci.small_01", needsAck: true }));
    const proof = JSON.stringify({ productId: "iap.inci.small_01", token: "tok1" });
    t.play.failAck = true;
    const r = await purchaseVerify(t.env, caller(UID, PLAYER_A), { requestId: "req00001", platform: "play", proof });
    expect(r).toMatchObject({ ok: true, value: { status: "delivered" } });
    expect(t.play.acks).toHaveLength(0);
    expect(await t.db.get(`purchases/${txKey("play", "GPA.1")}`)).toMatchObject({ ackPending: true });
    t.play.failAck = false;
    const again = await purchaseVerify(t.env, caller(UID, PLAYER_A), { requestId: "req00002", platform: "play", proof });
    expect(again).toMatchObject({ ok: true, value: { status: "already_delivered" } });
    expect(t.play.acks).toHaveLength(1);
    expect(await t.db.get(`purchases/${txKey("play", "GPA.1")}`)).toMatchObject({ ackPending: false });
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(80);
  });
  it("bozuk Play kaniti", async () => {
    const t = await setup();
    expect(await purchaseVerify(t.env, caller(UID, PLAYER_A), { requestId: "req00001", platform: "play", proof: "{" })).toMatchObject({ ok: false, code: "bad_proof" });
  });
});

describe("iade", () => {
  it("Inci iadesi bakiyeyi dusurur (0 altina inmez) ve ikinci iade etkisiz", async () => {
    const t = await setup();
    t.appStore.txs.set("j", tx({ txId: "T1", productId: "iap.inci.large_01" }));
    await pay(t, "req00001", "j");
    expect(await applyRefund(t.env, { store: "appstore", txId: "T1" })).toEqual({ ok: true, value: { applied: true } });
    expect((await t.db.get<PearlBalanceDoc>(`pearlLedger/${PLAYER_A}`))?.balance).toBe(0);
    expect(await applyRefund(t.env, { store: "appstore", txId: "T1" })).toEqual({ ok: true, value: { applied: false } });
    expect(await applyRefund(t.env, { store: "appstore", txId: "bilinmeyen" })).toEqual({ ok: true, value: { applied: false } });
  });
  it("magaza iade durumunu bildirirse teslim yapilmaz, yetki dusurulur", async () => {
    const t = await setup();
    t.appStore.txs.set("j", tx({ txId: "T1", productId: "iap.inci.small_01", state: "revoked" }));
    expect(await pay(t, "req00001", "j")).toMatchObject({ ok: true, value: { status: "refunded" } });
    expect(await t.db.get(`pearlLedger/${PLAYER_A}`)).toBeUndefined();
  });
});

describe("kalici urun (yetki)", () => {
  async function withFounder(): Promise<TestEnv> {
    const t = await setup();
    // The catalog comes from the content definition; the real `iap.pack.founder_01` is the definition in the repo.
    t.appStore.txs.set("j", tx({ txId: "T7", productId: "iap.pack.founder_01" }));
    return t;
  }
  it("yetki yazilir; hediye kopya bayragi bir kez; yeniden teslimde degismez", async () => {
    const t = await withFounder();
    const r = await pay(t, "req00001", "j");
    expect(r).toMatchObject({ ok: true, value: { status: "delivered", productId: "iap.pack.founder_01" } });
    const ent = await t.db.get<EntitlementsDoc>(`entitlements/${PLAYER_A}`);
    expect(ent?.products["iap.pack.founder_01"]).toMatchObject({ source: "server", state: "owned" });
    expect(ent?.giftGranted["iap.pack.founder_01"]).toBe(true);
    const again = await pay(t, "req00002", "j");
    expect(again).toMatchObject({ ok: true, value: { status: "already_delivered" } });
  });
  it("iade: yetki 'refunded' olur, hediye bayragi korunur", async () => {
    const t = await withFounder();
    await pay(t, "req00001", "j");
    await applyRefund(t.env, { store: "appstore", txId: "T7" });
    const ent = await t.db.get<EntitlementsDoc>(`entitlements/${PLAYER_A}`);
    expect(ent?.products["iap.pack.founder_01"]?.state).toBe("refunded");
    expect(ent?.giftGranted["iap.pack.founder_01"]).toBe(true);
  });
});
