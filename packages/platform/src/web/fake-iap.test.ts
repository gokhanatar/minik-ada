import { describe, expect, it } from "vitest";
import { ParentGate, type GateToken } from "../parent-gate";
import { FakeIap, fakeCatalog } from "./fake-iap";

const ID = "iap.pack.founder_01";

function token(): GateToken {
  let n = 5;
  const gate = new ParentGate({ now: () => 1_000, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  const q = gate.ask("purchase")!;
  const a = gate.answer(String(q.a * q.b));
  if (a.kind !== "pass") throw new Error("kapı");
  return a.token;
}

describe("FakeIap ebeveyn kapısı belirteci yanma sırası", () => {
  it("çevrimdışı, ürün yok ve kullanılamaz durumlar belirteci yakmaz", async () => {
    const iap = new FakeIap(fakeCatalog([{ id: ID, tier: "K1" }]));
    const t = token();
    iap.setOnline(false);
    expect(await iap.purchase(ID, t)).toMatchObject({ ok: false, error: { code: "offline" } });
    iap.setOnline(true);
    expect(await iap.purchase("iap.yok.yok_01", t)).toMatchObject({ ok: false, error: { code: "not_found" } });
    iap.available = false;
    expect(await iap.purchase(ID, t)).toMatchObject({ ok: false, error: { code: "unsupported" } });
    iap.available = true;
    expect(await iap.purchase(ID, t)).toMatchObject({ ok: true, value: { kind: "purchased" } });
    expect(await iap.purchase(ID, t)).toMatchObject({ ok: false, error: { code: "denied" } });
  });

  it("askıdaki satın alma varken ikinci çağrı busy olur ve belirteci yakmaz", async () => {
    const iap = new FakeIap(fakeCatalog([{ id: ID, tier: "K1" }]));
    iap.hold();
    const first = iap.purchase(ID, token());
    const t2 = token();
    expect(await iap.purchase(ID, t2)).toMatchObject({ ok: false, error: { code: "busy" } });
    iap.release();
    await first;
    expect((await iap.purchase(ID, t2)).ok).toBe(true);
  });

  it("kalıcılık: yeni örnek önceki sahipliği yükler ve işlem sayacı çakışmaz", async () => {
    let saved: ReturnType<FakeIap["storeSide"]>[] = [];
    const persist = { load: () => saved as never, save: (t: never[]) => void (saved = t) };
    const a = new FakeIap(fakeCatalog([{ id: ID, tier: "K1" }]), { persist });
    await a.purchase(ID, token());
    const b = new FakeIap(fakeCatalog([{ id: ID, tier: "K1" }, { id: "iap.deco.seaside_01", tier: "K1" }]), { persist });
    expect(b.storeSide(ID)?.state).toBe("purchased");
    const r = await b.purchase("iap.deco.seaside_01", token());
    expect(r.ok && r.value.kind === "purchased" && r.value.tx.txId).not.toBe(b.storeSide(ID)?.txId);
  });
});
