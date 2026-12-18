import { decodePlanFile, encodePlanFile, exportPlanFile } from "@minik/core";
import type { PlanBody } from "@minik/schema";
import { creationFixture } from "@minik/testkit";
import { beforeAll, describe, expect, it } from "vitest";
import { MS } from "../config";
import { caller, DEVICE_1, makeEnv, PLAYER_A, PLAYER_B, seedPlayer, type TestEnv } from "../testing/fixtures";
import type { AccountDoc, ConsentDoc, IslandMetaDoc, ModerationQueueItem, PlayerDoc, PublishedPlanDoc } from "../types";
import { storagePaths } from "./common";
import { AccountLinkResponse, type AccountLinkRequest } from "@minik/schema";
import { accountLink, consentGrant, consentRevoke, onUserCreate, profileClaims, profileCreate } from "./account";
import { moderationDecide } from "./moderation";
import { planList, planPublish, planUnpublish } from "./plans";
import { makeFriends } from "../testing/fixtures";

const UID = "uid-parent";

describe("hesap ve profil", () => {
  it("onUserCreate hesap belgesi yazar, ikinci cagri ezmez (idempotent)", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID, locale: "tr" });
    const first = await t.db.get<AccountDoc>(`accounts/${UID}`);
    expect(first).toMatchObject({ profiles: [], locale: "tr", deletion: { state: "none" } });
    t.clock.advance(MS.day);
    await onUserCreate(t.env, { uid: UID, locale: "en" });
    expect(await t.db.get<AccountDoc>(`accounts/${UID}`)).toEqual(first);
  });
  it("gecersiz yerel ayar 'tr'ye duser", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID, locale: "../x" });
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))?.locale).toBe("tr");
  });

  const input = (o: Partial<Parameters<typeof profileCreate>[2]> = {}): Parameters<typeof profileCreate>[2] => ({
    requestId: "req00001",
    playerId: PLAYER_A,
    ageBand: "under_13",
    nick: { adjId: "nick.adj.parlak_01", nounId: "" },
    emblem: [1, 2, 3],
    ...o,
  });
  async function nick(t: TestEnv): Promise<{ adjId: string; nounId: string }> {
    const wp = t.env.content.rule<{ adjectives: string[]; nouns: string[] }>("word-picker")!;
    return { adjId: wp.adjectives[0]!, nounId: wp.nouns[0]! };
  }

  it("profil olusturur: kelime secici takma ad, cocuk varsayilanlari, onay 'none', hesaba eklenir", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID });
    const r = await profileCreate(t.env, caller(UID, null), input({ nick: await nick(t) }));
    expect(r).toEqual({ ok: true, value: { playerId: PLAYER_A } });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ ownerUid: UID, ageBand: "under_13", visibility: "private", flags: { adultVerified: false } });
    expect(await t.db.get<ConsentDoc>(`accounts/${UID}/consents/${PLAYER_A}`)).toMatchObject({ state: "none", features: {} });
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))?.profiles).toEqual([PLAYER_A]);
    // Same request again: same result, no second profile.
    expect(await profileCreate(t.env, caller(UID, null), input({ nick: await nick(t) }))).toEqual(r);
    expect((await t.db.get<AccountDoc>(`accounts/${UID}`))?.profiles).toHaveLength(1);
  });
  it("serbest metin takma ad, bozuk yas bandi/amblem/kimlik, App Check yok", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID });
    const n = await nick(t);
    expect(await profileCreate(t.env, caller(UID, null), input({ nick: { adjId: "Kotu Ad", nounId: n.nounId } }))).toMatchObject({ code: "bad_nick" });
    expect(await profileCreate(t.env, caller(UID, null), input({ nick: n, ageBand: "12" }))).toMatchObject({ code: "bad_age_band" });
    expect(await profileCreate(t.env, caller(UID, null), input({ nick: n, emblem: [1, 2] as unknown as [number, number, number] }))).toMatchObject({ code: "bad_emblem" });
    expect(await profileCreate(t.env, caller(UID, null), input({ nick: n, playerId: "not-a-uuid" }))).toMatchObject({ code: "bad_player_id" });
    expect(await profileCreate(t.env, caller(UID, null, { appCheck: false }), input({ nick: n }))).toMatchObject({ code: "app_check_required" });
  });
  it("hesap basina en cok 4 profil; baskasinin kimligi alinamaz", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID });
    await onUserCreate(t.env, { uid: "uid-b" });
    const n = await nick(t);
    const ids = ["5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", "6c2d3bae-1a4e-4b8c-8d22-3f9a7e5b2c81", "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92", "8e4f5dc0-3c60-4dae-8f44-5b1c9a7d4ea3", "9f506ed1-4d71-4ebf-9a55-6c2dab8e5fb4"];
    for (let i = 0; i < 4; i++) expect((await profileCreate(t.env, caller(UID, null), input({ requestId: `reqprof${i}000`, playerId: ids[i]!, nick: n }))).ok).toBe(true);
    expect(await profileCreate(t.env, caller(UID, null), input({ requestId: "reqprof9000", playerId: ids[4]!, nick: n }))).toMatchObject({ code: "profile_limit" });
    expect(await profileCreate(t.env, caller("uid-b", null), input({ requestId: "reqother000", playerId: ids[0]!, nick: n }))).toMatchObject({ code: "player_exists" });
  });
  it("profileClaims yalnizca sahibine pid/ab verir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: "13_15" });
    expect(await profileClaims(t.env, caller(UID, null), PLAYER_A)).toEqual({ ok: true, value: { pid: PLAYER_A, ab: "13_15" } });
    expect(await profileClaims(t.env, caller("baska", null), PLAYER_A)).toMatchObject({ code: "not_owner" });
    expect(await profileClaims(t.env, caller(UID, null), "yok")).toMatchObject({ code: "not_owner" });
  });
  it("onay: grant sonrasi ozellikler acik; adult dogrulama yalnizca adult bandinda; revoke her seyi kapatir", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: "adult", visibility: "public", adultVerified: true });
    await t.db.set(`islands/${PLAYER_A}`, { snapshotVer: 2, storagePath: "x", visibility: "public", status: "approved", contentVersion: "1.0.0", publishedAt: 1 } satisfies IslandMetaDoc);
    expect(await consentGrant(t.env, { uid: UID, playerId: PLAYER_A, features: { cloudSave: true, friendsVisit: true, bogus: true } as never, method: "vpc", policyVersion: "2" })).toEqual({ ok: true, value: undefined });
    const c = await t.db.get<ConsentDoc>(`accounts/${UID}/consents/${PLAYER_A}`);
    expect(c).toMatchObject({ state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false } });
    expect(c?.features).not.toHaveProperty("bogus");
    expect(await consentGrant(t.env, { uid: "baska", playerId: PLAYER_A, features: {}, method: "x", policyVersion: "1" })).toMatchObject({ code: "not_owner" });
    await consentRevoke(t.env, { uid: UID, playerId: PLAYER_A });
    expect(await t.db.get<ConsentDoc>(`accounts/${UID}/consents/${PLAYER_A}`)).toMatchObject({ state: "revoked", features: {} });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ visibility: "private" });
    expect(await t.db.get<IslandMetaDoc>(`islands/${PLAYER_A}`)).toMatchObject({ status: "hidden", visibility: "private" });
  });
  it("adult dogrulama bayragi cocuk bandinda acilmaz", async () => {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: "13_15" });
    await consentGrant(t.env, { uid: UID, playerId: PLAYER_A, features: {}, method: "vpc", policyVersion: "1", adultVerified: true });
    expect((await t.db.get<PlayerDoc>(`players/${PLAYER_A}`))?.flags["adultVerified"]).toBe(false);
  });
});

