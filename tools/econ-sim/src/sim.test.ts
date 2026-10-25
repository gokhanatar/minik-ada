import { AS_THRESHOLDS, levelForCp, npc } from "@minik/core";
import { requestSikke } from "./formulas";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluate } from "./alarms";
import { buildCatalog, granularSteps } from "./catalog";
import { cloneConfig, DEFAULT_CONFIG, type SimConfig } from "./config";
import { defsDir, loadContent } from "./content";
import { asThresholds, copyCp, creationCp, levelFor, novelty, parcelPrice, upgradeSikke } from "./formulas";
import { aggregate } from "./metrics";
import { runSeed } from "./rng";
import { harvestOnlyCheck, runOnce } from "./runner";
import { staticAudit } from "./statics";

const content = loadContent();
const prof = (cfg: SimConfig, id: string) => cfg.profiles.find((p) => p.id === id)!;
const pol = (cfg: SimConfig, id: string) => cfg.policies.find((p) => p.id === id)!;

function runs(cfg: SimConfig, profile: string, days: number, n: number, policy = "dengeli") {
  const cat = buildCatalog(cfg, content);
  return Array.from({ length: n }, (_, i) => runOnce(cfg, cat, { profile: prof(cfg, profile), policy: pol(cfg, policy), days, seed: runSeed(cfg.seed, profile, i), minuteSamples: profile === "yeni" }));
}

function alarmsFor(cfg: SimConfig, aggs: Parameters<typeof evaluate>[0]["aggs"]) {
  const cat = buildCatalog(cfg, content);
  const statics = staticAudit(cfg, cat, content);
  const list = evaluate({ cfg, cat, aggs, statics, harvestOnly: harvestOnlyCheck(cfg, cat, pol(cfg, "dengeli"), prof(cfg, "aktif")), unlockTotal10: 300 });
  return Object.fromEntries(list.map((a) => [a.code, a]));
}

describe("ara açılımlar (docs/24 §3.12)", () => {
  const steps = granularSteps(DEFAULT_CONFIG);

  it("adımlar artan, sürüm kapısı azalmayan; sürüm başına adet docs/24 ve docs/54 ile aynı", () => {
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.ep).toBeGreaterThan(steps[i - 1]!.ep);
      expect(steps[i]!.minCap).toBeGreaterThanOrEqual(steps[i - 1]!.minCap);
    }
    const perVersion = [25, 28, 32, 36, 40].map((cap, i, caps) => steps.filter((x) => x.minCap <= cap).length - (i === 0 ? 0 : steps.filter((x) => x.minCap <= caps[i - 1]!).length));
    expect(perVersion).toEqual([858, 445, 1383, 1260, 3126]);
  });

  it("içerikteki varyant kilitleri 1.0 adımlarının eşikleriyle aynı kümeden (gen-unlock-steps çıktısı güncel)", () => {
    const set = new Set(steps.filter((x) => x.minCap <= DEFAULT_CONFIG.versions[0]!.asCap).map((x) => Math.round(x.ep)));
    const dir = join(defsDir(), "deco");
    let locked = 0;
    for (const f of readdirSync(dir)) {
      const d = JSON.parse(readFileSync(join(dir, f), "utf8")) as { variantOf?: string; unlock?: { type: string; value: number } };
      if (d.unlock?.type !== "progress_gte") continue;
      locked++;
      expect(d.variantOf, f).toBeDefined();
      expect(set.has(d.unlock.value), `${f} ${d.unlock.value}`).toBe(true);
    }
    expect(locked).toBe(947);
  });

  it("Pazar kozmetik yutağı gelir payıyla sınırlı; kapatılınca ara açılım ve kozmetik dışı ekonomi değişmez", () => {
    expect(DEFAULT_CONFIG.cosmetics.share).toBeLessThanOrEqual(0.1);
    const cfg = cloneConfig(DEFAULT_CONFIG);
    cfg.cosmetics.enabled = false;
    const [a] = runs(cfg, "aktif", 20, 1);
    expect(a!.sikkeOut["kozmetik"] ?? 0).toBe(0);
  });
});

