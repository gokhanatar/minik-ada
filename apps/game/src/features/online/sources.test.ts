import { describe, expect, it } from "vitest";
import type { ConflictInfo, SaveMeta, Services } from "../../../../../packages/services/src/index";
import { ageGateStore } from "./age-gate";
import { accountSource, ageGateSource, conflictSource, conflictView, consentSource, friendsSource, type OnlineEnv } from "./sources";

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

  function env(calls: string[], over: { gate?: boolean; scan?: () => Promise<string | null>; mode?: "mixed" | "kids"; band?: { band: "under_13" | "13_15" | "16_17" | "adult"; country: string | null }; accountState?: string; consent?: Record<string, unknown> } = {}): OnlineEnv {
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
        onChange: () => () => {},
        resolveRequest: async () => {
          calls.push("resolveRequest");
          return { ok: true, value: undefined };
        },
      },
    } as unknown as Services;
    return {
      services: () => services,
      gate: async () => over.gate ?? true,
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
    };
  }

  it("ebeveyn kapısı geçilmezse onay talebi ve arkadaş kabulü servise gitmez", async () => {
    const calls: string[] = [];
    const e = env(calls, { gate: false });
    expect(await accountSource(e).requestConsent()).toEqual({ ok: false, code: "denied" });
    expect(await friendsSource(e).resolve("r1", "approve")).toEqual({ ok: false, code: "denied" });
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
    expect(calls).toEqual([`scopes:${JSON.stringify(next)}`, "revoke"]);
  });
});
