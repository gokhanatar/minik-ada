import { sha256, toHex } from "@minik/core";
import { BundledContentService, LocalModerationService, MemoryEntitlementCache, NullAnalytics, type Analytics } from "@minik/services";
import { describe, expect, it } from "vitest";
import { FirebaseAccountService } from "./account";
import { FirstPartyAnalytics } from "./analytics";
import { ConsentCache } from "./consent";
import { FirebaseEntitlementService } from "./entitlement";
import { FirebaseModerationService } from "./moderation";
import { PortError, type AuthPort, type CallableName, type DocData, type Runtime } from "./ports";
import { CdnContentService } from "./remote-content";
import { FirebaseSocialService } from "./social";
import { mapError } from "./errors";
import { LocalSocialService } from "@minik/services";

/** Betiklenebilir çalışma zamanı: çağrı kaydı + hazır yanıtlar. */
function stub(opts: { uid?: string | null; anonymous?: boolean } = {}) {
  const log: { name: CallableName; data: unknown }[] = [];
  const replies = new Map<CallableName, unknown>();
  const docs = new Map<string, DocData>();
  const json = new Map<string, unknown>();
  const bytes = new Map<string, Uint8Array>();
  let uid: string | null = opts.uid === undefined ? "u1" : opts.uid;
  let anonymous = opts.anonymous ?? false;
  const auth: AuthPort = {
    uid: () => uid,
    isAnonymous: () => anonymous,
    ensureGuest: async () => {
      uid ??= "guest";
      anonymous = true;
      return uid;
    },
    linkParent: async () => {
      anonymous = false;
      return { uid: uid ?? "u1", existing: false };
    },
    signOut: async () => {
      uid = null;
    },
    onChange: () => () => {},
  };
  const rt: Runtime = {
    auth,
    calls: {
      call: async (name, data) => {
        log.push({ name, data });
        const r = replies.get(name);
        if (r instanceof Error) throw r;
        if (r === undefined) throw new PortError("unavailable", name);
        return r;
      },
    },
    files: {
      put: async () => {},
      get: async (p) => {
        const b = bytes.get(p);
        if (!b) throw new PortError("object-not-found");
        return b;
      },
    },
    docs: {
      get: async (p) => docs.get(p) ?? null,
      list: async () => [],
      watch: () => () => {},
      watchList: () => () => {},
    },
    fetchBytes: async (u) => {
      const b = bytes.get(u);
      if (!b) throw new PortError("not-found");
      return b;
    },
    fetchJson: async (u) => {
      if (!json.has(u)) throw new PortError("not-found");
      return json.get(u);
    },
    nowMs: () => 0,
  };
  return { rt, log, replies, docs, json, bytes };
}

const granted = (over: Partial<{ cloudSave: boolean; friends: boolean; stickers: boolean; publish: boolean }> = {}) => {
  const c = new ConsentCache();
  c.set({ state: "granted", features: { cloudSave: true, friends: true, stickers: true, publish: true, ...over } });
  return c;
};

describe("hata eşleme", () => {
  it("Firebase kodları servis kodlarına çevrilir; hiçbiri fırlatmaz", () => {
    const code = (c: string) => {
      const r = mapError(new PortError(c));
      return r.ok ? "ok" : r.error.code;
    };
    expect(code("functions/unavailable")).toBe("offline");
    expect(code("functions/deadline-exceeded")).toBe("timeout");
    expect(code("functions/permission-denied")).toBe("denied");
    expect(code("storage/unauthorized")).toBe("denied");
    expect(code("functions/resource-exhausted")).toBe("rate_limited");
    expect(code("functions/not-found")).toBe("not_found");
    expect(code("zzz")).toBe("internal");
    expect(mapError(new Error("x")).ok).toBe(false);
  });
});