describe("formüller core ve dokümanlarla aynı", () => {
  it("AS eşikleri @minik/core AS_THRESHOLDS ile birebir", () => {
    expect(asThresholds(DEFAULT_CONFIG)).toEqual([...AS_THRESHOLDS]);
  });

  it("AS türetimi core levelForCp ile aynı (tavanlı)", () => {
    const thr = asThresholds(DEFAULT_CONFIG);
    for (const cap of [25, 28, 32, 36, 40]) {
      for (let cp = 0; cp < 300000; cp += 997) expect(levelFor(cp, cap, thr)).toBe(levelForCp(cp, cap));
    }
  });

  it("parsel fiyatı docs/09 §3.4 tablosu (n = 2..14 geçersiz kılma)", () => {
    expect([0, 1, 4, 6, 10, 17, 21, 31].map((n) => parcelPrice(DEFAULT_CONFIG, n))).toEqual([200, 270, 1650, 3450, 9250, 33000, 67500, 275000]);
  });

  it("yükseltme Sikke'si docs/11 §3.2 (D5)", () => {
    expect([2, 3, 4, 5].map((L) => upgradeSikke(DEFAULT_CONFIG, 300, L))).toEqual([480, 770, 1230, 1970]);
  });

  it("yaratım, kopya ve yenilik çarpanları docs/24 §3.1-3.2", () => {
    expect(creationCp(DEFAULT_CONFIG, 4, 12, 1)).toBe(65 + 20 + 10);
    expect(creationCp(DEFAULT_CONFIG, 4, 12, 15)).toBe(47);
    expect(creationCp(DEFAULT_CONFIG, 0, 4, 40)).toBe(13);
    expect(creationCp(DEFAULT_CONFIG, 0, 2, 1)).toBe(0);
    expect([0, 1, 2, 3].map((p) => copyCp(DEFAULT_CONFIG, 20, p))).toEqual([20, 10, 5, 0]);
    expect(novelty(DEFAULT_CONFIG, 15, true)).toBe(2);
    expect(novelty(DEFAULT_CONFIG, 3, true)).toBe(1);
    expect(novelty(DEFAULT_CONFIG, 15, false)).toBe(15);
  });

  it("varsayılan yapılandırmada statik denetimler temiz (kapsama ve içerik farkları hariç)", () => {
    const cat = buildCatalog(DEFAULT_CONFIG, content);
    const f = staticAudit(DEFAULT_CONFIG, cat, content).findings;
    for (const rule of ["AS eşikleri = @minik/core", "AS eşikleri = docs/24 §3.3", "Parsel fiyatı = docs/09 §3.4", "%60 kuralı (docs/24 §3.9-4)", "Yakınsama şartı max_r sum 1/T < 1", "İlham tavanı kuralı", "Görev dağılımı 20/22/17/1 (docs/27)", "Öğretici Sikke toplamı 800 (+200 başlangıç)"]) {
      expect(f.find((x) => x.rule === rule)?.ok, rule).toBe(true);
    }
  });

  it("içerikteki 16 bina ve araştırma düğümleri kataloğa işlenir", () => {
    const cat = buildCatalog(DEFAULT_CONFIG, content);
    const fromContent = cat.buildings.filter((b) => b.levels[0]!.fromContent);
    expect(fromContent.length).toBe(16);
    expect(cat.buildings.find((b) => b.id === "koru")!.levels[0]!.gather.length).toBeGreaterThan(0);
  });
});

describe("belirleyicilik", () => {
  it("aynı tohum aynı koşuyu, farklı tohum farklı koşuyu verir", () => {
    const cfg = DEFAULT_CONFIG;
    const cat = buildCatalog(cfg, content);
    const opt = (seed: number) => ({ profile: prof(cfg, "aktif"), policy: pol(cfg, "dengeli"), days: 20, seed });
    const a = runOnce(cfg, cat, opt(42));
    const b = runOnce(cfg, cat, opt(42));
    const c = runOnce(cfg, cat, opt(43));
    expect(Array.from(a.cpByDay)).toEqual(Array.from(b.cpByDay));
    expect(a.final).toEqual(b.final);
    expect(Array.from(a.intervalSec)).toEqual(Array.from(b.intervalSec));
    expect(Array.from(a.cpByDay)).not.toEqual(Array.from(c.cpByDay));
  }, 60000);

  it("Monte Carlo özeti tekrarlanabilir", () => {
    const cfg = DEFAULT_CONFIG;
    const x = aggregate(cfg, "aktif", runs(cfg, "aktif", 10, 4));
    const y = aggregate(cfg, "aktif", runs(cfg, "aktif", 10, 4));
    expect(JSON.stringify(x)).toBe(JSON.stringify(y));
  }, 60000);
});

