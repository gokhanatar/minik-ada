import { describe, expect, it } from "vitest";
import { GATE_RULES, isGateTokenValid, ParentGate, redeemGateToken, type GateToken } from "./parent-gate";

function make(start = 1_000_000) {
  const clock = { t: start };
  let n = 7;
  const gate = new ParentGate({ now: () => clock.t, random: () => ((n = (n * 1103515245 + 12345) >>> 0) % 1000) / 1000 });
  return { gate, clock };
}

function pass(gate: ParentGate, scope: Parameters<ParentGate["ask"]>[0]): GateToken {
  const q = gate.ask(scope)!;
  const a = gate.answer(String(q.a * q.b));
  if (a.kind !== "pass") throw new Error("kapı geçilmedi");
  return a.token;
}

describe("ParentGate", () => {
  it("doğru yanıt belirteç verir; yanlış yanıt yeni soru getirir", () => {
    const { gate } = make();
    const q = gate.ask("purchase")!;
    const wrong = gate.answer(String(q.a * q.b + 1));
    expect(wrong.kind).toBe("retry");
    const q2 = gate.state().kind === "asking" ? (gate.state() as { question: { a: number; b: number } }).question : q;
    expect(gate.answer(String(q2.a * q2.b)).kind).toBe("pass");
  });

  it("3 yanlıştan sonra bekleme; bekleme dolunca kapı kapanır", () => {
    const { gate, clock } = make();
    gate.ask("purchase");
    for (let i = 0; i < GATE_RULES.maxWrong - 1; i++) expect(gate.answer("1").kind).toBe("retry");
    expect(gate.answer("1").kind).toBe("cooldown");
    expect(gate.ask("purchase")).toBeNull();
    clock.t += GATE_RULES.cooldownMs;
    expect(gate.state().kind).toBe("closed");
    expect(gate.ask("purchase")).not.toBeNull();
  });

  it("rakam dışı ve uzun girdi yanlış sayılır", () => {
    const { gate } = make();
    gate.ask("purchase");
    expect(gate.answer("abc").kind).toBe("retry");
    expect(gate.answer("12345").kind).toBe("retry");
  });

  it("purchase belirteci tek kullanımlıktır; settings belirteci süre boyunca tekrar geçerlidir", () => {
    const { gate } = make();
    const t = pass(gate, "purchase");
    expect(isGateTokenValid(t, "purchase")).toBe(true);
    expect(isGateTokenValid(t, "settings")).toBe(false);
    expect(redeemGateToken(t, "purchase")).toBe(true);
    expect(redeemGateToken(t, "purchase")).toBe(false);
    const s = pass(gate, "settings");
    expect(redeemGateToken(s, "settings")).toBe(true);
    expect(redeemGateToken(s, "settings")).toBe(true);
  });

  it("kapı kapanınca ve süre dolunca belirteçler düşer", () => {
    const { gate, clock } = make();
    const a = pass(gate, "purchase");
    gate.close();
    expect(isGateTokenValid(a)).toBe(false);
    const b = pass(gate, "purchase");
    clock.t += GATE_RULES.tokenTtlMs;
    expect(isGateTokenValid(b)).toBe(false);
  });

  it("yanıt beklenmiyorsa not_asking döner", () => {
    const { gate } = make();
    expect(gate.answer("1")).toEqual({ kind: "not_asking" });
  });
});