describe("FirebaseAccountService", () => {
  const make = (s = stub({ uid: null }), consent = new ConsentCache()) =>
    new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent, parentIdentity: async (provider) => ({ provider, idToken: "t" }) });

  it("onaydan önce çevrim içi kimlik yok: local_only, bağlama consent_required", async () => {
    const s = stub({ uid: null });
    const a = make(s);
    expect(a.getState()).toBe("local_only");
    expect(await a.linkWithParent("google")).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(s.log).toHaveLength(0);
  });

  it("onay talebi misafir kimliği doğurur; ebeveyn bağlama linked yapar; çakışmada rekeyed", async () => {
    const s = stub({ uid: null });
    const consent = new ConsentCache();
    const a = make(s, consent);
    const states: string[] = [];
    a.onChange((x) => states.push(x));
    s.replies.set("consentRequest", { state: "pending_verification" });
    const c = await a.requestConsent({ cloudSave: true, friends: false, stickers: false, publish: false });
    expect(c.ok && c.value.state).toBe("pending");
    // Tel sözleşmesi adları (docs/33 §4): servis `friends` -> `friendsVisit`.
    expect(s.log[0]).toEqual({ name: "consentRequest", data: { playerId: "p1", features: { cloudSave: true, friendsVisit: false, receiveStickers: false, publishPlans: false } } });
    expect(a.getState()).toBe("guest");
    s.replies.set("accountLink", { playerId: "p2", rekeyed: true, hadCloudSave: true });
    const l = await a.linkWithParent("apple");
    expect(l).toEqual({ ok: true, value: { playerId: "p2", rekeyed: true, hadCloudSave: true } });
    expect(a.getState()).toBe("linked");
    expect(a.getLocalIdentity()).toEqual({ playerId: "p2", deviceId: "d1" });
    expect(states).toEqual(["guest", "linked"]);
  });

  it("ebeveyn kimliği alınamazsa (vazgeçildi) denied; sunucu hatası fırlatmaz", async () => {
    const s = stub({ uid: "g", anonymous: true });
    const a = new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent: granted(), parentIdentity: async () => null });
    expect(await a.linkWithParent("google")).toMatchObject({ ok: false, error: { code: "denied" } });
    const b = make(s, granted());
    s.replies.set("accountLink", new PortError("functions/unavailable"));
    expect(await b.linkWithParent("google")).toMatchObject({ ok: false, error: { code: "offline", retryable: true } });
  });

  it("profil silme yerel akışı her durumda tetikler; hesap silme çevrimdışı unavailable", async () => {
    let n = 0;
    const a = new FirebaseAccountService({ runtime: stub({ uid: null }).rt, playerId: "p", deviceId: "d", consent: new ConsentCache(), parentIdentity: async () => null, onDeleteProfile: () => n++ });
    expect(await a.requestDeletion("profile", true)).toMatchObject({ ok: true, value: { local: true } });
    expect(n).toBe(1);
    expect(await a.requestDeletion("account", false)).toMatchObject({ ok: false });
  });

  it("profil etkinleştirme: oturum yoksa sunucuya gitmez; varsa profileActivate + belirteç yenileme; hata fırlatmaz", async () => {
    const off = stub({ uid: null });
    expect(await make(off).activateProfile()).toEqual({ ok: true, value: "skipped" });
    expect(off.log).toHaveLength(0);

    const s = stub({ uid: "u1" });
    let refreshed = 0;
    s.rt.auth.refreshToken = async () => {
      refreshed++;
    };
    s.replies.set("profileActivate", { pid: "p1", ab: "adult" });
    expect(await make(s).activateProfile()).toEqual({ ok: true, value: "active" });
    expect(s.log).toEqual([{ name: "profileActivate", data: { playerId: "p1" } }]);
    expect(refreshed).toBe(1);

    s.replies.set("profileActivate", new PortError("functions/permission-denied", "not_owner"));
    const r = await make(s).activateProfile();
    expect(r.ok).toBe(false);
    expect(refreshed).toBe(1);
  });
});

