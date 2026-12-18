import { describe, expect, it } from "vitest";
import type { ConflictInfo, SaveMeta, Services } from "../../../../../packages/services/src/index";
import { ageGateStore, type KeyValueStore } from "./age-gate";
import { accountSource, ageGateSource, backupsSource, conflictSource, conflictView, consentSource, dataRightsSource, discoverSource, friendsSource, guestbookSource, parentFriendsSource, publishSource, reportSource, showcaseSource, shelvedSet, visitsSource, type OnlineEnv } from "./sources";

/** In-memory device storage (for cross-session cache tests: the same object is passed to a new source). */
export const memoryKv = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
/** Shared mocks for the B5 fields of `OnlineEnv` (save to shelf, theme, photo mode, thumbnail cache). */
const b5 = (calls: string[], over: { store?: KeyValueStore | null; shelve?: OnlineEnv["shelve"] } = {}): Pick<OnlineEnv, "store" | "themeOfWeek" | "shelve" | "beginShowcasePhoto" | "thumbData"> => ({
  store: over.store === undefined ? null : over.store,
  themeOfWeek: (w) => (w > 0 ? `tema${w}` : null),
  shelve: over.shelve ?? ((bytes, from) => (calls.push(`shelve:${bytes.length}:${from ? from.join("-") : "-"}`), { ok: true })),
  beginShowcasePhoto: () => void calls.push("photo-mode"),
  thumbData: async (ref) => `data:image/webp;base64,${ref}`,
});

const meta = (over: Partial<SaveMeta> = {}): SaveMeta => ({
  playerId: "p",
  deviceId: "d",
  seq: 1,
  vv: {},
  checksum: "",
  size: 0,
  saveVersion: 1,
  contentVersion: "1.0.0",
  as: 3,
  playTimeSec: 600,
  objectCount: 40,
  lastChangeAt: 100,
  ...over,
});

const conflict: ConflictInfo = {
  local: { device: "this", meta: meta({ lastChangeAt: 200 }) },
  remote: { device: "other", meta: meta({ as: 5, lastChangeAt: 100 }) },
};

