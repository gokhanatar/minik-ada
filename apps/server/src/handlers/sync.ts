import { exportIsland, sha256, toHex } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { DEFAULT_PLAUSIBILITY, LIMITS, type Visibility } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { validateFullSaveUpload, validateSnapshotUpload } from "../pure/validate";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { DeviceDoc, IslandMetaDoc, ModerationQueueItem, PearlBalanceDoc, PearlLedgerEntry, PlayerDoc, SaveMetaDoc } from "../types";
import { hasConsent, paths, rateLimit, requireProfile, storagePaths, walletMirror, type Env } from "./common";

export type VectorOrder = "equal" | "ahead" | "behind" | "concurrent";

/** Surum vektoru karsilastirmasi `cmp(a, b)` (docs/40 s3.4); eksik giris 0. `@minik/services` ile ayni anlam. */
export function compareVectors(a: Record<string, number>, b: Record<string, number>): VectorOrder {
  let aG = false;
  let bG = false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? 0;
    const y = b[k] ?? 0;
    if (x > y) aG = true;
    if (y > x) bG = true;
  }
  return aG && bG ? "concurrent" : aG ? "ahead" : bG ? "behind" : "equal";
}

export type SyncDecision = "first" | "up_to_date" | "push" | "pull" | "conflict";
export interface SyncBeginInput {
  requestId: string;
  deviceId: string;
  platform: "ios" | "android" | "web";
  seq: number;
  vv: Record<string, number>;
}
export interface SyncBeginResult {
  decision: SyncDecision;
  uploadPath: string | null;
  downloadPath: string | null;
  maxBytes: number;
}

const DEVICE_ID = /^[0-9a-f-]{36}$/;

/** `syncBegin`: karar + yukleme bileti (docs/40 s3.4 adim 1-2). Kayit dosyasi Storage kurallariyla yuklenir. */
export async function syncBegin(env: Env, caller: Caller, input: SyncBeginInput): Promise<Res<SyncBeginResult>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!DEVICE_ID.test(input.deviceId) || !Number.isInteger(input.seq) || input.seq < 0) return fail("bad_request");
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "cloudSave"))) return fail("consent_required");
  const rl = await rateLimit(env.deps, "syncBegin", me.value.id);
  if (!rl.ok) return rl;
  const pid = me.value.id;
  const server = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const dev: DeviceDoc = { platform: input.platform, lastSeq: input.seq, lastAckSeq: (await db.get<DeviceDoc>(paths.device(pid, input.deviceId)))?.lastAckSeq ?? 0, syncState: "ok", lastSyncAt: clock.nowMs(), lastRequestId: input.requestId };
  await db.set(paths.device(pid, input.deviceId), dev);
  const ticket = storagePaths.incoming(pid, input.deviceId, input.seq);
  if (!server) return ok({ decision: "first", uploadPath: ticket, downloadPath: null, maxBytes: LIMITS.saveMaxBytes });
  const cmp = compareVectors(input.vv, server.vv);
  switch (cmp) {
    case "equal":
      return ok({ decision: "up_to_date", uploadPath: null, downloadPath: null, maxBytes: LIMITS.saveMaxBytes });
    case "ahead":
      return ok({ decision: "push", uploadPath: ticket, downloadPath: null, maxBytes: LIMITS.saveMaxBytes });
    case "behind":
      return ok({ decision: "pull", uploadPath: null, downloadPath: server.storagePath, maxBytes: LIMITS.saveMaxBytes });
    case "concurrent":
      // Cakisma: iki dal da saklanir; istemci ekraninda secim yapilir (docs/40 s3.5).
      return ok({ decision: "conflict", uploadPath: ticket, downloadPath: server.storagePath, maxBytes: LIMITS.saveMaxBytes });
  }
}

export type UploadOutcome = "promoted" | "equal" | "conflict" | "rejected";
export interface UploadResult {
  outcome: UploadOutcome;
  reason: string | null;
  trust: PlayerDoc["trust"] | null;
  flags: string[];
}

const INCOMING = /^saves\/([0-9a-f-]{36})\/incoming\/([0-9a-f-]{36})-(\d+)\.minik$/;

