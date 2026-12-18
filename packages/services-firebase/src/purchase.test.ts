import { randomUUID } from "node:crypto";
import { PurchaseVerifyRequest, type PurchaseVerifyResponse } from "@minik/schema";
import { sErr, sOk, MemoryEntitlementCache, type ServiceResult } from "@minik/services";
import { FakeServer, loadRepoContent } from "@minik/testkit";
import { fakeStoreProof } from "@minik/testkit/contract";
import { describe, expect, it } from "vitest";
import { buildPurchaseVerify, FirebaseEntitlementService, purchaseRequestId, purchaseVerdict } from "./entitlement";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Client-side purchase verification (docs/42 §3.5.4): wire format, idempotent `requestId`, mapping of error codes to
 * the `confirmed | retry | denied` verdict, and the end-to-end flow with a fake server. The proof is never stored anywhere.
 */

const ok = (status: PurchaseVerifyResponse["status"]): ServiceResult<PurchaseVerifyResponse> => sOk({ status, productId: "iap.pack.founder_01", pearls: null, balance: null });
const err = (code: Parameters<typeof sErr>[0], detail?: string): ServiceResult<PurchaseVerifyResponse> => sErr(code, detail);

describe("istek biçimi", () => {
  it("requestId işlemden türer: aynı işlem aynı kimlik, farklı mağaza/işlem farklı; sunucu kalıbına uyar", () => {
    const a = purchaseRequestId("appstore", "tx-1", "a.b.c");
    expect(a).toBe(purchaseRequestId("appstore", "tx-1", "a.b.c"));
    expect(a).not.toBe(purchaseRequestId("play", "tx-1", "a.b.c"));
    expect(a).not.toBe(purchaseRequestId("appstore", "tx-2", "a.b.c"));
    // After a refund the signed transaction changes -> a new ID (the old cached "delivered" response does not mask the refund).
    expect(a).not.toBe(purchaseRequestId("appstore", "tx-1", "a.b.d"));
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    // The raw transaction ID never appears on the wire.
    expect(a).not.toContain("tx-1");
    expect(a).not.toContain("a.b.c");
  });

  it("iOS: JWS aynen; Android: belirteç + ürün JSON'u; sahte mağaza ve kanıtsız işlem gönderilmez", () => {
    const ios = buildPurchaseVerify({ store: "appstore", productId: "iap.inci.small_01", txId: "t1", proof: "a.b.c" });
    expect(ios).toMatchObject({ platform: "appstore", proof: "a.b.c" });
    const play = buildPurchaseVerify({ store: "play", productId: "iap.inci.small_01", txId: "t2", proof: "tok" });
    expect(play).toMatchObject({ platform: "play" });
    expect(JSON.parse(play!.proof)).toEqual({ productId: "iap.inci.small_01", token: "tok" });
    for (const r of [ios, play]) expect(PurchaseVerifyRequest.safeParse(r).success).toBe(true);
    expect(buildPurchaseVerify({ store: "fake", productId: "x", txId: "t", proof: "p" })).toBeNull();
    expect(buildPurchaseVerify({ store: "appstore", productId: "x", txId: "t", proof: "" })).toBeNull();
  });
});

describe("hata kodlarından karar", () => {
  it("teslim ve yeniden sunuş onaydır; bekleyen yeniden denenir; iade geri alır", () => {
    expect(purchaseVerdict(ok("delivered"))).toBe("confirmed");
    expect(purchaseVerdict(ok("already_delivered"))).toBe("confirmed");
    expect(purchaseVerdict(ok("pending"))).toBe("retry");
    expect(purchaseVerdict(ok("refunded"))).toBe("denied");
  });

  it("denied: yalnızca satın alma düzeyinde kesin ret (tx_owned_by_other) geri alır; hesap durumu hataları yeniden denenir", () => {
    expect(purchaseVerdict(err("denied", "tx_owned_by_other"))).toBe("denied");
    for (const reason of ["no_active_profile", "not_owner", "app_check_required"]) expect(purchaseVerdict(err("denied", reason))).toBe("retry");
    expect(purchaseVerdict(err("consent_required", "consent_required"))).toBe("retry");
  });

  it("invalid: geçersiz kanıt/ürün geri alır; biçim hatası (istemci hatası) hak düşürmez", () => {
    for (const reason of ["bad_jws", "bad_signature", "bundle_mismatch", "unknown_product", "tx_not_found", "bad_proof"]) expect(purchaseVerdict(err("invalid", reason))).toBe("denied");
    expect(purchaseVerdict(err("invalid", "bad_request"))).toBe("retry");
    expect(purchaseVerdict(err("invalid", "bad_request_id"))).toBe("retry");
  });

  it("unavailable / retry: ağ, zaman aşımı, hız sınırı, mağaza erişilemez, beklenmeyen hata -> yerel sonuç korunur", () => {
    for (const code of ["offline", "timeout", "rate_limited", "unavailable", "internal", "conflict", "not_found"] as const) expect(purchaseVerdict(err(code, "x"))).toBe("retry");
  });
});

