import { describe, expect, it } from "vitest";
import { MS, REPORT_RULES } from "../config";
import { checkNameContext, checkNameServer, evaluateReports, hitRate, reporterWeight, updateHitRate, type ReportEvidence } from "./moderation";
import { consumeRate, rateDocPath } from "./rate-limit";
import { buildCatalog, parsePlayProof, txKey } from "./purchase";
import { isContentPack, packContent } from "./content";
import { COLLECTION_POLICY } from "./deletion";

describe("rate-limit", () => {
  it("pencere dolunca reddeder, pencere bitince sifirlanir", () => {
    let doc = undefined as ReturnType<typeof consumeRate>["next"] | undefined;
    for (let i = 0; i < 3; i++) {
      const d = consumeRate(doc, 1000 + i, 3, 10_000);
      expect(d.allowed).toBe(true);
      doc = d.next;
    }
    const denied = consumeRate(doc, 2000, 3, 10_000);
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterMs).toBe(1000 + 10_000 - 2000);
    const reopened = consumeRate(doc, 11_001, 3, 10_000);
    expect(reopened.allowed).toBe(true);
    expect(reopened.next.count).toBe(1);
  });
  it("saat geri giderse pencere sifirlanir; yol ayiricisi temizlenir", () => {
    expect(consumeRate({ windowStart: 5000, count: 99 }, 100, 3, 10_000).allowed).toBe(true);
    expect(rateDocPath("report", "a/b")).toBe("rateLimits/report__a_b");
  });
});

describe("ad suzgeci (core ile ayni kod + sunucu listesi)", () => {
  const content = packContent({ version: "1.0.0", defs: {}, rules: {} });
  it("temiz ad gecer, bicim hatasi reddedilir", () => {
    expect(checkNameServer("Mavi Ada", content)).toEqual({ ok: true, text: "Mavi Ada" });
    const bad = checkNameServer("a​b", content);
    expect(bad.ok).toBe(false);
  });
  it("genisletilmis sunucu listesi core listesine eklenir; agir kategori isaretlenir", () => {
    expect(checkNameServer("kotusoz", content).ok).toBe(true);
    const r = checkNameServer("kotusoz", content, { exact: ["kotusoz"] });
    expect(r.ok).toBe(false);
    const phone = checkNameServer("call 05321234567", content);
    expect(phone.ok).toBe(false);
  });
  it("baglam: parcalar birlesince yasakli kelime olusturuyorsa reddeder", () => {
    expect(checkNameContext(["Ada", "Mavi"], content).ok).toBe(true);
    expect(checkNameContext(["ko", "tu"], content, { anywhere: ["kotu"] }).ok).toBe(false);
  });
});

const ev = (id: string, o: Partial<ReportEvidence> = {}): ReportEvidence => ({
  reporterId: id,
  cluster: id,
  category: "offensive",
  createdAtMs: 1_000_000,
  reporterAccountAgeMs: 30 * MS.day,
  reporterHitRate: null,
  ...o,
});

