import { beforeEach, describe, expect, it, vi } from "vitest";
import { ParentGate, type GateToken } from "../parent-gate";

// The Capacitor plugin is fake: bridge calls are recorded and responses are set per test.
const plugin = vi.hoisted(() => ({
  isAvailable: vi.fn(),
  getProducts: vi.fn(),
  purchase: vi.fn(),
  ownedTransactions: vi.fn(),
  restore: vi.fn(),
  finish: vi.fn(),
  addListener: vi.fn(),
}));
const host = vi.hoisted(() => ({ platform: "ios", available: true }));

vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => host.platform, isPluginAvailable: () => host.available },
  registerPlugin: () => plugin,
}));

import { NativeIap } from "./native-iap";

function gateToken(): { token: GateToken; gate: ParentGate } {
  let n = 3;
  const gate = new ParentGate({ now: () => 1_000, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  const q = gate.ask("purchase")!;
  const a = gate.answer(String(q.a * q.b));
  if (a.kind !== "pass") throw new Error("kapı");
  return { token: a.token, gate };
}

const nativeTx = { productId: "iap.pack.founder_01", txId: "1001", originalTxId: "1000", purchasedAt: 1_790_000_000_000.4, state: "purchased", ownership: "family_shared", verified: true, needsFinish: true, proof: "jws" };

beforeEach(() => {
  for (const f of Object.values(plugin)) f.mockReset();
  host.platform = "ios";
  host.available = true;
});

describe("NativeIap eşleme", () => {
  it("mağaza adı platformdan gelir", () => {
    expect(new NativeIap().store).toBe("appstore");
    host.platform = "android";
    expect(new NativeIap().store).toBe("play");
  });

  it("işlem özeti eşlenir: zaman tamsayı, doğrulama yalnızca true ise, aile paylaşımı korunur", async () => {
    plugin.ownedTransactions.mockResolvedValue({ transactions: [nativeTx, { ...nativeTx, txId: "1002", verified: "yes", needsFinish: undefined }] });
    const r = await new NativeIap().ownedTransactions();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value[0]).toMatchObject({ purchasedAt: 1_790_000_000_000, ownership: "family_shared", verified: true, needsFinish: true });
    expect(r.value[1]).toMatchObject({ verified: false, needsFinish: false });
  });

  it("ürün fiyatı alt birim tamsayıya yuvarlanır", async () => {
    plugin.getProducts.mockResolvedValue({ products: [{ id: "a", displayPrice: "1", priceMinor: 2999.6, currencyCode: "TRY", title: "a", familyShareable: false }] });
    const r = await new NativeIap().getProducts(["a"]);
    expect(r.ok && r.value[0]?.priceMinor).toBe(2999);
  });

  it.each([
    ["OFFLINE", "offline"],
    ["UNAVAILABLE", "unsupported"],
    ["BUSY", "busy"],
    ["NOT_FOUND", "not_found"],
    ["UNVERIFIED", "unverified"],
    ["CANCELLED", "denied"],
    ["TIMEOUT", "timeout"],
    ["INVALID", "invalid"],
    ["WHATEVER", "internal"],
  ])("yerel hata kodu %s -> %s", async (native, js) => {
    plugin.restore.mockRejectedValue(Object.assign(new Error("x"), { code: native }));
    expect(await new NativeIap().restore()).toMatchObject({ ok: false, error: { code: js } });
  });

  it("satın alma sonuçları: başarılı, bekleyen, iptal, işlemsiz başarılı = invalid", async () => {
    const iap = new NativeIap();
    plugin.purchase.mockResolvedValueOnce({ result: "purchased", transaction: nativeTx });
    expect(await iap.purchase("iap.pack.founder_01", gateToken().token)).toMatchObject({ ok: true, value: { kind: "purchased", tx: { txId: "1001" } } });
    plugin.purchase.mockResolvedValueOnce({ result: "pending" });
    expect(await iap.purchase("iap.pack.founder_01", gateToken().token)).toEqual({ ok: true, value: { kind: "pending", productId: "iap.pack.founder_01" } });
    plugin.purchase.mockResolvedValueOnce({ result: "cancelled" });
    expect(await iap.purchase("iap.pack.founder_01", gateToken().token)).toEqual({ ok: true, value: { kind: "cancelled" } });
    plugin.purchase.mockResolvedValueOnce({ result: "purchased" });
    expect(await iap.purchase("iap.pack.founder_01", gateToken().token)).toMatchObject({ ok: false, error: { code: "invalid" } });
  });

  it("güncelleme dinleyicisi eşlenmiş işlem alır ve aboneliği kaldırır", async () => {
    const remove = vi.fn();
    let fn: ((t: unknown) => void) | undefined;
    plugin.addListener.mockImplementation((_e: string, cb: (t: unknown) => void) => {
      fn = cb;
      return Promise.resolve({ remove });
    });
    const seen: unknown[] = [];
    const off = new NativeIap().onUpdate((t) => seen.push(t));
    fn?.({ ...nativeTx, state: "revoked", needsFinish: false });
    expect(seen).toMatchObject([{ state: "revoked", purchasedAt: 1_790_000_000_000 }]);
    off();
    await Promise.resolve();
    expect(remove).toHaveBeenCalled();
  });
});

describe("NativeIap ebeveyn kapısı belirteci", () => {
  it("belirteç mağaza çağrısından hemen önce yanar: busy ve kullanılamaz yakmaz", async () => {
    const iap = new NativeIap();
    const { token } = gateToken();
    host.available = false;
    expect(await iap.purchase("iap.pack.founder_01", token)).toMatchObject({ ok: false, error: { code: "unsupported" } });
    expect(plugin.purchase).not.toHaveBeenCalled();
    host.available = true;

    let release!: (v: unknown) => void;
    plugin.purchase.mockImplementationOnce(() => new Promise((r) => (release = r)));
    const second = gateToken().token;
    const first = iap.purchase("iap.pack.founder_01", second);
    // While the first call is in flight, a second call gets busy and does NOT burn ITS OWN token.
    expect(await iap.purchase("iap.pack.founder_01", token)).toMatchObject({ ok: false, error: { code: "busy" } });
    release({ result: "cancelled" });
    await first;
    plugin.purchase.mockResolvedValueOnce({ result: "cancelled" });
    expect(await iap.purchase("iap.pack.founder_01", token)).toMatchObject({ ok: true, value: { kind: "cancelled" } });
  });

  it("belirteç tek kullanımlıktır; geçersiz belirteçle mağaza çağrılmaz", async () => {
    const iap = new NativeIap();
    const { token } = gateToken();
    plugin.purchase.mockResolvedValue({ result: "cancelled" });
    expect((await iap.purchase("iap.pack.founder_01", token)).ok).toBe(true);
    expect(await iap.purchase("iap.pack.founder_01", token)).toMatchObject({ ok: false, error: { code: "denied" } });
    expect(plugin.purchase).toHaveBeenCalledTimes(1);
  });
});