describe("sahte sunucuyla uçtan uca", () => {
  const PLAYER = randomUUID();
  const NICK = { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" };

  async function actor(server: FakeServer, uid: string, playerId: string): Promise<FirebaseEntitlementService> {
    const rt = new FakeServerRuntime(server, { uid });
    await rt.calls.call("accountLink", { requestId: `link-${uid}-0001`, playerId, deviceId: randomUUID(), profile: { ageBand: "under_13", nick: NICK, emblem: [0, 0, 0] } });
    await rt.calls.call("profileActivate", { playerId });
    return new FirebaseEntitlementService({ runtime: rt, playerId: () => playerId, cache: new MemoryEntitlementCache() });
  }

  it("teslim -> already_delivered -> iade; bakiye sunucu cüzdanından okunur; başka oyuncuda tx_owned_by_other", async () => {
    const server = new FakeServer({ content: loadRepoContent(), contentVersion: "1.0.0" });
    const a = await actor(server, "uid-a", PLAYER);
    const tx = { txId: "tx-100", productId: "iap.inci.small_01" };
    const proof = (state?: "purchased" | "refunded") => fakeStoreProof("appstore", { ...tx, ...(state ? { state } : {}) });
    const first = await a.verifyTransaction({ store: "appstore", productId: tx.productId, txId: tx.txId, proof: proof() });
    expect(first).toEqual({ ok: true, value: { status: "delivered", productId: tx.productId, pearls: 80, balance: 80 } });
    expect(purchaseVerdict(first)).toBe("confirmed");
    expect(a.pearls()).toBe(80);
    // The same transaction is resubmitted (launch reconciliation): same requestId -> same result, no second delivery.
    expect(await a.verifyTransaction({ store: "appstore", productId: tx.productId, txId: tx.txId, proof: proof() })).toEqual(first);
    expect(a.pearls()).toBe(80);
    const b = await actor(server, "uid-b", randomUUID());
    const stolen = await b.verifyTransaction({ store: "appstore", productId: tx.productId, txId: tx.txId, proof: proof() });
    expect(stolen).toMatchObject({ ok: false, error: { code: "denied", detail: "tx_owned_by_other" } });
    expect(purchaseVerdict(stolen)).toBe("denied");
    const refunded = await a.verifyTransaction({ store: "appstore", productId: tx.productId, txId: tx.txId, proof: fakeStoreProof("appstore", { ...tx, state: "refunded" }) });
    expect(refunded).toMatchObject({ ok: true, value: { status: "refunded" } });
    expect(purchaseVerdict(refunded)).toBe("denied");
    expect(a.pearls()).toBe(0);
  });

  it("mağaza erişilemez -> retry; bozuk kanıt -> denied; oturum yok / kanıtsız -> retry (yerel hak korunur)", async () => {
    const server = new FakeServer({ content: loadRepoContent(), contentVersion: "1.0.0" });
    const a = await actor(server, "uid-a", PLAYER);
    const down = await a.verifyTransaction({ store: "play", productId: "iap.inci.small_01", txId: "tx-200", proof: "fake:purchased:tx-200:unavailable" });
    expect(down).toMatchObject({ ok: false, error: { code: "offline" } });
    expect(purchaseVerdict(down)).toBe("retry");
    const bad = await a.verifyTransaction({ store: "appstore", productId: "iap.inci.small_01", txId: "tx-201", proof: "bozuk" });
    expect(purchaseVerdict(bad)).toBe("denied");
    expect(purchaseVerdict(await a.verifyTransaction({ store: "appstore", productId: "x", txId: "t", proof: "" }))).toBe("retry");
    const offline = new FirebaseEntitlementService({ runtime: Object.assign(Object.create(new FakeServerRuntime(server, { uid: "u" })) as FakeServerRuntime, { auth: { uid: () => null } }), playerId: () => PLAYER, cache: new MemoryEntitlementCache() });
    expect(purchaseVerdict(await offline.verifyTransaction({ store: "appstore", productId: "x", txId: "t", proof: "a.b.c" }))).toBe("retry");
  });
});