describe("sikayet esikleri (docs/33 s3.5)", () => {
  const now = 1_000_000 + 1000;
  it("arkadas cemberi: 1 sikayet -> oncelikli kuyruk, gizleme yok", () => {
    const v = evaluateReports([ev("a")], "friends", false, now);
    expect(v).toMatchObject({ action: "queue", priority: "high" });
  });
  it("arkadas cemberi: agir kategori -> otomatik gizleme", () => {
    expect(evaluateReports([ev("a")], "friends", true, now).action).toBe("hide");
  });
  it("herkese acik: 24 saatte 3 farkli guvenilir sikayetci -> gizler; 2 -> yalnizca kuyruk", () => {
    expect(evaluateReports([ev("a"), ev("b")], "public", false, now).action).toBe("queue");
    expect(evaluateReports([ev("a"), ev("b"), ev("c")], "public", false, now).action).toBe("hide");
  });
  it("24 saat disindaki sikayetler herkese acik esige sayilmaz", () => {
    const old = (id: string) => ev(id, { createdAtMs: now - REPORT_RULES.publicWindowMs - 1 });
    expect(evaluateReports([old("a"), old("b"), old("c")], "public", false, now).action).toBe("none");
  });
  it("ayni kumeden gelen sikayetler tek sayilir (brigading korumasi)", () => {
    const same = ["a", "b", "c"].map((id) => ev(id, { cluster: "aile" }));
    const v = evaluateReports(same, "public", false, now);
    expect(v.distinctReporters).toBe(1);
    expect(v.action).toBe("queue");
  });
  it("yeni hesap 0.5, dusuk isabet 0.25 agirlik; agirlik 0.5 altinda 'guvenilir' degil", () => {
    expect(reporterWeight({ reporterAccountAgeMs: MS.day, reporterHitRate: null })).toBe(0.5);
    expect(reporterWeight({ reporterAccountAgeMs: 30 * MS.day, reporterHitRate: 0.1 })).toBe(0.25);
    const lowTrust = ["a", "b", "c"].map((id) => ev(id, { reporterHitRate: 0.05 }));
    expect(evaluateReports(lowTrust, "public", false, now).action).toBe("queue");
  });
  it("sikayet yoksa hicbir sey yapmaz", () => {
    expect(evaluateReports([], "public", true, now).action).toBe("none");
  });
  it("isabet puani kayan pencerede 20 ornekle sinirlanir; yeterli veri yoksa null", () => {
    expect(hitRate({ approved: 1, total: 5 })).toBeNull();
    let s: { approved: number; total: number } | undefined;
    for (let i = 0; i < 40; i++) s = updateHitRate(s, i % 2 === 0);
    expect(s!.total).toBe(20);
    expect(hitRate(s)).toBeCloseTo(0.5, 1);
  });
});

describe("satin alma yardimcilari", () => {
  const content = packContent({
    version: "1.0.0",
    defs: { "iap.pack.founder_01": { productId: "iap.pack.founder_01", type: "non_consumable", giftCopies: 2 }, "iap.fake.consumable_01": { productId: "iap.fake.consumable_01", type: "consumable" } },
    rules: {},
  });
  const cat = buildCatalog(content);
  it("Inci paketi, kalici urun, bilinmeyen ve gecersiz kimlik", () => {
    expect(cat.lookup("iap.inci.medium_01")).toEqual({ kind: "pearls", amount: 200 });
    expect(cat.lookup("iap.pack.founder_01")).toEqual({ kind: "entitlement", giftCopies: 2 });
    expect(cat.lookup("iap.fake.consumable_01")).toBeUndefined();
    expect(cat.lookup("iap.nope.nope_01")).toBeUndefined();
    expect(cat.lookup("../etc/passwd")).toBeUndefined();
  });
  it("islem anahtari kararli ve ham kimligi sizdirmaz", () => {
    expect(txKey("play", "GPA.1")).toBe(txKey("play", "GPA.1"));
    expect(txKey("play", "GPA.1")).not.toBe(txKey("appstore", "GPA.1"));
    expect(txKey("play", "GPA.1")).not.toContain("GPA");
  });
  it("Play kaniti ayrisir; bozuk kanit null", () => {
    expect(parsePlayProof('{"productId":"iap.inci.small_01","token":"abc"}')).toEqual({ productId: "iap.inci.small_01", token: "abc" });
    expect(parsePlayProof("{")).toBeNull();
    expect(parsePlayProof('{"productId":1}')).toBeNull();
  });
});

describe("icerik paketi ve silme bildirimi", () => {
  it("paket sekli dogrulanir", () => {
    expect(isContentPack({ version: "1", defs: {}, rules: {} })).toBe(true);
    expect(isContentPack({ version: 1 })).toBe(false);
    expect(isContentPack(null)).toBe(false);
  });
  it("her silme politikasi tanimli ve yasal saklananlarin gerekcesi var", () => {
    for (const [k, p] of Object.entries(COLLECTION_POLICY)) {
      expect(p.kind, k).toBeTruthy();
      if (p.kind === "retained" || p.kind === "exempt") expect(p.reason.length, k).toBeGreaterThan(5);
    }
  });
});