let planBody: PlanBody;
beforeAll(() => {
  const fx = creationFixture({ copies: 0 });
  const r = fx.store.dispatch({ type: "blueprint.save", payload: { creation: fx.creation } });
  if (!r.ok) throw new Error(r.code);
  const root = fx.store.getRoot();
  const dec = decodePlanFile(exportPlanFile(root, root.blueprints[root.blueprints.length - 1]!.id)!);
  if (!dec.ok) throw new Error(dec.code);
  planBody = dec.body;
}, 120_000);

const planFile = (name: string | null): Uint8Array => encodePlanFile([planBody[0], planBody[1], name, planBody[3], planBody[4], planBody[5], planBody[6], planBody[7], planBody[8], planBody[9]]);

describe("planPublish", () => {
  async function setup(o: { ageBand?: "under_13" | "adult"; days?: number; features?: Array<"publishPlans" | "cloudSave"> } = {}): Promise<TestEnv> {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: o.ageBand ?? "under_13", features: o.features ?? ["publishPlans"], createdDaysAgo: o.days ?? 30, adultVerified: o.ageBand === "adult" });
    return t;
  }
  const put = async (t: TestEnv, id: string, bytes: Uint8Array): Promise<string> => {
    const path = storagePaths.planIncoming(PLAYER_A, id);
    await t.blobs.put(path, bytes, "application/x-minik-plan");
    return path;
  };

  it("arkadas kitlesi (13 alti, adsiz): dogrulanir, otomatik onaylanir, onayli yola tasinir, kutu bosalir", async () => {
    const t = await setup();
    const path = await put(t, "planAAAA1", planFile(null));
    const r = await planPublish(t.env, path, "friends");
    expect(r).toEqual({ ok: true, value: { planId: "planAAAA1", status: "approved" } });
    expect(await t.blobs.get(path)).toBeUndefined();
    expect(await t.blobs.get(storagePaths.plan("planAAAA1"))).toBeDefined();
    expect(await t.db.get<PublishedPlanDoc>("publishedBlueprints/planAAAA1")).toMatchObject({ ownerId: PLAYER_A, status: "approved", audience: "friends", name: {} });
  });
  it("kapali kume: 13 alti ve 13-17 plan ADI yayinlayamaz (name_not_allowed); kids kipinde yetiskin de 13 alti sayilir", async () => {
    const child = await setup();
    expect(await planPublish(child.env, await put(child, "planCCCC1", planFile("Mavi Kule")), "friends")).toMatchObject({ ok: false, code: "name_not_allowed" });
    expect(await child.blobs.get(storagePaths.planIncoming(PLAYER_A, "planCCCC1"))).toBeUndefined();
    expect(await child.db.get<PublishedPlanDoc>("publishedBlueprints/planCCCC1")).toMatchObject({ status: "rejected", reason: "name_not_allowed" });
    const teen = makeEnv();
    await seedPlayer(teen, { uid: UID, pid: PLAYER_A, ageBand: "13_15", features: ["publishPlans"] });
    expect(await planPublish(teen.env, await put(teen, "planCCCC2", planFile("Mavi Kule")), "friends")).toMatchObject({ code: "name_not_allowed" });
    const kids = makeEnv({ audienceMode: "kids" });
    await seedPlayer(kids, { uid: UID, pid: PLAYER_A, ageBand: "adult", features: ["publishPlans"], adultVerified: true });
    expect(await planPublish(kids.env, await put(kids, "planCCCC3", planFile("Mavi Kule")), "friends")).toMatchObject({ code: "name_not_allowed" });
    expect(await planPublish(kids.env, await put(kids, "planCCCC4", planFile("Mavi Kule")), "public")).toMatchObject({ code: "public_not_allowed" });
  });
  it("yetiskinin serbest adi insan incelemesine duser (pending + kuyruk); moderator onaylayinca yayinda, reddedince reddedildi", async () => {
    const t = await setup({ ageBand: "adult" });
    expect(await planPublish(t.env, await put(t, "planDDDD1", planFile("Mavi Kule")), "friends")).toEqual({ ok: true, value: { planId: "planDDDD1", status: "pending" } });
    expect(await t.db.get<PublishedPlanDoc>("publishedBlueprints/planDDDD1")).toMatchObject({ status: "pending", nameStatus: "pending" });
    const q = await t.db.get<ModerationQueueItem>("moderationQueue/plan_planDDDD1");
    expect(q).toMatchObject({ targetType: "plan", reason: "name_pending", state: "open", audience: "friends", ownerAgeBand: "adult", text: "Mavi Kule" });
    const mod = { ...caller("uid-mod", null), moderator: true };
    expect(await moderationDecide(t.env, mod, { queueId: "plan_planDDDD1", decision: "approve" })).toEqual({ ok: true, value: { status: "approved" } });
    expect(await t.db.get<PublishedPlanDoc>("publishedBlueprints/planDDDD1")).toMatchObject({ status: "approved", nameStatus: "approved" });
    expect(await planPublish(t.env, await put(t, "planDDDD2", planFile("Mavi Kule")), "friends")).toMatchObject({ ok: true, value: { status: "pending" } });
    await moderationDecide(t.env, mod, { queueId: "plan_planDDDD2", decision: "reject", rule: "offensive" });
    expect(await t.db.get<PublishedPlanDoc>("publishedBlueprints/planDDDD2")).toMatchObject({ status: "rejected", nameStatus: "rejected" });
  });
  it("adsiz yetiskin plani arkadas kitlesinde otomatik yayinda (kuyruk yok)", async () => {
    const t = await setup({ ageBand: "adult" });
    expect(await planPublish(t.env, await put(t, "planDDDD3", planFile(null)), "friends")).toMatchObject({ ok: true, value: { status: "approved" } });
    expect(await t.db.query("moderationQueue")).toEqual([]);
  });
  it("planId baska profilin planiyla cakisirsa belge ele gecirilmez (plan_id_taken); ayni yukleme tekrar islenirse kota harcanmaz", async () => {
    const t = await setup();
    await seedPlayer(t, { uid: "uid-b", pid: PLAYER_B, features: ["publishPlans"] });
    expect((await planPublish(t.env, await put(t, "planEEEE1", planFile(null)), "friends")).ok).toBe(true);
    const before = await t.db.get<PublishedPlanDoc>("publishedBlueprints/planEEEE1");
    const stolen = `plans-incoming/${PLAYER_B}/planEEEE1.minikplan`;
    await t.blobs.put(stolen, planFile(null), "application/x-minik-plan");
    expect(await planPublish(t.env, stolen, "friends")).toMatchObject({ ok: false, code: "plan_id_taken" });
    expect(await t.db.get<PublishedPlanDoc>("publishedBlueprints/planEEEE1")).toEqual(before);
    expect(await t.blobs.get(stolen)).toBeUndefined();
    // Trigger retry: existing result, the 6th request is not rate limited either.
    for (let i = 0; i < 4; i++) expect((await planPublish(t.env, await put(t, `planEEEF${i}`, planFile(null)), "friends")).ok).toBe(true);
    const again = await put(t, "planEEEE1", planFile(null));
    expect(await planPublish(t.env, again, "friends")).toEqual({ ok: true, value: { planId: "planEEEE1", status: "approved" } });
    expect((await planPublish(t.env, await put(t, "planEEEG1", planFile(null)), "friends")).ok).toBe(false);
  });
  it("emulatorde asgari hesap yasi kapatilabilir (planMinAgeMs); uretimde 7 gun", async () => {
    const young = await setup({ days: 0 });
    young.env.planMinAgeMs = 0;
    expect((await planPublish(young.env, await put(young, "planFFFF1", planFile(null)), "friends")).ok).toBe(true);
  });
  it("cocuk profili herkese acik yayinlayamaz; yetiskin 'public' insan incelemesine duser", async () => {
    const child = await setup();
    expect(await planPublish(child.env, await put(child, "planAAAA2", planFile("Ada")), "public")).toMatchObject({ ok: false, code: "public_not_allowed" });
    expect(await child.db.get<PublishedPlanDoc>("publishedBlueprints/planAAAA2")).toMatchObject({ status: "rejected" });
    const adult = await setup({ ageBand: "adult" });
    const r = await planPublish(adult.env, await put(adult, "planAAAA3", planFile("Ada")), "public");
    expect(r).toEqual({ ok: true, value: { planId: "planAAAA3", status: "pending" } });
    expect((await adult.db.query<ModerationQueueItem>("moderationQueue"))[0]?.data).toMatchObject({ targetType: "plan", reason: "public_submit", ownerAgeBand: "adult" });
  });
  it("onay, hesap yasi (7 gun), hiz siniri (gunde 5)", async () => {
    const noConsent = await setup({ features: [] });
    expect(await planPublish(noConsent.env, await put(noConsent, "planAAAA4", planFile("Ada")), "friends")).toMatchObject({ code: "consent_required" });
    const young = await setup({ days: 2 });
    expect(await planPublish(young.env, await put(young, "planAAAA5", planFile("Ada")), "friends")).toMatchObject({ code: "account_too_new" });
    const t = await setup();
    for (let i = 0; i < 5; i++) expect((await planPublish(t.env, await put(t, `planBBBB${i}`, planFile(null)), "friends")).ok).toBe(true);
    expect(await planPublish(t.env, await put(t, "planBBBB9", planFile(null)), "friends")).toMatchObject({ code: "rate_limited" });
  });
  it("yasakli ad / bozuk dosya / yanlis yol reddedilir ve kutudan silinir", async () => {
    const t = await setup({ ageBand: "adult" });
    t.env.extraLists = { exact: ["yasakli"] };
    const bad = await put(t, "planAAAA6", planFile("yasakli"));
    expect(await planPublish(t.env, bad, "friends")).toMatchObject({ code: "name_blocked" });
    expect(await t.blobs.get(bad)).toBeUndefined();
    const junk = await put(t, "planAAAA7", new Uint8Array([1, 2, 3]));
    expect(await planPublish(t.env, junk, "friends")).toMatchObject({ ok: false });
    expect(await planPublish(t.env, "plans-incoming/x/y.txt", "friends")).toMatchObject({ code: "bad_path" });
  });
  it("silinmis profil yayinlayamaz", async () => {
    const t = await setup();
    await t.db.update(`players/${PLAYER_A}`, { deleted: true });
    expect(await planPublish(t.env, await put(t, "planAAAA8", planFile("Ada")), "friends")).toMatchObject({ code: "no_player" });
  });
  it("baska bir profilin yoluna yazilan plan o profilin onayina tabidir", async () => {
    const t = await setup();
    await seedPlayer(t, { uid: "uid-b", pid: PLAYER_B, features: [] });
    const path = `plans-incoming/${PLAYER_B}/planAAAA9.minikplan`;
    await t.blobs.put(path, planFile("Ada"), "application/x-minik-plan");
    expect(await planPublish(t.env, path, "friends")).toMatchObject({ code: "consent_required" });
  });
});

