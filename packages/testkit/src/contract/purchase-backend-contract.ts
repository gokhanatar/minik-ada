import { randomUUID } from "node:crypto";
import { PurchaseVerifyResponse } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { fakeStoreProof, type FakeTx } from "./fake-store";
import { expectFail, onboard, requestId, type Actor, type WireHarness } from "./wire-harness";

/**
 * Purchase contract (docs/42 §3.5.4, docs/25 §3.7; IAP-C10/C11): `purchaseVerify({requestId, platform, proof})`.
 * Delivery is idempotent (the same transaction is never delivered twice or moved to another player), a refund never takes
 * the balance below 0, and the error classes drive the client's decision (`confirmed`/`retry`/`denied`).
 */

const PEARLS_SMALL = "iap.inci.small_01";
const PEARLS_LARGE = "iap.inci.large_01";
/** The non-consumable product in the content (`type: non_consumable`). */
const ENTITLEMENT = "iap.deco.garden_party_01";

const uniq = (tag: string): string => `${tag}${randomUUID().replace(/-/g, "").slice(0, 12)}`;

const verify = (a: Actor, platform: "appstore" | "play", tx: FakeTx, rid = requestId("pv")) => a.call("purchaseVerify", { requestId: rid, platform, proof: fakeStoreProof(platform, tx) });
const parse = (x: unknown) => PurchaseVerifyResponse.parse(x);

