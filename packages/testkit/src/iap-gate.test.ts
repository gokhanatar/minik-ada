import type { PurchaseRecord } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { checkSpendLimit, monthKey, spentThisMonth } from "../../platform/src/parent-gate-spend";
import { GATE_RULES, isGateTokenValid, ParentGate, redeemGateToken } from "../../platform/src/parent-gate";

/** Parent gate (docs/42 §3.3) and the monthly spending limit (docs/25 §3.9). */

function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 2 ** 32;
  };
}

function makeGate(seed = 1) {
  const clock = { t: 1_790_000_000_000 };
  const gate = new ParentGate({ now: () => clock.t, random: seeded(seed) });
  return { gate, clock };
}

describe("ebeveyn kapısı", () => {
  it("soru yazılı çarpma: çarpanlar aralıkta, art arda aynı soru yok, tohumla belirleyici", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 2 ** 31 - 1 }), (seed) => {
        const { gate } = makeGate(seed);
        const { gate: twin } = makeGate(seed);
        let prev = "";
        for (let i = 0; i < 20; i++) {
          const q = gate.ask("purchase")!;
          const q2 = twin.ask("purchase")!;
          if (q.a !== q2.a || q.b !== q2.b) return false;
          if (q.messageKey !== "parent_gate.question.multiply") return false;
          if (q.a < GATE_RULES.factorA[0] || q.a > GATE_RULES.factorA[1] || q.b < GATE_RULES.factorB[0] || q.b > GATE_RULES.factorB[1]) return false;
          const key = `${q.a}x${q.b}`;
          if (key === prev) return false;
          prev = key;
          gate.close();
          twin.close();
        }
        return true;
      }),
    );
  });

  it("doğru yanıt belirteç verir; purchase belirteci tek kullanımlık, diğer kapsamlar yeniden kullanılabilir", () => {
    const { gate } = makeGate();
    const q = gate.ask("purchase")!;
    const a = gate.answer(String(q.a * q.b));
    expect(a.kind).toBe("pass");
    if (a.kind !== "pass") return;
    expect(gate.state().kind).toBe("open");
    expect(redeemGateToken(a.token, "settings")).toBe(false);
    expect(redeemGateToken(a.token, "purchase")).toBe(true);
    expect(redeemGateToken(a.token, "purchase")).toBe(false);
    const q2 = gate.ask("settings")!;
    const b = gate.answer(String(q2.a * q2.b));
    if (b.kind !== "pass") throw new Error("kapı");
    expect(redeemGateToken(b.token, "settings")).toBe(true);
    expect(redeemGateToken(b.token, "settings")).toBe(true);
  });

  it("belirteç 5 dk sonra, kapı kapanınca (arka plan, çıkış) düşer", () => {
    const { gate, clock } = makeGate();
    const pass = () => {
      const q = gate.ask("settings")!;
      const a = gate.answer(String(q.a * q.b));
      if (a.kind !== "pass") throw new Error("kapı");
      return a.token;
    };
    const t1 = pass();
    clock.t += GATE_RULES.tokenTtlMs - 1;
    expect(isGateTokenValid(t1)).toBe(true);
    clock.t += 1;
    expect(isGateTokenValid(t1)).toBe(false);
    expect(gate.state().kind).toBe("closed");
    const t2 = pass();
    gate.close();
    expect(isGateTokenValid(t2)).toBe(false);
  });

  it("yanlışta yeni soru; 3 ardışık yanlışta 30 sn kapanır, sonra kapalıya döner", () => {
    const { gate, clock } = makeGate(9);
    let q = gate.ask("purchase")!;
    for (let i = 1; i <= 2; i++) {
      const r = gate.answer(String(q.a * q.b + 1));
      expect(r).toMatchObject({ kind: "retry", wrong: i });
      if (r.kind === "retry") {
        expect(`${r.question.a}x${r.question.b}`).not.toBe(`${q.a}x${q.b}`);
        q = r.question;
      }
    }
    expect(gate.answer("abc")).toMatchObject({ kind: "cooldown" });
    expect(gate.ask("purchase")).toBeNull();
    expect(gate.answer(String(q.a * q.b))).toMatchObject({ kind: "cooldown" });
    gate.close();
    expect(gate.state().kind).toBe("cooldown");
    clock.t += GATE_RULES.cooldownMs;
    expect(gate.state().kind).toBe("closed");
    expect(gate.ask("purchase")).not.toBeNull();
  });

  it("rastgele tuşlayan çocuk pratikte geçemez (her pencerede 3 deneme, binde birden az)", () => {
    const { gate, clock } = makeGate(3);
    const kid = seeded(77);
    let passed = 0;
    const windows = 3000;
    for (let w = 0; w < windows; w++) {
      gate.ask("purchase");
      for (let k = 0; k < 3; k++) {
        const len = 1 + Math.floor(kid() * 3);
        let s = "";
        for (let d = 0; d < len; d++) s += String(Math.floor(kid() * 10));
        const r = gate.answer(s);
        if (r.kind === "pass") {
          passed++;
          gate.close();
          break;
        }
        if (r.kind === "cooldown") break;
      }
      clock.t += GATE_RULES.cooldownMs;
      gate.close();
    }
    // Answer is 33..171; the chance of keying it in on one try is ~1/1110, with 3 tries ~0.3% per window.
    expect(passed / windows).toBeLessThan(0.01);
  });
});

