import { describe, expect, it } from "vitest";
import { ParentGate, type GateToken } from "./parent-gate";
import { diagFileName, FakeShare, neutralFileName, ShareGateway, WebShare } from "./share";

function passGate(gate: ParentGate, scope: "share" | "purchase" = "share"): GateToken {
  const q = gate.ask(scope)!;
  const r = gate.answer(String(q.a * q.b));
  if (r.kind !== "pass") throw new Error("kapı geçilmedi");
  return r.token;
}

const img = () => ({ data: new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }), mime: "image/jpeg" as const, fileName: neutralFileName("kart", 1, "image/jpeg") });

describe("paylaşım kapısı (SHR-C01)", () => {
  it("kapı geçilmeden Share çağrılmaz; geçince çağrılır; kapı kapanınca yine istenir", async () => {
    const clock = { t: 1_000 };
    const gate = new ParentGate({ now: () => clock.t, random: () => 0.5 });
    const fake = new FakeShare();
    const gw = new ShareGateway(fake);
    expect(gw.needsGate()).toBe(true);
    expect(await gw.shareImage(img())).toEqual({ ok: false, code: "gate_required" });
    expect(fake.calls).toHaveLength(0);

    // A token with the wrong scope is not accepted.
    gw.grant(passGate(gate, "purchase"));
    expect(gw.needsGate()).toBe(true);

    gw.grant(passGate(gate));
    expect(gw.needsGate()).toBe(false);
    expect(await gw.shareImage(img())).toEqual({ ok: true, value: "completed" });
    expect(fake.calls).toEqual([{ fileName: "minik-ada-kart-0001.jpg", mime: "image/jpeg", bytes: 3 }]);

    // The token is dropped after 5 min.
    clock.t += 5 * 60_000;
    expect(gw.needsGate()).toBe(true);
    expect((await gw.shareImage(img())).ok).toBe(false);
    expect(fake.calls).toHaveLength(1);

    gw.grant(passGate(gate));
    gate.close();
    expect(gw.needsGate()).toBe(true);
  });

  it("dosya adı nötr: ada adı yok, 4 hane", () => {
    expect(neutralFileName("foto", 42, "image/png")).toBe("minik-ada-foto-0042.png");
    expect(neutralFileName("kart", 12345, "image/jpeg")).toBe("minik-ada-kart-2345.jpg");
  });
});

describe("web paylaşımı", () => {
  it("navigator.share yoksa indirme yerine unavailable", async () => {
    const s = new WebShare({});
    expect(s.canShare("image")).toBe(false);
    expect(await s.shareImage(img())).toEqual({ ok: false, code: "unavailable" });
  });

  it("iptal hata değildir (dismissed); dosya Web Share'e verilir", async () => {
    const seen: string[] = [];
    let mode: "ok" | "abort" = "ok";
    const s = new WebShare({
      canShare: () => true,
      share: async (d) => {
        seen.push(d.files?.[0]?.name ?? "");
        if (mode === "abort") throw Object.assign(new Error("x"), { name: "AbortError" });
      },
    });
    expect(await s.shareImage(img())).toEqual({ ok: true, value: "completed" });
    mode = "abort";
    expect(await s.shareImage(img())).toEqual({ ok: true, value: "dismissed" });
    expect(seen).toEqual(["minik-ada-kart-0001.jpg", "minik-ada-kart-0001.jpg"]);
  });
});

describe("tanılama dökümü paylaşımı", () => {
  it("kapı geçilmeden metin dosyası paylaşılmaz; geçince nötr adla paylaşılır", async () => {
    const gate = new ParentGate({ now: () => 1_000, random: () => 0.5 });
    const fake = new FakeShare();
    const gw = new ShareGateway(fake);
    const input = { text: "1 health/mounted", fileName: diagFileName(7) };
    expect(await gw.shareTextFile(input)).toEqual({ ok: false, code: "gate_required" });
    expect(fake.textCalls).toHaveLength(0);
    gw.grant(passGate(gate));
    expect(await gw.shareTextFile(input)).toEqual({ ok: true, value: "completed" });
    expect(fake.textCalls).toEqual([{ fileName: "minik-tanilama-0007.txt", text: "1 health/mounted" }]);
  });
});
