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

/** Scriptable runtime: call log + canned responses. */
function stub(opts: { uid?: string | null; anonymous?: boolean } = {}) {
  const log: { name: CallableName; data: unknown }[] = [];
  const replies = new Map<CallableName, unknown>();
  const docs = new Map<string, DocData>();
  const json = new Map<string, unknown>();
  const bytes = new Map<string, Uint8Array>();
  const puts: { path: string; size: number; meta: unknown }[] = [];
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
      put: async (path, b, meta) => void puts.push({ path, size: b.length, meta }),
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
  return { rt, log, replies, docs, json, bytes, puts };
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
    // Wire contract names (docs/33 §4): service `friends` -> `friendsVisit`.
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
    // The QR content carries no player ID/name (docs/29 §4): only the pairing document ID + a token.
    expect(JSON.parse(payload)).toEqual({ v: 1, t: "pair", pid: "pr1", tok: "tok1", exp: 9 });
    expect(await soc.redeemPairingToken(payload)).toEqual({ ok: true, value: { pairingId: "pr1", mark: [4, 5, 6], host: { nick: host.nick, emblem: [1, 2, 3] } } });
    // Social calls that create documents carry a `requestId` (docs/40 §3.10).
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

describe("FirebaseSocialService: plan yayını (B4)", () => {
  const local = () => new LocalSocialService({ content: {} as never, contentVersion: "1", samples: [] });
  const make = (s = stub(), consent = granted()) => new FirebaseSocialService({ runtime: s.rt, consent, local: local(), playerId: () => "p1", content: {} as never, contentVersion: "1" });
  const card = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], snapshotVer: 0, thumbPath: null };

  it("yayın onayı yoksa yükleme sunucuya/Storage'a gitmez; kapasite `publishPlans` onaya bağlıdır", async () => {
    const s = stub();
    const soc = make(s, granted({ publish: false }));
    expect(soc.capabilities().publishPlans).toBe(false);
    expect(await soc.publishPlan({ file: new Uint8Array(10) })).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(s.puts).toHaveLength(0);
    expect(make(s, granted({ publish: true })).capabilities().publishPlans).toBe(true);
    expect(make(stub({ uid: null }), granted()).capabilities().publishPlans).toBe(false);
    expect(await make(stub({ uid: null })).publishPlan({ file: new Uint8Array(10) })).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });

  it("yükleme: tek yol `plans-incoming/{p}/{planId}.minikplan`, plan türü ve arkadaş kitlesi; boyut 64 KB tavanı; küçük resim gitmez", async () => {
    const s = stub();
    const soc = make(s);
    const r = await soc.publishPlan({ file: new Uint8Array(1234) });
    expect(r.ok).toBe(true);
    const id = r.ok ? r.value.planId : "";
    expect(id).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(s.puts).toEqual([{ path: `plans-incoming/p1/${id}.minikplan`, size: 1234, meta: { contentType: "application/x-minik-plan", customMetadata: { audience: "friends" } } }]);
    expect(s.log).toHaveLength(0);
    expect(await soc.publishPlan({ file: new Uint8Array(64 * 1024 + 1) })).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await soc.publishPlan({ file: new Uint8Array(0) })).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(s.puts).toHaveLength(1);
  });

  it("depolama kural reddi `denied` olur (istisna yok)", async () => {
    const s = stub();
    s.rt.files.put = async () => {
      throw new PortError("storage/unauthorized");
    };
    expect(await make(s).publishPlan({ file: new Uint8Array(10) })).toMatchObject({ ok: false, error: { code: "denied" } });
  });

  it("durum listesi: tel yanıtı ortak şemadan geçer (bekliyor / yayında / reddedildi + ret kategorisi); kendi listesi onaysız da açık", async () => {
    const s = stub();
    s.replies.set("planList", {
      items: [
        { planId: "planAAAA1", ownerId: "p1", status: "pending", audience: "friends", name: "Mavi Kule", parts: 9, publishedAt: 5 },
        { planId: "planAAAA2", ownerId: "p1", status: "approved", audience: "friends", parts: 4, publishedAt: 4 },
        { planId: "planAAAA3", ownerId: "p1", status: "rejected", audience: "friends", parts: 0, publishedAt: 3, reason: "name" },
      ],
    });
    const soc = make(s, granted({ publish: false, friends: false }));
    const r = await soc.listPublishedPlans();
    expect(r.ok && r.value.map((p) => [p.planId, p.status, p.reason ?? null, p.name ?? null])).toEqual([
      ["planAAAA1", "pending", null, "Mavi Kule"],
      ["planAAAA2", "approved", null, null],
      ["planAAAA3", "rejected", "name", null],
    ]);
    expect(s.log).toEqual([{ name: "planList", data: { scope: "mine" } }]);
    // A response that does not match the schema (a leaked raw rejection code) is not silently accepted.
    s.replies.set("planList", { items: [{ planId: "planAAAA1", ownerId: "p1", status: "rejected", audience: "friends", parts: 0, publishedAt: 1, reason: "name_blocked" }] });
    expect(await soc.listPublishedPlans()).toMatchObject({ ok: false, error: { code: "internal" } });
    expect(await make(stub({ uid: null })).listPublishedPlans()).toEqual({ ok: true, value: [] });
  });

  it("arkadaş planları yalnızca arkadaş onayıyla sorulur; kart eşlenir", async () => {
    const s = stub();
    s.replies.set("planList", { items: [{ planId: "planBBBB1", ownerId: "f1", status: "approved", audience: "friends", parts: 3, publishedAt: 2, owner: card }] });
    expect(await make(s, granted({ friends: false })).listFriendPlans()).toEqual({ ok: true, value: [] });
    expect(s.log).toHaveLength(0);
    const r = await make(s).listFriendPlans();
    expect(r.ok && r.value[0]).toMatchObject({ planId: "planBBBB1", ownerId: "f1", owner: { nick: card.nick, emblem: [1, 2, 3] } });
    expect(s.log).toEqual([{ name: "planList", data: { scope: "friends" } }]);
  });

  it("kategori yükleme üst verisinde gider (kapalı küme; yoksa eklenmez); plan durumu kategori ve küratörlük taşır", async () => {
    const s = stub();
    const soc = make(s);
    await soc.publishPlan({ file: new Uint8Array(10), category: "nature" });
    await soc.publishPlan({ file: new Uint8Array(10) });
    expect(s.puts.map((p) => p.meta)).toEqual([
      { contentType: "application/x-minik-plan", customMetadata: { audience: "friends", category: "nature" } },
      { contentType: "application/x-minik-plan", customMetadata: { audience: "friends" } },
    ]);
    s.replies.set("planList", { items: [{ planId: "planAAAA1", ownerId: "p1", status: "hidden", audience: "friends", parts: 2, publishedAt: 1, category: "home", curated: true }] });
    const r = await soc.listPublishedPlans();
    expect(r.ok && r.value[0]).toMatchObject({ status: "hidden", category: "home", curated: true });
  });

  it("rafa al: plan dosyası yayın yolundan indirilir (okuma yetkisi Storage kuralında); kimlik yoksa unavailable; kural reddi denied", async () => {
    const s = stub();
    s.bytes.set("plans/planAAAA1/plan.minikplan", new Uint8Array([4, 5, 6]));
    const soc = make(s);
    expect(await soc.fetchPlanFile("planAAAA1")).toEqual({ ok: true, value: new Uint8Array([4, 5, 6]) });
    expect(await soc.fetchPlanFile("planYOK001")).toMatchObject({ ok: false });
    expect(await make(stub({ uid: null })).fetchPlanFile("planAAAA1")).toMatchObject({ ok: false, error: { code: "unavailable" } });
    s.rt.files.get = async () => {
      throw new PortError("storage/unauthorized");
    };
    expect(await make(s).fetchPlanFile("planAAAA1")).toMatchObject({ ok: false, error: { code: "denied" } });
  });

  const item = { entryId: "e1", ownerId: "f1", week: 7, kind: "plan", planId: "planAAAA1", status: "approved", audience: "friends", parts: 3, publishedAt: 2, owner: card };

  it("vitrin listesi: kapsam tel şemasıyla gider; başkasının öğesi arkadaş onayı ister, kendi öğeleri onaysız da okunur; yanıt katı şemadan geçer", async () => {
    const s = stub();
    s.replies.set("showcaseList", { week: 7, items: [item, { ...item, entryId: "e2", mine: true, received: [1, 4] }] });
    const r = await make(s).listShowcase("week");
    expect(r.ok && r.value.week).toBe(7);
    expect(r.ok && r.value.items.map((i) => [i.entryId, i.mine ?? false, i.received ?? null, i.owner?.emblem ?? null])).toEqual([["e1", false, null, [1, 2, 3]], ["e2", true, [1, 4], [1, 2, 3]]]);
    expect(s.log).toEqual([{ name: "showcaseList", data: { scope: "week" } }]);
    // No consent: others' showcase is empty and the server is not called; "mine" is still queried.
    const s2 = stub();
    s2.replies.set("showcaseList", { week: 7, items: [] });
    expect(await make(s2, granted({ friends: false })).listShowcase("week")).toEqual({ ok: true, value: { week: 0, items: [] } });
    expect(s2.log).toHaveLength(0);
    expect((await make(s2, granted({ friends: false })).listShowcase("mine")).ok).toBe(true);
    expect(s2.log).toEqual([{ name: "showcaseList", data: { scope: "mine" } }]);
    // A response containing a ranking/score field is rejected (no silent mismatch).
    s.replies.set("showcaseList", { week: 7, items: [{ ...item, score: 9 }] });
    expect(await make(s).listShowcase("week")).toMatchObject({ ok: false, error: { code: "internal" } });
    expect(await make(stub({ uid: null })).listShowcase("week")).toEqual({ ok: true, value: { week: 0, items: [] } });
  });

  it("vitrin gönderimi: plan çağrısı requestId ile; yayın izni yoksa consent_required; fotoğraf tek yola, JPEG türüyle, 192 KB tavanıyla gider (küçük resim/ad yok)", async () => {
    const s = stub();
    s.replies.set("showcaseSubmit", { entryId: "e9", week: 7, status: "pending" });
    const soc = make(s);
    expect(await soc.submitShowcasePlan("planAAAA1", "public")).toEqual({ ok: true, value: { entryId: "e9", week: 7, status: "pending" } });
    expect(s.log[0]).toMatchObject({ name: "showcaseSubmit", data: { planId: "planAAAA1", audience: "public" } });
    expect((s.log[0]!.data as { requestId: string }).requestId).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(await make(s, granted({ publish: false })).submitShowcasePlan("planAAAA1")).toMatchObject({ ok: false, error: { code: "consent_required" } });
    const ph = await soc.submitShowcasePhoto({ file: new Uint8Array(2000) });
    expect(ph.ok).toBe(true);
    const id = ph.ok ? ph.value.entryId : "";
    expect(id).toMatch(/^[A-Za-z0-9_-]{8,40}$/);
    expect(s.puts).toEqual([{ path: `showcase-incoming/p1/${id}.jpg`, size: 2000, meta: { contentType: "image/jpeg", customMetadata: { audience: "friends" } } }]);
    expect(await soc.submitShowcasePhoto({ file: new Uint8Array(192 * 1024 + 1) })).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await soc.submitShowcasePhoto({ file: new Uint8Array(0) })).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await make(s, granted({ publish: false })).submitShowcasePhoto({ file: new Uint8Array(10) })).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(await make(stub({ uid: null })).submitShowcasePhoto({ file: new Uint8Array(10) })).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expect(s.puts).toHaveLength(1);
  });

  it("vitrin tepkisi: yalnız hazır çıkartma aralığı; geri çek ve fotoğraf indir; sunucu hataları sınıflanır (arşivde tepki -> conflict)", async () => {
    const s = stub();
    s.replies.set("showcaseReact", {});
    s.replies.set("showcaseRemove", {});
    s.bytes.set("showcase/e1/photo.jpg", new Uint8Array([0xff, 0xd8]));
    const soc = make(s);
    expect(await soc.reactShowcase("e1", 3)).toEqual({ ok: true, value: undefined });
    expect(s.log[0]).toMatchObject({ name: "showcaseReact", data: { entryId: "e1", sticker: 3 } });
    expect(await soc.reactShowcase("e1", 8)).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(await soc.reactShowcase("e1", -1)).toMatchObject({ ok: false, error: { code: "invalid" } });
    s.replies.set("showcaseReact", new PortError("functions/failed-precondition", "archived"));
    expect(await soc.reactShowcase("e1", 1)).toMatchObject({ ok: false, error: { code: "conflict" } });
    expect(await soc.removeShowcase("e1")).toEqual({ ok: true, value: undefined });
    expect(s.log.at(-1)).toEqual({ name: "showcaseRemove", data: { entryId: "e1" } });
    expect(await soc.fetchShowcasePhoto("e1")).toEqual({ ok: true, value: new Uint8Array([0xff, 0xd8]) });
    expect(await make(stub({ uid: null })).removeShowcase("e1")).toMatchObject({ ok: false, error: { code: "unavailable" } });
    expect(await make(stub({ uid: null })).fetchShowcasePhoto("e1")).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });

  it("Keşfet: yalnız kategori (arama alanı yok); izin yokken sunucuya gidilmez; küratörlü/kategori eşlenir; yetkiler capabilities'te", async () => {
    const s = stub();
    s.replies.set("discoverList", { items: [{ planId: "planBBBB1", ownerId: "x1", status: "approved", audience: "public", parts: 5, publishedAt: 3, category: "lights", curated: true, owner: null }] });
    const soc = make(s);
    const r = await soc.listDiscover("lights");
    expect(r.ok && r.value[0]).toMatchObject({ planId: "planBBBB1", category: "lights", curated: true, owner: null });
    expect(s.log[0]).toEqual({ name: "discoverList", data: { category: "lights" } });
    await soc.listDiscover();
    expect(s.log[1]).toEqual({ name: "discoverList", data: {} });
    const none = new ConsentCache();
    expect(await make(stub(), none).listDiscover()).toEqual({ ok: true, value: [] });
    expect(await make(stub({ uid: null })).listDiscover()).toEqual({ ok: true, value: [] });
    expect(soc.capabilities()).toMatchObject({ challenge: true, discovery: true });
    expect(make(s, granted({ friends: false })).capabilities()).toMatchObject({ challenge: false, discovery: true });
    expect(make(s, none).capabilities()).toMatchObject({ challenge: false, discovery: false });
    expect(make(stub({ uid: null }), granted()).capabilities()).toMatchObject({ challenge: false, discovery: false });
    expect(Object.keys(soc)).not.toContain("search");
  });

  it("geri çek: tel isteği şemaya uygun; sunucu hatası sınıflanır", async () => {
    const s = stub();
    s.replies.set("planUnpublish", {});
    expect(await make(s).unpublishPlan("planCCCC1")).toEqual({ ok: true, value: undefined });
    expect(s.log).toEqual([{ name: "planUnpublish", data: { planId: "planCCCC1" } }]);
    s.replies.set("planUnpublish", new PortError("functions/failed-precondition", "not_found"));
    expect(await make(s).unpublishPlan("planCCCC1")).toMatchObject({ ok: false, error: { code: "conflict" } });
  });

  it("gelen kutusu: çıkartma tarihi (`at`) ve gönderen taşınır", async () => {
    const s = stub();
    s.rt.docs.list = async (p) => (p === "players/p1/inbox" ? [{ id: "r1", data: { sticker: 2, state: "new", fromPlayerId: "f1", at: 77 } }] : []);
    const r = await make(s).listReceivedStickers();
    expect(r.ok && r.value.items).toEqual([{ id: "r1", sticker: 2, seen: false, fromPlayerId: "f1", at: 77 }]);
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
    // Corrupt CDN bytes are rejected.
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
    // With consent pending, no feature is enabled.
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
    // Only the band (+ coarse country) is sent: no date of birth/age field.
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
    // Permanent rejection (permission): not retried.
    s.log.length = 0;
    s.rt.calls.call = async (name, data) => {
      s.log.push({ name, data });
      throw new PortError("functions/permission-denied", "consent_required");
    };
    expect(await soc.createPairingToken()).toMatchObject({ ok: false, error: { code: "consent_required" } });
    expect(s.log).toHaveLength(1);
    // Every logical operation generates a new ID.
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
    // Single wire contract: request `{kind, text, locale}`; response `{status, category}` (same schema as the server).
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
    await a.flush(); // no response -> error, the queue is kept
    expect(s.log).toHaveLength(1);
    s.replies.set("analyticsIngest", {});
    s.log.length = 0;
    await a.flush();
    expect(s.log.map((l) => (l.data as { events: unknown[] }).events.length)).toEqual([200, 200, 50]);
  });
});

