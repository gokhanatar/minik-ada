import { describe, expect, it } from "vitest";
import { BUS_VOICE_LIMIT } from "../buses";
import { RateLimiter, VoicePool, type VoiceMeta } from "./voice-pool";

const meta = (over: Partial<VoiceMeta> = {}): VoiceMeta => ({ key: "k", bus: "build", priority: 7, maxInstances: 8, cooldownMs: 0, ...over });

describe("hız sınırı", () => {
  it("1 sn penceresinde en çok N", () => {
    const r = new RateLimiter(3);
    for (let i = 0; i < 3; i++) {
      expect(r.allow(i * 0.1)).toBe(true);
      r.hit(i * 0.1);
    }
    expect(r.allow(0.5)).toBe(false);
    expect(r.allow(1.0)).toBe(true);
  });

  it("havuz saniyede azami sesi aşan istekleri atar; durum sesleri muaf", () => {
    const p = new VoicePool({ maxVoices: 100, maxPerSecond: 5, busLimits: { ...BUS_VOICE_LIMIT, build: 100 }, rateExemptPriority: 8 });
    let ok = 0;
    for (let i = 0; i < 20; i++) if (p.admit(meta({ key: `k${i}` }), i * 0.01, 0.05).ok) ok++;
    expect(ok).toBe(5);
    expect(p.dropped).toBe(15);
    expect(p.admit(meta({ key: "state", priority: 8 }), 0.2, 0.05).ok).toBe(true);
    // Reopens once the window slides.
    expect(p.admit(meta({ key: "later" }), 1.5, 0.05).ok).toBe(true);
  });
});

describe("ses havuzu", () => {
  it("bekleme süresi (cooldown) içinde aynı ses yeniden çalmaz", () => {
    const p = new VoicePool();
    expect(p.admit(meta({ cooldownMs: 60 }), 0, 0.1).ok).toBe(true);
    expect(p.admit(meta({ cooldownMs: 60 }), 0.03, 0.1)).toEqual({ ok: false, reason: "cooldown" });
    expect(p.admit(meta({ cooldownMs: 60 }), 0.07, 0.1).ok).toBe(true);
  });

  it("örnek sınırı: en eski aynı ses kesilir", () => {
    const p = new VoicePool();
    const a = p.admit(meta({ key: "x", maxInstances: 2 }), 0, 1);
    const b = p.admit(meta({ key: "x", maxInstances: 2 }), 0.1, 1);
    const c = p.admit(meta({ key: "x", maxInstances: 2 }), 0.2, 1);
    if (!a.ok || !b.ok || !c.ok) throw new Error("kabul edilmeliydi");
    expect(c.steal).toEqual([a.id]);
    expect(p.size).toBe(2);
  });

  it("veri yolu sınırı: düşük öncelik, sonra en eski kesilir; daha yüksek öncelik kesilmez", () => {
    const p = new VoicePool();
    const limit = BUS_VOICE_LIMIT.build;
    const ids: number[] = [];
    for (let i = 0; i < limit; i++) {
      const r = p.admit(meta({ key: `b${i}`, priority: i === 1 ? 5 : 7 }), i * 0.01, 5);
      if (r.ok) ids.push(r.id);
    }
    const next = p.admit(meta({ key: "new", priority: 7 }), 0.1, 5);
    if (!next.ok) throw new Error("kabul edilmeliydi");
    expect(next.steal).toEqual([ids[1]]);
    // If every voice has priority 8, a priority-7 request cannot cut any of them.
    const q = new VoicePool();
    for (let i = 0; i < limit; i++) q.admit(meta({ key: `s${i}`, priority: 8 }), 0, 5);
    expect(q.admit(meta({ key: "low", priority: 7 }), 0.1, 5)).toEqual({ ok: false, reason: "busy" });
  });

  it("toplam eşzamanlı ses bütçesi (16) aşılmaz", () => {
    const p = new VoicePool({ maxVoices: 16, maxPerSecond: 1000, busLimits: { music: 99, ambience: 99, ui: 99, build: 99, character: 99, environment: 99, event: 99 }, rateExemptPriority: 9 });
    for (let i = 0; i < 40; i++) p.admit(meta({ key: `v${i}` }), i * 0.001, 10);
    expect(p.size).toBe(16);
  });

  it("biten sesler havuzdan düşer", () => {
    const p = new VoicePool();
    p.admit(meta({ key: "a" }), 0, 0.2);
    p.admit(meta({ key: "b" }), 0, 0.5);
    p.prune(0.3);
    expect(p.size).toBe(1);
  });
});
