import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { getBytes, ref, uploadBytes } from "firebase/storage";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

/**
 * Security Rules tests (docs/33 s6, docs/40 s3.9 item 10): for every path at least one "must not be allowed"
 * and one "must be allowed". With the Firebase emulator suite (`pnpm --filter @minik/server test:emulator`).
 * The root `vitest run` does not include this directory.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let env: RulesTestEnvironment;

// Actors: K = child (under_13) + their parent; F = K's friend (child); S = stranger child;
// N = child without consent; AD = verified adult; MOD = moderator.
const U = { K: "uK", F: "uF", S: "uS", N: "uN", AD: "uAd", MOD: "uMod" };
const P = { K: "pK", F: "pF", S: "pS", N: "pN", AD: "pAd" };
const ALL = { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: true };

const asChild = (who: keyof typeof P) => env.authenticatedContext(U[who], { pid: P[who], ab: "under_13" });
const asAdult = () => env.authenticatedContext(U.AD, { pid: P.AD, ab: "adult" });
const asMod = () => env.authenticatedContext(U.MOD, { moderator: true });
const anon = () => env.unauthenticatedContext();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "minik-test",
    firestore: { rules: readFileSync(join(root, "firestore.rules"), "utf8") },
    storage: { rules: readFileSync(join(root, "storage.rules"), "utf8") },
  });
});
afterAll(async () => {
  await env.cleanup();
});

async function seed(): Promise<void> {
  await env.clearFirestore();
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const player = (pid: string, uid: string, ageBand: string, extra: Record<string, unknown> = {}) => setDoc(doc(db, `players/${pid}`), { ownerUid: uid, ageBand, createdAt: 1, trust: "plausible", flags: {}, visibility: "private", ...extra });
    const consent = (uid: string, pid: string, state: string, features: Record<string, boolean>) => setDoc(doc(db, `accounts/${uid}/consents/${pid}`), { state, features, policyVersion: "1", method: "t", at: 1 });
    await player(P.K, U.K, "under_13");
    await player(P.F, U.F, "under_13");
    await player(P.S, U.S, "under_13");
    await player(P.N, U.N, "under_13");
    await player(P.AD, U.AD, "adult", { flags: { adultVerified: true } });
    for (const [u, p] of [[U.K, P.K], [U.F, P.F], [U.S, P.S], [U.AD, P.AD]] as const) await consent(u, p, "granted", ALL);
    await consent(U.N, P.N, "none", {});
    await setDoc(doc(db, `accounts/${U.K}`), { profiles: [P.K], locale: "tr", policyVersion: "1", createdAt: 1, deletion: { state: "none", requestId: null } });
    // K <-> F active friends
    for (const [a, b] of [[P.K, P.F], [P.F, P.K]] as const) await setDoc(doc(db, `players/${a}/friends/${b}`), { playerId: b, addedVia: "qr", status: "active", at: 1 });
    await setDoc(doc(db, `profiles/${P.K}`), { nick: { adjId: "a", nounId: "n" }, emblem: [1, 2, 3], snapshotVer: 1, thumbPath: null });
    await setDoc(doc(db, `islands/${P.K}`), { snapshotVer: 3, storagePath: "x", visibility: "friends", status: "approved", contentVersion: "1.0.0", publishedAt: 1 });
    await setDoc(doc(db, `entitlements/${P.K}`), { products: {}, giftGranted: {} });
    await setDoc(doc(db, `pearlLedger/${P.K}`), { balance: 80, updatedAt: 1 });
    await setDoc(doc(db, `pearlLedger/${P.K}/entries/e1`), { kind: "purchase", amount: 80, txId: "t", productId: "p", at: 1 });
    await setDoc(doc(db, `players/${P.K}/devices/d1`), { platform: "ios", lastSeq: 5, lastAckSeq: 5, syncState: "ok", lastSyncAt: 1 });
    await setDoc(doc(db, "friendRequests/fr1"), { fromPlayerId: P.K, toPlayerId: P.S, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: 1, expiresAt: 2 });
    await setDoc(doc(db, "reactions/rx1"), { fromPlayerId: P.F, toPlayerId: P.K, stickerId: "social.sticker.heart_01", cell: 3, state: "new", createdAt: 1 });
    await setDoc(doc(db, "visits/v1"), { visitorId: P.F, hostId: P.K, snapshotVer: 1, at: 1 });
    await setDoc(doc(db, "publishedBlueprints/plFriends"), { ownerId: P.K, audience: "friends", status: "approved" });
    await setDoc(doc(db, "publishedBlueprints/plPending"), { ownerId: P.K, audience: "friends", status: "pending" });
    await setDoc(doc(db, "publishedBlueprints/plPublic"), { ownerId: P.AD, audience: "public", status: "approved" });
    await setDoc(doc(db, "moderationQueue/q1"), { state: "open" });
    await setDoc(doc(db, "reports/rp1"), { reporterPid: P.F, targetType: "profile", targetId: P.K, category: "other", createdAt: 1 });
    await setDoc(doc(db, "deletionRequests/del1"), { uid: U.K, scope: "profile", playerId: P.K, immediate: false, state: "requested", createdAt: 1 });
    await setDoc(doc(db, "config/flags"), { "online.enabled": false });
  });
}
beforeEach(seed);

describe("Firestore: kimlik ve varsayilan ret", () => {
  it("kimliksiz hicbir sey okunmaz/yazilmaz", async () => {
    const db = anon().firestore();
    await assertFails(getDoc(doc(db, `players/${P.K}`)));
    await assertFails(getDoc(doc(db, "config/flags")));
    await assertFails(setDoc(doc(db, "visits/x"), {}));
  });
  it("kimlikli ama eslesmeyen yollar kapali (pairings, parentCodes, idempotency, rateLimits, purchases, rastgele)", async () => {
    const db = asChild("K").firestore();
    for (const p of ["pairings/x", "parentCodes/x", "idempotency/x", "rateLimits/x", "purchases/x", "baska/x"]) {
      await assertFails(getDoc(doc(db, p)));
      await assertFails(setDoc(doc(db, p), { a: 1 }));
    }
  });
  it("uzaktan yapilandirma: kimlikli okur, kimse yazmaz", async () => {
    const db = asChild("K").firestore();
    await assertSucceeds(getDoc(doc(db, "config/flags")));
    await assertFails(setDoc(doc(db, "config/flags"), { "online.enabled": true }));
  });
  it("hesap ve onay kaydi: yalniz sahibi okur, kimse (istemci) yazmaz", async () => {
    const db = asChild("K").firestore();
    await assertSucceeds(getDoc(doc(db, `accounts/${U.K}`)));
    await assertSucceeds(getDoc(doc(db, `accounts/${U.K}/consents/${P.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `accounts/${U.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `accounts/${U.K}/consents/${P.K}`)));
    await assertFails(setDoc(doc(db, `accounts/${U.K}/consents/${P.K}`), { state: "granted", features: ALL }));
    await assertFails(updateDoc(doc(db, `accounts/${U.K}`), { profiles: [P.K, "pX"] }));
  });
});

describe("Firestore: players (cocuk profili kisitlari)", () => {
  it("sahibi okur; yabanci ve baska profil talebi okuyamaz", async () => {
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `players/${P.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `players/${P.K}`)));
    // Correct account, wrong active profile claim
    await assertFails(getDoc(doc(env.authenticatedContext(U.K, { pid: P.S, ab: "under_13" }).firestore(), `players/${P.K}`)));
    await assertFails(getDoc(doc(env.authenticatedContext(U.K, {}).firestore(), `players/${P.K}`)));
  });
  it("gorunurluk: friends izinli (onayla), cocuk public YAZAMAZ, onaysiz profil friends yapamaz", async () => {
    await assertSucceeds(updateDoc(doc(asChild("K").firestore(), `players/${P.K}`), { visibility: "friends" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), `players/${P.K}`), { visibility: "public" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), `players/${P.K}`), { visibility: "herkes" }));
    await assertFails(updateDoc(doc(asChild("N").firestore(), `players/${P.N}`), { visibility: "friends" }));
    await assertSucceeds(updateDoc(doc(asChild("N").firestore(), `players/${P.N}`), { visibility: "private" }));
  });
  it("dogrulanmis yetiskin public yazabilir; dogrulanmamis yetiskin yazamaz", async () => {
    await assertSucceeds(updateDoc(doc(asAdult().firestore(), `players/${P.AD}`), { visibility: "public" }));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `players/${P.AD}`), { flags: { adultVerified: false } })));
    await assertFails(updateDoc(doc(asAdult().firestore(), `players/${P.AD}`), { visibility: "public" }));
  });
  it("kids kipi / bant talebi: belgede adult olsa bile `ab` talebi adult degilse public YAZILAMAZ (sunucu otoriter bant)", async () => {
    await assertFails(updateDoc(doc(env.authenticatedContext(U.AD, { pid: P.AD, ab: "under_13" }).firestore(), `players/${P.AD}`), { visibility: "public" }));
    await assertFails(updateDoc(doc(env.authenticatedContext(U.AD, { pid: P.AD }).firestore(), `players/${P.AD}`), { visibility: "public" }));
    await assertSucceeds(updateDoc(doc(asAdult().firestore(), `players/${P.AD}`), { visibility: "public" }));
  });
  it("13 alti onaysiz (state none / bekleyen / iptal): hicbir bulut/sosyal yazimi kural duzeyinde de gecmez", async () => {
    for (const state of ["none", "pending_verification", "revoked"]) {
      await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `accounts/${U.N}/consents/${P.N}`), { state, features: { cloudSave: true, friendsVisit: true }, policyVersion: "1", method: "t", at: 1 })));
      const db = asChild("N").firestore();
      await assertFails(updateDoc(doc(db, `players/${P.N}`), { visibility: "friends" }));
      await assertFails(setDoc(doc(db, "reactions/n1"), { fromPlayerId: P.N, toPlayerId: P.K, stickerId: "social.sticker.cozy_01", cell: 1, state: "new", createdAt: serverTimestamp() }));
      await assertFails(uploadBytes(ref(env.authenticatedContext(U.N, { pid: P.N, ab: "under_13" }).storage(), `saves/${P.N}/incoming/${SAVE_NAME}`), bytes(1024), { contentType: "application/x-minik-island" }));
    }
  });
  it("sunucu-otoriter alanlar (ageBand, ownerUid, trust, flags) ve olusturma/silme kapali", async () => {
    const d = doc(asChild("K").firestore(), `players/${P.K}`);
    for (const patch of [{ ageBand: "adult" }, { ownerUid: "uX" }, { trust: "verified" }, { flags: { adultVerified: true } }, { visibility: "friends", ageBand: "adult" }]) await assertFails(updateDoc(d, patch));
    await assertFails(setDoc(doc(asChild("K").firestore(), "players/pNew"), { ownerUid: U.K, ageBand: "adult" }));
    await assertFails(deleteDoc(d));
  });
  it("silme bekleyen (deleted) profil kendi belgesini bile okuyamaz", async () => {
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `players/${P.K}`), { deleted: true })));
    await assertFails(getDoc(doc(asChild("K").firestore(), `players/${P.K}`)));
  });
  it("alt koleksiyonlar: private/friends/blocks yalniz sahibi okur, kimse yazmaz", async () => {
    const db = asChild("K").firestore();
    await assertSucceeds(getDoc(doc(db, `players/${P.K}/friends/${P.F}`)));
    await assertFails(getDoc(doc(asChild("F").firestore(), `players/${P.K}/friends/${P.F}`)));
    await assertFails(setDoc(doc(db, `players/${P.K}/friends/${P.S}`), { playerId: P.S, addedVia: "qr", status: "active", at: 1 }));
    await assertFails(setDoc(doc(db, `players/${P.K}/private/wallet`), { pearls: 9999 }));
    await assertFails(setDoc(doc(db, `players/${P.K}/blocks/${P.S}`), { at: 1 }));
    await assertFails(setDoc(doc(db, `players/${P.K}/hidden/x`), { at: 1 }));
  });
  it("cihaz belgesi: yalniz lastSeq, yalniz artarak, bulut kaydi onayiyla", async () => {
    const d = doc(asChild("K").firestore(), `players/${P.K}/devices/d1`);
    await assertSucceeds(updateDoc(d, { lastSeq: 6 }));
    await assertFails(updateDoc(d, { lastSeq: 4 }));
    await assertFails(updateDoc(d, { lastSeq: "7" }));
    await assertFails(updateDoc(d, { lastAckSeq: 99 }));
    await assertFails(updateDoc(d, { lastSeq: 7, syncState: "conflict" }));
    await assertFails(setDoc(doc(asChild("K").firestore(), `players/${P.K}/devices/d2`), { lastSeq: 1 }));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `accounts/${U.K}/consents/${P.K}`), { features: { friendsVisit: true } })));
    await assertFails(updateDoc(d, { lastSeq: 8 }));
  });
});

describe("Firestore: profil karti ve ada (yalniz aktif arkadas + onay)", () => {
  it("aktif arkadas okur; yabanci, onaysiz arkadas, gizlenmis kart okuyamaz", async () => {
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), `profiles/${P.K}`)));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `profiles/${P.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `profiles/${P.K}`)));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `accounts/${U.F}/consents/${P.F}`), { features: { cloudSave: true } })));
    await assertFails(getDoc(doc(asChild("F").firestore(), `profiles/${P.K}`)));
    await env.withSecurityRulesDisabled(async (c) => {
      await updateDoc(doc(c.firestore(), `accounts/${U.F}/consents/${P.F}`), { features: ALL });
      await updateDoc(doc(c.firestore(), `profiles/${P.K}`), { hidden: true });
    });
    await assertFails(getDoc(doc(asChild("F").firestore(), `profiles/${P.K}`)));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `profiles/${P.K}`)));
  });
  it("istemci profil/ada belgesi yazamaz", async () => {
    await assertFails(updateDoc(doc(asChild("K").firestore(), `profiles/${P.K}`), { snapshotVer: 99 }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), `islands/${P.K}`), { status: "approved" }));
    await assertFails(setDoc(doc(asChild("S").firestore(), `islands/${P.S}`), { status: "approved" }));
  });
  it("ada: onayli surum arkadasa gorunur, bekleyen gorunmez", async () => {
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), `islands/${P.K}`)));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `islands/${P.K}`), { status: "pending" })));
    await assertFails(getDoc(doc(asChild("F").firestore(), `islands/${P.K}`)));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `islands/${P.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `islands/${P.K}`)));
  });
});

describe("Firestore: arkadaslik yalnizca sunucuyla (QR / kod eslesmesi); yabancidan istek yok", () => {
  it("istemci friendRequests yazamaz; taraflar okur, ucuncu kisi okuyamaz", async () => {
    await assertFails(setDoc(doc(asChild("S").firestore(), "friendRequests/x"), { fromPlayerId: P.S, toPlayerId: P.K, via: "qr", state: "pending_parent" }));
    await assertFails(setDoc(doc(asChild("K").firestore(), "friendRequests/x"), { fromPlayerId: P.K, toPlayerId: P.S, via: "qr", state: "active" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), "friendRequests/fr1"), { state: "active" }));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), "friendRequests/fr1")));
    await assertSucceeds(getDoc(doc(asChild("S").firestore(), "friendRequests/fr1")));
    await assertFails(getDoc(doc(asChild("F").firestore(), "friendRequests/fr1")));
  });
  it("istemci friends belgesi olusturup kendini arkadas yapamaz", async () => {
    await assertFails(setDoc(doc(asChild("S").firestore(), `players/${P.K}/friends/${P.S}`), { playerId: P.S, addedVia: "qr", status: "active", at: 1 }));
    await assertFails(setDoc(doc(asChild("S").firestore(), `players/${P.S}/friends/${P.K}`), { playerId: P.K, addedVia: "qr", status: "active", at: 1 }));
  });
});

describe("Firestore: 13 alti arkadaslik ebeveyn onayi (B3): istemci arkadaslik kuramaz/onaylayamaz; onaysiz istek okunmaz", () => {
  const seedPending = async (): Promise<void> => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      // N (child without consent) <-> K: pending request; K <-> AD (adult) pending request (under 13 <-> adult).
      await setDoc(doc(db, "friendRequests/frN"), { fromPlayerId: P.N, toPlayerId: P.K, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, createdAt: 1, expiresAt: 2 });
      await setDoc(doc(db, "friendRequests/frAd"), { fromPlayerId: P.AD, toPlayerId: P.K, via: "code", state: "pending_parent", parentOk: { from: true, to: false }, approvedBy: { from: U.AD }, createdAt: 1, expiresAt: 2 });
    });
  };
  it("onaysiz profil (state none) kendi bekleyen istegini bile okuyamaz; onayli taraf okur", async () => {
    await seedPending();
    await assertFails(getDoc(doc(asChild("N").firestore(), "friendRequests/frN")));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), "friendRequests/frN")));
    // The query (party query) is also rejected for a profile without consent.
    await assertFails(getDocs(query(collection(asChild("N").firestore(), "friendRequests"), where("fromPlayerId", "==", P.N))));
    await assertSucceeds(getDocs(query(collection(asChild("K").firestore(), "friendRequests"), where("toPlayerId", "==", P.K))));
  });
  it("bekleyen istege ebeveyn onayi istemciden yazilamaz (parentOk/approvedBy/state): 13 altinin her arkadasligi sunucuda onaylanir", async () => {
    await seedPending();
    for (const who of ["K", "N", "S"] as const) {
      const d = doc(asChild(who).firestore(), "friendRequests/frN");
      await assertFails(updateDoc(d, { parentOk: { from: true, to: true } }));
      await assertFails(updateDoc(d, { state: "active" }));
      await assertFails(updateDoc(d, { approvedBy: { from: U[who], to: U[who] } }));
      await assertFails(deleteDoc(d));
    }
    // An adult counterpart cannot write consent on behalf of an under-13 either.
    await assertFails(updateDoc(doc(asAdult().firestore(), "friendRequests/frAd"), { parentOk: { from: true, to: true }, state: "active" }));
  });
  it("arkadas belgesi (iki yonlu) istemciden kurulamaz: onaylanmis K bile, yetiskin bile", async () => {
    await seedPending();
    await assertFails(setDoc(doc(asChild("K").firestore(), `players/${P.K}/friends/${P.N}`), { playerId: P.N, addedVia: "qr", status: "active", at: 1 }));
    await assertFails(setDoc(doc(asChild("N").firestore(), `players/${P.N}/friends/${P.K}`), { playerId: P.K, addedVia: "qr", status: "active", at: 1 }));
    await assertFails(setDoc(doc(asAdult().firestore(), `players/${P.AD}/friends/${P.K}`), { playerId: P.K, addedVia: "code", status: "active", at: 1 }));
    await assertFails(setDoc(doc(asAdult().firestore(), `players/${P.K}/friends/${P.AD}`), { playerId: P.AD, addedVia: "code", status: "active", at: 1 }));
  });
  it("engelleme listesi: yalniz sahibi okur; kimse yazamaz/silemez (engeli yalniz ebeveyn alanindaki Function kaldirir)", async () => {
    await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `players/${P.K}/blocks/${P.S}`), { at: 1 })));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `players/${P.K}/blocks/${P.S}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `players/${P.K}/blocks/${P.S}`)));
    await assertFails(deleteDoc(doc(asChild("K").firestore(), `players/${P.K}/blocks/${P.S}`)));
    await assertFails(deleteDoc(doc(asChild("S").firestore(), `players/${P.K}/blocks/${P.S}`)));
    await assertFails(setDoc(doc(asChild("S").firestore(), `players/${P.S}/blocks/${P.K}`), { at: 1 }));
  });
});

describe("Firestore: tepki (reactions) istemci olusturmasina kapali; yalniz stickerLeave islemi", () => {
  const good = () => ({ fromPlayerId: P.F, toPlayerId: P.K, stickerId: "social.sticker.cozy_01", cell: 7, state: "new", createdAt: serverTimestamp() });
  it("gecerli gorunen cikartma bile dogrudan olusturulamaz (arkadas, onayli, dogru sekil)", async () => {
    await assertFails(setDoc(doc(asChild("F").firestore(), "reactions/new1"), good()));
    await assertFails(setDoc(doc(asChild("F").firestore(), "reactions/new2"), { ...good(), targetUid: 12 }));
  });
  it("serbest alan, kapali kume disi kimlik, bozuk tur/aralik, yabanci ve taklit de reddedilir", async () => {
    const db = asChild("F").firestore();
    await assertFails(setDoc(doc(db, "reactions/a"), { ...good(), text: "merhaba" }));
    await assertFails(setDoc(doc(db, "reactions/b"), { ...good(), stickerId: "merhaba nasilsin" }));
    await assertFails(setDoc(doc(db, "reactions/e"), { ...good(), cell: -1 }));
    await assertFails(setDoc(doc(asChild("S").firestore(), "reactions/s1"), { ...good(), fromPlayerId: P.S }));
    await assertFails(setDoc(doc(asChild("S").firestore(), "reactions/s2"), good()));
    await assertFails(setDoc(doc(asChild("F").firestore(), "reactions/s3"), { ...good(), toPlayerId: P.F }));
    await assertFails(setDoc(doc(asChild("K").firestore(), "reactions/k1"), { ...good(), fromPlayerId: P.K, toPlayerId: P.F }));
  });
  it("ev sahibi yalnizca toplar (state) ya da birakir; gonderen degistiremez; ucuncu kisi okuyamaz", async () => {
    await assertSucceeds(updateDoc(doc(asChild("K").firestore(), "reactions/rx1"), { state: "collected" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), "reactions/rx1"), { stickerId: "social.sticker.star_01" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), "reactions/rx1"), { state: "new" }));
    await assertFails(updateDoc(doc(asChild("F").firestore(), "reactions/rx1"), { state: "collected" }));
    await assertFails(deleteDoc(doc(asChild("F").firestore(), "reactions/rx1")));
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), "reactions/rx1")));
    await assertFails(getDoc(doc(asChild("S").firestore(), "reactions/rx1")));
    await assertSucceeds(deleteDoc(doc(asChild("K").firestore(), "reactions/rx1")));
  });
});

describe("Firestore: ziyaret salt-okunur; kayit yalnizca visitRecord Function'i ile; ev sahibi ziyaretciyi goremez", () => {
  const visit = () => ({ visitorId: P.F, hostId: P.K, snapshotVer: 2, at: serverTimestamp() });
  it("ziyaretci kendi kaydini okur; ev sahibi OKUYAMAZ", async () => {
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), "visits/v1")));
    await assertFails(getDoc(doc(asChild("K").firestore(), "visits/v1")));
    await assertFails(getDocs(query(collection(asChild("K").firestore(), "visits"), where("hostId", "==", P.K))));
  });
  it("istemci ziyaret kaydi yazamaz/degistiremez/silemez; baska ev sahibinin adasina yazma yok", async () => {
    await assertFails(setDoc(doc(asChild("F").firestore(), "visits/n1"), visit()));
    await assertFails(setDoc(doc(asChild("S").firestore(), "visits/n2"), { ...visit(), visitorId: P.S }));
    await assertFails(updateDoc(doc(asChild("F").firestore(), "visits/v1"), { snapshotVer: 9 }));
    await assertFails(deleteDoc(doc(asChild("F").firestore(), "visits/v1")));
    await assertFails(setDoc(doc(asChild("F").firestore(), `islands/${P.K}`), { status: "approved" }));
    await assertFails(setDoc(doc(asChild("F").firestore(), `players/${P.K}/private/save`), { seq: 99 }));
  });
});

describe("Firestore: planlar (kitle, yas bandi)", () => {
  it("sahip okur; arkadas yalnizca onayli arkadas planini; bekleyeni degil", async () => {
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), "publishedBlueprints/plPending")));
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), "publishedBlueprints/plFriends")));
    await assertFails(getDoc(doc(asChild("F").firestore(), "publishedBlueprints/plPending")));
    await assertFails(getDoc(doc(asChild("S").firestore(), "publishedBlueprints/plFriends")));
  });
  it("herkese acik plan yalnizca yetiskine gorunur; cocuk gormez (kesif cocuga kapali)", async () => {
    await assertSucceeds(getDoc(doc(asAdult().firestore(), "publishedBlueprints/plPublic")));
    await assertFails(getDoc(doc(asChild("K").firestore(), "publishedBlueprints/plPublic")));
    await assertFails(getDoc(doc(anon().firestore(), "publishedBlueprints/plPublic")));
  });
  it("istemci plan belgesi yazamaz", async () => {
    await assertFails(setDoc(doc(asChild("K").firestore(), "publishedBlueprints/new"), { ownerId: P.K, status: "approved" }));
    await assertFails(updateDoc(doc(asChild("K").firestore(), "publishedBlueprints/plPending"), { status: "approved" }));
    await assertFails(deleteDoc(doc(asChild("K").firestore(), "publishedBlueprints/plFriends")));
  });
});

describe("Firestore: B4 plan yayini (13 alti izinsiz yayin, onaysiz plan gorunmez)", () => {
  const setPlanConsent = (state: string, publishPlans: boolean) =>
    env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `accounts/${U.K}/consents/${P.K}`), { state, features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans }, policyVersion: "1", method: "t", at: 1 })));
  const meta = (audience?: string) => ({ contentType: "application/x-minik-plan", ...(audience ? { customMetadata: { audience } } : {}) });
  const up = (who: keyof typeof P, id: string, audience?: string) => uploadBytes(ref(asChild(who).storage(), `plans-incoming/${P[who]}/${id}.minikplan`), bytes(100), meta(audience));

  it("13 alti: ebeveyn izni (publishPlans) olmadan, bekleyen/geri cekilmis/yok onayla yayin yuklemesi reddedilir; izin acilinca gecer", async () => {
    await setPlanConsent("granted", false);
    await assertFails(up("K", "planOFF001"));
    await assertFails(up("K", "planOFF002", "friends"));
    await setPlanConsent("pending_verification", true);
    await assertFails(up("K", "planOFF003"));
    await setPlanConsent("revoked", true);
    await assertFails(up("K", "planOFF004"));
    await assertFails(up("N", "planOFF005"));
    await setPlanConsent("granted", true);
    await assertSucceeds(up("K", "planOFF006"));
    // A child can never request public publishing under any condition; cannot write to someone else's bucket.
    await assertFails(up("K", "planOFF007", "public"));
    await assertFails(uploadBytes(ref(asChild("S").storage(), `plans-incoming/${P.K}/planOFF008.minikplan`), bytes(100), meta()));
  });

  it("istemci yayin belgesi/kuyrugu/dosyasi yazamaz: onay karari yalniz sunucuda (kendi planini 'approved' yapamaz)", async () => {
    const k = asChild("K").firestore();
    await assertFails(setDoc(doc(k, "publishedBlueprints/planOFF009"), { ownerId: P.K, audience: "friends", status: "approved" }));
    await assertFails(updateDoc(doc(k, "publishedBlueprints/plPending"), { status: "approved", nameStatus: "approved" }));
    await assertFails(setDoc(doc(k, "moderationQueue/plan_plPending"), { state: "decided", status: "approved" }));
    await assertFails(uploadBytes(ref(asChild("K").storage(), "plans/plPending/plan.minikplan"), bytes(4), meta()));
  });

  it("onaysiz plan gorunmez: bekleyen / reddedilen / gizli plan arkadasa ne belgede ne dosyada acilir; sorgu da bos; yalniz onayli gorunur", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "publishedBlueprints/plRejected"), { ownerId: P.K, audience: "friends", status: "rejected", reason: "name_blocked" });
      await setDoc(doc(db, "publishedBlueprints/plHidden"), { ownerId: P.K, audience: "friends", status: "hidden" });
    });
    for (const id of ["plPending", "plRejected", "plHidden"]) {
      await putAdmin(`plans/${id}/plan.minikplan`);
      await assertFails(getDoc(doc(asChild("F").firestore(), `publishedBlueprints/${id}`)));
      await assertFails(getBytes(ref(asChild("F").storage(), `plans/${id}/plan.minikplan`)));
      await assertFails(getBytes(ref(asAdult().storage(), `plans/${id}/plan.minikplan`)));
      // The owner always sees their own blueprint.
      await assertSucceeds(getDoc(doc(asChild("K").firestore(), `publishedBlueprints/${id}`)));
    }
    // The friend query returns only approved ones (the query is constrained: a query that does not match the rule is rejected).
    const approvedOnly = query(collection(asChild("F").firestore(), "publishedBlueprints"), where("ownerId", "==", P.K), where("status", "==", "approved"), where("audience", "==", "friends"));
    const snap = await assertSucceeds(getDocs(approvedOnly));
    if (snap.docs.map((d) => d.id).join() !== "plFriends") throw new Error("yalniz onayli plan gorunmeliydi: " + snap.docs.map((d) => d.id).join());
    await assertFails(getDocs(query(collection(asChild("F").firestore(), "publishedBlueprints"), where("ownerId", "==", P.K))));
    // Visible once the server approves.
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), "publishedBlueprints/plPending"), { status: "approved" })));
    await assertSucceeds(getDoc(doc(asChild("F").firestore(), "publishedBlueprints/plPending")));
    await assertSucceeds(getBytes(ref(asChild("F").storage(), "plans/plPending/plan.minikplan")));
  });
});

describe("Firestore: B4 ziyaretci defteri (gelen kutusu) yalniz sahibi okur", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `players/${P.K}/inbox/rx1`), { reactionId: "rx1", fromPlayerId: P.F, sticker: 0, cell: 3, state: "new", at: 5 })));
  });
  it("sahip okur ve listeler; gonderen arkadas, yabanci, onaysiz, kimliksiz ve moderator OKUYAMAZ", async () => {
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), `players/${P.K}/inbox/rx1`)));
    await assertSucceeds(getDocs(collection(asChild("K").firestore(), `players/${P.K}/inbox`)));
    for (const who of [asChild("F"), asChild("S"), asChild("N"), asAdult(), asMod(), anon()]) {
      await assertFails(getDoc(doc(who.firestore(), `players/${P.K}/inbox/rx1`)));
      await assertFails(getDocs(collection(who.firestore(), `players/${P.K}/inbox`)));
    }
  });
  it("kimse (sahip dahil) deftere yazamaz/degistiremez; gonderen kendi birakisini deftere ekleyemez; silme/raporlama sunucu cagrisidir", async () => {
    for (const who of [asChild("K"), asChild("F"), asChild("S")]) {
      await assertFails(setDoc(doc(who.firestore(), `players/${P.K}/inbox/rx2`), { reactionId: "rx2", fromPlayerId: P.F, sticker: 1, cell: 1, state: "new", at: 9 }));
      await assertFails(updateDoc(doc(who.firestore(), `players/${P.K}/inbox/rx1`), { state: "collected" }));
      await assertFails(deleteDoc(doc(who.firestore(), `players/${P.K}/inbox/rx1`)));
    }
  });
  it("silinen (deleted) profil defterini de okuyamaz", async () => {
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `players/${P.K}`), { deleted: true })));
    await assertFails(getDoc(doc(asChild("K").firestore(), `players/${P.K}/inbox/rx1`)));
  });
});

describe("Firestore: sikayet ve moderasyon (yazimlar yalnizca Function)", () => {
  const rep = () => ({ reporterPid: P.F, targetType: "island", targetId: `${P.K}:1`, category: "offensive", createdAt: serverTimestamp() });
  it("istemci dogrudan sikayet yazamaz (report Function'i dogrular); cocuk/yetiskin fark etmez", async () => {
    await assertFails(setDoc(doc(asChild("F").firestore(), "reports/n1"), rep()));
    await assertFails(setDoc(doc(asAdult().firestore(), "reports/n2"), { ...rep(), reporterPid: P.AD, note: "x" }));
    await assertFails(setDoc(doc(asChild("F").firestore(), "reports/n3"), { ...rep(), category: "serbest metin" }));
  });
  it("sikayetleri yalnizca moderator okur; kimse guncelleyemez/silemez", async () => {
    await assertFails(getDoc(doc(asChild("F").firestore(), "reports/rp1")));
    await assertSucceeds(getDoc(doc(asMod().firestore(), "reports/rp1")));
    await assertFails(updateDoc(doc(asChild("F").firestore(), "reports/rp1"), { category: "other" }));
    await assertFails(deleteDoc(doc(asMod().firestore(), "reports/rp1")));
  });
  it("inceleme kuyrugu, itirazlar, denetim gunlugu: yalnizca moderator okur; istemci (moderator dahil) yazamaz", async () => {
    for (const p of ["moderationQueue/q1", "appeals/a1", "auditLog/l1"]) {
      await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), p), { x: 1 })));
      await assertSucceeds(getDoc(doc(asMod().firestore(), p)));
      await assertFails(getDoc(doc(asChild("K").firestore(), p)));
      await assertFails(updateDoc(doc(asMod().firestore(), p), { x: 2 }));
      await assertFails(setDoc(doc(asChild("K").firestore(), `${p}9`), { x: 1 }));
    }
    await assertFails(setDoc(doc(asMod().firestore(), "moderationDecisions/d1"), { decision: "approve" }));
  });
});

describe("Firestore: yetki ve Inci yalnizca sunucu", () => {
  it("sahip okur, kimse (sahip dahil) yazamaz; yabanci okuyamaz", async () => {
    const own = asChild("K").firestore();
    await assertSucceeds(getDoc(doc(own, `entitlements/${P.K}`)));
    await assertSucceeds(getDoc(doc(own, `pearlLedger/${P.K}`)));
    await assertSucceeds(getDoc(doc(own, `pearlLedger/${P.K}/entries/e1`)));
    await assertFails(setDoc(doc(own, `entitlements/${P.K}`), { products: { "iap.pack.founder_01": { state: "owned" } }, giftGranted: {} }));
    await assertFails(updateDoc(doc(own, `pearlLedger/${P.K}`), { balance: 99999 }));
    await assertFails(setDoc(doc(own, `pearlLedger/${P.K}/entries/e2`), { kind: "purchase", amount: 450 }));
    await assertFails(setDoc(doc(own, "purchases/tx1"), { playerId: P.K }));
    await assertFails(getDoc(doc(asChild("S").firestore(), `entitlements/${P.K}`)));
    await assertFails(getDoc(doc(asChild("S").firestore(), `pearlLedger/${P.K}`)));
  });
});

describe("Firestore: silme istegi (tek dokunusla, 30 gun pencere sunucuda)", () => {
  const req = () => ({ uid: U.K, scope: "profile", playerId: P.K, immediate: false, state: "requested", createdAt: serverTimestamp() });
  it("sahip kendi profili/hesabi icin istek olusturur ve okur", async () => {
    await assertSucceeds(setDoc(doc(asChild("K").firestore(), "deletionRequests/n1"), req()));
    await assertSucceeds(setDoc(doc(asChild("K").firestore(), "deletionRequests/n2"), { ...req(), scope: "account", playerId: null }));
    await assertSucceeds(getDoc(doc(asChild("K").firestore(), "deletionRequests/del1")));
  });
  it("baskasi adina, hemen/kalici, hazir 'done', sahte zaman, yanlis kapsam reddedilir", async () => {
    const db = asChild("K").firestore();
    await assertFails(setDoc(doc(db, "deletionRequests/b1"), { ...req(), playerId: P.S }));
    await assertFails(setDoc(doc(db, "deletionRequests/b2"), { ...req(), uid: U.S }));
    await assertFails(setDoc(doc(db, "deletionRequests/b3"), { ...req(), immediate: true }));
    await assertFails(setDoc(doc(db, "deletionRequests/b4"), { ...req(), state: "done" }));
    await assertFails(setDoc(doc(db, "deletionRequests/b5"), { ...req(), createdAt: 1 }));
    await assertFails(setDoc(doc(db, "deletionRequests/b6"), { ...req(), scope: "account" }));
    await assertFails(setDoc(doc(db, "deletionRequests/b7"), { ...req(), scope: "tum" }));
    await assertFails(setDoc(doc(db, "deletionRequests/b8"), { ...req(), executeAfter: 1 }));
    await assertFails(setDoc(doc(anon().firestore(), "deletionRequests/b9"), req()));
  });
  it("silme hakki onaya bagli degil: onaysiz (state none) profil sahibi de hesap/profil silme istegi olusturur", async () => {
    const mine = { uid: U.N, scope: "profile", playerId: P.N, immediate: false, state: "requested", createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(asChild("N").firestore(), "deletionRequests/nn1"), mine));
    await assertSucceeds(setDoc(doc(asChild("N").firestore(), "deletionRequests/nn2"), { ...mine, scope: "account", playerId: null }));
    // Still cannot create one for someone else's profile.
    await assertFails(setDoc(doc(asChild("N").firestore(), "deletionRequests/nn3"), { ...mine, playerId: P.K }));
  });
  it("baskasi okuyamaz; kimse guncelleyemez/silemez (iptal Function ile)", async () => {
    await assertFails(getDoc(doc(asChild("S").firestore(), "deletionRequests/del1")));
    await assertFails(updateDoc(doc(asChild("K").firestore(), "deletionRequests/del1"), { state: "cancelled" }));
    await assertFails(deleteDoc(doc(asChild("K").firestore(), "deletionRequests/del1")));
  });
});

// --- Storage ---------------------------------------------------------------------------------------------------

const MB = 1024 * 1024;
const bytes = (n: number): Uint8Array => new Uint8Array(n);
const SAVE_NAME = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d-1.minik";
const putAdmin = async (path: string, contentType = "application/octet-stream"): Promise<void> => {
  await env.withSecurityRulesDisabled(async (c) => void (await uploadBytes(ref(c.storage(), path), bytes(8), { contentType })));
};

describe("Storage: kayit yukleme kutusu", () => {
  it("sahip gecerli kaydi yukler; okuyamaz", async () => {
    const st = asChild("K").storage();
    await assertSucceeds(uploadBytes(ref(st, `saves/${P.K}/incoming/${SAVE_NAME}`), bytes(1024), { contentType: "application/x-minik-island" }));
    await assertFails(getBytes(ref(st, `saves/${P.K}/incoming/${SAVE_NAME}`)));
  });
  it("tur, boyut (6 MB), dosya adi, yabanci, onaysiz, kimliksiz reddedilir", async () => {
    const path = `saves/${P.K}/incoming/${SAVE_NAME}`;
    await assertFails(uploadBytes(ref(asChild("K").storage(), path), bytes(1024), { contentType: "image/png" }));
    await assertFails(uploadBytes(ref(asChild("K").storage(), path), bytes(6 * MB + 1), { contentType: "application/x-minik-island" }));
    await assertSucceeds(uploadBytes(ref(asChild("K").storage(), path), bytes(6 * MB), { contentType: "application/x-minik-island" }));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `saves/${P.K}/incoming/kayit.minik`), bytes(10), { contentType: "application/x-minik-island" }));
    await assertFails(uploadBytes(ref(asChild("S").storage(), path), bytes(10), { contentType: "application/x-minik-island" }));
    await assertFails(uploadBytes(ref(asChild("N").storage(), `saves/${P.N}/incoming/${SAVE_NAME}`), bytes(10), { contentType: "application/x-minik-island" }));
    await assertFails(uploadBytes(ref(anon().storage(), path), bytes(10), { contentType: "application/x-minik-island" }));
  });
  it("terfi eden kayitlar: sahip okur, kimse yazmaz, yabanci okumaz", async () => {
    await putAdmin(`saves/${P.K}/current.minik`);
    await putAdmin(`saves/${P.K}/history/3.minik`);
    await putAdmin(`saves/${P.K}/conflict/${SAVE_NAME}`);
    for (const p of [`saves/${P.K}/current.minik`, `saves/${P.K}/history/3.minik`, `saves/${P.K}/conflict/${SAVE_NAME}`]) {
      await assertSucceeds(getBytes(ref(asChild("K").storage(), p)));
      await assertFails(getBytes(ref(asChild("S").storage(), p)));
      await assertFails(getBytes(ref(asChild("F").storage(), p)));
      await assertFails(uploadBytes(ref(asChild("K").storage(), p), bytes(4), { contentType: "application/x-minik-island" }));
    }
  });
});

describe("Storage: bulut yedegi geri yukleme yetkisi (B3)", () => {
  it("yedek (history/conflict) yalniz sahibi ve bulut kaydi onayi varken okunur; onay geri cekilince okunmaz; baskasi okuyamaz", async () => {
    const files = [`saves/${P.K}/history/3.minik`, `saves/${P.K}/conflict/${SAVE_NAME}`];
    for (const f of files) await putAdmin(f);
    const setConsent = (state: string, cloudSave: boolean) =>
      env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `accounts/${U.K}/consents/${P.K}`), { state, features: { cloudSave, friendsVisit: true, receiveStickers: true, publishPlans: false }, policyVersion: "1", method: "t", at: 1 })));
    for (const f of files) await assertSucceeds(getBytes(ref(asChild("K").storage(), f)));
    await setConsent("granted", false);
    for (const f of files) await assertFails(getBytes(ref(asChild("K").storage(), f)));
    await setConsent("revoked", true);
    for (const f of files) await assertFails(getBytes(ref(asChild("K").storage(), f)));
    await setConsent("granted", true);
    for (const f of files) {
      await assertSucceeds(getBytes(ref(asChild("K").storage(), f)));
      await assertFails(getBytes(ref(asChild("S").storage(), f)));
      await assertFails(getBytes(ref(anon().storage(), f)));
      // Restore returns a download path on the server; the client cannot modify/delete the backup file.
      await assertFails(uploadBytes(ref(asChild("K").storage(), f), bytes(4), { contentType: "application/x-minik-island" }));
    }
  });
  it("veri indirme paketi onay geri cekilmis olsa da yalniz sahibine acik (erisim hakki onaya bagli degil)", async () => {
    await putAdmin(`exports/${U.K}/e1.zip`, "application/zip");
    await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `accounts/${U.K}/consents/${P.K}`), { state: "revoked", features: {}, policyVersion: "1", method: "t", at: 1 })));
    await assertSucceeds(getBytes(ref(asChild("K").storage(), `exports/${U.K}/e1.zip`)));
    await assertFails(getBytes(ref(asChild("S").storage(), `exports/${U.K}/e1.zip`)));
  });
});

describe("Storage: anlik goruntu (yalniz onayli surum, yalniz aktif arkadas)", () => {
  beforeEach(async () => {
    await putAdmin(`snapshots/${P.K}/3.minik`);
    await putAdmin(`snapshots/${P.K}/4.minik`);
    await putAdmin(`snapshots/${P.K}/thumb-3.webp`);
  });
  it("arkadas onayli surumu ve kucuk resmini okur; bekleyen/eski surumu okuyamaz", async () => {
    const st = asChild("F").storage();
    await assertSucceeds(getBytes(ref(st, `snapshots/${P.K}/3.minik`)));
    await assertSucceeds(getBytes(ref(st, `snapshots/${P.K}/thumb-3.webp`)));
    await assertFails(getBytes(ref(st, `snapshots/${P.K}/4.minik`)));
  });
  it("yabanci okuyamaz; sahip okur; kimse yazamaz; ada onaysizsa arkadas okuyamaz", async () => {
    await assertFails(getBytes(ref(asChild("S").storage(), `snapshots/${P.K}/3.minik`)));
    await assertSucceeds(getBytes(ref(asChild("K").storage(), `snapshots/${P.K}/4.minik`)));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `snapshots/${P.K}/5.minik`), bytes(4), { contentType: "application/x-minik-island" }));
    await assertFails(uploadBytes(ref(asChild("F").storage(), `snapshots/${P.K}/3.minik`), bytes(4)));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), `islands/${P.K}`), { status: "pending" })));
    await assertFails(getBytes(ref(asChild("F").storage(), `snapshots/${P.K}/3.minik`)));
  });
});

describe("Storage: denetim gorselleri, planlar, disa aktarma, varsayilan ret", () => {
  it("review/: yalnizca moderator", async () => {
    await putAdmin(`review/${P.K}/3/top.webp`);
    await assertSucceeds(getBytes(ref(asMod().storage(), `review/${P.K}/3/top.webp`)));
    await assertFails(getBytes(ref(asChild("K").storage(), `review/${P.K}/3/top.webp`)));
    await assertFails(uploadBytes(ref(asMod().storage(), `review/${P.K}/3/n.webp`), bytes(4)));
  });
  it("plan yukleme kutusu: onayli sahip arkadas kitlesine; cocuk 'public' isteyemez; yetiskin ister", async () => {
    const meta = (audience?: string) => ({ contentType: "application/x-minik-plan", ...(audience ? { customMetadata: { audience } } : {}) });
    await assertSucceeds(uploadBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12345.minikplan`), bytes(100), meta()));
    await assertSucceeds(uploadBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12346.minikplan`), bytes(100), meta("friends")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12347.minikplan`), bytes(100), meta("public")));
    await assertSucceeds(uploadBytes(ref(asAdult().storage(), `plans-incoming/${P.AD}/plan12348.minikplan`), bytes(100), meta("public")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12349.minikplan`), bytes(64 * 1024 + 1), meta()));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12350.minikplan`), bytes(100), { contentType: "text/html" }));
    await assertFails(uploadBytes(ref(asChild("S").storage(), `plans-incoming/${P.K}/plan12351.minikplan`), bytes(100), meta()));
    await assertFails(uploadBytes(ref(asChild("N").storage(), `plans-incoming/${P.N}/plan12352.minikplan`), bytes(100), meta()));
    await assertFails(getBytes(ref(asChild("K").storage(), `plans-incoming/${P.K}/plan12345.minikplan`)));
  });
  it("onayli plan dosyasi: kitleye gore okunur; yazilamaz", async () => {
    await putAdmin("plans/plFriends/plan.minikplan");
    await putAdmin("plans/plPending/plan.minikplan");
    await putAdmin("plans/plPublic/plan.minikplan");
    await assertSucceeds(getBytes(ref(asChild("F").storage(), "plans/plFriends/plan.minikplan")));
    await assertSucceeds(getBytes(ref(asChild("K").storage(), "plans/plPending/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("F").storage(), "plans/plPending/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("S").storage(), "plans/plFriends/plan.minikplan")));
    await assertSucceeds(getBytes(ref(asAdult().storage(), "plans/plPublic/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("K").storage(), "plans/plPublic/plan.minikplan")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), "plans/plFriends/plan.minikplan"), bytes(4)));
  });
  it("veri indirme paketi yalnizca sahibine", async () => {
    await putAdmin(`exports/${U.K}/r1.zip`, "application/zip");
    await assertSucceeds(getBytes(ref(asChild("K").storage(), `exports/${U.K}/r1.zip`)));
    await assertFails(getBytes(ref(asChild("S").storage(), `exports/${U.K}/r1.zip`)));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `exports/${U.K}/r2.zip`), bytes(4)));
  });
  it("eslesmeyen her yol kapali", async () => {
    await assertFails(uploadBytes(ref(asChild("K").storage(), "rastgele/dosya.bin"), bytes(4)));
    await assertFails(getBytes(ref(asChild("K").storage(), "rastgele/dosya.bin")));
  });
});

// ---- Weekly theme showcase, Discover and curation (B5; ADR 0010) -------------------------------------------------------

const FORBIDDEN_RANK = ["rank", "score", "votes", "vote", "likes", "like", "points", "count", "popularity", "trending", "top", "winner", "place"];

async function seedShowcase(): Promise<void> {
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const entry = (id: string, d: Record<string, unknown>) => setDoc(doc(db, `showcaseEntries/${id}`), { week: 5, publishedAt: 1, ...d });
    await entry("scPlanFr", { ownerId: P.K, kind: "plan", planId: "plFriends", status: "approved", audience: "friends", ownerBand: "under_13" });
    await entry("scPhotoPend", { ownerId: P.K, kind: "photo", status: "pending", audience: "friends", ownerBand: "under_13" });
    await entry("scPlanOnPending", { ownerId: P.K, kind: "plan", planId: "plPending", status: "approved", audience: "friends", ownerBand: "under_13" });
    await entry("scAdultPub", { ownerId: P.AD, kind: "photo", status: "approved", audience: "public", ownerBand: "adult" });
    await entry("scCurKid", { ownerId: P.AD, kind: "photo", status: "approved", audience: "public", ownerBand: "adult", curated: true, kidSafe: true });
    await entry("scCurAdult", { ownerId: P.AD, kind: "photo", status: "approved", audience: "public", ownerBand: "adult", curated: true, kidSafe: false });
    await entry("scCurKidFriendsOnly", { ownerId: P.K, kind: "photo", status: "approved", audience: "friends", ownerBand: "under_13", curated: true, kidSafe: true });
    await setDoc(doc(db, "showcaseEntries/scPlanFr/stickers/pF"), { fromPlayerId: P.F, sticker: 1, at: 1 });
    await setDoc(doc(db, "publishedBlueprints/plCurKid"), { ownerId: P.AD, audience: "public", status: "approved", curated: true, kidSafe: true });
    await setDoc(doc(db, "publishedBlueprints/plCurAdult"), { ownerId: P.AD, audience: "public", status: "approved", curated: true, kidSafe: false });
    await setDoc(doc(db, "publishedBlueprints/plCurFriendsOnly"), { ownerId: P.K, audience: "friends", status: "approved", curated: true, kidSafe: true });
  });
}

describe("Firestore: haftalik vitrin (sunucu yazar; kitle kurali; siralama alani yok)", () => {
  beforeEach(seedShowcase);
  const can = (who: "K" | "F" | "S" | "N", id: string) => getDoc(doc(asChild(who).firestore(), `showcaseEntries/${id}`));

  it("sahip kendi ogesini her durumda okur; onaysiz (pending) oge arkadasa bile GORUNMEZ; onayli arkadas ogesi arkadasa gorunur, yabanciya gorunmez", async () => {
    await assertSucceeds(can("K", "scPlanFr"));
    await assertSucceeds(can("K", "scPhotoPend"));
    await assertFails(can("F", "scPhotoPend"));
    await assertSucceeds(can("F", "scPlanFr"));
    await assertFails(can("S", "scPlanFr"));
    await assertFails(can("N", "scPlanFr"));
    await assertFails(getDoc(doc(anon().firestore(), "showcaseEntries/scPlanFr")));
  });

  it("plan turu oge, bagli plan yayinda degilse (bekliyor/gizli) arkadasa gorunmez; sahibi okur", async () => {
    await assertFails(can("F", "scPlanOnPending"));
    await assertSucceeds(can("K", "scPlanOnPending"));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), "publishedBlueprints/plPending"), { status: "approved" })));
    await assertSucceeds(can("F", "scPlanOnPending"));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), "publishedBlueprints/plPending"), { status: "hidden" })));
    await assertFails(can("F", "scPlanOnPending"));
  });

  it("13 ALTI `public` goremez: herkese acik yetiskin ogesi yalniz yetiskin izleyiciye; kuratorlu secki 13 altina yalniz `cocuklara uygun`; onaysiz cocuk kuratorluden yararlanamaz", async () => {
    await assertFails(can("S", "scAdultPub"));
    await assertFails(can("F", "scAdultPub"));
    await assertSucceeds(getDoc(doc(asAdult().firestore(), "showcaseEntries/scAdultPub")));
    await assertSucceeds(can("S", "scCurKid"));
    await assertFails(can("S", "scCurAdult"));
    await assertSucceeds(getDoc(doc(asAdult().firestore(), "showcaseEntries/scCurAdult")));
    // Without consent (granted), curated content cannot be read either.
    await assertFails(can("N", "scCurKid"));
    // A child's friends-only item never reaches a stranger even if flagged as curated (bad data): curation applies only to `public` items.
    await assertFails(can("S", "scCurKidFriendsOnly"));
    // Without the `ab` claim, or if it is not adult (kids mode / claim), public and curated-but-not-suitable items cannot be read.
    await assertFails(getDoc(doc(env.authenticatedContext(U.F, { pid: P.F }).firestore(), "showcaseEntries/scCurAdult")));
    await assertFails(getDoc(doc(env.authenticatedContext(U.F, { pid: P.F, ab: "13_15" }).firestore(), "showcaseEntries/scAdultPub")));
  });

  it("yaziminin tamami kapali: sahip dahil kimse olusturamaz/guncelleyemez/silemez; tepkiler (stickers) istemciye tamamen kapali; moderator de yazamaz", async () => {
    for (const who of ["K", "F", "S"] as const) {
      const db = asChild(who).firestore();
      await assertFails(setDoc(doc(db, "showcaseEntries/yeni1"), { ownerId: P[who], kind: "plan", planId: "plFriends", status: "approved", audience: "friends", week: 5 }));
      await assertFails(updateDoc(doc(db, "showcaseEntries/scPlanFr"), { status: "approved" }));
      await assertFails(deleteDoc(doc(db, "showcaseEntries/scPlanFr")));
      await assertFails(getDoc(doc(db, "showcaseEntries/scPlanFr/stickers/pF")));
      await assertFails(setDoc(doc(db, `showcaseEntries/scPlanFr/stickers/${P[who]}`), { fromPlayerId: P[who], sticker: 1, at: 1 }));
    }
    await assertFails(setDoc(doc(asMod().firestore(), "showcaseEntries/yeni2"), { ownerId: P.K, kind: "photo", status: "approved" }));
    // The owner cannot add curated/score fields.
    for (const k of ["curated", "kidSafe", ...FORBIDDEN_RANK]) await assertFails(updateDoc(doc(asChild("K").firestore(), "showcaseEntries/scPlanFr"), { [k]: true }));
  });

  it("SIRALAMA/PUAN/OY ALANI YOK: sunucunun yazdigi oge belgelerinde yasak anahtar bulunmaz (tohum + kural erisimi)", async () => {
    const snap = await assertSucceeds(can("K", "scPlanFr"));
    for (const k of Object.keys(snap.data()!)) expect(FORBIDDEN_RANK, k).not.toContain(k);
  });

  it("Kesfet: kuratorlu + cocuklara uygun plan 13 altina okunur; uygun olmayan ve cocugun arkadas kitleli kuratorlu isaretli plani yabanciya okunmaz; yetiskin kuratorluyu okur", async () => {
    const plan = (who: "K" | "F" | "S" | "N", id: string) => getDoc(doc(asChild(who).firestore(), `publishedBlueprints/${id}`));
    await assertSucceeds(plan("S", "plCurKid"));
    await assertFails(plan("S", "plCurAdult"));
    await assertFails(plan("S", "plCurFriendsOnly"));
    await assertFails(plan("N", "plCurKid"));
    await assertSucceeds(getDoc(doc(asAdult().firestore(), "publishedBlueprints/plCurAdult")));
    // `public` (not curated) stays closed to under-13s (B4 rule).
    await assertFails(plan("S", "plPublic"));
  });
});

describe("Storage: vitrin fotografi ve kuratorlu plan dosyasi (B5)", () => {
  beforeEach(seedShowcase);
  const jpegMeta = (audience?: string) => ({ contentType: "image/jpeg", ...(audience ? { customMetadata: { audience } } : {}) });

  it("yukleme kutusu: onayli sahip (yayin izni) arkadas kitlesine 192 KB'a kadar JPEG; 13 alti `public` isteyemez; yetiskin ister; tur/boyut/ad/yabanci/onaysiz reddedilir; okunamaz", async () => {
    await assertSucceeds(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1234.jpg`), bytes(1000), jpegMeta()));
    await assertSucceeds(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1235.jpg`), bytes(1000), jpegMeta("friends")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1236.jpg`), bytes(1000), jpegMeta("public")));
    await assertSucceeds(uploadBytes(ref(asAdult().storage(), `showcase-incoming/${P.AD}/photo1237.jpg`), bytes(1000), jpegMeta("public")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1238.jpg`), bytes(192 * 1024 + 1), jpegMeta()));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1239.jpg`), bytes(1000), { contentType: "image/png" }));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/kisa.jpg`), bytes(1000), jpegMeta()));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1240.png`), bytes(1000), jpegMeta()));
    await assertFails(uploadBytes(ref(asChild("S").storage(), `showcase-incoming/${P.K}/photo1241.jpg`), bytes(1000), jpegMeta()));
    await assertFails(uploadBytes(ref(asChild("N").storage(), `showcase-incoming/${P.N}/photo1242.jpg`), bytes(1000), jpegMeta()));
    await assertFails(uploadBytes(ref(anon().storage(), `showcase-incoming/${P.K}/photo1243.jpg`), bytes(1000), jpegMeta()));
    await assertFails(getBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1234.jpg`)));
    // Without publish consent (publishPlans) it cannot be uploaded.
    await env.withSecurityRulesDisabled(async (c) => void (await setDoc(doc(c.firestore(), `accounts/${U.K}/consents/${P.K}`), { state: "granted", features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false }, policyVersion: "1", method: "t", at: 1 })));
    await assertFails(uploadBytes(ref(asChild("K").storage(), `showcase-incoming/${P.K}/photo1244.jpg`), bytes(1000), jpegMeta()));
  });

  it("yayinlanan foto: sahip ve moderator her durumda okur; arkadas YALNIZ onayliyi; yabanci okumaz; yazilamaz", async () => {
    await putAdmin("showcase/scPhotoPend/photo.jpg", "image/jpeg");
    await assertSucceeds(getBytes(ref(asChild("K").storage(), "showcase/scPhotoPend/photo.jpg")));
    await assertSucceeds(getBytes(ref(asMod().storage(), "showcase/scPhotoPend/photo.jpg")));
    await assertFails(getBytes(ref(asChild("F").storage(), "showcase/scPhotoPend/photo.jpg")));
    await env.withSecurityRulesDisabled(async (c) => void (await updateDoc(doc(c.firestore(), "showcaseEntries/scPhotoPend"), { status: "approved" })));
    await assertSucceeds(getBytes(ref(asChild("F").storage(), "showcase/scPhotoPend/photo.jpg")));
    await assertFails(getBytes(ref(asChild("S").storage(), "showcase/scPhotoPend/photo.jpg")));
    await assertFails(uploadBytes(ref(asChild("K").storage(), "showcase/scPhotoPend/photo.jpg"), bytes(4), jpegMeta()));
    await assertFails(uploadBytes(ref(asMod().storage(), "showcase/scPhotoPend/photo.jpg"), bytes(4), jpegMeta()));
  });

  it("`public` foto yalniz yetiskin izleyiciye; kuratorlu foto 13 altina yalniz `cocuklara uygun`; onaysiz cocuk okuyamaz", async () => {
    for (const id of ["scAdultPub", "scCurKid", "scCurAdult"]) await putAdmin(`showcase/${id}/photo.jpg`, "image/jpeg");
    await assertFails(getBytes(ref(asChild("S").storage(), "showcase/scAdultPub/photo.jpg")));
    await assertSucceeds(getBytes(ref(asAdult().storage(), "showcase/scAdultPub/photo.jpg")));
    await assertSucceeds(getBytes(ref(asChild("S").storage(), "showcase/scCurKid/photo.jpg")));
    await assertFails(getBytes(ref(asChild("S").storage(), "showcase/scCurAdult/photo.jpg")));
    await assertSucceeds(getBytes(ref(asAdult().storage(), "showcase/scCurAdult/photo.jpg")));
    await assertFails(getBytes(ref(asChild("N").storage(), "showcase/scCurKid/photo.jpg")));
    await assertFails(getBytes(ref(anon().storage(), "showcase/scCurKid/photo.jpg")));
  });

  it("rafa al: kuratorlu + `cocuklara uygun` plan dosyasi 13 altina okunur; uygun olmayan yalniz yetiskine; cocugun arkadas kitleli plani kuratorlu isaretli olsa da yabanciya gitmez", async () => {
    for (const id of ["plCurKid", "plCurAdult", "plCurFriendsOnly"]) await putAdmin(`plans/${id}/plan.minikplan`);
    await assertSucceeds(getBytes(ref(asChild("S").storage(), "plans/plCurKid/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("S").storage(), "plans/plCurAdult/plan.minikplan")));
    await assertSucceeds(getBytes(ref(asAdult().storage(), "plans/plCurAdult/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("S").storage(), "plans/plCurFriendsOnly/plan.minikplan")));
    await assertFails(getBytes(ref(asChild("N").storage(), "plans/plCurKid/plan.minikplan")));
  });
});
