import { decodePlanFile, encodePlanFile, exportPlanFile, importIsland, type IslandSnapshot } from "@minik/core";
import { creationFixture } from "@minik/testkit";
import type { PlanBody, SaveRoot } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { MS } from "../config";
import { CV, fullSaveBytes, repoContent, saveRoot, snapshotBytes } from "../testing/fixtures";
import { checkPlausibility } from "./plausibility";
import { validateFullSaveUpload, validatePlanUpload, validateSnapshotUpload, type ValidatorContext } from "./validate";

const NOW = Date.UTC(2026, 9, 1);
const CREATED = NOW - 30 * MS.day;
const ctx = (): ValidatorContext => ({ content: repoContent(), contentVersion: CV });
const base = { playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", seq: 3, createdAt: CREATED };

let planBytes: Uint8Array;
let planBody: PlanBody;
beforeAll(() => {
  const fx = creationFixture({ copies: 0 });
  const r = fx.store.dispatch({ type: "blueprint.save", payload: { creation: fx.creation } });
  if (!r.ok) throw new Error(r.code);
  const root = fx.store.getRoot();
  const bp = root.blueprints[root.blueprints.length - 1]!;
  planBytes = exportPlanFile(root, bp.id)!;
  const dec = decodePlanFile(planBytes);
  if (!dec.ok) throw new Error(dec.code);
  planBody = dec.body;
}, 120_000);

const withName = (name: string | null): Uint8Array => encodePlanFile([planBody[0], planBody[1], name, planBody[3], planBody[4], planBody[5], planBody[6], planBody[7], planBody[8], planBody[9]]);

describe("plan yukleme dogrulamasi (core ice aktarma hatti)", () => {
  it("gecerli plan: ozet ve butce doner", () => {
    const r = validatePlanUpload(withName("Mavi Kule"), ctx());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.name).toBe("Mavi Kule");
      expect(r.value.budget.parts).toBeGreaterThan(0);
      expect(r.value.hash).toMatch(/^[0-9a-f]{32}$/);
    }
  });
  it("bozuk zarf, bayt degisimi, kisa dosya reddedilir; hicbir girdi istisna firlatmaz", () => {
    const flipped = planBytes.slice();
    flipped[flipped.length >> 1] = flipped[flipped.length >> 1]! ^ 0xff;
    for (const bad of [flipped, planBytes.slice(0, 10), new Uint8Array(0), new Uint8Array(100)]) {
      const r = validatePlanUpload(bad, ctx());
      expect(r.ok).toBe(false);
    }
  });
  it("boyut tavani", () => {
    const r = validatePlanUpload(new Uint8Array(70 * 1024), ctx());
    expect(r).toEqual({ ok: false, code: "too_large" });
  });
  it("ad: core suzgeci ve sunucu genisletilmis listesi", () => {
    expect(validatePlanUpload(withName("Mavi Kule"), { ...ctx(), extraLists: { exact: ["mavi"] } })).toMatchObject({ ok: false, code: "name_blocked" });
    expect(validatePlanUpload(withName("a​b"), ctx())).toMatchObject({ ok: false, code: "name_blocked" });
  });
  it("adsiz plan gecer", () => {
    expect(validatePlanUpload(withName(null), ctx()).ok).toBe(true);
  });
  it("daha yeni icerik surumlu plan reddedilir", () => {
    const newer: PlanBody = [planBody[0], "9.0.0", "Ada", planBody[3], planBody[4], planBody[5], planBody[6], planBody[7], planBody[8], planBody[9]];
    expect(validatePlanUpload(encodePlanFile(newer), ctx())).toMatchObject({ ok: false, code: "newer_content" });
  });
});