export function purchaseBackendContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Satın alma arka uç sözleşmesi: ${name}`, () => {
    it("PUR-W01: İnci paketi doğrulanınca bir kez teslim edilir; bakiye sunucu cüzdanında", async () => {
      const a = await onboard(await make());
      const r = parse(await verify(a, "appstore", { txId: uniq("tx"), productId: PEARLS_SMALL }));
      expect(r).toEqual({ status: "delivered", productId: PEARLS_SMALL, pearls: 80, balance: 80 });
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(80);
    });

    it("PUR-W02 (IAP-C10): aynı requestId -> ilk sonuç, bakiye değişmez; aynı işlem başka requestId ile -> already_delivered, ikinci teslim yok", async () => {
      const a = await onboard(await make());
      const tx = { txId: uniq("tx"), productId: PEARLS_SMALL };
      const rid = requestId("pv");
      const first = parse(await verify(a, "appstore", tx, rid));
      expect(parse(await verify(a, "appstore", tx, rid))).toEqual(first);
      const again = parse(await verify(a, "appstore", tx));
      expect(again).toMatchObject({ status: "already_delivered", productId: PEARLS_SMALL, pearls: null, balance: 80 });
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(80);
      // Each new transaction adds Pearls.
      expect(parse(await verify(a, "appstore", { txId: uniq("tx"), productId: PEARLS_LARGE }))).toMatchObject({ status: "delivered", pearls: 450, balance: 530 });
    });

    it("PUR-W03: aynı işlem başka oyuncuya teslim edilmez (tx_owned_by_other)", async () => {
      const h = await make();
      const a = await onboard(h);
      const b = await onboard(h);
      const tx = { txId: uniq("tx"), productId: PEARLS_SMALL };
      await verify(a, "appstore", tx);
      await expectFail(verify(b, "appstore", tx), "permission-denied", "tx_owned_by_other");
      expect((await b.guest.wallet(b.playerId)).pearls).toBe(0);
    });

    it("PUR-W04: tüketilmeyen ürün yetkiyi cüzdana yazar; yeniden sunuluşta ikinci teslim yok", async () => {
      const a = await onboard(await make());
      const tx = { txId: uniq("tx"), productId: ENTITLEMENT };
      expect(parse(await verify(a, "appstore", tx))).toEqual({ status: "delivered", productId: ENTITLEMENT, pearls: null, balance: null });
      expect((await a.guest.wallet(a.playerId)).entitlements).toEqual([ENTITLEMENT]);
      expect(parse(await verify(a, "appstore", tx))).toMatchObject({ status: "already_delivered", pearls: null });
      expect((await a.guest.wallet(a.playerId)).entitlements).toEqual([ENTITLEMENT]);
    });

    it("PUR-W05: bekleyen işlem (Ask to Buy) teslim edilmez ve sonuç önbelleğe alınmaz; onaylanınca aynı requestId ile teslim edilir", async () => {
      const a = await onboard(await make());
      const txId = uniq("tx");
      const rid = requestId("pv");
      expect(parse(await verify(a, "appstore", { txId, productId: PEARLS_SMALL, state: "pending" }, rid))).toEqual({ status: "pending", productId: PEARLS_SMALL, pearls: null, balance: null });
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(0);
      expect(parse(await verify(a, "appstore", { txId, productId: PEARLS_SMALL, state: "purchased" }, rid))).toMatchObject({ status: "delivered", balance: 80 });
    });

    it("PUR-W06: iade/iptal yetkiyi düşürür; İnci bakiyesi 0'ın altına inmez; ikinci iade etkisiz", async () => {
      const a = await onboard(await make());
      const small = { txId: uniq("tx"), productId: PEARLS_SMALL };
      const ent = { txId: uniq("tx"), productId: ENTITLEMENT };
      await verify(a, "appstore", small);
      await verify(a, "appstore", ent);
      expect(parse(await verify(a, "appstore", { ...small, state: "refunded" }))).toEqual({ status: "refunded", productId: PEARLS_SMALL, pearls: null, balance: null });
      expect(parse(await verify(a, "appstore", { ...ent, state: "revoked" }))).toMatchObject({ status: "refunded" });
      expect(await a.guest.wallet(a.playerId)).toEqual({ pearls: 0, entitlements: [] });
      expect(parse(await verify(a, "appstore", { ...small, state: "refunded" }))).toMatchObject({ status: "refunded" });
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(0);
    });

    it("PUR-W07: Play yolu: belirteç doğrulanır; işlem anahtarı mağazaya özgü (aynı kimlik farklı mağazada ayrı işlem)", async () => {
      const a = await onboard(await make());
      const txId = uniq("tx");
      expect(parse(await verify(a, "play", { txId, productId: PEARLS_SMALL }))).toMatchObject({ status: "delivered", pearls: 80, balance: 80 });
      expect(parse(await verify(a, "play", { txId, productId: PEARLS_SMALL }))).toMatchObject({ status: "already_delivered", balance: 80 });
      expect(parse(await verify(a, "appstore", { txId, productId: PEARLS_SMALL }))).toMatchObject({ status: "delivered", balance: 160 });
    });

    it("PUR-W08: bilinmeyen/geçersiz ürün ve bozuk kanıt invalid (yeniden denemek sonucu değiştirmez)", async () => {
      const a = await onboard(await make());
      await expectFail(verify(a, "appstore", { txId: uniq("tx"), productId: "iap.inci.huge_99" }), "invalid-argument", "unknown_product");
      await expectFail(verify(a, "appstore", { txId: uniq("tx"), productId: "not-a-product" }), "invalid-argument", "unknown_product");
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "appstore", proof: "bozuk" }), "invalid-argument", "bad_jws");
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "play", proof: "{" }), "invalid-argument", "bad_proof");
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "play", proof: JSON.stringify({ productId: PEARLS_SMALL, token: "gercek-degil" }) }), "invalid-argument", "tx_not_found");
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(0);
    });

    it("PUR-W09: mağaza erişilemezse unavailable (istemci sonra yeniden dener); teslim olmaz", async () => {
      const a = await onboard(await make());
      await expectFail(verify(a, "appstore", { txId: uniq("tx"), productId: PEARLS_SMALL, unavailable: true }), "unavailable", "store_unavailable");
      await expectFail(verify(a, "play", { txId: uniq("tx"), productId: PEARLS_SMALL, unavailable: true }), "unavailable", "store_unavailable");
      expect((await a.guest.wallet(a.playerId)).pearls).toBe(0);
    });

    it("PUR-W10: istek biçimi sıkıdır: bilinmeyen platform (fake dâhil), kısa requestId, fazladan alan, boş kanıt", async () => {
      const a = await onboard(await make());
      const proof = fakeStoreProof("appstore", { txId: uniq("tx"), productId: PEARLS_SMALL });
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "fake", proof }), "invalid-argument", "bad_request");
      await expectFail(a.call("purchaseVerify", { requestId: "x", platform: "appstore", proof }), "invalid-argument", "bad_request_id");
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "appstore", proof, productId: PEARLS_SMALL }), "invalid-argument", "bad_request");
      await expectFail(a.call("purchaseVerify", { requestId: requestId("pv"), platform: "appstore", proof: "" }), "invalid-argument", "bad_request");
    });

    it("PUR-W11: satın alma onaya bağlı değildir (yerel-öncelikli); etkin profil gerekir", async () => {
      const h = await make();
      const noConsent = await onboard(h, { consent: null });
      expect(parse(await verify(noConsent, "appstore", { txId: uniq("tx"), productId: PEARLS_SMALL }))).toMatchObject({ status: "delivered" });
      const g = await h.guest();
      await expectFail(g.call("purchaseVerify", { requestId: requestId("pv"), platform: "appstore", proof: fakeStoreProof("appstore", { txId: uniq("tx"), productId: PEARLS_SMALL }) }), "permission-denied", "no_active_profile");
    });
  });
}
