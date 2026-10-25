import { describe, expect, it } from "vitest";
import type { ConflictInfo, SaveMeta, Services } from "../../../../../packages/services/src/index";
import { ageGateStore } from "./age-gate";
import { accountSource, ageGateSource, backupsSource, conflictSource, conflictView, consentSource, dataRightsSource, friendsSource, guestbookSource, parentFriendsSource, publishSource, reportSource, visitsSource, type OnlineEnv } from "./sources";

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
    // Ek servis taklitleri (ebeveyn alanı): `svc.<servis>.<yöntem>` mevcut taklidin üstüne yazılır.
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
    // Yalnızca bant + kaba ülke (tr-TR -> TR); yaş sayısı yok.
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
    // kids kipi: beyan edilen bant yok sayılır, herkes 13 altı.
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
    // Yetişkin: ebeveyn e-postası gönderilmez.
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

  // ---- Ebeveyn alanı (B3) ----------------------------------------------------------------------------------------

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
    // Kapı geçilmezse hiçbiri gitmez.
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
    // En yeni üstte; cihaz ve tür çözülür.
    expect(v.items.map((i) => [i.id, i.kind, i.device, i.as])).toEqual([["conflict/zz-3", "conflict", "other", 7], ["history/2", "history", "this", 3]]);
    expect(await src.restore("history/2")).toEqual({ ok: true });
    expect(calls).toEqual(["restore:history/2", "applyRestored"]);
    // Taze kapı olmadan (çocuk dokunuşu) geri yükleme yok: ebeveyn alanı belirteci yetmez.
    calls.length = 0;
    expect(await backupsSource(env(calls, { svc, gate: true, gateFresh: false })).restore("history/2")).toEqual({ ok: false, code: "denied" });
    expect(calls).toEqual([]);
    // Bulut kapsamı kapalı: liste yok.
    const off = backupsSource(env(calls, { svc: { account: { ...svc.account, getConsent: async () => ok({ state: "granted", features: { cloudSave: false } }) } } }));
    await off.refresh();
    expect(off.view()).toEqual({ enabled: false, loaded: true, items: [] });
    // Geri yükleme hatasında uygulanmaz.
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
    // Silme: önce ekrandaki sayı; yanlış sayı kapıya bile gitmez.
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
    // Pencere içinde geri al.
    expect(await src.cancelDeletion()).toEqual({ ok: true });
    expect(calls).toContain("cancel:del-1");
    expect(src.view().deletion.state).toBe("none");
    // Vazgeç: sayı kalkar.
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
    // 13 altı: not alanı yok, not gönderilmez.
    const child = reportSource(env(calls, { band: { band: "under_13", country: null }, svc: svc() }), island);
    expect(child.view()).toEqual({ target: "island", allowNote: false, sent: false, blocked: false });
    expect(await child.report("offensive", "serbest yazi")).toEqual({ ok: true });
    expect(child.view().sent).toBe(true);
    expect(calls).toEqual(['report:{"kind":"island","id":"h1:4"}:offensive:-']);
    // Yetişkin: not gider; kids kipinde yetişkin beyanı olsa da not yok.
    calls.length = 0;
    const adult = reportSource(env(calls, { band: { band: "adult", country: null }, svc: svc() }), island);
    expect(adult.view().allowNote).toBe(true);
    await adult.report("bothering", "  rahatsiz  ");
    expect(calls).toEqual(['report:{"kind":"island","id":"h1:4"}:bothering:rahatsiz']);
    expect(reportSource(env(calls, { mode: "kids", band: { band: "adult", country: null }, svc: svc() }), island).view().allowNote).toBe(false);
    // Gelen çıkartma: gönderen profil raporlanır, çıkartma raporlayanın gözünden kalkar.
    calls.length = 0;
    const st = reportSource(env(calls, { band: { band: "under_13", country: null }, svc: svc() }), { kind: "sticker", reactionId: "re1", fromPlayerId: "k1" });
    await st.report("bothering");
    expect(calls).toEqual(['report:{"kind":"profile","id":"k1"}:bothering:-', "dismiss:re1"]);
    // Engelle (ada): engel gider, ziyaret biter; ebeveyn kapısı sorulmaz.
    calls.length = 0;
    const blocker = reportSource(env(calls, { gate: false, svc: svc() }), island);
    expect(await blocker.block()).toEqual({ ok: true });
    expect(blocker.view().blocked).toBe(true);
    expect(calls).toEqual(["block:h1", "leaveVisit"]);
    // Sunucu reddi: gönderildi sayılmaz.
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
  // `env` yardımcısı üstteki describe içinde tanımlı; burada aynı şekli yeniden kurmak yerine ince bir sarmalayıcı kullanırız.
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
    // Ad istense bile 13 altında çıkarılır; sunucu ad sormadı (kapalı küme).
    expect(uploaded).toEqual([{ size: 1, first: 0 }]);
    expect(calls).toContain("gate:share");
    expect(calls.some((c) => c.startsWith("check:"))).toBe(false);
    // Taslak ve bilinmeyen plan yayınlanmaz.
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
    // 13-17: kapalı küme (ad yok), kapı yok.
    const teen = publishSource(build([], { band: { band: "13_15", country: "DE" } }, social));
    expect(teen.view()).toMatchObject({ nameMode: "closed", needsGate: false });
    // kids kipinde yetişkin beyanı olsa da 13 altı kuralları.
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
    expect(src.view().published).toEqual([{ planId: "pl-CCCCCCCC", status: "pending", name: "Mavi Kule", parts: 9, reason: null, thumbRef: "-5", uploading: true }]);
    served = [{ planId: "pl-CCCCCCCC", ownerId: "me", status: "pending", audience: "friends", name: "Mavi Kule", parts: 9, publishedAt: 1 }];
    await src.refresh();
    expect(src.view().published).toEqual([{ planId: "pl-CCCCCCCC", status: "pending", name: "Mavi Kule", parts: 9, reason: null, thumbRef: "-5", uploading: false }]);
    served = [{ planId: "pl-CCCCCCCC", ownerId: "me", status: "approved", audience: "friends", name: "Mavi Kule", parts: 9, publishedAt: 1 }, { planId: "pl-DDDDDDDD", ownerId: "me", status: "rejected", audience: "friends", parts: 0, publishedAt: 2, reason: "name" }, { planId: "pl-EEEEEEEE", ownerId: "me", status: "hidden", audience: "friends", parts: 1, publishedAt: 3 }];
    await src.refresh();
    expect(src.view().published.map((p) => [p.planId, p.status, p.reason])).toEqual([["pl-CCCCCCCC", "approved", null], ["pl-DDDDDDDD", "rejected", "name"], ["pl-EEEEEEEE", "pending", null]]);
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
    src.report("r3"); // gönderen bilinmiyor: rapor paneli açılmaz
    expect(calls).toEqual(["open:report:object"]);
    expect(await src.remove("r1")).toEqual({ ok: true });
    expect(src.view().items.map((i) => i.id)).toEqual(["r2", "r3"]);
    // Çıkartma alma izni kapalıysa defter kapalıdır.
    const off = guestbookSource(baseEnv([], { svc: { social: { ...social, capabilities: () => ({ stickers: false }) } } }));
    expect(off.view().enabled).toBe(false);
  });
});
