import { initializeApp, getApps } from "firebase-admin/app";
import { Timestamp, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { FirestoreDb, StorageBlobs } from "../src/adapters/firestore-db";
import { DELETION, MS, RETENTION } from "../src/config";
import { paths, storagePaths, type Env } from "../src/handlers/common";
import { processDeletions, runCleanup } from "../src/handlers/lifecycle";
import type { Logger } from "../src/ports";

/**
 * Retention and scheduled deletion (compliance U-03) against the REAL Firestore + Storage emulator, WITH TIME ADVANCING: the Admin SDK adapters
 * (`FirestoreDb`, `StorageBlobs`) run with a fake clock; the same set of documents/files is scanned with `runCleanup` after 31 days, 181 days, 366 days and
 * 52 weeks. The Firestore TTL field (`expireAt`) is written as a Timestamp in the adapter and converted back to ms on read. Runs with `test:emulator`
 * (Java 21+); NEVER CONNECTS TO A REAL PROJECT (`minik-test`).
 */

const PROJECT = "minik-test";
let now = Date.now();
const clock = { nowMs: () => now };
const advance = (ms: number): void => {
  now += ms;
};
const log: Logger = { info: () => {}, warn: () => {}, error: () => {} };
let db: FirestoreDb;
let blobs: StorageBlobs;
let env: Env;
const fs = () => getFirestore();

beforeAll(() => {
  if (getApps().length === 0) initializeApp({ projectId: PROJECT, storageBucket: `${PROJECT}.appspot.com` });
  db = new FirestoreDb(fs(), () => now);
  blobs = new StorageBlobs(getStorage().bucket());
  env = { deps: { db, blobs, clock, ids: { random: () => "id" }, log } } as unknown as Env;
});

const put = (path: string): Promise<void> => blobs.put(path, new Uint8Array([1, 2, 3]), "application/octet-stream");
const gone = async (path: string): Promise<boolean> => (await blobs.get(path)) === undefined;

async function wipe(): Promise<void> {
  for (const col of ["visits", "reactions", "reports", "moderationQueue", "moderationDecisions", "appeals", "auditLog", "showcaseEntries", "players", "idempotency", "rateLimits", "publishedBlueprints", "deletionRequests", "accounts", "profiles", "islands"]) await fs().recursiveDelete(fs().collection(col));
  for (const prefix of ["saves/", "plans-incoming/", "showcase-incoming/", "showcase/", "plans/", "snapshots/", "exports/"]) for (const f of await blobs.list(prefix)) await blobs.delete(f.path);
  now = Date.now();
}
beforeEach(wipe);

describe("Firestore TTL alani (expireAt) baglayicida", () => {
  it("kurali olan koleksiyonda yazarken otomatik Timestamp olarak eklenir (sure + pay), okurken ms'ye doner; acik expireAt korunur; kurali olmayana dokunulmaz", async () => {
    await db.set("visits/v1", { visitorId: "a", hostId: "b", createdAtMs: now });
    const raw = (await fs().doc("visits/v1").get()).data()!;
    expect(raw["expireAt"]).toBeInstanceOf(Timestamp);
    expect((raw["expireAt"] as Timestamp).toMillis()).toBe(now + RETENTION.visitsMs + RETENTION.ttlGraceMs);
    expect((await db.get<{ expireAt: number }>("visits/v1"))?.expireAt).toBe(now + RETENTION.visitsMs + RETENTION.ttlGraceMs);
    await db.set("players/p1/inbox/r1", { at: now });
    expect(((await fs().doc("players/p1/inbox/r1").get()).data()!["expireAt"] as Timestamp).toMillis()).toBe(now + RETENTION.reactionsMs + RETENTION.ttlGraceMs);
    await db.set("showcaseEntries/e1", { ownerId: "p", expireAt: now + 5 });
    expect(((await fs().doc("showcaseEntries/e1").get()).data()!["expireAt"] as Timestamp).toMillis()).toBe(now + 5);
    await db.set("players/p2", { ownerUid: "u" });
    expect((await fs().doc("players/p2").get()).data()!["expireAt"]).toBeUndefined();
    // Also applies inside a transaction (rate limit counter).
    await db.runTransaction(async (tx) => void tx.set("rateLimits/r1", { windowStart: now, count: 1 }));
    expect(((await fs().doc("rateLimits/r1").get()).data()!["expireAt"] as Timestamp).toMillis()).toBe(now + MS.day + RETENTION.ttlGraceMs);
    // The numeric expireAt in the update patch is converted to a Timestamp.
    await db.update("showcaseEntries/e1", { expireAt: now + 99 });
    expect(((await fs().doc("showcaseEntries/e1").get()).data()!["expireAt"] as Timestamp).toMillis()).toBe(now + 99);
  });
});

describe("zamanlanmis temizlik: saklama tablosu, ZAMAN ILERLETMELI (emulator)", () => {
  async function seed(): Promise<void> {
    await db.set("players/p1", { ownerUid: "u1", ageBand: "under_13", createdAt: 1, trust: "plausible", flags: {}, visibility: "private" });
    await db.set("visits/v1", { visitorId: "p1", hostId: "p2", createdAtMs: now });
    await db.set("reactions/r1", { fromPlayerId: "p2", toPlayerId: "p1", createdAtMs: now });
    await db.set("players/p1/inbox/r1", { reactionId: "r1", at: now });
    await db.set("reports/rp1", { reporterPid: "p2", targetType: "profile", targetId: "p1", category: "other", createdAtMs: now });
    await db.set("moderationQueue/q1", { state: "decided", enqueuedAt: now, status: "approved", targetType: "plan", targetId: "x", ownerId: "p1" });
    await db.set("moderationQueue/q2", { state: "open", enqueuedAt: now });
    await db.set("moderationDecisions/d1", { queueId: "q1", at: now });
    await db.set("appeals/a1", { createdAt: now, status: "upheld" });
    await db.set("auditLog/l1", { at: now });
    // Showcase: this week's item; its lifetime is end of week + 52 weeks + margin.
    await db.set("showcaseEntries/sc1", { ownerId: "p1", week: 1, kind: "photo", status: "approved", audience: "friends", publishedAt: now, ownerBand: "under_13", expireAt: now + 7 * MS.day + RETENTION.showcaseArchiveMs + RETENTION.ttlGraceMs });
    await db.set("showcaseEntries/sc1/stickers/p2", { fromPlayerId: "p2", sticker: 1, at: now });
    await put(storagePaths.showcasePhoto("sc1"));
    await db.set(paths.plan("pl1"), { ownerId: "p1", status: "approved" });
    await put(storagePaths.plan("pl1"));
    await put("saves/p1/current.minik");
    await put("saves/p1/conflict/d-1.minik");
    await put("saves/p1/incoming/d-2.minik");
    await put("plans-incoming/p1/x.minikplan");
    await put("showcase-incoming/p1/x.jpg");
    await put("exports/u1/e.zip");
  }

  it("31 gun: ziyaret kaydi, catisma yedegi, yukleme kutulari, disa aktarma paketi (7 gun) gider; cikartma/sikayet/karar/vitrin/guncel kayit kalir", async () => {
    await seed();
    advance(31 * MS.day);
    const rep = await runCleanup(env);
    expect(await db.get("visits/v1")).toBeUndefined();
    expect(await gone("saves/p1/conflict/d-1.minik")).toBe(true);
    expect(await gone("saves/p1/incoming/d-2.minik")).toBe(true);
    expect(await gone("plans-incoming/p1/x.minikplan")).toBe(true);
    expect(await gone("showcase-incoming/p1/x.jpg")).toBe(true);
    expect(await gone("exports/u1/e.zip")).toBe(true);
    for (const k of ["reactions/r1", "players/p1/inbox/r1", "reports/rp1", "moderationQueue/q1", "moderationDecisions/d1", "appeals/a1", "auditLog/l1", "showcaseEntries/sc1", "showcaseEntries/sc1/stickers/p2", "players/p1"]) expect(await db.get(k), k).toBeDefined();
    expect(await gone("saves/p1/current.minik")).toBe(false);
    expect(await gone(storagePaths.showcasePhoto("sc1"))).toBe(false);
    expect(await gone(storagePaths.plan("pl1"))).toBe(false);
    expect(rep.docs["visits"]).toBe(1);
    expect(rep.blobs["conflict"]).toBe(1);
  });

  it("181 gun: cikartma ve gelen kutusu satiri gider (en cok 180 gun); sikayet/karar kayitlari (1 yil) kalir", async () => {
    await seed();
    advance(181 * MS.day);
    await runCleanup(env);
    expect(await db.get("reactions/r1")).toBeUndefined();
    expect(await db.get("players/p1/inbox/r1")).toBeUndefined();
    for (const k of ["reports/rp1", "moderationQueue/q1", "moderationDecisions/d1", "appeals/a1", "auditLog/l1", "showcaseEntries/sc1"]) expect(await db.get(k), k).toBeDefined();
  });

  it("366 gun: sikayet ve KARAR kayitlari (karara baglanmis kuyruk, karar, kapanmis itiraz, denetim) gider; ACIK kuyruk kalemi kalir", async () => {
    await seed();
    advance(366 * MS.day);
    await runCleanup(env);
    for (const k of ["reports/rp1", "moderationQueue/q1", "moderationDecisions/d1", "appeals/a1", "auditLog/l1"]) expect(await db.get(k), k).toBeUndefined();
    expect(await db.get("moderationQueue/q2")).toBeDefined();
    expect(await db.get("showcaseEntries/sc1")).toBeDefined();
  });

  it("52 hafta + pay sonra: vitrin ogesi, tepkileri ve fotografi gider; yetim dosyalar (belgesiz plan/vitrin, sahipsiz kayit) silinir", async () => {
    await seed();
    await put("showcase/yetim1/photo.jpg");
    await put("plans/yetimPlan/plan.minikplan");
    await put("saves/yetimOyuncu/current.minik");
    advance(7 * MS.day + RETENTION.showcaseArchiveMs + RETENTION.ttlGraceMs + MS.day);
    const rep = await runCleanup(env);
    expect(await db.get("showcaseEntries/sc1")).toBeUndefined();
    expect(await db.get("showcaseEntries/sc1/stickers/p2")).toBeUndefined();
    expect(await gone(storagePaths.showcasePhoto("sc1"))).toBe(true);
    expect(await gone("showcase/yetim1/photo.jpg")).toBe(true);
    expect(await gone("plans/yetimPlan/plan.minikplan")).toBe(true);
    expect(await gone("saves/yetimOyuncu/current.minik")).toBe(true);
    // The owned player's current save and the documented blueprint file remain.
    expect(await gone("saves/p1/current.minik")).toBe(false);
    expect(await gone(storagePaths.plan("pl1"))).toBe(false);
    expect(rep.blobs["orphanShowcase"]).toBeGreaterThanOrEqual(1);
  });

  it("silinen hesap/profil: istek -> 30 gun penceresi icinde veri durur -> pencere sonrasi kalici silme (plan + vitrin dosyalari, cikartmalar dahil)", async () => {
    await seed();
    await db.set("accounts/u1", { profiles: ["p1"], locale: "tr", policyVersion: "1", createdAt: 1, deletion: { state: "requested", requestId: "d1" } });
    await db.set("deletionRequests/d1", { uid: "u1", scope: "profile", playerId: "p1", immediate: false, state: "requested", createdAt: now, executeAfter: now + DELETION.graceMs });
    await db.set("showcaseEntries/sc9/stickers/p1", { fromPlayerId: "p1", sticker: 2, at: now });
    await db.set("showcaseEntries/sc9", { ownerId: "p9", week: 1, kind: "photo", status: "approved", audience: "friends", publishedAt: now, ownerBand: "under_13" });
    advance(DELETION.graceMs - MS.day);
    expect(await processDeletions(env)).toBe(0);
    expect(await db.get(paths.plan("pl1"))).toBeDefined();
    advance(2 * MS.day);
    expect(await processDeletions(env)).toBe(1);
    expect(await db.get(paths.plan("pl1"))).toBeUndefined();
    expect(await gone(storagePaths.plan("pl1"))).toBe(true);
    expect(await db.get("showcaseEntries/sc1")).toBeUndefined();
    expect(await gone(storagePaths.showcasePhoto("sc1"))).toBe(true);
    expect(await gone("saves/p1/current.minik")).toBe(true);
    // The sticker they left on someone else's item is gone too; someone else's item remains.
    expect(await db.get("showcaseEntries/sc9/stickers/p1")).toBeUndefined();
    expect(await db.get("showcaseEntries/sc9")).toBeDefined();
    expect(await db.get("players/p1")).toBeUndefined();
  });
});
