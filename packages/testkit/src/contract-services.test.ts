import { sampleToMinik, sha256, toHex } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { buildContent } from "@minik/content/compiler";
import { SAVE_VERSION } from "@minik/schema";
import {
  BundledContentService,
  createLocalServices,
  LocalAccountService,
  LocalModerationService,
  LocalRingAnalytics,
  LocalSocialService,
  MemoryEntitlementCache,
  NullAnalytics,
  NullEntitlementService,
  NullSyncService,
  RING,
  VISITED_SHELF_MAX,
  type ServiceResult,
  type Visit,
} from "@minik/services";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";
import { MemoryStorage } from "./memory-storage";

/**
 * Local service contracts (docs/46 §3.8, docs/41 OFF-C03, docs/40 ACC-C01/C02, docs/29 §3.5,
 * docs/43 §3.7). 1.0 has no network; every method resolves immediately and never throws.
 */

const here = dirname(fileURLToPath(import.meta.url));
const sampleJson = JSON.parse(readFileSync(join(here, "..", "..", "content", "islands", "sample.island.cozy_01.json"), "utf8")) as unknown;

let content: ContentDb;
let sample: { id: string; bytes: Uint8Array };
// Content compilation can exceed 10 s under load.
beforeAll(() => {
  content = loadRepoContent();
  const m = sampleToMinik(sampleJson, { contentVersion: "1.0.0", saveVersion: SAVE_VERSION });
  if (!m.ok) throw new Error(m.detail);
  sample = { id: m.id, bytes: m.bytes };
}, 120_000);

const PACK = new TextEncoder().encode('{"contentVersion":"1.0.0","defs":[]}');
const manifest = () => ({ contentVersion: "1.0.0", packs: [{ name: "core", sha256: toHex(sha256(PACK)) }] });

function services(storage = new MemoryStorage()) {
  const visits: Visit[] = [];
  const s = createLocalServices({
    playerId: TEST_PLAYER,
    deviceId: TEST_DEVICE,
    locale: "tr",
    content,
    contentVersion: "1.0.0",
    manifest: manifest(),
    readPack: async (n) => (n === "core" ? PACK : null),
    samples: [sample],
    storage,
    onVisit: (v) => visits.push(v),
  });
  return { s, visits, storage };
}