describe("FirebaseSocialService", () => {
  const local = () => new LocalSocialService({ content: {} as never, contentVersion: "1", samples: [] });
  const make = (s = stub(), consent = granted()) => new FirebaseSocialService({ runtime: s.rt, consent, local: local(), playerId: () => "p1", content: {} as never, contentVersion: "1" });

  it("onaysız arkadaş ve ziyaret çağrıları sunucuya gitmez", async () => {
    const s = stub();
    const soc = make(s, granted({ friends: false }));
    expect(soc.capabilities().friends).toBe(false);
    expect(await soc.createPairingToken()).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(await soc.openSnapshot({ source: "remote", ownerId: "x", snapshotVer: 1 })).toMatchObject({ ok: false });
    expect(await soc.listFriends()).toEqual({ ok: true, value: [] });
    expect(s.log).toHaveLength(0);
  });

  it("QR eşleşmesi: oluştur -> kullan -> doğrula; hata fırlatmaz", async () => {
    const s = stub();
    const soc = make(s);
    const host = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], snapshotVer: 0, thumbPath: null };
    s.replies.set("pairingCreate", { pairingId: "pr1", token: "tok1", expiresAt: 9 });
    s.replies.set("pairingRedeem", { host, mark: [4, 5, 6] });
    s.replies.set("pairingConfirm", { requestId: "r1", fromPlayerId: "p9" });
    const created = await soc.createPairingToken();
    expect(created.ok).toBe(true);
    const payload = created.ok ? created.value.payload : "";
    // QR içeriği oyuncu kimliği/ad taşımaz (docs/29 §4): yalnızca eşleşme belgesi kimliği + belirteç.
    expect(JSON.parse(payload)).toEqual({ v: 1, t: "pair", pid: "pr1", tok: "tok1", exp: 9 });
    expect(await soc.redeemPairingToken(payload)).toEqual({ ok: true, value: { pairingId: "pr1", mark: [4, 5, 6], host: { nick: host.nick, emblem: [1, 2, 3] } } });
    // Belge oluşturan sosyal çağrılar `requestId` taşır (docs/40 §3.10).
    expect(s.log[1]).toEqual({ name: "pairingRedeem", data: { requestId: expect.stringMatching(/^pr-[A-Za-z0-9_-]{8,}$/), pairingId: "pr1", token: "tok1" } });
    expect(await soc.redeemPairingToken("mnk:abc")).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await soc.confirmPairing("pr1", ["4", "5", "6"])).toEqual({ ok: true, value: { id: "r1", fromPlayerId: "p9" } });
    expect(s.log[2]).toEqual({ name: "pairingConfirm", data: { requestId: expect.stringMatching(/^cf-/), pairingId: "pr1", mark: [4, 5, 6] } });
    expect(await soc.confirmPairing("pr1", ["a", "b", "x"])).toMatchObject({ ok: false, error: { code: "invalid" } });
    s.replies.set("pairingConfirm", new PortError("functions/invalid-argument"));
    expect(await soc.confirmPairing("pr1", ["4", "5", "6"])).toMatchObject({ ok: false, error: { code: "invalid" } });
  });

  it("çıkartma yalnızca hazır kümeden (0..7), uzak ada ve onayla", async () => {
    const s = stub();
    const soc = make(s);
    s.replies.set("stickerLeave", { id: "re1" });
    const t = { source: "remote" as const, ownerId: "h", snapshotVer: 2 };
    expect(await soc.leaveSticker({ target: t, sticker: 8 })).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await soc.leaveSticker({ target: t, sticker: -1 })).toMatchObject({ ok: false });
    expect(await soc.leaveSticker({ target: { source: "sample", id: "x" }, sticker: 1 })).toMatchObject({ ok: false });
    expect(await soc.leaveSticker({ target: t, sticker: 3 })).toEqual({ ok: true, value: { id: "re1", sticker: 3, seen: false } });
    expect(await make(s, granted({ stickers: false })).leaveSticker({ target: t, sticker: 3 })).toMatchObject({ ok: false, error: { code: "consent_required" } });
  });

  it("görünürlük: yayın onayı olmadan private dışına çıkılmaz", async () => {
    const s = stub();
    s.replies.set("visibilitySet", {});
    expect(await make(s, granted({ publish: false })).setVisibility("friends")).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(await make(s, granted({ publish: true })).setVisibility("friends")).toEqual({ ok: true, value: undefined });
    expect(await make(s, granted({ publish: false })).setVisibility("private")).toEqual({ ok: true, value: undefined });
  });
});

describe("FirebaseEntitlementService", () => {
  it("cüzdan belgesinden okur, önbelleğe yazar; çevrimdışıyken son bilinen değer", async () => {
    const s = stub();
    const cache = new MemoryEntitlementCache();
    const e = new FirebaseEntitlementService({ runtime: s.rt, playerId: () => "p1", cache });
    s.docs.set("players/p1/private/wallet", { pearls: 12, entitlements: [{ productId: "iap.pack_01", source: "server", state: "owned", txIdHash: "h", at: 5 }, { bad: true }] });
    const r = await e.load();
    expect(r.ok && r.value.map((x) => x.productId)).toEqual(["iap.pack_01"]);
    expect(e.pearls()).toBe(12);
    expect(e.cached()).toHaveLength(1);
    s.docs.clear();
    const off = new FirebaseEntitlementService({ runtime: s.rt, playerId: () => "p1", cache });
    await off.start();
    expect(off.cached()).toHaveLength(1);
  });

  it("mağaza yoksa satın alma unavailable", async () => {
    const e = new FirebaseEntitlementService({ runtime: stub().rt, playerId: () => "p1", cache: new MemoryEntitlementCache() });
    expect(await e.purchase("x")).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });
});

