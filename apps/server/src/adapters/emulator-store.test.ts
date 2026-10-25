import { fakeStoreProof } from "@minik/testkit/contract";
import { parsePlayProof } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { EmulatorAppStore, EmulatorPlay, fakeStoreAllowed } from "./emulator-store";

describe("emulator magaza dogrulayicilari", () => {
  it("yalniz emulator + demo-* proje + acik bayrakla acilir (gercek projede asla)", () => {
    const on = { FUNCTIONS_EMULATOR: "true", GCLOUD_PROJECT: "demo-minik", MINIK_EMULATOR_FAKE_STORE: "1" };
    expect(fakeStoreAllowed(on)).toBe(true);
    expect(fakeStoreAllowed({ ...on, FUNCTIONS_EMULATOR: undefined })).toBe(false);
    expect(fakeStoreAllowed({ ...on, GCLOUD_PROJECT: "minik-prod" })).toBe(false);
    expect(fakeStoreAllowed({ ...on, MINIK_EMULATOR_FAKE_STORE: "0" })).toBe(false);
    expect(fakeStoreAllowed({})).toBe(false);
  });

  it("testkit kanit bicimini okur (testkit ile sunucu ayni bicimi paylasir)", async () => {
    const apple = await new EmulatorAppStore().verifySignedTransaction(fakeStoreProof("appstore", { txId: "T1", productId: "iap.inci.small_01", state: "refunded" }));
    expect(apple).toMatchObject({ ok: true, value: { store: "appstore", txId: "T1", productId: "iap.inci.small_01", state: "refunded", needsAck: false } });
    const p = parsePlayProof(fakeStoreProof("play", { txId: "G1", productId: "iap.inci.small_01" }));
    expect(p).not.toBeNull();
    expect(await new EmulatorPlay().verifyProduct(p!.productId, p!.token)).toMatchObject({ ok: true, value: { store: "play", txId: "G1", state: "purchased", needsAck: true } });
  });

  it("magaza erisilemez ve bozuk kanit hata kodlariyla doner", async () => {
    expect(await new EmulatorAppStore().verifySignedTransaction(fakeStoreProof("appstore", { txId: "T1", productId: "x", unavailable: true }))).toMatchObject({ ok: false, code: "store_unavailable" });
    expect(await new EmulatorAppStore().verifySignedTransaction("bozuk")).toMatchObject({ ok: false, code: "bad_jws" });
    expect(await new EmulatorPlay().verifyProduct("x", "gercek-degil")).toMatchObject({ ok: false, code: "tx_not_found" });
  });
});