describe("ebeveyn alanı: sosyal listeler, engel, veri hakları (B3)", () => {
  const local = () => new LocalSocialService({ content: {} as never, contentVersion: "1", samples: [] });
  const social = (s = stub(), consent = granted()) => new FirebaseSocialService({ runtime: s.rt, consent, local: local(), playerId: () => "p1", content: {} as never, contentVersion: "1" });
  const card = { nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [1, 2, 3], snapshotVer: 0, thumbPath: null };

  it("bekleyen istekler sunucudan kartla gelir; ağ yoksa belge sorgusuna düşer (kartsız, yalnız onaylanmamışlar)", async () => {
    const s = stub();
    s.replies.set("friendRequestList", { items: [{ requestId: "r1", via: "qr", side: "from", mineApproved: false, theirApproved: true, needsParent: true, expiresAt: 99, other: { ...card, nickText: "Ayşe" } }] });
    const soc = social(s);
    const r = await soc.listPendingRequests();
    expect(r).toEqual({ ok: true, value: [{ id: "r1", fromPlayerId: "p1", other: { nick: card.nick, emblem: [1, 2, 3], nickText: "Ayşe" }, side: "from", mineApproved: false, theirApproved: true, needsParent: true, expiresAt: 99 }] });
    expect(s.log[0]).toEqual({ name: "friendRequestList", data: {} });
    // If the server response does not match the contract, it falls back to the document path instead of a service error.
    s.replies.set("friendRequestList", { items: [{ requestId: "r1" }] });
    expect(await soc.listPendingRequests()).toEqual({ ok: true, value: [] });
    // Without consent the server is not called.
    const closed = stub();
    expect(await social(closed, granted({ friends: false })).listPendingRequests()).toEqual({ ok: true, value: [] });
    expect(closed.log).toHaveLength(0);
  });

  it("arkadaşlar kartla gelir; sunucu yoksa belge listesine düşer", async () => {
    const s = stub();
    s.replies.set("friendList", { items: [{ friendId: "f1", addedVia: "code", at: 5, card }, { friendId: "f2", addedVia: "qr", at: 6, card: null }] });
    const soc = social(s);
    expect(await soc.listFriends()).toEqual({
      ok: true,
      value: [
        { playerId: "f1", addedVia: "code", status: "active", card: { nick: card.nick, emblem: [1, 2, 3] } },
        { playerId: "f2", addedVia: "qr", status: "active", card: null },
      ],
    });
    s.replies.set("friendList", new PortError("functions/unavailable"));
    expect(await soc.listFriends()).toEqual({ ok: true, value: [] });
  });

  it("engellenenler listelenir, kaldırılır (ebeveyn alanı); çevrimdışıyken boş / unavailable", async () => {
    const s = stub();
    s.replies.set("blockList", { items: [{ playerId: "b1", at: 7, card }] });
    s.replies.set("blockRemove", {});
    const soc = social(s);
    expect(await soc.listBlocked()).toEqual({ ok: true, value: [{ playerId: "b1", at: 7, card: { nick: card.nick, emblem: [1, 2, 3] } }] });
    expect(await soc.unblockPlayer("b1")).toEqual({ ok: true, value: undefined });
    expect(s.log[1]).toEqual({ name: "blockRemove", data: { playerId: "b1" } });
    const off = stub({ uid: null });
    expect(await social(off).listBlocked()).toEqual({ ok: true, value: [] });
    expect(await social(off).unblockPlayer("b1")).toMatchObject({ ok: false, error: { code: "unavailable" } });
    s.replies.set("blockList", { items: [{ playerId: "b1" }] });
    expect(await soc.listBlocked()).toMatchObject({ ok: false, error: { code: "internal" } });
  });

  it("gelen çıkartmalarda gönderen kimliği vardır (raporla / engelle için)", async () => {
    const s = stub();
    s.rt.docs.list = async () => [{ id: "i1", data: { sticker: 2, state: "new", fromPlayerId: "k1" } }, { id: "i2", data: { sticker: 3, state: "new" } }];
    expect(await social(s).listReceivedStickers()).toEqual({ ok: true, value: { items: [{ id: "i1", sticker: 2, seen: false, fromPlayerId: "k1" }, { id: "i2", sticker: 3, seen: false }], cursor: "i2" } });
  });

  it("şikâyet: hazır kategori, profil hedefi, not yalnızca verilirse ve 200 karakterle sınırlı", async () => {
    const s = stub();
    s.replies.set("report", { id: "x1" });
    const m = new FirebaseModerationService({ runtime: s.rt, local: new LocalModerationService(), playerId: () => "p1" });
    expect(await m.report({ kind: "profile", id: "k1" }, "bothering")).toEqual({ ok: true, value: undefined });
    expect(s.log[0]!.data).toMatchObject({ targetType: "profile", targetId: "k1", category: "bothering" });
    expect(s.log[0]!.data).not.toHaveProperty("note");
    await m.report({ kind: "island", id: "h:3" }, "offensive", "n".repeat(300));
    expect(s.log[1]!.data).toMatchObject({ targetType: "island", targetId: "h:3", category: "offensive", note: "n".repeat(200) });
    await m.report({ kind: "island", id: "h:3" }, "garip-kategori");
    expect(s.log[2]!.data).toMatchObject({ category: "other" });
    expect(await new FirebaseModerationService({ runtime: stub({ uid: null }).rt, local: new LocalModerationService(), playerId: () => "p1" }).report({ kind: "profile", id: "k" }, "other")).toMatchObject({ ok: false });
  });

  const account = (s = stub()) => new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent: new ConsentCache(), parentIdentity: async () => null });
  const summary = {
    profile: { ageBand: "under_13", createdAt: 1, visibility: "private", card },
    consent: { state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: false, publishPlans: false }, policyVersion: "1", method: "test", at: 1 },
    counts: { friends: 1, pendingRequests: 0, blocked: 0, visitsMade: 2, stickersReceived: 3, reportsFiled: 0, plansPublished: 0, backups: 2 },
    hasCloudSave: true,
  };

  it("veriyi incele: sunucu özeti tel şemasıyla; bozuk yanıt internal; oturum yoksa unavailable", async () => {
    const s = stub();
    s.replies.set("dataSummary", summary);
    expect(await account(s).reviewData()).toEqual({ ok: true, value: summary });
    expect(s.log[0]).toEqual({ name: "dataSummary", data: {} });
    s.replies.set("dataSummary", { profile: {} });
    expect(await account(s).reviewData()).toMatchObject({ ok: false, error: { code: "internal" } });
    expect(await account(stub({ uid: null })).reviewData()).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });

  it("dışa aktar: requestId ile paket oluşturulur ve indirilir; hız sınırı ve ağ hataları fırlatmaz", async () => {
    const s = stub();
    s.replies.set("exportData", { path: "exports/u1/exp-1.zip", bytes: 4 });
    s.bytes.set("exports/u1/exp-1.zip", new Uint8Array([1, 2, 3, 4]));
    const r = await account(s).exportRemoteData();
    expect(r).toEqual({ ok: true, value: { fileName: "exp-1.zip", bytes: new Uint8Array([1, 2, 3, 4]) } });
    expect(s.log[0]).toEqual({ name: "exportData", data: { requestId: expect.stringMatching(/^exp-[A-Za-z0-9_-]{8,}$/) } });
    s.replies.set("exportData", new PortError("functions/resource-exhausted", "rate_limited"));
    expect(await account(s).exportRemoteData()).toMatchObject({ ok: false, error: { code: "rate_limited" } });
    s.replies.set("exportData", { path: "exports/u1/yok.zip", bytes: 1 });
    expect(await account(s).exportRemoteData()).toMatchObject({ ok: false });
    expect(await account(stub({ uid: null })).exportRemoteData()).toMatchObject({ ok: false, error: { code: "unavailable" } });
  });

  it("hesabı sil: requestId ile istek, pencere (executeAfter) döner; geri alma requestId ile; durum hesap belgesinden", async () => {
    const s = stub();
    s.replies.set("accountDelete", { requestId: "del-1", executeAfter: 2_592_000_000 });
    s.replies.set("deletionCancel", { ok: true });
    const a = account(s);
    const states: string[] = [];
    a.onChange((x) => states.push(x));
    expect(await a.requestDeletion("account", false)).toEqual({ ok: true, value: { id: "del-1", scope: "account", local: false, executeAfter: 2_592_000_000 } });
    expect(s.log[0]).toEqual({ name: "accountDelete", data: { requestId: expect.stringMatching(/^del-[A-Za-z0-9_-]{8,}$/) } });
    expect(a.getState()).toBe("deletion_pending");
    expect(await a.cancelDeletion("del-1")).toEqual({ ok: true, value: undefined });
    expect(s.log[1]).toEqual({ name: "deletionCancel", data: { requestId: "del-1" } });
    expect(a.getState()).not.toBe("deletion_pending");
    // `immediate` cannot shorten the window from the client: it is not in the request body.
    await a.requestDeletion("account", true);
    expect(s.log[2]!.data).not.toHaveProperty("immediate");
    // On reopening, the status is read from the document.
    s.docs.set("accounts/u1", { profiles: ["p1"], deletion: { state: "requested", requestId: "del-1" } });
    s.docs.set("deletionRequests/del-1", { uid: "u1", state: "requested", executeAfter: 55 });
    expect(await a.getDeletionStatus()).toEqual({ ok: true, value: { state: "requested", requestId: "del-1", executeAfter: 55 } });
    s.docs.set("accounts/u1", { profiles: ["p1"], deletion: { state: "none", requestId: null } });
    expect(await a.getDeletionStatus()).toEqual({ ok: true, value: { state: "none", requestId: null, executeAfter: null } });
    expect(await account(stub({ uid: null })).getDeletionStatus()).toEqual({ ok: true, value: { state: "none", requestId: null, executeAfter: null } });
  });

  it("hesap bağlama: hesap belgesi henüz yazılmadıysa (no_account) yeni requestId ile yeniden denenir; başka hata hemen döner", async () => {
    const s = stub({ uid: "u1" });
    const seen: string[] = [];
    let left = 2;
    s.rt.calls.call = async (name, data) => {
      if (name !== "accountLink") throw new PortError("unavailable", name);
      seen.push((data as { requestId: string }).requestId);
      if (left-- > 0) throw new PortError("functions/failed-precondition", "no_account");
      return { playerId: "p1", rekeyed: false, hadCloudSave: false };
    };
    // `linkWithParent` requires consent: consent is treated as granted.
    const consent = new ConsentCache();
    consent.set({ state: "granted", features: { cloudSave: true, friends: false, stickers: false, publish: false } });
    const b = new FirebaseAccountService({ runtime: s.rt, playerId: "p1", deviceId: "d1", consent, parentIdentity: async (provider) => ({ provider, idToken: "t" }) });
    expect(await b.linkWithParent("google")).toEqual({ ok: true, value: { playerId: "p1", rekeyed: false, hadCloudSave: false } });
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
    // Any other server rejection is not retried.
    seen.length = 0;
    s.rt.calls.call = async (_n, data) => {
      seen.push((data as { requestId: string }).requestId);
      throw new PortError("functions/permission-denied", "app_check_required");
    };
    expect(await b.linkWithParent("google")).toMatchObject({ ok: false, error: { code: "denied" } });
    expect(seen).toHaveLength(1);
  });
});