describe("CdnContentService", () => {
  const PACK = new TextEncoder().encode('{"defs":[]}');
  const bundledManifest = { contentVersion: "1.0.0", packs: [{ name: "core", sha256: toHex(sha256(PACK)) }] };
  const make = (s = stub(), flags: Record<string, boolean> = { online: true, "online.friends": false, "shop.club": false }) =>
    new CdnContentService({
      runtime: s.rt,
      bundled: new BundledContentService({ manifest: bundledManifest, readPack: async (n) => (n === "core" ? PACK : null), flags }),
      cdnBase: "https://cdn.test",
      openableFlags: ["online.friends"],
    });

  it("gömülü paket çevrimdışı önce gelir; uzak paket hash'siz kabul edilmez", async () => {
    const s = stub();
    const c = make(s);
    expect((await c.ensurePack("core")).ok).toBe(true);
    s.docs.set("config/content", { contentVersion: "1.1.0" });
    const evPack = new TextEncoder().encode("event-pack");
    const h = toHex(sha256(evPack));
    s.json.set("https://cdn.test/content/1.1.0/manifest.json", { contentVersion: "1.1.0", packs: [{ name: "evt", sha256: h }] });
    s.bytes.set(`https://cdn.test/content/1.1.0/packs/${h}.pack`, evPack);
    expect(await c.checkForUpdates()).toEqual({ ok: true, value: { available: true } });
    const got = await c.ensurePack("evt");
    expect(got.ok && got.value.bytes).toEqual(evPack);
    // Bozuk CDN baytı reddedilir.
    s.bytes.set(`https://cdn.test/content/1.1.0/packs/${h}.pack`, new TextEncoder().encode("tampered"));
    const c2 = make(s);
    await c2.checkForUpdates();
    expect(await c2.ensurePack("evt")).toMatchObject({ ok: false, error: { code: "invalid" } });
  });

  it("uzak bayrak: kapatabilir, yalnızca açılabilir listedekini açar, derlemede olmayanı eklemez, ana şalter hepsini kapatır", async () => {
    const s = stub();
    const c = make(s);
    s.docs.set("config/flags", { "online.friends": true, "shop.club": true, "yeni.bayrak": true, online: true });
    await c.refreshFlags();
    expect(c.flags()["online.friends"]).toBe(true);
    expect(c.flags()["shop.club"]).toBe(false);
    expect("yeni.bayrak" in c.flags()).toBe(false);
    s.docs.set("config/flags", { online: false, "online.friends": true });
    await c.refreshFlags();
    expect(Object.values(c.flags()).every((v) => v === false)).toBe(true);
  });
});