/** Storage tetikleyicisi `onSaveUploaded` (docs/40 s3.4 adim 4-5). Idempotent: dosya islendikten sonra silinir. */
export async function onSaveUploaded(env: Env, path: string): Promise<UploadResult> {
  const { db, blobs, clock, log } = env.deps;
  const m = INCOMING.exec(path);
  if (!m) return { outcome: "rejected", reason: "bad_path", trust: null, flags: [] };
  const pid = m[1]!;
  const did = m[2]!;
  const seq = Number(m[3]);
  const done = async (r: UploadResult): Promise<UploadResult> => {
    await blobs.delete(path);
    return r;
  };
  const bytes = await blobs.get(path);
  if (!bytes) return { outcome: "rejected", reason: "missing", trust: null, flags: [] };
  const mark = async (patch: Partial<DeviceDoc>): Promise<void> => {
    const cur = (await db.get<DeviceDoc>(paths.device(pid, did))) ?? { platform: "web" as const, lastSeq: seq, lastAckSeq: 0, syncState: "ok" as const, lastSyncAt: clock.nowMs() };
    await db.set(paths.device(pid, did), { ...cur, ...patch });
  };
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return done({ outcome: "rejected", reason: "no_player", trust: null, flags: [] });
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "cloudSave"))) return done({ outcome: "rejected", reason: "consent_required", trust: null, flags: [] });

  const v = validateFullSaveUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) }, clock.nowMs(), env.limits);
  if (!v.ok) {
    log.warn("save_rejected", { pid, code: v.code });
    await mark({ lastResult: "rejected", lastError: v.code });
    return done({ outcome: "rejected", reason: v.code, trust: null, flags: [] });
  }
  const profile = v.value.profile;
  if (!profile) return done({ outcome: "rejected", reason: "no_profile", trust: null, flags: [] });
  // Kimlik: dosyadaki oyuncu ve cihaz sirasi, yol/bilet ile ayni olmali (baskasinin yoluna yazma engeli).
  // `deviceId` PRIV'de yoktur (core disa aktarma cihaz kimligini dusurur); cihaz, surum vektorundeki
  // kendi girisinden (`vv[deviceId] == seq`) dogrulanir.
  const fileVv = profile.meta.sync.vector;
  if (profile.meta.playerId !== pid || profile.meta.seq !== seq || fileVv[did] !== seq) return done({ outcome: "rejected", reason: "identity_mismatch", trust: null, flags: [] });

  const pl = v.value.plausibility;
  const checksum = toHex(sha256(bytes));
  const decision = await db.runTransaction<"first" | "ahead" | "equal" | "behind" | "concurrent">(async (tx) => {
    const cur = await tx.get<SaveMetaDoc>(paths.saveMeta(pid));
    if (!cur) return "first";
    return compareVectors(fileVv, cur.vv);
  });

  if (decision === "equal" || decision === "behind") {
    await mark({ lastResult: "equal", ...(decision === "equal" ? { lastAckSeq: seq } : {}) });
    return done({ outcome: "equal", reason: null, trust: pl.trust, flags: pl.flags });
  }
  if (decision === "concurrent") {
    await blobs.move(path, storagePaths.conflict(pid, did, seq));
    await mark({ syncState: "conflict", lastResult: "conflict" });
    return { outcome: "conflict", reason: null, trust: pl.trust, flags: pl.flags };
  }

  // Terfi: islem icinde yeniden karsilastir (arada baska cihaz itmis olabilir).
  const promoted = await db.runTransaction<boolean>(async (tx) => {
    const cur = await tx.get<SaveMetaDoc>(paths.saveMeta(pid));
    const dev = (await tx.get<DeviceDoc>(paths.device(pid, did))) ?? { platform: "web", lastSeq: seq, lastAckSeq: 0, lastSyncAt: clock.nowMs() };
    if (cur && compareVectors(fileVv, cur.vv) !== "ahead") return false;
    const history = cur ? [{ seq: cur.seq, storagePath: storagePaths.history(pid, cur.seq) }, ...cur.history].slice(0, LIMITS.historyKeep) : [];
    const meta: SaveMetaDoc = { seq, vv: fileVv, checksum, storagePath: storagePaths.current(pid), updatedAt: clock.nowMs(), history };
    tx.set(paths.saveMeta(pid), meta);
    tx.set(paths.device(pid, did), { ...dev, lastAckSeq: seq, syncState: "ok", lastResult: "promoted", lastSyncAt: clock.nowMs() } satisfies DeviceDoc);
    tx.update(paths.player(pid), { trust: pl.trust, flags: { ...player.flags, ...Object.fromEntries(pl.flags.map((f) => [f, true])) } });
    return true;
  });
  if (!promoted) {
    await blobs.move(path, storagePaths.conflict(pid, did, seq));
    await mark({ syncState: "conflict", lastResult: "conflict" });
    return { outcome: "conflict", reason: "raced", trust: pl.trust, flags: pl.flags };
  }
  const prev = (await db.get<SaveMetaDoc>(paths.saveMeta(pid)))!;
  const old = await blobs.get(storagePaths.current(pid));
  if (old && prev.history[0]) await blobs.put(prev.history[0].storagePath, old, "application/x-minik-island");
  await blobs.move(path, storagePaths.current(pid));
  const keep = new Set(prev.history.map((h) => h.storagePath));
  for (const f of await blobs.list(`saves/${pid}/history/`)) if (!keep.has(f.path)) await blobs.delete(f.path);

  await walletGenesis(env, pid, profile, pl.clippedPearls);
  await snapshotPublish(env, pid, profile).catch((e: unknown) => log.warn("snapshot_publish_failed", { pid, e: String(e) }));
  return { outcome: "promoted", reason: null, trust: pl.trust, flags: pl.flags };
}