/** Every method of a service: [name, call]. Async ones must resolve within 50 ms (OFF-C03). */
function asyncCalls(): [string, () => Promise<ServiceResult<unknown> | void>][] {
  const { s } = services();
  const ref = { source: "sample" as const, id: sample.id };
  return [
    ["account.linkWithParent", () => s.account.linkWithParent("apple")],
    ["account.signOut", () => s.account.signOut()],
    ["account.listProfiles", () => s.account.listProfiles()],
    ["account.switchProfile", () => s.account.switchProfile("x")],
    ["account.getConsent", () => s.account.getConsent()],
    ["account.requestConsent", () => s.account.requestConsent({ cloudSave: true, friends: true, stickers: false, publish: false })],
    ["account.revokeConsent", () => s.account.revokeConsent()],
    ["account.requestDeletion", () => s.account.requestDeletion("account", false)],
    ["account.cancelDeletion", () => s.account.cancelDeletion("x")],
    ["account.requestDataExport", () => s.account.requestDataExport()],
    ["sync.syncNow", () => s.sync.syncNow("launch")],
    ["sync.previewRemote", () => s.sync.previewRemote()],
    ["sync.resolveConflict", () => s.sync.resolveConflict("local")],
    ["sync.listCloudBackups", () => s.sync.listCloudBackups()],
    ["sync.restoreCloudBackup", () => s.sync.restoreCloudBackup("x")],
    ["social.listSampleIslands", () => s.social.listSampleIslands()],
    ["social.listVisitedImports", () => s.social.listVisitedImports()],
    ["social.openSnapshot", () => s.social.openSnapshot(ref)],
    ["social.openSnapshot.remote", () => s.social.openSnapshot({ source: "remote", ownerId: "x", snapshotVer: 1 })],
    ["social.listFriends", () => s.social.listFriends()],
    ["social.createPairingToken", () => s.social.createPairingToken()],
    ["social.redeemPairingToken", () => s.social.redeemPairingToken("x")],
    ["social.confirmPairing", () => s.social.confirmPairing("x", [])],
    ["social.createParentCode", () => s.social.createParentCode()],
    ["social.redeemParentCode", () => s.social.redeemParentCode("x")],
    ["social.listPendingRequests", () => s.social.listPendingRequests()],
    ["social.resolveRequest", () => s.social.resolveRequest("x", "approve")],
    ["social.removeFriend", () => s.social.removeFriend("x")],
    ["social.blockPlayer", () => s.social.blockPlayer("x")],
    ["social.getFriendIsland", () => s.social.getFriendIsland("x")],
    ["social.recordVisit", () => s.social.recordVisit(ref)],
    ["social.leaveSticker", () => s.social.leaveSticker({ target: ref, sticker: 1 })],
    ["social.listReceivedStickers", () => s.social.listReceivedStickers()],
    ["social.dismissSticker", () => s.social.dismissSticker("x")],
    ["social.getVisibility", () => s.social.getVisibility()],
    ["social.setVisibility", () => s.social.setVisibility("public")],
    ["social.publishPlan", () => s.social.publishPlan({ file: new Uint8Array(4) })],
    ["social.listPublishedPlans", () => s.social.listPublishedPlans()],
    ["social.listFriendPlans", () => s.social.listFriendPlans()],
    ["social.unpublishPlan", () => s.social.unpublishPlan("x")],
    ["social.fetchPlanFile", () => s.social.fetchPlanFile("x")],
    ["social.listShowcase", () => s.social.listShowcase("week")],
    ["social.submitShowcasePlan", () => s.social.submitShowcasePlan("x")],
    ["social.submitShowcasePhoto", () => s.social.submitShowcasePhoto({ file: new Uint8Array(4) })],
    ["social.reactShowcase", () => s.social.reactShowcase("x", 1)],
    ["social.removeShowcase", () => s.social.removeShowcase("x")],
    ["social.fetchShowcasePhoto", () => s.social.fetchShowcasePhoto("x")],
    ["social.listDiscover", () => s.social.listDiscover()],
    ["entitlements.load", () => s.entitlements.load()],
    ["entitlements.purchase", () => s.entitlements.purchase("x")],
    ["entitlements.restore", () => s.entitlements.restore()],
    ["content.ensurePack", () => s.content.ensurePack("core")],
    ["content.checkForUpdates", () => s.content.checkForUpdates()],
    ["moderation.checkName", () => s.moderation.checkName("Deniz", "tr")],
    ["moderation.checkDrawing", () => s.moderation.checkDrawing("x")],
    ["moderation.report", () => s.moderation.report({ kind: "island", id: "x" }, "r")],
    ["moderation.status", () => s.moderation.status("x")],
    ["analytics.flush", () => s.analytics.flush()],
    ["analytics.readLocal", () => s.analytics.readLocal()],
    ["analytics.localSummary", () => s.analytics.localSummary()],
    ["analytics.exportLocal", () => s.analytics.exportLocal("gate")],
    ["analytics.clearLocal", () => s.analytics.clearLocal()],
  ];
}

describe("OFF-C03: yerel servisler hemen çözülür, istisna fırlatmaz", () => {
  it("her yöntem 50 ms içinde (yerelde yük payı 500), Result ile", async () => {
    const calls = asyncCalls();
    expect(calls.length).toBeGreaterThan(40);
    for (const [name, call] of calls) {
      const t0 = performance.now();
      const r = await call();
      expect(performance.now() - t0, name).toBeLessThan(process.env.CI ? 50 : 500);
      if (r) expect(typeof r.ok, name).toBe("boolean");
      if (r && !r.ok) expect(["unavailable", "not_found", "denied", "invalid"], name).toContain(r.error.code);
    }
  });
});

describe("AccountService (LocalAccount)", () => {
  it("ACC-C01/C02: kimlik eşzamanlı ve kararlı; bağlama unavailable; yerel silme ve dışa aktarma kancaları", async () => {
    let deleted = 0;
    let exported = 0;
    const a = new LocalAccountService({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, onDeleteProfile: () => deleted++, onExport: () => exported++ });
    expect(a.getLocalIdentity()).toBe(a.getLocalIdentity());
    expect(a.getLocalIdentity()).toEqual({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE });
    expect(a.getState()).toBe("local_only");
    expect(a.capabilities()).toEqual({ linking: false, multiProfile: false, remoteDeletion: false, dataExport: "local" });
    expect(await a.linkWithParent("google")).toEqual({ ok: false, error: { code: "unavailable", retryable: false } });
    expect((await a.requestDeletion("profile", false)).ok).toBe(true);
    expect((await a.requestDeletion("account", false)).ok).toBe(false);
    expect(await a.requestDataExport()).toEqual({ ok: true, value: { kind: "local_file" } });
    expect([deleted, exported]).toEqual([1, 1]);
  });
});