describe("onay akışı (VPC) ve idempotency: istemci", () => {
  const FEATURES = { cloudSave: true, friends: true, stickers: false, publish: false };

  it("requestConsent: kısa adlar tel adlarına eşlenir, ebeveyn e-postası yalnız istekte gider; 13 altında VPC oturumu bekleme olarak döner", async () => {
    const s = stub({ uid: null });
    const consent = new ConsentCache();
    const a = new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent, parentIdentity: async () => null });
    s.replies.set("consentRequest", { state: "pending_verification", session: { id: "vpc_1", expiresAt: 99, url: null } });
    const r = await a.requestConsent(FEATURES, { parentContact: "anne@ornek.com" });
    expect(r).toEqual({ ok: true, value: { state: "pending", features: { cloudSave: false, friends: false, stickers: false, publish: false }, vpc: { sessionId: "vpc_1", expiresAt: 99, url: null } } });
    expect(s.log[0]).toEqual({ name: "consentRequest", data: { playerId: "p1", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false }, parentContact: "anne@ornek.com" } });
    // Bekleyen onayla hiçbir özellik açık değil.
    expect(consent.allows("friends")).toBe(false);
  });

  it("requestConsent: sunucu profili (yaş bandı + takma ad kimlikleri + amblem) önce kurulur ve etkinleştirilir, sonra onay istenir; profil bir kez kurulur", async () => {
    const s = stub({ uid: null });
    const a = new FirebaseAccountService({
      runtime: s.rt,
      playerId: "p1",
      deviceId: "d1",
      consent: new ConsentCache(),
      parentIdentity: async () => null,
      profile: () => ({ ageBand: "13_15", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], country: "DE" }),
    });
    s.replies.set("accountLink", { playerId: "p1", rekeyed: false, hadCloudSave: false });
    s.replies.set("profileActivate", { pid: "p1", ab: "13_15" });
    s.replies.set("consentRequest", { state: "pending_verification", session: { id: "vpc_1", expiresAt: 5, url: null } });
    expect((await a.requestConsent(FEATURES)).ok).toBe(true);
    expect(s.log.map((x) => x.name)).toEqual(["accountLink", "profileActivate", "consentRequest"]);
    // Yalnızca bant (+ kaba ülke) gider: doğum tarihi/yaş alanı yok.
    expect((s.log[0]!.data as { profile: object }).profile).toEqual({ ageBand: "13_15", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], country: "DE" });
    s.log.length = 0;
    await a.requestConsent(FEATURES);
    expect(s.log.map((x) => x.name)).toEqual(["consentRequest"]);
  });

  it("requestConsent: yetişkinde sunucu doğrudan granted döner; onay sunucudan okunur", async () => {
    const s = stub({ uid: null });
    const consent = new ConsentCache();
    const a = new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent, parentIdentity: async () => null });
    s.replies.set("consentRequest", { state: "granted" });
    s.replies.set("consentGet", { state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false }, policyVersion: "1", method: "self_adult", at: 1 });
    expect(await a.requestConsent(FEATURES)).toEqual({ ok: true, value: { state: "granted", features: FEATURES } });
    expect(consent.allows("friends")).toBe(true);
    expect(s.log[0]!.data).not.toHaveProperty("parentContact");
  });

  it("updateConsentScopes: kapsam çağrısı tel adlarıyla gider, önbellek güncellenir; sunucu reddi servis hatası olur", async () => {
    const s = stub();
    const consent = granted();
    const a = new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent, parentIdentity: async () => null });
    s.replies.set("consentScopes", { state: "granted", features: { cloudSave: true, friendsVisit: false, receiveStickers: false, publishPlans: false }, policyVersion: "1", method: "emulator", at: 2 });
    const r = await a.updateConsentScopes({ cloudSave: true, friends: false, stickers: false, publish: false });
    expect(r).toMatchObject({ ok: true, value: { state: "granted", features: { cloudSave: true, friends: false } } });
    expect(s.log[0]).toEqual({ name: "consentScopes", data: { playerId: "p1", features: { cloudSave: true, friendsVisit: false, receiveStickers: false, publishPlans: false } } });
    expect(consent.allows("friends")).toBe(false);
    s.replies.set("consentScopes", new PortError("functions/permission-denied", "scope_not_verified"));
    expect(await a.updateConsentScopes(FEATURES)).toMatchObject({ ok: false, error: { code: "denied", detail: "scope_not_verified" } });
  });

  it("sosyal çağrı geçici hatada AYNI requestId ile bir kez yeniden denenir; kalıcı hatada denenmez", async () => {
    const s = stub();
    const soc = new FirebaseSocialService({ runtime: s.rt, consent: granted(), local: new LocalSocialService({ content: { get: () => undefined, rule: () => undefined } as never, contentVersion: "1", samples: [] }), playerId: () => "p1", content: {} as never, contentVersion: "1" });
    let n = 0;
    s.rt.calls.call = async (name, data) => {
      s.log.push({ name, data });
      if (++n === 1) throw new PortError("functions/unavailable");
      return { pairingId: "pr1", token: "tok1", expiresAt: 9 };
    };
    expect((await soc.createPairingToken()).ok).toBe(true);
    expect(s.log).toHaveLength(2);
    expect((s.log[0]!.data as { requestId: string }).requestId).toBe((s.log[1]!.data as { requestId: string }).requestId);
    // Kalıcı ret (yetki): yeniden denenmez.
    s.log.length = 0;
    s.rt.calls.call = async (name, data) => {
      s.log.push({ name, data });
      throw new PortError("functions/permission-denied", "consent_required");
    };
    expect(await soc.createPairingToken()).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(s.log).toHaveLength(1);
    // Her mantıksal işlem yeni kimlik üretir.
    s.rt.calls.call = async (name, data) => {
      s.log.push({ name, data });
      return { code: "ABCDEFGH", expiresAt: 9 };
    };
    s.log.length = 0;
    await soc.createParentCode();
    await soc.createParentCode();
    expect((s.log[0]!.data as { requestId: string }).requestId).not.toBe((s.log[1]!.data as { requestId: string }).requestId);
  });
});