describe("çevrim içi panel kaynakları", () => {
  it("çatışma görünümü yalnızca nesnel göstergeler; daha yeni kart işaretlenir, ön seçim yok", () => {
    const v = conflictView(conflict)!;
    expect(v.local).toMatchObject({ device: "this", as: 3, objectCount: 40, newer: true });
    expect(v.remote).toMatchObject({ device: "other", as: 5, newer: false });
    expect(conflictView(null)).toBeNull();
    expect(Object.keys(v)).toEqual(["local", "remote"]);
  });

  function env(calls: string[], over: { gate?: boolean; gateFresh?: boolean; save?: "shared" | "saved" | "cancelled" | "failed"; svc?: Record<string, Record<string, unknown>>; scan?: () => Promise<string | null>; mode?: "mixed" | "kids"; band?: { band: "under_13" | "13_15" | "16_17" | "adult"; country: string | null }; accountState?: string; consent?: Record<string, unknown>; shelf?: ReturnType<OnlineEnv["planShelf"]>; planFile?: OnlineEnv["planFile"] } = {}): OnlineEnv {
    const gateStore = ageGateStore(null);
    if (over.band) gateStore.write({ v: 1, ...over.band });
    const services = {
      account: {
        getConsent: async () => ({ ok: true, value: over.consent ?? { state: "none", features: {} } }),
        getState: () => over.accountState ?? "guest",
        onChange: () => () => {},
        requestConsent: async (f: unknown, o: unknown) => {
          calls.push(`requestConsent:${JSON.stringify(f)}:${JSON.stringify(o)}`);
          return { ok: true, value: { state: "pending", features: { cloudSave: false, friends: false, stickers: false, publish: false }, vpc: { sessionId: "vpc_1", expiresAt: 777, url: null } } };
        },
        updateConsentScopes: async (f: unknown) => {
          calls.push(`scopes:${JSON.stringify(f)}`);
          return { ok: true, value: { state: "granted", features: f } };
        },
        revokeConsent: async () => {
          calls.push("revoke");
          return { ok: true, value: undefined };
        },
      },
      sync: {
        getState: () => "idle",
        onStateChange: () => () => {},
        getConflict: () => conflict,
        resolveConflict: async (c: string) => {
          calls.push(`resolve:${c}`);
          return { ok: true, value: undefined };
        },
        deferConflict: () => calls.push("defer"),
        previewRemote: async () => ({ ok: true, value: { bytes: new Uint8Array([1]), snapshot: {}, header: null } }),
      },
      social: {
        redeemPairingToken: async (p: string) => {
          calls.push(`redeem:${p}`);
          return { ok: true, value: undefined };
        },
        createPairingToken: async () => ({ ok: true, value: { payload: "mnk:xyz" } }),
        listFriends: async () => ({ ok: true, value: [] }),
        listPendingRequests: async () => ({ ok: true, value: [] }),
        listBlocked: async () => ({ ok: true, value: [] }),
        capabilities: () => ({ friends: true, stickers: false }),
        onChange: () => () => {},
        resolveRequest: async () => {
          calls.push("resolveRequest");
          return { ok: true, value: undefined };
        },
      },
    } as unknown as Services;
    // Extra service mocks (parent area): `svc.<service>.<method>` overrides the existing mock.
    for (const [name, methods] of Object.entries(over.svc ?? {})) Object.assign(((services as unknown as Record<string, Record<string, unknown>>)[name] ??= {}), methods);
    return {
      services: () => services,
      gate: async () => over.gate ?? true,
      gateFresh: async () => over.gateFresh ?? over.gate ?? true,
      applyRestored: async () => void calls.push("applyRestored"),
      saveExport: async (bytes, name) => {
        calls.push(`save:${name}:${bytes.length}`);
        return over.save ?? "saved";
      },
      afterStop: () => void calls.push("afterStop"),
      onRemoteVisit: (ref) => void calls.push(`remote:${ref.ownerId}:${ref.snapshotVer}`),
      leaveVisit: () => void calls.push("leaveVisit"),
      qr: async () => ({ size: 2, modules: [true, false, false, true] }),
      enterVisit: (b) => {
        calls.push(`visit:${b.length}`);
        return true;
      },
      flag: () => true,
      audienceMode: over.mode ?? "mixed",
      ageGate: gateStore,
      locale: () => "tr-TR",
      openPanel: (panel, src) => calls.push(`open:${panel}:${typeof src}`),
      canScan: over.scan !== undefined,
      ...(over.scan ? { scan: over.scan } : {}),
      planShelf: () => over.shelf ?? [],
      planFile: over.planFile ?? ((id, withName) => (id === 1 ? new Uint8Array([withName ? 1 : 0, 9]) : null)),
      ...b5(calls),
    };
  }

  it("ebeveyn kapısı geçilmezse onay talebi ve arkadaş kabulü servise gitmez", async () => {
    const calls: string[] = [];
    const e = env(calls, { gate: false });
    expect(await accountSource(e).requestConsent()).toEqual({ ok: false, code: "denied" });
    expect(await parentFriendsSource(e).resolve("r1", "approve")).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
  });

  it("kapı geçilince onay talebi gider; karekod matrisi görünüme girer", async () => {
    const calls: string[] = [];
    const e = env(calls);
    expect(await accountSource(e).requestConsent()).toEqual({ ok: true });
    expect(calls).toEqual(['requestConsent:{"cloudSave":true,"friends":true,"stickers":true,"publish":false}:undefined']);
    const f = friendsSource(e);
    expect(await f.showQr()).toEqual({ ok: true });
    expect(f.view().qr).toEqual({ size: 2, modules: [true, false, false, true], payload: "mnk:xyz" });
  });

  it("kamera taraması: kapı geçilir, okunan yük kullanılır; iptal ve destek yokluğu güvenli", async () => {
    const calls: string[] = [];
    expect(await friendsSource(env(calls)).scan()).toEqual({ ok: false, code: "unavailable" });
    expect(await friendsSource(env(calls, { scan: async () => "mnk:abc" })).scan()).toEqual({ ok: true });
    expect(calls).toEqual(["redeem:mnk:abc"]);
    expect(await friendsSource(env(calls, { scan: async () => null })).scan()).toEqual({ ok: false, code: "cancelled" });
    expect(await friendsSource(env(calls, { scan: async () => "mnk:x", gate: false })).scan()).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual(["redeem:mnk:abc"]);
  });

  it("çatışma kaynağı: seçim servise, erteleme geri çağrıya; uzak gezme ziyaret modunu açar", async () => {
    const calls: string[] = [];
    let deferred = false;
    const s = conflictSource(env(calls), () => (deferred = true));
    expect(s.view()?.remote.as).toBe(5);
    expect(await s.preview("remote")).toEqual({ ok: true });
    expect(await s.choose("local")).toEqual({ ok: true });
    s.defer();
    expect(calls).toEqual(["visit:1", "resolve:local", "defer"]);
    expect(deferred).toBe(true);
  });

  it("yaş ekranı: yalnızca bant cihaza yazılır (yaş saklanmaz), ardından sıradaki panel açılır; geçersiz yaş reddedilir", async () => {
    const calls: string[] = [];
    const e = env(calls);
    let done = 0;
    const src = ageGateSource(e, () => done++);
    expect(src.view()).toEqual({ min: 4, max: 99, changing: false });
    expect(e.ageGate.read()).toBeNull();
    expect(await src.confirm(2)).toEqual({ ok: false, code: "invalid" });
    expect(await src.confirm(Number.NaN)).toEqual({ ok: false, code: "invalid" });
    expect(e.ageGate.read()).toBeNull();
    expect(await src.confirm(14)).toEqual({ ok: true });
    // Only band + coarse country (tr-TR -> TR); no age number.
    expect(e.ageGate.read()).toEqual({ v: 1, band: "13_15", country: "TR" });
    expect(JSON.stringify(e.ageGate.read())).not.toContain("14");
    await new Promise((r) => setTimeout(r, 5));
    expect(done).toBe(1);
  });

  it("hesap görünümü: bant, kids kipi ve onayı kimin vereceği (13 altı ebeveyn; TR'de 16_17 de ebeveyn; yetişkin kendisi)", () => {
    const view = (over: Parameters<typeof env>[1]) => accountSource(env([], over)).view();
    expect(view({})).toMatchObject({ ageBand: null, kidsMode: false, consentMode: "parent" });
    expect(view({ band: { band: "under_13", country: null } })).toMatchObject({ ageBand: "under_13", consentMode: "parent" });
    expect(view({ band: { band: "16_17", country: "TR" } })).toMatchObject({ ageBand: "16_17", consentMode: "parent" });
    expect(view({ band: { band: "16_17", country: "DE" } })).toMatchObject({ ageBand: "16_17", consentMode: "self" });
    expect(view({ band: { band: "adult", country: "TR" } })).toMatchObject({ ageBand: "adult", consentMode: "self" });
    // kids mode: the declared band is ignored, everyone is under 13.
    expect(view({ mode: "kids", band: { band: "adult", country: "US" } })).toMatchObject({ ageBand: "under_13", kidsMode: true, consentMode: "parent" });
    expect(view({ mode: "kids" })).toMatchObject({ ageBand: "under_13", kidsMode: true });
  });

  it("yaş değiştirme: ebeveyn kapısı arkasında; sunucu profili varsa kilitli; kids kipinde yok", async () => {
    const calls: string[] = [];
    const e = env(calls, { band: { band: "adult", country: null }, accountState: "local_only" });
    expect(await accountSource(env(calls, { gate: false, band: { band: "adult", country: null }, accountState: "local_only" })).changeAge()).toEqual({ ok: false, code: "denied" });
    expect(e.ageGate.read()).not.toBeNull();
    expect(await accountSource(env(calls, { band: { band: "adult", country: null }, accountState: "guest" })).changeAge()).toEqual({ ok: false, code: "band_locked" });
    expect(await accountSource(env(calls, { mode: "kids", accountState: "local_only" })).changeAge()).toEqual({ ok: false, code: "unavailable" });
    expect(calls).toEqual([]);
    expect(await accountSource(e).changeAge()).toEqual({ ok: true });
    expect(e.ageGate.read()).toBeNull();
    expect(calls).toEqual(["open:agegate:object"]);
  });

  it("onay kaynağı: kapı geçilmezse hiçbir şey gitmez; 13 altı e-posta sağlayıcıya iletilir, bekleme süresi görünür", async () => {
    const calls: string[] = [];
    const want = { cloudSave: true, friends: true, stickers: false, publish: false };
    expect(await consentSource(env(calls, { gate: false })).request(want, "anne@ornek.com")).toEqual({ ok: false, code: "denied" });
    expect(await consentSource(env(calls, { gate: false })).setScopes(want)).toEqual({ ok: false, code: "denied" });
    expect(await consentSource(env(calls, { gate: false })).revoke()).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
    const c = consentSource(env(calls, { band: { band: "under_13", country: null } }));
    expect(c.view()).toMatchObject({ mode: "parent", state: "none", band: "under_13" });
    expect(await c.request(want, " anne@ornek.com ")).toEqual({ ok: true });
    expect(calls).toEqual([`requestConsent:${JSON.stringify(want)}:{"parentContact":"anne@ornek.com"}`]);
    expect(c.view()).toMatchObject({ state: "pending", pendingUntil: 777, scopes: { cloudSave: false, friends: false } });
    // Adult: no parent email is sent.
    calls.length = 0;
    await consentSource(env(calls, { band: { band: "adult", country: null } })).request(want);
    expect(calls).toEqual([`requestConsent:${JSON.stringify(want)}:{}`]);
  });

  it("onay kaynağı: verilmiş onayın kapsamları aç/kapa ve geri çekilir", async () => {
    const calls: string[] = [];
    const granted = { state: "granted", features: { cloudSave: true, friends: true, stickers: false, publish: false } };
    const c = consentSource(env(calls, { band: { band: "adult", country: "US" }, consent: granted }));
    await c.refresh();
    expect(c.view()).toMatchObject({ mode: "self", state: "granted", scopes: { cloudSave: true, friends: true, stickers: false } });
    const next = { cloudSave: true, friends: false, stickers: false, publish: false };
    expect(await c.setScopes(next)).toEqual({ ok: true });
    expect(c.view().scopes).toEqual(next);
    expect(await c.revoke()).toEqual({ ok: true });
    expect(c.view()).toMatchObject({ state: "revoked", scopes: { cloudSave: false, friends: false } });
    expect(calls).toEqual([`scopes:${JSON.stringify(next)}`, "revoke", "afterStop"]);
  });

  // ---- Parent area (B3) --------------------------------------------------------------------------------------------

  const card = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] as [number, number, number] };
  const ok = <T,>(value: T) => ({ ok: true as const, value });

  it("ebeveyn arkadaşlık kaynağı: bekleyen istek kartla listelenir; kabul/ret/kaldır/engelle/engel kaldır ebeveyn kapısı arkasında ve sunucuya gider", async () => {
    const calls: string[] = [];
    const svc = {
      social: {
        capabilities: () => ({ friends: true }),
        listPendingRequests: async () => ok([{ id: "r1", fromPlayerId: "p9", other: card, side: "from", mineApproved: false, theirApproved: true, needsParent: true }]),
        listFriends: async () => ok([{ playerId: "f1", addedVia: "qr", status: "active", card }]),
        listBlocked: async () => ok([{ playerId: "b1", at: 1, card: null }]),
        resolveRequest: async (id: string, d: string) => (calls.push(`resolve:${id}:${d}`), ok(undefined)),
        removeFriend: async (id: string) => (calls.push(`remove:${id}`), ok(undefined)),
        blockPlayer: async (id: string) => (calls.push(`block:${id}`), ok(undefined)),
        unblockPlayer: async (id: string) => (calls.push(`unblock:${id}`), ok(undefined)),
      },
    };
    const src = parentFriendsSource(env(calls, { svc }));
    await src.refresh();
    expect(src.view()).toMatchObject({
      enabled: true,
      loaded: true,
      pending: [{ id: "r1", mineApproved: false, theirApproved: true, needsParent: true, card: { adjId: "nick.adj.parlak_01", emblem: [1, 2, 3] } }],
      friends: [{ playerId: "f1" }],
      blocked: [{ playerId: "b1", card: null }],
    });
    expect(await src.resolve("r1", "approve")).toEqual({ ok: true });
    expect(await src.resolve("r1", "decline")).toEqual({ ok: true });
    expect(await src.remove("f1")).toEqual({ ok: true });
    expect(await src.block("f1")).toEqual({ ok: true });
    expect(await src.unblock("b1")).toEqual({ ok: true });
    expect(calls).toEqual(["resolve:r1:approve", "resolve:r1:decline", "remove:f1", "block:f1", "unblock:b1"]);
    // If the gate is not passed, none of them go out.
    calls.length = 0;
    const closed = parentFriendsSource(env(calls, { svc, gate: false }));
    for (const r of [await closed.resolve("r1", "approve"), await closed.remove("f1"), await closed.block("f1"), await closed.unblock("b1")]) expect(r).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
  });

  it("ebeveyn arkadaşlık kaynağı: arkadaşlar kapsamı kapalıyken liste yok ama engelliler yönetilebilir; sunucu reddi koda çevrilir", async () => {
    const calls: string[] = [];
    const src = parentFriendsSource(env(calls, { svc: { social: { capabilities: () => ({ friends: false }), listBlocked: async () => ok([{ playerId: "b1", at: 1, card }]), resolveRequest: async () => ({ ok: false, error: { code: "denied" } }) } } }));
    await src.refresh();
    expect(src.view()).toMatchObject({ enabled: false, pending: [], friends: [], blocked: [{ playerId: "b1" }] });
    expect(await src.resolve("r1", "approve")).toEqual({ ok: false, code: "denied" });
  });

  it("bulut yedekleri: yalnızca bulut kapsamı açıkken listelenir; geri yükleme TAZE kapıdan geçer, uygulanır", async () => {
    const calls: string[] = [];
    const meta2 = (id: string, over: Partial<SaveMeta>) => ({ id, meta: meta(over) });
    const items = [meta2("history/2", { deviceId: "d", lastChangeAt: 50 }), meta2("conflict/zz-3", { deviceId: "baska", lastChangeAt: 90, as: 7 })];
    const svc = {
      account: { getLocalIdentity: () => ({ playerId: "p", deviceId: "d" }), getConsent: async () => ok({ state: "granted", features: { cloudSave: true, friends: false, stickers: false, publish: false } }) },
      sync: { listCloudBackups: async () => ok(items), restoreCloudBackup: async (id: string) => (calls.push(`restore:${id}`), ok(undefined)) },
    };
    const src = backupsSource(env(calls, { svc }));
    await src.refresh();
    const v = src.view();
    expect(v).toMatchObject({ enabled: true, loaded: true });
    // Newest on top; device and kind are resolved.
    expect(v.items.map((i) => [i.id, i.kind, i.device, i.as])).toEqual([["conflict/zz-3", "conflict", "other", 7], ["history/2", "history", "this", 3]]);
    expect(await src.restore("history/2")).toEqual({ ok: true });
    expect(calls).toEqual(["restore:history/2", "applyRestored"]);
    // No restore without a fresh gate (a child's tap): the parent area token is not enough.
    calls.length = 0;
    expect(await backupsSource(env(calls, { svc, gate: true, gateFresh: false })).restore("history/2")).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
    // Cloud scope off: no list.
    const off = backupsSource(env(calls, { svc: { account: { ...svc.account, getConsent: async () => ok({ state: "granted", features: { cloudSave: false } }) } } }));
    await off.refresh();
    expect(off.view()).toEqual({ enabled: false, loaded: true, items: [] });
    // Not applied if the restore fails.
    const failing = backupsSource(env(calls, { svc: { ...svc, sync: { ...svc.sync, restoreCloudBackup: async () => ({ ok: false, error: { code: "invalid" } }) } } }));
    expect(await failing.restore("history/2")).toEqual({ ok: false, code: "invalid" });
    expect(calls).toEqual([]);
  });

  it("veri hakları: özet, dışa aktar (paylaş), çevrim içini durdur, hesabı sil (sayı + taze kapı) ve geri al", async () => {
    const calls: string[] = [];
    const counts = { friends: 2, pendingRequests: 1, blocked: 0, visitsMade: 3, stickersReceived: 4, reportsFiled: 0, plansPublished: 0, backups: 2 };
    let deletion = { state: "none" as "none" | "requested", requestId: null as string | null, executeAfter: null as number | null };
    const svc = {
      account: {
        reviewData: async () => ok({ counts, hasCloudSave: true }),
        getDeletionStatus: async () => ok(deletion),
        exportRemoteData: async () => ok({ fileName: "exp-1.zip", bytes: new Uint8Array([1, 2, 3]) }),
        requestDeletion: async (scope: string, imm: boolean) => {
          calls.push(`delete:${scope}:${imm}`);
          deletion = { state: "requested", requestId: "del-1", executeAfter: 99 };
          return ok({ id: "del-1", scope, local: false, executeAfter: 99 });
        },
        cancelDeletion: async (id: string) => {
          calls.push(`cancel:${id}`);
          deletion = { state: "none", requestId: null, executeAfter: null };
          return ok(undefined);
        },
      },
    };
    const e = env(calls, { band: { band: "under_13", country: null }, consent: { state: "granted", features: { cloudSave: true } }, svc });
    const src = dataRightsSource(e);
    await src.refresh();
    expect(src.view()).toMatchObject({ loaded: true, error: null, counts, hasCloudSave: true, consent: "granted", ageBand: "under_13", deletion: { state: "none" }, confirmCode: null });
    expect(await src.exportData()).toEqual({ ok: true });
    expect(calls).toEqual(["save:exp-1.zip:3"]);
    expect(await src.stopOnline()).toEqual({ ok: true });
    expect(calls).toContain("revoke");
    expect(calls).toContain("afterStop");
    // Deletion: first the on-screen number; a wrong number never even reaches the gate.
    calls.length = 0;
    src.beginDelete();
    const code = src.view().confirmCode!;
    expect(code).toMatch(/^[1-9]\d{3}$/);
    expect(await src.deleteAccount(code === "1234" ? "4321" : "1234")).toEqual({ ok: false, code: "wrong_code" });
    expect(calls).toEqual([]);
    expect(await dataRightsSource(env(calls, { svc, gate: true, gateFresh: false })).deleteAccount(code)).toEqual({ ok: false, code: "wrong_code" });
    const freshDenied = dataRightsSource(env(calls, { svc, gate: true, gateFresh: false }));
    freshDenied.beginDelete();
    expect(await freshDenied.deleteAccount(freshDenied.view().confirmCode!)).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
    expect(await src.deleteAccount(code)).toEqual({ ok: true });
    expect(calls).toEqual(["delete:account:false"]);
    expect(src.view()).toMatchObject({ deletion: { state: "requested", executeAfter: 99 }, confirmCode: null });
    // Undo within the window.
    expect(await src.cancelDeletion()).toEqual({ ok: true });
    expect(calls).toContain("cancel:del-1");
    expect(src.view().deletion.state).toBe("none");
    // Cancel: the number is removed.
    src.beginDelete();
    src.cancelBeginDelete();
    expect(src.view().confirmCode).toBeNull();
  });

  it("veri hakları: dışa aktarma kapı ister; paylaşım iptal/başarısızlığı koda çevrilir; sunucu hatası özeti boşaltır", async () => {
    const calls: string[] = [];
    const svc = { account: { reviewData: async () => ({ ok: false, error: { code: "offline" } }), getDeletionStatus: async () => ok({ state: "none", requestId: null, executeAfter: null }), exportRemoteData: async () => ok({ fileName: "e.zip", bytes: new Uint8Array(1) }) } };
    expect(await dataRightsSource(env(calls, { svc, gate: false })).exportData()).toEqual({ ok: false, code: "denied" });
    expect(await dataRightsSource(env(calls, { svc, save: "cancelled" })).exportData()).toEqual({ ok: false, code: "cancelled" });
    expect(await dataRightsSource(env(calls, { svc, save: "failed" })).exportData()).toEqual({ ok: false, code: "failed" });
    const src = dataRightsSource(env(calls, { svc }));
    expect(await src.refresh()).toEqual({ ok: false, code: "offline" });
    expect(src.view()).toMatchObject({ loaded: true, error: "offline", counts: null });
  });

  it("raporla: hazır kategori; 13 altında not gönderilmez (yetişkinde gider); gelen çıkartma raporlanınca kaldırılır; engelle ziyaretten çıkarır", async () => {
    const calls: string[] = [];
    const svc = (extra: Record<string, unknown> = {}) => ({
      moderation: { report: async (t: unknown, c: string, n?: string) => (calls.push(`report:${JSON.stringify(t)}:${c}:${n ?? "-"}`), ok(undefined)) },
      social: { blockPlayer: async (id: string) => (calls.push(`block:${id}`), ok(undefined)), dismissSticker: async (id: string) => (calls.push(`dismiss:${id}`), ok(undefined)), ...extra },
    });
    const island = { kind: "island", ownerId: "h1", snapshotVer: 4 } as const;
    // Under 13: no note field, no note is sent.
    const child = reportSource(env(calls, { band: { band: "under_13", country: null }, svc: svc() }), island);
    expect(child.view()).toEqual({ target: "island", allowNote: false, sent: false, blocked: false });
    expect(await child.report("offensive", "serbest yazi")).toEqual({ ok: true });
    expect(child.view().sent).toBe(true);
    expect(calls).toEqual(['report:{"kind":"island","id":"h1:4"}:offensive:-']);
    // Adult: the note is sent; in kids mode there is no note even with an adult declaration.
    calls.length = 0;
    const adult = reportSource(env(calls, { band: { band: "adult", country: null }, svc: svc() }), island);
    expect(adult.view().allowNote).toBe(true);
    await adult.report("bothering", "  rahatsiz  ");
    expect(calls).toEqual(['report:{"kind":"island","id":"h1:4"}:bothering:rahatsiz']);
    expect(reportSource(env(calls, { mode: "kids", band: { band: "adult", country: null }, svc: svc() }), island).view().allowNote).toBe(false);
    // Incoming sticker: the sending profile is reported, and the sticker disappears from the reporter's view.
    calls.length = 0;
    const st = reportSource(env(calls, { band: { band: "under_13", country: null }, svc: svc() }), { kind: "sticker", reactionId: "re1", fromPlayerId: "k1" });
    await st.report("bothering");
    expect(calls).toEqual(['report:{"kind":"profile","id":"k1"}:bothering:-', "dismiss:re1"]);
    // Block (island): the block is sent and the visit ends; the parent gate is not asked.
    calls.length = 0;
    const blocker = reportSource(env(calls, { gate: false, svc: svc() }), island);
    expect(await blocker.block()).toEqual({ ok: true });
    expect(blocker.view().blocked).toBe(true);
    expect(calls).toEqual(["block:h1", "leaveVisit"]);
    // Server rejection: not counted as sent.
    const bad = reportSource(env(calls, { svc: { moderation: { report: async () => ({ ok: false, error: { code: "offline" } }) } } }), island);
    expect(await bad.report("offensive")).toEqual({ ok: false, code: "offline" });
    expect(bad.view().sent).toBe(false);
  });

  it("ziyaret kaynağı: uzak ada ziyareti HUD raporla düğmesi için bildirilir; gelen çıkartma raporlanır / kaldırılır", async () => {
    const calls: string[] = [];
    const svc = {
      social: {
        capabilities: () => ({ stickers: true }),
        listFriends: async () => ok([{ playerId: "f1", addedVia: "qr", status: "active" }]),
        listFriendPlans: async () => ok([]),
        getFriendIsland: async () => ok({ ref: { source: "remote", ownerId: "f1", snapshotVer: 6 }, header: { as: 3, objectCount: 12 } }),
        listReceivedStickers: async () => ok({ items: [{ id: "re1", sticker: 2, seen: false, fromPlayerId: "k1" }], cursor: "re1" }),
        openSnapshot: async () => ok({ bytes: new Uint8Array([1, 2]) }),
        recordVisit: async () => ok({}),
        dismissSticker: async (id: string) => (calls.push(`dismiss:${id}`), ok(undefined)),
      },
    };
    const src = visitsSource(env(calls, { svc }));
    await new Promise((r) => setTimeout(r, 5));
    expect(src.view().inbox).toEqual([{ id: "re1", sticker: 2, fromPlayerId: "k1" }]);
    expect(await src.visit("f1")).toEqual({ ok: true });
    expect(calls).toContain("remote:f1:6");
    src.reportSticker("re1");
    expect(calls).toContain("open:report:object");
    src.reportSticker("yok");
    expect(await src.dismissSticker("re1")).toEqual({ ok: true });
    expect(calls).toContain("dismiss:re1");
  });
});