describe("SocialService (LocalSocial)", () => {
  it("örnek adalar listelenir ve aynı doğrulayıcıyla açılır; uzak ziyaret unavailable", async () => {
    const { s, visits } = services();
    expect(s.social.capabilities()).toEqual({ samples: true, imports: true, friends: false, visitRemote: false, stickers: false, challenge: false, discovery: false, publishPlans: false });
    const cards = await s.social.listSampleIslands();
    expect(cards.ok && cards.value.map((c) => c.ref)).toEqual([{ source: "sample", id: "sample.island.cozy_01" }]);
    expect(cards.ok && cards.value[0]!.header?.objectCount).toBe(20);
    const opened = await s.social.openSnapshot({ source: "sample", id: sample.id });
    expect(opened.ok && opened.value.report.quarantined).toBe(0);
    const v = await s.social.recordVisit({ source: "sample", id: sample.id });
    expect(v.ok && v.value).toMatchObject({ direction: "out", otherPlayerId: null, source: "builtin", islandRef: sample.id });
    expect(visits).toHaveLength(1);
    expect(await s.social.listFriends()).toEqual({ ok: true, value: [] });
    expect(await s.social.getVisibility()).toEqual({ ok: true, value: "private" });
    expect((await s.social.openSnapshot({ source: "sample", id: "sample.island.yok_01" })).ok).toBe(false);
  });

  it("gezilen adalar rafı en çok 12; bozuk dosya açılmaz", async () => {
    const social = new LocalSocialService({ content, contentVersion: "1.0.0", samples: [] });
    const ids: string[] = [];
    for (let i = 0; i < VISITED_SHELF_MAX + 3; i++) ids.push(social.addImported(sample.bytes));
    const list = await social.listVisitedImports();
    expect(list.ok && list.value.length).toBe(VISITED_SHELF_MAX);
    expect((await social.openSnapshot({ source: "imported", localId: ids[0]! })).ok).toBe(false); // dropped
    expect((await social.openSnapshot({ source: "imported", localId: ids.at(-1)! })).ok).toBe(true);
    const bad = social.addImported(new Uint8Array(80));
    const r = await social.openSnapshot({ source: "imported", localId: bad });
    expect(r.ok === false && r.error).toEqual({ code: "invalid", retryable: false, detail: "not_a_minik" });
  });
});

describe("ModerationService (LocalModeration)", () => {
  it("desen süzgeci ve kelime listesi kancası -> local_ok / local_blocked", async () => {
    const m = new LocalModerationService((t) => t.includes("yasak"));
    expect(await m.checkName("Mavi Deniz", "tr")).toEqual({ ok: true, value: "local_ok" });
    for (const bad of ["0532 123 45 67", "ali@ornek.com", "www.ornek", "https://x", "YASAK kelime", "", "a".repeat(30)]) {
      expect(await m.checkName(bad, "tr"), bad).toEqual({ ok: true, value: "local_blocked" });
    }
    expect(await m.checkDrawing("d1")).toEqual({ ok: true, value: "local_ok" });
    expect(m.capabilities().server).toBe(false);
    const throwing = new LocalModerationService(() => {
      throw new Error("x");
    });
    expect(throwing.allowsLocal("Deniz", "tr")).toBe(false);
  });
});

describe("EntitlementService arayüzü (yerel önbellek)", () => {
  it("boş uygulama: ücretsiz içerik tam, satın alma unavailable; önbellek arayüzü", async () => {
    const e = new NullEntitlementService();
    expect(await e.load()).toEqual({ ok: true, value: [] });
    expect((await e.purchase("paid.pack.x")).ok).toBe(false);
    expect(e.cached()).toEqual([]);
    const c = new MemoryEntitlementCache();
    await c.write([{ productId: "p", source: "store", state: "owned", txIdHash: "ab", at: 1 }]);
    expect((await c.read()).ok && (await c.read())).toMatchObject({ ok: true, value: [{ productId: "p" }] });
    await c.clear();
    expect(await c.read()).toEqual({ ok: true, value: [] });
  });
});