describe("FirebaseModerationService", () => {
  const make = (s = stub()) => new FirebaseModerationService({ runtime: s.rt, local: new LocalModerationService(), playerId: () => "p1" });

  it("yerel engel sunucuya gitmez; yerel geçen ad sunucu kararına gider", async () => {
    const s = stub();
    const m = make(s);
    expect(await m.checkName("a@b.com", "tr")).toEqual({ ok: true, value: "local_blocked" });
    expect(s.log).toHaveLength(0);
    // Tek tel sözleşmesi: istek `{kind, text, locale}`; yanıt `{status, category}` (sunucuyla ayni sema).
    s.replies.set("moderationCheck", { status: "pending", category: null });
    expect(await m.checkName("Minik", "tr")).toEqual({ ok: true, value: "pending" });
    expect(s.log[0]).toEqual({ name: "moderationCheck", data: { kind: "name", text: "Minik", locale: "tr" } });
    s.replies.set("moderationCheck", { status: "rejected", category: "profanity" });
    expect(await m.checkName("Minik", "tr")).toEqual({ ok: true, value: "rejected" });
    s.replies.set("moderationCheck", { status: "garip", category: null });
    expect(await m.checkName("Minik", "tr")).toMatchObject({ ok: false });
    s.replies.set("moderationCheck", { allowed: true, code: null });
    expect(await m.checkName("Minik", "tr")).toMatchObject({ ok: false });
    expect(await m.checkDrawing("d1")).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expect(await m.status("x")).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });
});

describe("FirstPartyAnalytics", () => {
  const inner: Analytics = new NullAnalytics();
  const make = (s: ReturnType<typeof stub>, o: { allowed: boolean; band: "child" | "adult" }) =>
    new FirstPartyAnalytics({ runtime: s.rt, inner, uploadAllowed: () => o.allowed, band: () => o.band, iid: () => "iid1" });

  it("onay yokken hiçbir şey gönderilmez", async () => {
    const s = stub();
    s.replies.set("analyticsIngest", {});
    const a = make(s, { allowed: false, band: "adult" });
    a.track("home_island_open", { n: 1 });
    await a.flush();
    expect(s.log).toHaveLength(0);
    expect(a.capabilities().upload).toBe(false);
  });

  it("çocuk profili yalnızca toplulaştırılmış sayaç gönderir (olay akışı yok, oturum kimliği yok)", async () => {
    const s = stub();
    s.replies.set("analyticsIngest", {});
    const a = make(s, { allowed: true, band: "child" });
    a.setContext({ sid: "S", ses: 3, cv: "1.0.0" });
    a.track("home_island_open", { n: 1 });
    a.track("home_island_open", { n: 2 });
    await a.flush();
    const sent = s.log[0]!.data as { counters: Record<string, number>; events?: unknown; ctx: Record<string, unknown> };
    expect(sent.counters).toEqual({ home_island_open: 2 });
    expect(sent.events).toBeUndefined();
    expect(sent.ctx).toEqual({ cv: "1.0.0" });
    expect(a.capabilities().eventStream).toBe(false);
  });

  it("yetişkin akışı 200'lük toplularla gider; hatada kuyruk korunur", async () => {
    const s = stub();
    const a = make(s, { allowed: true, band: "adult" });
    for (let i = 0; i < 450; i++) a.track("home_island_open", { n: i });
    await a.flush(); // yanıt yok -> hata, kuyruk korunur
    expect(s.log).toHaveLength(1);
    s.replies.set("analyticsIngest", {});
    s.log.length = 0;
    await a.flush();
    expect(s.log.map((l) => (l.data as { events: unknown[] }).events.length)).toEqual([200, 200, 50]);
  });
});