describe("accountLink (docs/40 s3.2 adim 3)", () => {
  const link = (t: TestEnv, uid: string, o: Partial<AccountLinkRequest> & { requestId: string }) =>
    accountLink(t.env, caller(uid, null), { playerId: PLAYER_A, deviceId: DEVICE_1, ...o });
  async function profile(t: TestEnv): Promise<NonNullable<AccountLinkRequest["profile"]>> {
    const wp = t.env.content.rule<{ adjectives: string[]; nouns: string[] }>("word-picker")!;
    return { ageBand: "under_13", nick: { adjId: wp.adjectives[0]!, nounId: wp.nouns[0]! }, emblem: [1, 2, 3] };
  }

  it("kayit yok -> olusturur (rekeyed:false); ayni uid ikinci cihaz -> ayni profil, hadCloudSave bulut kaydina bagli; yanit ortak semani saglar", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID });
    const first = await link(t, UID, { requestId: "link0001", profile: await profile(t) });
    expect(first).toEqual({ ok: true, value: { playerId: PLAYER_A, rekeyed: false, hadCloudSave: false } });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ ownerUid: UID });
    await t.db.set(`players/${PLAYER_A}/private/save`, { seq: 1 });
    const second = await link(t, UID, { requestId: "link0002" });
    expect(second).toEqual({ ok: true, value: { playerId: PLAYER_A, rekeyed: false, hadCloudSave: true } });
    expect(AccountLinkResponse.parse((second as { value: unknown }).value)).toBeTruthy();
    // Same request again: first result.
    expect(await link(t, UID, { requestId: "link0001", profile: await profile(t) })).toEqual(first);
  });
  it("baska uid'ye ait playerId -> kimlik cakismasi: yeni playerId, rekeyed:true", async () => {
    const t = makeEnv();
    await onUserCreate(t.env, { uid: UID });
    await onUserCreate(t.env, { uid: "uid-b" });
    await link(t, UID, { requestId: "link0003", profile: await profile(t) });
    const r = await link(t, "uid-b", { requestId: "link0004", profile: await profile(t) });
    expect(r).toMatchObject({ ok: true, value: { rekeyed: true, hadCloudSave: false } });
    const pid = (r as { value: { playerId: string } }).value.playerId;
    expect(pid).not.toBe(PLAYER_A);
    expect(pid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await t.db.get<PlayerDoc>(`players/${pid}`)).toMatchObject({ ownerUid: "uid-b" });
    expect(await t.db.get<PlayerDoc>(`players/${PLAYER_A}`)).toMatchObject({ ownerUid: UID });
  });
  it("hesap/profil/bicim hatalari", async () => {
    const t = makeEnv();
    expect(await link(t, UID, { requestId: "link0005", profile: await profile(t) })).toMatchObject({ code: "no_account" });
    await onUserCreate(t.env, { uid: UID });
    expect(await link(t, UID, { requestId: "link0006" })).toMatchObject({ code: "profile_required" });
    expect(await link(t, UID, { requestId: "link0007", playerId: "not-a-uuid" })).toMatchObject({ code: "bad_player_id" });
    expect(await accountLink(t.env, caller(UID, null), { playerId: PLAYER_A, deviceId: DEVICE_1 })).toMatchObject({ code: "bad_request" });
    expect(await accountLink(t.env, caller(UID, null, { appCheck: false }), {})).toMatchObject({ code: "app_check_required" });
  });
});