describe("plan yayını ve ziyaretçi defteri kaynakları (B4)", () => {
  const ok = <T,>(value: T) => ({ ok: true as const, value });
  const shelf = [
    { id: 1, name: "Mavi Kule", parts: 9, thumbRef: "-5", draft: false },
    { id: 2, name: null, parts: 3, thumbRef: null, draft: true },
  ];
  type Env = Parameters<typeof publishSource>[0];

  function build(calls: string[], over: Parameters<typeof baseEnv>[1] = {}, social: Record<string, unknown> = {}) {
    return baseEnv(calls, { shelf, ...over, svc: { social: { capabilities: () => ({ publishPlans: true, stickers: true }), listPublishedPlans: async () => ok([]), ...social }, moderation: { checkName: async (t: string) => (calls.push(`check:${t}`), ok("approved")) }, ...(over.svc ?? {}) } });
  }
  // The `env` helper is defined in the describe above; instead of rebuilding the same shape here we use a thin wrapper.
  function baseEnv(calls: string[], over: Record<string, unknown>): Env {
    const store = ageGateStore(null);
    if (over["band"]) store.write({ v: 1, ...(over["band"] as { band: "under_13" | "13_15" | "16_17" | "adult"; country: string | null }) });
    const services = { account: { getConsent: async () => ok({ state: "granted", features: {} }), getState: () => "linked", onChange: () => () => {} }, sync: { getState: () => "idle", onStateChange: () => () => {} }, ...(over["svc"] as object) } as unknown as Services;
    return {
      services: () => services,
      gate: async (scope) => (calls.push(`gate:${scope}`), (over["gate"] as boolean | undefined) ?? true),
      gateFresh: async () => true,
      applyRestored: async () => {},
      saveExport: async () => "saved",
      afterStop: () => {},
      onRemoteVisit: () => {},
      leaveVisit: () => {},
      qr: async () => ({ size: 0, modules: [] }),
      enterVisit: () => true,
      flag: () => true,
      audienceMode: (over["mode"] as "mixed" | "kids" | undefined) ?? "mixed",
      ageGate: store,
      locale: () => "tr-TR",
      openPanel: (panel, src) => calls.push(`open:${panel}:${typeof src}`),
      canScan: false,
      planShelf: () => (over["shelf"] as ReturnType<Env["planShelf"]>) ?? [],
      planFile: (id, withName) => (id === 1 ? new Uint8Array([withName ? 1 : 0]) : null),
      ...b5(calls, { store: (over["store"] as KeyValueStore | null | undefined) ?? null, ...(over["shelveFn"] ? { shelve: over["shelveFn"] as OnlineEnv["shelve"] } : {}) }),
    };
  }

  it("13 altı: yayın izni ve ebeveyn kapısı şart; ad hiç sorulmaz/gitmez (yalnız amblem); kapı geçilmezse yükleme olmaz", async () => {
    const calls: string[] = [];
    const uploaded: Array<{ size: number; first: number }> = [];
    const social = { publishPlan: async ({ file }: { file: Uint8Array }) => (uploaded.push({ size: file.length, first: file[0]! }), ok({ planId: "pl-AAAAAAAA" })) };
    const noGate = publishSource(build(calls, { band: { band: "under_13", country: null }, gate: false }, social));
    expect(noGate.view()).toMatchObject({ enabled: true, nameMode: "closed", needsGate: true });
    expect(await noGate.publish(1, { withName: true })).toEqual({ ok: false, code: "denied" });
    expect(uploaded).toEqual([]);
    const src = publishSource(build(calls, { band: { band: "under_13", country: null } }, social));
    expect(await src.publish(1, { withName: true })).toEqual({ ok: true });
    // Even if a name is requested, it is stripped for under-13s; the server did not ask for a name (closed set).
    expect(uploaded).toEqual([{ size: 1, first: 0 }]);
    expect(calls).toContain("gate:share");
    expect(calls.some((c) => c.startsWith("check:"))).toBe(false);
    // Drafts and unknown blueprints are not published.
    expect(await src.publish(2, { withName: false })).toEqual({ ok: false, code: "invalid" });
    expect(await src.publish(99, { withName: false })).toEqual({ ok: false, code: "invalid" });
  });

  it("izin yoksa (kapasite kapalı) yükleme yok; izin paneli yalnızca ebeveyn kapısıyla açılır", async () => {
    const calls: string[] = [];
    const src = publishSource(build(calls, { band: { band: "adult", country: null } }, { capabilities: () => ({ publishPlans: false, stickers: false }), publishPlan: async () => (calls.push("UPLOAD"), ok({ planId: "x" })) }));
    expect(src.view().enabled).toBe(false);
    expect(await src.publish(1, { withName: false })).toEqual({ ok: false, code: "consent_required" });
    expect(calls).not.toContain("UPLOAD");
    expect(await src.openConsent()).toEqual({ ok: true });
    expect(calls).toEqual(["gate:settings", "open:consent:object"]);
    const closed = publishSource(build([], { band: { band: "adult", country: null }, gate: false }, { capabilities: () => ({ publishPlans: false }) }));
    expect(await closed.openConsent()).toEqual({ ok: false, code: "denied" });
  });

  it("yetişkin: serbest ad önce sunucu süzgecine sorulur; reddedilen ad yüklenmez; ad istenmezse adsız gider; kapı sorulmaz", async () => {
    const calls: string[] = [];
    const sent: number[] = [];
    const social = { publishPlan: async ({ file }: { file: Uint8Array }) => (sent.push(file[0]!), ok({ planId: "pl-BBBBBBBB" })) };
    const adult = { band: "adult" as const, country: null };
    const src = publishSource(build(calls, { band: adult }, social));
    expect(src.view()).toMatchObject({ nameMode: "free", needsGate: false });
    expect(await src.publish(1, { withName: true })).toEqual({ ok: true });
    expect(calls).toEqual(["check:Mavi Kule"]);
    expect(sent).toEqual([1]);
    expect(await src.publish(1, { withName: false })).toEqual({ ok: true });
    expect(sent).toEqual([1, 0]);
    const blocked = publishSource(build([], { band: adult, svc: { moderation: { checkName: async () => ok("rejected") } } }, social));
    expect(await blocked.publish(1, { withName: true })).toEqual({ ok: false, code: "name_blocked" });
    const local = publishSource(build([], { band: adult, svc: { moderation: { checkName: async () => ok("local_blocked") } } }, social));
    expect(await local.publish(1, { withName: true })).toEqual({ ok: false, code: "name_blocked" });
    expect(sent).toEqual([1, 0]);
    // 13-17: closed set (no name), no gate.
    const teen = publishSource(build([], { band: { band: "13_15", country: "DE" } }, social));
    expect(teen.view()).toMatchObject({ nameMode: "closed", needsGate: false });
    // In kids mode, under-13 rules apply even with an adult declaration.
    const kids = publishSource(build([], { mode: "kids", band: adult }, social));
    expect(kids.view()).toMatchObject({ nameMode: "closed", needsGate: true });
  });

  it("durum: yükleme sürerken bekliyor (yerel küçük resimle), sunucu görünce kendi durumu; reddedildi kategorisi; geri çek", async () => {
    const calls: string[] = [];
    let served: unknown[] = [];
    const social = {
      publishPlan: async () => ok({ planId: "pl-CCCCCCCC" }),
      listPublishedPlans: async () => ok(served),
      unpublishPlan: async (id: string) => (calls.push(`unpublish:${id}`), (served = []), ok(undefined)),
    };
    const src = publishSource(build(calls, { band: { band: "adult", country: null } }, social));
    await new Promise((r) => setTimeout(r, 5));
    expect(src.view().published).toEqual([]);
    await src.publish(1, { withName: true });
    expect(src.view().published).toEqual([{ planId: "pl-CCCCCCCC", status: "pending", name: "Mavi Kule", parts: 9, reason: null, thumbRef: "-5", thumbData: "data:image/webp;base64,-5", uploading: true, category: null }]);
    served = [{ planId: "pl-CCCCCCCC", ownerId: "me", status: "pending", audience: "friends", name: "Mavi Kule", parts: 9, publishedAt: 1 }];
    await src.refresh();
    expect(src.view().published).toEqual([{ planId: "pl-CCCCCCCC", status: "pending", name: "Mavi Kule", parts: 9, reason: null, thumbRef: "-5", thumbData: "data:image/webp;base64,-5", uploading: false, category: null }]);
    served = [{ planId: "pl-CCCCCCCC", ownerId: "me", status: "approved", audience: "friends", name: "Mavi Kule", parts: 9, publishedAt: 1 }, { planId: "pl-DDDDDDDD", ownerId: "me", status: "rejected", audience: "friends", parts: 0, publishedAt: 2, reason: "name" }, { planId: "pl-EEEEEEEE", ownerId: "me", status: "hidden", audience: "friends", parts: 1, publishedAt: 3 }];
    await src.refresh();
    expect(src.view().published.map((p) => [p.planId, p.status, p.reason])).toEqual([["pl-CCCCCCCC", "approved", null], ["pl-DDDDDDDD", "rejected", "name"], ["pl-EEEEEEEE", "reviewing", null]]);
    expect(await src.unpublish("pl-CCCCCCCC")).toEqual({ ok: true });
    expect(calls).toContain("unpublish:pl-CCCCCCCC");
    expect(src.view().published).toEqual([]);
  });

  it("defter: gönderen kartı arkadaş listesinden (silüet: kart yok), tarih, en yeni üstte; kaldır; raporla paneli açar", async () => {
    const calls: string[] = [];
    let items = [
      { id: "r1", sticker: 0, seen: false, fromPlayerId: "f1", at: 100 },
      { id: "r2", sticker: 3, seen: false, fromPlayerId: "gone", at: 300 },
      { id: "r3", sticker: 7, seen: false, at: 200 },
    ];
    const card = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] as const, nickText: "Deniz" };
    const social = {
      capabilities: () => ({ stickers: true }),
      listFriends: async () => ok([{ playerId: "f1", addedVia: "qr", status: "active", card }]),
      listReceivedStickers: async () => ok({ items, cursor: null }),
      dismissSticker: async (id: string) => (calls.push(`dismiss:${id}`), (items = items.filter((x) => x.id !== id)), ok(undefined)),
      onChange: () => () => {},
    };
    const src = guestbookSource(baseEnv(calls, { svc: { social } }));
    await new Promise((r) => setTimeout(r, 5));
    const v = src.view();
    expect(v.enabled).toBe(true);
    expect(v.items.map((i) => [i.id, i.at, i.card?.nickText ?? null, i.card === null])).toEqual([["r2", 300, null, true], ["r3", 200, null, true], ["r1", 100, "Deniz", false]]);
    src.report("r1");
    src.report("r3"); // sender unknown: the report panel does not open
    expect(calls).toEqual(["open:report:object"]);
    expect(await src.remove("r1")).toEqual({ ok: true });
    expect(src.view().items.map((i) => i.id)).toEqual(["r2", "r3"]);
    // If sticker receiving permission is off, the notebook is closed.
    const off = guestbookSource(baseEnv([], { svc: { social: { ...social, capabilities: () => ({ stickers: false }) } } }));
    expect(off.view().enabled).toBe(false);
  });
});