/** Cuzdan dogusu: `playerId` basina bir kez, `min(yerelInci, sinir)` (docs/40 s3.6). Sonrasinda dosyadaki Inci yok sayilir. */
async function walletGenesis(env: Env, pid: string, profile: SaveRoot, clipped: number | null): Promise<void> {
  const { db, clock } = env.deps;
  const lim = env.limits ?? DEFAULT_PLAUSIBILITY;
  const ix = profile.idTable.indexOf(lim.pearlCurrencyId);
  const local = ix >= 0 ? (profile.wallet.currencies[String(ix)] ?? 0) : 0;
  const amount = Math.min(local, clipped ?? lim.maxPearls, lim.maxPearls);
  await db.runTransaction(async (tx) => {
    if (await tx.get(paths.pearlBalance(pid))) return;
    const now = clock.nowMs();
    tx.set(paths.pearlBalance(pid), { balance: amount, updatedAt: now } satisfies PearlBalanceDoc);
    tx.set(paths.wallet(pid), walletMirror(amount, undefined, now));
    tx.set(paths.pearlEntry(pid, "genesis"), { kind: "genesis", amount, txId: null, productId: null, at: now } satisfies PearlLedgerEntry);
  });
}

/** Cocuk profili herkese aciga cikamaz; etkin gorunurluk kisitlanir (docs/29 s3.11). */
export function effectiveVisibility(p: Pick<PlayerDoc, "ageBand" | "visibility" | "flags">): Visibility {
  if (p.visibility === "public") return p.ageBand === "adult" && p.flags["adultVerified"] === true ? "public" : "friends";
  return p.visibility;
}

/** Anlik goruntu yayin hatti (docs/29 s3.9, docs/33 s3.4): turet -> dogrula -> on denetim -> yayinla. */
export async function snapshotPublish(env: Env, pid: string, profile: SaveRoot): Promise<Res<{ ver: number; status: IslandMetaDoc["status"] }>> {
  const { db, blobs, clock } = env.deps;
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player) return fail("no_player");
  const vis = effectiveVisibility(player);
  if (vis === "private") return fail("not_visible");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "friendsVisit"))) return fail("consent_required");
  const rl = await rateLimit(env.deps, "snapshotPublish", pid);
  if (!rl.ok) return rl;

  // Cizimler yayinlanan goruntuye girmez (docs/32 s3.8 varsayilan).
  const bytes = exportIsland(profile, { exportedAt: clock.nowMs(), appVersion: env.appVersion, platform: "build", includeDrawings: false });
  const v = validateSnapshotUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) });
  if (!v.ok) return fail(v.code, v.detail);

  const prev = await db.get<IslandMetaDoc>(paths.island(pid));
  const ver = Math.max(prev?.snapshotVer ?? 0, prev?.pendingVer ?? 0) + 1;
  const path = storagePaths.snapshot(pid, ver);
  await blobs.put(path, bytes, "application/x-minik-island");

  // Ad suzgecinden gecemeyen ad dusurulmus (core importIsland `droppedNames`): insan incelemesi gerekir.
  const needsHuman = v.value.report.droppedNames > 0 || vis === "public";
  const status: IslandMetaDoc["status"] = needsHuman ? "pending" : "approved";
  const base: IslandMetaDoc = { snapshotVer: prev?.snapshotVer ?? 0, storagePath: prev?.storagePath ?? "", visibility: vis, status: prev?.status ?? "pending", contentVersion: env.contentVersion, publishedAt: prev?.publishedAt ?? 0 };
  if (status === "approved") {
    await db.set(paths.island(pid), { ...base, snapshotVer: ver, storagePath: path, status: "approved", publishedAt: clock.nowMs() } satisfies IslandMetaDoc);
    await db.update(paths.profile(pid), { snapshotVer: ver });
    // Son onayli + 1 onceki saklanir.
    for (const f of await blobs.list(`snapshots/${pid}/`)) {
      const n = Number(/\/(\d+)\.minik$/.exec(f.path)?.[1] ?? -1);
      if (n >= 0 && n < ver - 1) await blobs.delete(f.path);
    }
  } else {
    await db.set(paths.island(pid), { ...base, pendingVer: ver } satisfies IslandMetaDoc);
    const item: ModerationQueueItem = buildQueueDoc({ targetType: "island", targetId: `${pid}:${ver}`, ownerId: pid, reason: needsHuman && vis === "public" ? "public_submit" : "name_pending", ownerAgeBand: player.ageBand, audience: vis === "public" ? "public" : "friends", nowMs: clock.nowMs() });
    await db.set(paths.queue(`island_${pid}_${ver}`), item);
  }
  return ok({ ver, status });
}