describe("aylık harcama sınırı", () => {
  const TZ = 180;
  const at = (iso: string) => Date.parse(iso);
  const rec = (price: number, when: string, over: Partial<PurchaseRecord> = {}): PurchaseRecord => ({ defIx: 0, productId: "iap.deco.seaside_01", store: "fake", state: "owned", txIdHash: "", at: at(when), grantedKeys: [], price, currency: "TRY", ...over });

  it("takvim ayı yerel saate göre: 31 Ocak 22:00 UTC = 1 Şubat TR", () => {
    expect(monthKey(at("2027-01-31T22:00:00Z"), TZ)).toBe(monthKey(at("2027-02-15T12:00:00Z"), TZ));
    expect(monthKey(at("2027-01-31T20:00:00Z"), TZ)).not.toBe(monthKey(at("2027-02-15T12:00:00Z"), TZ));
  });

  it("yalnızca bu ayın, iade edilmemiş, aynı para birimindeki satın almaları toplar", () => {
    const now = at("2027-03-10T10:00:00Z");
    const list = [rec(7999, "2027-03-01T10:00:00Z"), rec(4999, "2027-02-20T10:00:00Z"), rec(5999, "2027-03-02T10:00:00Z", { state: "refunded" }), rec(100, "2027-03-03T10:00:00Z", { currency: "USD" }), rec(1, "2027-03-03T10:00:00Z", { state: "pending" })];
    expect(spentThisMonth(list, now, TZ, "TRY")).toBe(7999);
  });

  it("varsayılan 250 TL, 0 = kapalı (sınırsız), sınırı aşan satın alma durur", () => {
    const now = at("2027-03-10T10:00:00Z");
    const records = [rec(14999, "2027-03-01T10:00:00Z")];
    expect(checkSpendLimit({ limit: undefined, records, priceMinor: 7999, currency: "TRY", nowMs: now, tzOffsetMin: TZ })).toEqual({ ok: true, remainingMinor: 25000 - 14999 - 7999 });
    expect(checkSpendLimit({ limit: undefined, records, priceMinor: 14999, currency: "TRY", nowMs: now, tzOffsetMin: TZ })).toEqual({ ok: false, reason: "limit", remainingMinor: 10001 });
    expect(checkSpendLimit({ limit: 0, records, priceMinor: 999999, currency: "TRY", nowMs: now, tzOffsetMin: TZ })).toEqual({ ok: true, remainingMinor: null });
    expect(checkSpendLimit({ limit: 100, records: [], priceMinor: 10000, currency: "TRY", nowMs: now, tzOffsetMin: TZ }).ok).toBe(true);
    expect(checkSpendLimit({ limit: 100, records: [], priceMinor: 10001, currency: "TRY", nowMs: now, tzOffsetMin: TZ }).ok).toBe(false);
  });
});