describe("B5: haftalık vitrin, Keşfet, rafa al, kalıcı küçük resim", () => {
  const ok = <T,>(value: T) => ({ ok: true as const, value });
  const card = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3] as const };
  type Env = OnlineEnv;

  function mk(calls: string[], o: { social?: Record<string, unknown>; band?: "under_13" | "adult"; store?: KeyValueStore | null; gate?: boolean; shelve?: Env["shelve"]; flags?: Record<string, boolean> } = {}): Env {
    const store = ageGateStore(null);
    store.write({ v: 1, band: o.band ?? "under_13", country: null });
    const social = {
      capabilities: () => ({ friends: true, stickers: true, publishPlans: true, challenge: true, discovery: true }),
      listPublishedPlans: async () => ok([]),
      listShowcase: async () => ok({ week: 0, items: [] }),
      listFriends: async () => ok([]),
      listFriendPlans: async () => ok([]),
      listReceivedStickers: async () => ok({ items: [], cursor: null }),
      getFriendIsland: async () => ok({ ref: { source: "remote", ownerId: "f1", snapshotVer: 1 }, header: null }),
      listDiscover: async () => ok([]),
      fetchPlanFile: async (id: string) => (calls.push(`fetch:${id}`), ok(new Uint8Array([7, 7, 7]))),
      fetchShowcasePhoto: async () => ok(new Uint8Array([0xff, 0xd8])),
      onChange: () => () => {},
      ...(o.social ?? {}),
    };
    const services = { account: { getConsent: async () => ok({ state: "granted", features: {} }), getState: () => "linked", onChange: () => () => {} }, sync: { getState: () => "idle", onStateChange: () => () => {} }, social } as unknown as Services;
    return {
      services: () => services,
      gate: async (scope) => (calls.push(`gate:${scope}`), o.gate ?? true),
      gateFresh: async () => true,
      applyRestored: async () => {},
      saveExport: async () => "saved",
      afterStop: () => {},
      onRemoteVisit: () => {},
      leaveVisit: () => {},
      qr: async () => ({ size: 0, modules: [] }),
      enterVisit: () => true,
      flag: (n) => o.flags?.[n] ?? true,
      audienceMode: "mixed",
      ageGate: store,
      locale: () => "tr-TR",
      openPanel: (panel, src) => calls.push(`open:${panel}:${typeof src}`),
      canScan: false,
      planShelf: () => [],
      planFile: () => null,
      ...b5(calls, { store: o.store ?? null, ...(o.shelve ? { shelve: o.shelve } : {}) }),
    };
  }
  const tick = () => new Promise((r) => setTimeout(r, 5));

  it("yayın: yayınlanan planın küçük resmi OTURUMLAR ARASI kalır (yeni kaynak, aynı depolama); sunucudan düşen kayıt budanır; hidden = inceleniyor", async () => {
    const kv = memoryKv();
    const calls: string[] = [];
    let served: unknown[] = [];
    const social = { publishPlan: async () => ok({ planId: "pl-FFFFFFFF" }), listPublishedPlans: async () => ok(served), unpublishPlan: async () => ok(undefined) };
    const first = publishSource({ ...mk(calls, { social, band: "adult", store: kv }), planShelf: () => [{ id: 1, name: null, parts: 4, thumbRef: "-9", draft: false }], planFile: () => new Uint8Array([1]) });
    await tick();
    await first.publish(1, { withName: false, category: "home" });
    await tick();
    expect(JSON.parse(kv.data.get("minik.online.pubthumbs")!)).toEqual({ "pl-FFFFFFFF": { ref: "-9", data: "data:image/webp;base64,-9" } });
    // Session closed: a new source, the blueprint exists on the server; the thumbnail comes from local storage (no in-memory state).
    served = [{ planId: "pl-FFFFFFFF", ownerId: "me", status: "hidden", audience: "friends", parts: 4, publishedAt: 1, category: "home" }];
    const second = publishSource(mk(calls, { social, band: "adult", store: kv }));
    await tick();
    expect(second.view().published).toEqual([{ planId: "pl-FFFFFFFF", status: "reviewing", name: null, parts: 4, reason: null, thumbRef: "-9", thumbData: "data:image/webp;base64,-9", uploading: false, category: "home" }]);
    // A blueprint entry that dropped off the server is pruned.
    served = [];
    await second.refresh();
    expect(JSON.parse(kv.data.get("minik.online.pubthumbs")!)).toEqual({});
    // With storage disabled (null), nothing throws.
    const noStore = publishSource(mk(calls, { social, band: "adult", store: null }));
    await tick();
    expect(noStore.view().published).toEqual([]);
  });

  it("arkadaş planları: ziyaret panelinde listelenir; rafa al = ebeveyn kapısı + indir + kaynak amblemiyle içe aktar; aynı içerik 'rafta' sayılır; rapor paneli açılır", async () => {
    const kv = memoryKv();
    const calls: string[] = [];
    const plans = [{ planId: "pl-GGGGGGGG", ownerId: "f1", status: "approved", audience: "friends", parts: 5, publishedAt: 1, owner: card, category: "nature" }];
    const social = { listFriendPlans: async () => ok(plans) };
    const src = visitsSource(mk(calls, { social, store: kv }));
    await tick();
    expect(src.view().plans).toEqual([{ planId: "pl-GGGGGGGG", parts: 5, category: "nature", card: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01", emblem: [1, 2, 3] }, name: null, shelved: false }]);
    expect(await src.shelvePlan("pl-GGGGGGGG")).toEqual({ ok: true });
    expect(calls).toEqual(expect.arrayContaining(["gate:import_export", "fetch:pl-GGGGGGGG", "shelve:3:1-2-3"]));
    expect(src.view().plans[0]?.shelved).toBe(true);
    expect(shelvedSet(kv).has("pl-GGGGGGGG")).toBe(true);
    // New session: the on-shelf marker remains.
    expect(visitsSource(mk(calls, { social, store: kv })).view().plans).toEqual([]);
    await tick();
    src.reportPlan("pl-GGGGGGGG");
    expect(calls).toContain("open:report:object");
    expect(await src.shelvePlan("yok")).toEqual({ ok: false, code: "not_found" });
  });

  it("rafa al: kapı geçilmezse indirme/içe aktarma olmaz; yerel doğrulayıcı reddi ve raf doluluğu hata koduyla döner; duplicate yine rafta sayılır", async () => {
    const kv = memoryKv();
    const calls: string[] = [];
    const plans = [{ planId: "pl-GGGGGGGG", ownerId: "f1", status: "approved", audience: "friends", parts: 5, publishedAt: 1, owner: null }];
    const social = { listFriendPlans: async () => ok(plans) };
    const denied = visitsSource(mk(calls, { social, store: kv, gate: false }));
    await tick();
    expect(await denied.shelvePlan("pl-GGGGGGGG")).toEqual({ ok: false, code: "denied" });
    expect(calls.some((c) => c.startsWith("fetch:") || c.startsWith("shelve:"))).toBe(false);
    const full = visitsSource(mk(calls, { social, store: kv, shelve: () => ({ ok: false, code: "slots_full" }) }));
    await tick();
    expect(await full.shelvePlan("pl-GGGGGGGG")).toEqual({ ok: false, code: "slots_full" });
    expect(shelvedSet(kv).has("pl-GGGGGGGG")).toBe(false);
    const dup = visitsSource(mk(calls, { social, store: kv, shelve: () => ({ ok: false, code: "duplicate" }) }));
    await tick();
    expect(await dup.shelvePlan("pl-GGGGGGGG")).toEqual({ ok: false, code: "duplicate" });
    expect(shelvedSet(kv).has("pl-GGGGGGGG")).toBe(true);
    // No source emblem (curated): imported with from null.
    const anon = visitsSource(mk(calls, { social: { listFriendPlans: async () => ok(plans), fetchPlanFile: async () => ok(new Uint8Array([1])) }, store: memoryKv() }));
    await tick();
    await anon.shelvePlan("pl-GGGGGGGG");
    expect(calls).toContain("shelve:1:-");
  });

  const week = 2961;
  const items = (extra: unknown[] = []) => [
    { entryId: "e-mine-1", ownerId: "me", week, kind: "plan", planId: "pl-AAAAAAAA", status: "approved", audience: "friends", parts: 6, publishedAt: 5, mine: true, received: [2, 5] },
    { entryId: "e-mine-2", ownerId: "me", week, kind: "photo", status: "pending", audience: "friends", publishedAt: 4, mine: true, received: [] },
    { entryId: "e-mine-3", ownerId: "me", week, kind: "plan", planId: "pl-BBBBBBBB", status: "hidden", audience: "friends", parts: 2, publishedAt: 3, mine: true, received: [] },
    { entryId: "e-mine-4", ownerId: "me", week, kind: "photo", status: "rejected", audience: "friends", publishedAt: 2, reason: "plan", mine: true, received: [] },
    { entryId: "e-fr-1", ownerId: "f1", week, kind: "plan", planId: "pl-CCCCCCCC", status: "approved", audience: "friends", parts: 8, publishedAt: 6, owner: card, myReaction: 3 },
    ...extra,
  ];

  it("vitrin görünümü: durumlar (hidden = inceleniyor), alınan tepki TÜRLERİ (sayı yok), kart, tema, aday planlar (gönderilenler hariç), hafta sınırı; puan/sıralama alanı yok", async () => {
    const calls: string[] = [];
    const archived = [{ entryId: "e-old-1", ownerId: "f1", week: week - 2, kind: "plan", planId: "pl-DDDDDDDD", status: "approved", audience: "friends", parts: 1, publishedAt: 1, owner: card }];
    const social = {
      listShowcase: async (scope: string) => ok(scope === "week" ? { week, items: items() } : { week, items: archived }),
      listPublishedPlans: async () => ok([{ planId: "pl-AAAAAAAA", status: "approved", parts: 6, ownerId: "me", audience: "friends", publishedAt: 1 }, { planId: "pl-EEEEEEEE", status: "approved", parts: 3, ownerId: "me", audience: "friends", publishedAt: 1 }, { planId: "pl-FFFFFFFF", status: "pending", parts: 3, ownerId: "me", audience: "friends", publishedAt: 1 }]),
    };
    const src = showcaseSource(mk(calls, { social }));
    await tick();
    const v = src.view();
    expect(v).toMatchObject({ enabled: true, canSubmit: true, loaded: true, needsGate: true, stickers: 8, canPublic: false, canSendMore: false });
    expect(v.current.themeKey).toBe(`tema${week}`);
    expect(v.current.entries.map((e) => [e.entryId, e.status, e.mine])).toEqual([["e-mine-1", "approved", true], ["e-mine-2", "pending", true], ["e-mine-3", "reviewing", true], ["e-mine-4", "rejected", true], ["e-fr-1", "approved", false]]);
    expect(v.current.entries[0]).toMatchObject({ received: [2, 5], parts: 6, planId: "pl-AAAAAAAA", card: null });
    expect(v.current.entries[3]).toMatchObject({ reason: "plan" });
    expect(v.current.entries[4]).toMatchObject({ myReaction: 3, card: { adjId: "nick.adj.parlak_01" }, received: [] });
    expect(v.archive).toEqual([{ week: week - 2, themeKey: `tema${week - 2}`, entries: [expect.objectContaining({ entryId: "e-old-1", mine: false })] }]);
    // Candidate: live + not submitted this week (pl-AAAAAAAA submitted, pl-FFFFFFFF pending).
    expect(v.candidates.map((c) => c.planId)).toEqual(["pl-EEEEEEEE"]);
    for (const e of v.current.entries) for (const k of Object.keys(e)) expect(["rank", "score", "votes", "likes", "count", "points"]).not.toContain(k);
    await tick();
    // Photo: null if there is no object URL (environment); does not crash for any state.
    expect(v.current.entries[1]?.photoUrl === null || typeof v.current.entries[1]?.photoUrl === "string").toBe(true);
  });

  it("vitrin eylemleri: 13 altı gönderim ebeveyn kapısı ister; yetişkin istemez; foto modu açılır; tepki/geri çek/rafa al/raporla sunucuya ve panele gider", async () => {
    const calls: string[] = [];
    const social = {
      listShowcase: async (scope: string) => ok(scope === "week" ? { week, items: items() } : { week, items: [] }),
      submitShowcasePlan: async (id: string, a?: string) => (calls.push(`submit:${id}:${a}`), ok({ entryId: "e1", week, status: "approved" })),
      reactShowcase: async (id: string, n: number) => (calls.push(`react:${id}:${n}`), ok(undefined)),
      removeShowcase: async (id: string) => (calls.push(`remove:${id}`), ok(undefined)),
    };
    const kv = memoryKv();
    const child = showcaseSource(mk(calls, { social, store: kv }));
    await tick();
    expect(await child.sendPlan("pl-EEEEEEEE", { audience: "friends" })).toEqual({ ok: true });
    expect(calls.indexOf("gate:share")).toBeGreaterThanOrEqual(0);
    expect(calls).toContain("submit:pl-EEEEEEEE:friends");
    const noGate = showcaseSource(mk([], { social, gate: false }));
    await tick();
    expect(await noGate.sendPlan("pl-EEEEEEEE", { audience: "friends" })).toEqual({ ok: false, code: "denied" });
    // Adult: the gate is not asked.
    const adultCalls: string[] = [];
    const adultSocial = { ...social, submitShowcasePlan: async (id: string, a?: string) => (adultCalls.push(`submit:${id}:${a}`), ok({ entryId: "e1", week, status: "pending" })) };
    const adult = showcaseSource(mk(adultCalls, { social: adultSocial, band: "adult" }));
    await tick();
    expect(await adult.sendPlan("pl-EEEEEEEE", { audience: "public" })).toEqual({ ok: true });
    expect(adultCalls).not.toContain("gate:share");
    expect(adultCalls).toContain("submit:pl-EEEEEEEE:public");
    expect(await child.sendPhoto()).toEqual({ ok: true });
    expect(calls).toContain("photo-mode");
    expect(await child.react("e-fr-1", 4)).toEqual({ ok: true });
    expect(calls).toContain("react:e-fr-1:4");
    expect(await child.remove("e-mine-2")).toEqual({ ok: true });
    expect(calls).toContain("remove:e-mine-2");
    expect(await child.shelve("e-fr-1")).toEqual({ ok: true });
    expect(calls).toContain("shelve:3:1-2-3");
    expect(await child.shelve("e-mine-2")).toEqual({ ok: false, code: "not_found" });
    child.report("e-fr-1");
    expect(calls).toContain("open:report:object");
    // The `public` option is only for adults + flag.
    expect(adult.view().canPublic).toBe(true);
    expect(showcaseSource(mk([], { social, band: "adult", flags: { "online.publicDiscovery": false } })).view().canPublic).toBe(false);
  });

  it("vitrin: yayın izni (publishPlans) yokken gönderim `consent_required`; kapalı görünümde enabled=false", async () => {
    const calls: string[] = [];
    const social = { capabilities: () => ({ friends: false, stickers: false, publishPlans: false, challenge: false, discovery: false }) };
    const src = showcaseSource(mk(calls, { social }));
    await tick();
    expect(src.view()).toMatchObject({ enabled: false, canSubmit: false, stickers: 0 });
    expect(await src.sendPlan("pl-EEEEEEEE", { audience: "friends" })).toEqual({ ok: false, code: "consent_required" });
    expect(await src.sendPhoto()).toEqual({ ok: false, code: "consent_required" });
  });

  it("Keşfet: kategori ile göz atma (arama/serbest metin yok); küratörlü ve arkadaş işareti; rafa al; raporla; izin kapalıysa enabled=false", async () => {
    const calls: string[] = [];
    const all = [
      { planId: "pl-HHHHHHHH", ownerId: "f1", status: "approved", audience: "friends", parts: 4, publishedAt: 2, category: "home", owner: card },
      { planId: "pl-IIIIIIII", ownerId: "x1", status: "approved", audience: "public", parts: 9, publishedAt: 1, category: "lights", curated: true, owner: null },
    ];
    const social = {
      listFriends: async () => ok([{ playerId: "f1", addedVia: "qr", status: "active" }]),
      listDiscover: async (c?: string) => (calls.push(`discover:${c ?? "all"}`), ok(all.filter((p) => !c || p.category === c))),
    };
    const kv = memoryKv();
    const src = discoverSource(mk(calls, { social, store: kv }));
    await tick();
    expect(src.view()).toMatchObject({ enabled: true, loaded: true, category: null });
    expect(src.view().items.map((i) => [i.planId, i.category, i.curated, i.friend, i.card === null])).toEqual([["pl-HHHHHHHH", "home", false, true, false], ["pl-IIIIIIII", "lights", true, false, true]]);
    await src.pick("lights");
    expect(calls).toContain("discover:lights");
    expect(src.view()).toMatchObject({ category: "lights" });
    expect(src.view().items.map((i) => i.planId)).toEqual(["pl-IIIIIIII"]);
    expect(await src.shelve("pl-IIIIIIII")).toEqual({ ok: true });
    expect(calls).toContain("shelve:3:-");
    expect(src.view().items[0]?.shelved).toBe(true);
    src.report("pl-IIIIIIII");
    expect(calls).toContain("open:report:object");
    expect(Object.keys(src)).not.toContain("search");
    const closed = discoverSource(mk(calls, { social: { capabilities: () => ({ discovery: false }) } }));
    await tick();
    expect(closed.view().enabled).toBe(false);
  });

  it("raporla: plan ve vitrin hedefleri doğru tür/kimlikle servise gider; engel sahibe uygulanır", async () => {
    const calls: string[] = [];
    const mod = { report: async (t: { kind: string; id: string }, c: string) => (calls.push(`report:${t.kind}:${t.id}:${c}`), ok(undefined)) };
    const social = { blockPlayer: async (id: string) => (calls.push(`block:${id}`), ok(undefined)) };
    const base = mk(calls, { social });
    const svc = base.services() as unknown as Record<string, unknown>;
    svc["moderation"] = mod;
    const a = reportSource(base, { kind: "plan", planId: "pl-JJJJJJJJ", ownerId: "o1" });
    expect(await a.report("offensive")).toEqual({ ok: true });
    const b = reportSource(base, { kind: "showcase", entryId: "e-9", ownerId: "o2" });
    expect(b.view().target).toBe("showcase");
    expect(await b.report("bothering")).toEqual({ ok: true });
    expect(await b.block()).toEqual({ ok: true });
    expect(calls).toEqual(expect.arrayContaining(["report:creation:pl-JJJJJJJJ:offensive", "report:showcase:e-9:bothering", "block:o2"]));
  });
});
