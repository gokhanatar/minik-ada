import { describe, expect, it } from "vitest";
import type { ConflictInfo, SaveMeta, Services } from "../../../../../packages/services/src/index";
import { accountSource, conflictSource, conflictView, friendsSource, type OnlineEnv } from "./sources";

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

  function env(calls: string[], over: { gate?: boolean; scan?: () => Promise<string | null> } = {}): OnlineEnv {
    const services = {
      account: {
        getConsent: async () => ({ ok: true, value: { state: "none", features: {} } }),
        requestConsent: async () => {
          calls.push("requestConsent");
          return { ok: true, value: { state: "pending", features: {} } };
        },
        getState: () => "guest",
        onChange: () => () => {},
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
    expect(calls).toEqual(["requestConsent"]);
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
});