describe("planList / planUnpublish (B4)", () => {
  async function two(): Promise<{ t: TestEnv; put: (pid: string, id: string, bytes: Uint8Array) => Promise<string> }> {
    const t = makeEnv();
    await seedPlayer(t, { uid: UID, pid: PLAYER_A, ageBand: "adult", features: ["publishPlans", "friendsVisit"], adultVerified: true });
    await seedPlayer(t, { uid: "uid-b", pid: PLAYER_B, ageBand: "under_13", features: ["publishPlans", "friendsVisit"] });
    const put = async (pid: string, id: string, bytes: Uint8Array): Promise<string> => {
      const path = storagePaths.planIncoming(pid, id);
      await t.blobs.put(path, bytes, "application/x-minik-plan");
      return path;
    };
    return { t, put };
  }

  it("mine: her durum + ret KATEGORISI (ham kod degil); baska profilin plani gorunmez; onay gerekmez", async () => {
    const { t, put } = await two();
    await planPublish(t.env, await put(PLAYER_A, "planGGGG1", planFile("Mavi Kule")), "friends");
    await planPublish(t.env, await put(PLAYER_A, "planGGGG2", planFile(null)), "friends");
    await planPublish(t.env, await put(PLAYER_A, "planGGGG3", new Uint8Array([1, 2, 3])), "friends");
    await planPublish(t.env, await put(PLAYER_B, "planGGGG4", planFile(null)), "friends");
    const r = await planList(t.env, caller(UID, PLAYER_A), { scope: "mine" });
    expect(r.ok && r.value.items.map((i) => [i.planId, i.status, i.reason ?? null]).sort()).toEqual([
      ["planGGGG1", "pending", null],
      ["planGGGG2", "approved", null],
      ["planGGGG3", "rejected", "plan"],
    ]);
    expect(r.ok && r.value.items.find((i) => i.planId === "planGGGG1")?.name).toBe("Mavi Kule");
    // even if consent is withdrawn, the owner sees their own blueprints and can withdraw them
    await t.db.set(`accounts/${UID}/consents/${PLAYER_A}`, { state: "revoked", features: {}, policyVersion: "1", method: "test", at: 1 });
    expect((await planList(t.env, caller(UID, PLAYER_A), { scope: "mine" })).ok).toBe(true);
    expect(await planList(t.env, caller(UID, PLAYER_A), { scope: "x" })).toMatchObject({ ok: false, code: "bad_request" });
    expect(await planList(t.env, caller(UID, PLAYER_A, { appCheck: false }), { scope: "mine" })).toMatchObject({ ok: false });
  });

  it("friends: yalniz aktif arkadasin ONAYLI plani; bekleyen/reddedilen/yabanci gorunmez; 13 alti izleyiciye serbest ad gitmez", async () => {
    const { t, put } = await two();
    await planPublish(t.env, await put(PLAYER_A, "planHHHH1", planFile("Mavi Kule")), "friends");
    await moderationDecide(t.env, { ...caller("uid-mod", null), moderator: true }, { queueId: "plan_planHHHH1", decision: "approve" });
    await planPublish(t.env, await put(PLAYER_A, "planHHHH2", planFile("Bekleyen")), "friends");
    await planPublish(t.env, await put(PLAYER_A, "planHHHH3", planFile(null)), "friends");
    // Not a friend: nothing at all.
    const none = await planList(t.env, caller("uid-b", PLAYER_B), { scope: "friends" });
    expect(none).toEqual({ ok: true, value: { items: [] } });
    await makeFriends(t, PLAYER_A, PLAYER_B);
    const asChild = await planList(t.env, caller("uid-b", PLAYER_B), { scope: "friends" });
    expect(asChild.ok && asChild.value.items.map((i) => i.planId).sort()).toEqual(["planHHHH1", "planHHHH3"]);
    expect(asChild.ok && asChild.value.items.every((i) => i.name === undefined && i.owner !== undefined)).toBe(true);
    // No consent -> consent_required.
    await t.db.set(`accounts/uid-b/consents/${PLAYER_B}`, { state: "revoked", features: {}, policyVersion: "1", method: "test", at: 1 });
    expect(await planList(t.env, caller("uid-b", PLAYER_B), { scope: "friends" })).toMatchObject({ ok: false, code: "consent_required" });
  });

  it("friends: yetiskin izleyiciye ad gider; moderator reddettigi plan hic gorunmez", async () => {
    const { t, put } = await two();
    await seedPlayer(t, { uid: "uid-c", pid: "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92", ageBand: "adult", features: ["publishPlans", "friendsVisit"], adultVerified: true });
    const C = "7d3e4cbf-2b5f-4c9d-9e33-4a0b8f6c3d92";
    await makeFriends(t, PLAYER_A, C);
    await planPublish(t.env, await put(PLAYER_A, "planIIII1", planFile("Mavi Kule")), "friends");
    await planPublish(t.env, await put(PLAYER_A, "planIIII2", planFile("Kotu")), "friends");
    const mod = { ...caller("uid-mod", null), moderator: true };
    await moderationDecide(t.env, mod, { queueId: "plan_planIIII1", decision: "approve" });
    await moderationDecide(t.env, mod, { queueId: "plan_planIIII2", decision: "reject", rule: "offensive" });
    const r = await planList(t.env, caller("uid-c", C), { scope: "friends" });
    expect(r.ok && r.value.items.map((i) => [i.planId, i.name])).toEqual([["planIIII1", "Mavi Kule"]]);
  });

  it("planUnpublish: yalniz sahibi; blob, belge ve acik inceleme kaydi silinir; baskasi not_found", async () => {
    const { t, put } = await two();
    await planPublish(t.env, await put(PLAYER_A, "planJJJJ1", planFile("Mavi Kule")), "friends");
    expect(await t.db.get("moderationQueue/plan_planJJJJ1")).toBeDefined();
    expect(await planUnpublish(t.env, caller("uid-b", PLAYER_B), { planId: "planJJJJ1" })).toMatchObject({ ok: false, code: "not_found" });
    expect(await planUnpublish(t.env, caller(UID, PLAYER_A), { planId: "x" })).toMatchObject({ ok: false, code: "bad_request" });
    expect(await planUnpublish(t.env, caller(UID, PLAYER_A), { planId: "planJJJJ1" })).toEqual({ ok: true, value: undefined });
    expect(await t.db.get("publishedBlueprints/planJJJJ1")).toBeUndefined();
    expect(await t.db.get("moderationQueue/plan_planJJJJ1")).toBeUndefined();
    expect(await t.blobs.get(storagePaths.plan("planJJJJ1"))).toBeUndefined();
    expect(await planUnpublish(t.env, caller(UID, PLAYER_A), { planId: "planJJJJ1" })).toMatchObject({ ok: false, code: "not_found" });
  });
});