describe("bozuk yapılandırma alarmları tetikler", () => {
  it("yakınsama şartı bozulunca A12 kırmızı", () => {
    const cfg = cloneConfig();
    cfg.effort.regenCost = { odun: 2, tas: 2, lif: 2, kil: 2, metal: 2, kristal: 2 };
    expect(alarmsFor(cfg, {})["A12"]!.durum).toBe("kirmizi");
  });

  it("depo tavanı küçülünce %60 kuralı ve A12", () => {
    const cfg = cloneConfig();
    cfg.storage.common = cfg.storage.common.map(() => 12);
    const cat = buildCatalog(cfg, content);
    expect(staticAudit(cfg, cat, content).findings.find((x) => x.rule.startsWith("%60"))!.ok).toBe(false);
    expect(alarmsFor(cfg, {})["A12"]!.durum).toBe("kirmizi");
  });

  it("İlham tavanını aşan araştırma bedeli A12", () => {
    const cfg = cloneConfig();
    cfg.research[0]!.cost = 500;
    cfg.useContent = false;
    expect(alarmsFor(cfg, {})["A12"]!.durum).toBe("kirmizi");
  });

  it("istek ödülü core coinReward ile aynı kural", () => {
    const cfg = cloneConfig();
    expect(cfg.income.requestBase).toBe(npc.REQUEST_COIN.base);
    expect(cfg.income.requestSlope).toBe(npc.REQUEST_COIN.slope);
    expect(cfg.income.requestQuad).toBe(npc.REQUEST_COIN.quad);
    expect(cfg.income.requestQuadFrom).toBe(npc.REQUEST_COIN.quadFrom);
    for (const as of [1, 6, 15, 25]) expect(requestSikke(cfg, as, 1)).toBe(npc.coinReward(as, 100));
  });

  it("şişirilmiş istek ödülü A5 enflasyonunu tetikler", () => {
    const cfg = cloneConfig();
    cfg.income.requestBase = 3000;
    const aggs = { aktif: aggregate(cfg, "aktif", runs(cfg, "aktif", 12, 3)) };
    expect(alarmsFor(cfg, aggs)["A5"]!.durum).toBe("kirmizi");
  }, 60000);

  it("bol İlham A10'u tetikler", () => {
    const cfg = cloneConfig();
    cfg.ilham.perUseBase = 200;
    const aggs = { aktif: aggregate(cfg, "aktif", runs(cfg, "aktif", 20, 3)) };
    expect(alarmsFor(cfg, aggs)["A10"]!.durum).toBe("kirmizi");
  }, 60000);

  it("pahalı şarj bedeli ilk saati (A13) bozar", () => {
    const cfg = cloneConfig();
    cfg.effort.regenCost = { odun: 60, tas: 60, lif: 60, kil: 60, metal: 60, kristal: 60 };
    cfg.useContent = false;
    const aggs = { yeni: aggregate(cfg, "yeni", runs(cfg, "yeni", 1, 4)) };
    expect(alarmsFor(cfg, aggs)["A13"]!.durum).toBe("kirmizi");
  }, 60000);

  it("hedef eğrisinden sapma A1'i tetikler (hedef yapay olarak yükseltildi)", () => {
    const cfg = cloneConfig();
    for (const t of cfg.targets) t.as = Math.min(40, t.as * 2);
    const aggs = { aktif: aggregate(cfg, "aktif", runs(cfg, "aktif", 3, 3)) };
    expect(alarmsFor(cfg, aggs)["A1"]!.durum).toBe("kirmizi");
  }, 60000);
});