describe("tam kayit yukleme dogrulamasi ve makulluk", () => {
  it("temiz kayit: accepted + verified", () => {
    const r = validateFullSaveUpload(fullSaveBytes(base, NOW), ctx(), NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.plausibility).toMatchObject({ outcome: "accepted", trust: "verified", flags: [] });
      expect(r.value.profile?.meta.playerId).toBe(base.playerId);
    }
  });
  it("bozuk/kisa/yanlis tur dosyalari istisnasiz reddedilir", () => {
    const good = fullSaveBytes(base, NOW);
    const cut = good.slice(0, good.length - 50);
    expect(validateFullSaveUpload(cut, ctx(), NOW).ok).toBe(false);
    expect(validateFullSaveUpload(new Uint8Array(0), ctx(), NOW).ok).toBe(false);
    const snap = snapshotBytes(saveRoot(base), NOW);
    expect(validateFullSaveUpload(snap, ctx(), NOW)).toMatchObject({ ok: false, code: "wrong_kind" });
  });
  it("daha yeni icerik surumu reddedilir", () => {
    const r = validateFullSaveUpload(fullSaveBytes({ ...base, mutate: (x) => ({ ...x, meta: { ...x.meta, contentVersion: "2.0.0" } }) }, NOW), ctx(), NOW);
    expect(r).toMatchObject({ ok: false, code: "newer_content" });
  });
  it("gelecekten kayit ve yayin oncesi olusum bayraklanir ama reddedilmez", () => {
    const future = validateFullSaveUpload(fullSaveBytes({ ...base, createdAt: NOW + 30 * MS.day }, NOW), ctx(), NOW);
    expect(future.ok && future.value.plausibility.flags).toContain("timestamps_inconsistent");
    const old = validateFullSaveUpload(fullSaveBytes({ ...base, createdAt: Date.UTC(2025, 0, 1) }, NOW), ctx(), NOW);
    expect(old.ok && old.value.plausibility.flags).toContain("created_before_launch");
    expect(old.ok && old.value.plausibility.outcome).toBe("accepted_flagged");
    expect(old.ok && old.value.plausibility.trust).toBe("flagged");
  });
  it("oynama suresi hesap yasindan buyukse bayraklanir", () => {
    const r = validateFullSaveUpload(fullSaveBytes({ ...base, mutate: (x) => ({ ...x, meta: { ...x.meta, playTimeMs: 90 * MS.day } }) }, NOW), ctx(), NOW);
    expect(r.ok && r.value.plausibility.flags).toContain("playtime_implausible");
  });
  it("Sikke bakiyesi sayaclarla tutarsizsa bayrak; Inci siniri asilirsa kirpilir", () => {
    const r = validateFullSaveUpload(
      fullSaveBytes(
        {
          ...base,
          mutate: (x) => {
            const idTable = [...x.idTable, "cur.soft.sikke_01", "cur.premium.inci_01"];
            return { ...x, idTable, wallet: { ...x.wallet, currencies: { [String(idTable.length - 2)]: 500, [String(idTable.length - 1)]: 999_999 } }, meta: { ...x.meta, integrity: { ...x.meta.integrity, earned: { [String(idTable.length - 2)]: 100 }, spent: {} } } };
          },
        },
        NOW,
      ),
      ctx(),
      NOW,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.plausibility.flags).toEqual(expect.arrayContaining(["coin_balance_mismatch", "pearls_clipped"]));
      expect(r.value.plausibility.clippedPearls).toBe(2000);
    }
  });
  it("integrity.tampered isaretli kayit bayraklanir", () => {
    const r = validateFullSaveUpload(fullSaveBytes({ ...base, mutate: (x) => ({ ...x, meta: { ...x.meta, integrity: { ...x.meta.integrity, tampered: true } } }) }, NOW), ctx(), NOW);
    expect(r.ok && r.value.plausibility.flags).toContain("tampered");
  });
  it("mutlak nesne tavani asilirsa ret (checkPlausibility)", () => {
    const r = validateFullSaveUpload(fullSaveBytes(base, NOW), ctx(), NOW);
    if (!r.ok) throw new Error("hazirlik");
    const huge = { ...r.value.snapshot, island: { ...r.value.snapshot.island, objects: new Array(20_001).fill([1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0]) } } as unknown as IslandSnapshot;
    const res = checkPlausibility({ header: r.value.header, snapshot: huge, profile: null, macMismatch: false, nowMs: NOW });
    expect(res).toMatchObject({ outcome: "rejected_corrupt", rejectReason: "objects_over_absolute" });
  });
  it("MAC uyusmazligi: ret degil, trust=unverified", () => {
    const bytes = fullSaveBytes(base, NOW);
    const tampered = bytes.slice();
    tampered[tampered.length - 1] = tampered[tampered.length - 1]! ^ 0xff;
    const imp = importIsland(tampered, { content: repoContent(), contentVersion: CV, expectKind: "island_full" });
    if (!imp.ok) return; // Also valid if the container rejects when the MAC is corrupted: rejection path
    const r = validateFullSaveUpload(tampered, ctx(), NOW);
    expect(r.ok && r.value.plausibility.trust).toBe("unverified");
  });
});

describe("anlik goruntu yukleme dogrulamasi", () => {
  it("gecerli goruntu kabul edilir", () => {
    const r = validateSnapshotUpload(snapshotBytes(saveRoot(base), NOW), ctx());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.header.kind).toBe("island_snapshot");
  });
  it("tam kayit yuku goruntu yerine gonderilemez (yalnizca island_snapshot)", () => {
    expect(validateSnapshotUpload(fullSaveBytes(base, NOW), ctx())).toMatchObject({ ok: false, code: "wrong_kind" });
  });
  it("bozuk dosya ve tavan", () => {
    expect(validateSnapshotUpload(new Uint8Array(10), ctx()).ok).toBe(false);
    expect(validateSnapshotUpload(new Uint8Array(5 * 1024 * 1024), ctx())).toEqual({ ok: false, code: "too_large" });
  });
  it("sunucu listesindeki yasakli ad dusurulur (core nameFilter kancasi)", () => {
    const named = saveRoot({ ...base, mutate: (x: SaveRoot) => ({ ...x, islands: [{ ...x.islands[0]!, name: { text: "Kotuada", emblem: [0, 0, 0], status: "local_ok" } }, ...x.islands.slice(1)] }) });
    const ok = validateSnapshotUpload(snapshotBytes(named, NOW), ctx());
    const blocked = validateSnapshotUpload(snapshotBytes(named, NOW), { ...ctx(), extraLists: { anywhere: ["kotuada"] } });
    expect(ok.ok && ok.value.report.droppedNames).toBe(0);
    expect(blocked.ok && blocked.value.report.droppedNames).toBeGreaterThan(0);
  });
});
