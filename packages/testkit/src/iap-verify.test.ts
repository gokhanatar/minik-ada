import { hasEntitlement } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { beforeAll, describe, expect, it } from "vitest";
import { StoreEntitlements, storeHost, type TxVerification, type VerifyVerdict } from "../../platform/src/iap";
import { ParentGate } from "../../platform/src/parent-gate";
import { FakeIap, fakeCatalog } from "../../platform/src/web/fake-iap";
import { loadRepoContent, newGameStore } from "./content-fixture";

/**
 * Server verification hook (`StoreEntitlements.setVerifier`, docs/42 §3.5.4; VITE_ONLINE only): decision names are
 * `confirmed | retry | denied`. The local verification result is kept; `retry` leaves the transaction unfinished and re-offers it later;
 * `denied` revokes the entitlement. The proof goes to the verifier only in memory and is never written to the save.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const FOUNDER = "iap.pack.founder_01";
const T0 = 1_790_000_000_000;

function rig(store: "appstore" | "play" | "fake" = "appstore") {
  const s = newGameStore(content);
  const iap = new FakeIap(fakeCatalog([{ id: FOUNDER, tier: "K6" }]), { now: () => T0 });
  // Behave like the real store (the fake store does not go to the server): the `store` ID is fixed in the local plugin.
  Object.defineProperty(iap, "store", { value: store });
  let n = 0;
  const gate = new ParentGate({ now: () => T0, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  const ent = new StoreEntitlements(iap, storeHost(s), { now: () => T0, tzOffsetMin: () => 180 });
  const token = () => {
    const q = gate.ask("purchase")!;
    const a = gate.answer(String(q.a * q.b));
    if (a.kind !== "pass") throw new Error("kapı");
    return a.token;
  };
  return { s, iap, ent, token };
}

describe("StoreEntitlements + sunucu doğrulayıcısı", () => {
  it("doğrulayıcı yoksa davranış değişmez: teslim sonra finish", async () => {
    const r = rig();
    expect((await r.ent.purchase(FOUNDER, r.token(), undefined)).ok).toBe(true);
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.finished).toHaveLength(1);
  });

  it("confirmed: yetki kalır, işlem bitirilir; kanıt işlem özetiyle birlikte doğrulayıcıya gider", async () => {
    const r = rig("play");
    const seen: TxVerification[] = [];
    r.ent.setVerifier(async (tx) => (seen.push(tx), "confirmed"));
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ store: "play", productId: FOUNDER });
    expect(seen[0]!.proof).toMatch(/^fake-proof-/);
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.finished).toHaveLength(1);
  });

  it("retry (sunucu yok / beklemede): yerel sonuç korunur, işlem bitirilmez; sonraki yenilemede yeniden sunulur ve onaylanınca bitirilir", async () => {
    const r = rig();
    let verdict: VerifyVerdict = "retry";
    let calls = 0;
    r.ent.setVerifier(async () => (calls++, verdict));
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.finished).toHaveLength(0);
    expect(r.iap.storeSide(FOUNDER)?.needsFinish).toBe(true);
    // Launch / return to foreground: an unfinished transaction is re-offered.
    await r.ent.refresh();
    expect(calls).toBe(2);
    expect(r.iap.finished).toHaveLength(0);
    verdict = "confirmed";
    await r.ent.refresh();
    expect(r.iap.finished).toHaveLength(1);
    expect(r.ent.has(FOUNDER)).toBe(true);
    // A finished transaction is not re-offered (the server is not called on every launch).
    await r.ent.refresh();
    expect(calls).toBe(3);
  });

  it("doğrulayıcı fırlatırsa retry sayılır: hak düşmez", async () => {
    const r = rig();
    r.ent.setVerifier(async () => {
      throw new Error("ag");
    });
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(r.ent.has(FOUNDER)).toBe(true);
    expect(r.iap.finished).toHaveLength(0);
  });

  it("denied: yetki geri alınır, işlem bitirilmez, aynı oturumda yeniden yetki verilmez", async () => {
    const r = rig();
    r.ent.setVerifier(async () => "denied");
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(hasEntitlement(r.s.getRoot(), FOUNDER)).toBe(false);
    expect(r.iap.finished).toHaveLength(0);
    await r.ent.refresh();
    expect(r.ent.has(FOUNDER)).toBe(false);
  });

  it("sahte mağaza ve kanıtsız işlem sunucuya gitmez / hak düşürmez", async () => {
    const fake = rig("fake");
    let calls = 0;
    fake.ent.setVerifier(async () => (calls++, "denied"));
    await fake.ent.purchase(FOUNDER, fake.token(), undefined);
    expect(calls).toBe(0);
    expect(fake.ent.has(FOUNDER)).toBe(true);
    expect(fake.iap.finished).toHaveLength(1);
  });

  it("kanıt kayda yazılmaz (docs/42 §4): kayıt kökünde kanıt dizgesi yok", async () => {
    const r = rig();
    r.ent.setVerifier(async () => "confirmed");
    await r.ent.purchase(FOUNDER, r.token(), undefined);
    expect(JSON.stringify(r.s.getRoot())).not.toContain("fake-proof-");
  });
});