describe("RemoteContentService (BundledContent)", () => {
  it("CNT-C01/C02: manifest eşzamanlı; hash tutmayan paket kullanılmaz; güncelleme yok", async () => {
    const ok = new BundledContentService({ manifest: manifest(), readPack: async () => PACK, flags: { "world.tab": false } });
    expect(ok.capabilities().remote).toBe(false);
    expect(ok.getManifest().packs[0]!.sha256).toMatch(/^[0-9a-f]{64}$/);
    let ready = "";
    ok.onPackReady((n) => (ready = n));
    expect((await ok.ensurePack("core")).ok).toBe(true);
    expect(ready).toBe("core");
    expect(await ok.checkForUpdates()).toEqual({ ok: true, value: { available: false } });
    expect(ok.flags()).toEqual({ "world.tab": false });
    const bad = new BundledContentService({ manifest: manifest(), readPack: async () => new Uint8Array([1, 2, 3]) });
    expect(await bad.ensurePack("core")).toEqual({ ok: false, error: { code: "invalid", retryable: false, detail: "hash" } });
    expect((await bad.ensurePack("yok")).ok).toBe(false);
  });

  it("derleyici manifesti ile paket baytlarının özeti aynı algoritma (1.5'te CDN aynı manifesti okur)", () => {
    const res = buildContent(join(here, "..", "..", "content", "defs"), "1.0.0");
    if (!res.ok || !res.output) throw new Error("build");
    const body = new TextEncoder().encode(JSON.stringify(res.output.packs["core"]));
    expect(toHex(sha256(body))).toBe(res.output.manifest.packs.find((p) => p.name === "core")!.sha256);
  }, 120_000);
});

describe("Analytics (LocalRingAnalytics)", () => {
  it("yalnızca katalog biçimli olaylar; serbest metin düşer; halka 5.000 olayda döner; parçalar diag/'a yazılır", async () => {
    const storage = new MemoryStorage();
    const a = new LocalRingAnalytics(storage);
    expect(a.capabilities()).toEqual({ local: true, upload: false, eventStream: false });
    a.setContext({ v: 1, plat: "web", as: 3 });
    a.track("build_object_place", { ok: true, n: 3, cls: "deco" });
    a.track("BadName", {});
    a.track("build_object_place", { text: "Merhaba dünya serbest metin" });
    a.track("build_object_place", { ratio: 0.5 });
    const sum = await a.localSummary();
    expect(sum.ok && sum.value).toEqual({ total: 1, dropped: 3, byName: { build_object_place: 1 } });
    for (let i = 0; i < RING.parts * RING.perPart + 250; i++) a.track("save_write_ok", { seq: i });
    const all = await a.readLocal();
    expect(all.ok && all.value.length).toBe(RING.parts * RING.perPart);
    await a.flush();
    expect(storage.paths().filter((p) => p.startsWith("diag/analytics/")).length).toBe(RING.parts);
    const b = new LocalRingAnalytics(storage);
    await b.restore();
    const restored = await b.readLocal({ names: ["save_write_ok"], limit: 3 });
    expect(restored.ok && restored.value.map((e) => e.f["seq"])).toEqual([RING.parts * RING.perPart + 247, RING.parts * RING.perPart + 248, RING.parts * RING.perPart + 249]);
    expect((await b.exportLocal("")).ok).toBe(false);
    expect((await b.exportLocal("gate-token")).ok).toBe(true);
    await b.clearLocal();
    expect(storage.paths().filter((p) => p.startsWith("diag/analytics/"))).toEqual([]);
    const n = new NullAnalytics();
    n.track("build_object_place", {});
    expect(await n.readLocal()).toEqual({ ok: true, value: [] });
  });
});

describe("servis kaydı", () => {
  it("createLocalServices: 1.0 bileşimi Local/Null; içe aktarma ad süzgeci moderasyondan", () => {
    const { s } = services();
    expect(s.sync).toBeInstanceOf(NullSyncService);
    expect(s.entitlements).toBeInstanceOf(NullEntitlementService);
    expect(s.analytics).toBeInstanceOf(LocalRingAnalytics);
    expect(s.account.getLocalIdentity().deviceId).toBe(TEST_DEVICE);
  });
});
