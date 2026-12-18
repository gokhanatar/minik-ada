import { compareContentVersion, exportIsland, importIsland, saveMetaOf, sha256, toHex } from "@minik/core";
import { SyncBeginRequest, type SaveMetaWire, type SyncBeginResponse } from "@minik/schema";
import type { SaveRoot } from "@minik/schema";
import { DEFAULT_PLAUSIBILITY, LIMITS, type Visibility } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { validateFullSaveUpload, validateSnapshotUpload } from "../pure/validate";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { DeviceDoc, IslandMetaDoc, ModerationQueueItem, PearlBalanceDoc, PearlLedgerEntry, PlayerDoc, SaveMetaDoc } from "../types";
import { hasConsent, paths, rateLimit, requireProfile, storagePaths, walletMirror, type Env } from "./common";

export type VectorOrder = "equal" | "ahead" | "behind" | "concurrent";

/** Version vector comparison `cmp(a, b)` (docs/40 s3.4); a missing entry is 0. Same meaning as in `@minik/services`. */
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

const DEVICE_ID = /^[0-9a-f-]{36}$/;

/** `SaveMeta` in the wire contract from the server document (storage fields are not exposed). */
export function pickMeta(d: SaveMetaWire): SaveMetaWire {
  return { playerId: d.playerId, deviceId: d.deviceId, seq: d.seq, vv: { ...d.vv }, checksum: d.checksum, size: d.size, saveVersion: d.saveVersion, contentVersion: d.contentVersion, as: d.as, playTimeSec: d.playTimeSec, objectCount: d.objectCount, lastChangeAt: d.lastChangeAt };
}

/** Element-wise maximum (docs/40 s3.5 rule 3). */
export function mergeVv(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/** Metadata produced from a stored save file (history/conflict); null if the file cannot be read. */
export function metaOfStoredSave(env: Env, bytes: Uint8Array, deviceId: string, nowMs: number): SaveMetaWire | null {
  const res = importIsland(bytes, { content: env.content, contentVersion: env.contentVersion, expectKind: "island_full" });
  if (!res.ok || !res.profile) return null;
  return { ...saveMetaOf(res.profile, bytes, res.profile.meta.sync.vector, nowMs), deviceId };
}

/** `syncBegin`: decision + upload ticket (docs/40 s3.4 steps 1-2). The payload format is shared with `@minik/schema` sync-wire. */
export async function syncBegin(env: Env, caller: Caller, raw: unknown): Promise<Res<SyncBeginResponse>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = SyncBeginRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const meta = input.meta;
  const pid = me.value.id;
  if (meta.playerId !== pid) return fail("not_owner");
  if (!DEVICE_ID.test(meta.deviceId)) return fail("bad_request");
  if (!(await hasConsent(env.deps, caller.uid, pid, "cloudSave"))) return fail("consent_required");
  const rl = await rateLimit(env.deps, "syncBegin", pid);
  if (!rl.ok) return rl;
  const server = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const prev = await db.get<DeviceDoc>(paths.device(pid, meta.deviceId));
  const base: DeviceDoc = { platform: input.platform ?? "web", lastSeq: meta.seq, lastAckSeq: prev?.lastAckSeq ?? 0, syncState: "ok", lastSyncAt: clock.nowMs(), lastRequestId: input.requestId };
  const uploadPath = storagePaths.incoming(pid, meta.deviceId, meta.seq);
  const ticket = { uploadPath, checksum: meta.checksum, maxBytes: LIMITS.saveMaxBytes };
  const issue = async (): Promise<void> => void (await db.set(paths.device(pid, meta.deviceId), { ...base, ticketSeq: meta.seq, ticketChecksum: meta.checksum } satisfies DeviceDoc));
  if (!server) {
    await issue();
    return ok({ decision: "first", ticket, downloadPath: null, server: null });
  }
  await db.set(paths.device(pid, meta.deviceId), base);
  const serverMeta = pickMeta(server);
  // The save on the server is from a newer content version: neither push nor pull; local play continues (docs/40 s5).
  if (compareContentVersion(server.contentVersion, input.appContentVersion) > 0) return ok({ decision: "deferred", ticket: null, downloadPath: null, server: serverMeta });
  const cmp = compareVectors(meta.vv, server.vv);
  switch (cmp) {
    case "equal":
      return ok({ decision: "equal", ticket: null, downloadPath: null, server: serverMeta });
    case "ahead":
      await issue();
      return ok({ decision: "ahead", ticket, downloadPath: null, server: serverMeta });
    case "behind":
      return ok({ decision: "behind", ticket: null, downloadPath: server.storagePath, server: serverMeta });
    case "concurrent":
      // Conflict: the local branch is placed under `conflict/`, both branches are kept; the choice is made on the client screen (docs/40 s3.4 step 5', s3.5).
      await issue();
      return ok({ decision: "concurrent", ticket, downloadPath: server.storagePath, server: serverMeta });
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

/** Storage trigger `onSaveUploaded` (docs/40 s3.4 steps 4-5). Idempotent: the file is deleted after processing. */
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

  // Ticket: the upload must be the same bytes as the checksum declared in `syncBegin` (docs/40 s3.4 steps 2 and 4).
  const checksum = toHex(sha256(bytes));
  const ticketed = await db.get<DeviceDoc>(paths.device(pid, did));
  if (ticketed?.ticketSeq === seq && ticketed.ticketChecksum !== undefined && ticketed.ticketChecksum !== checksum) {
    await mark({ lastResult: "rejected", lastError: "checksum_mismatch" });
    return done({ outcome: "rejected", reason: "checksum_mismatch", trust: null, flags: [] });
  }

  const v = validateFullSaveUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) }, clock.nowMs(), env.limits);
  if (!v.ok) {
    log.warn("save_rejected", { pid, code: v.code });
    await mark({ lastResult: "rejected", lastError: v.code });
    return done({ outcome: "rejected", reason: v.code, trust: null, flags: [] });
  }
  const profile = v.value.profile;
  if (!profile) return done({ outcome: "rejected", reason: "no_profile", trust: null, flags: [] });
  // Identity: the player and device sequence in the file must match the path/ticket (prevents writing to someone else's path).
  // `deviceId` is not in PRIV (core export drops the device identity); the device is verified from its own entry
  // in the version vector (`vv[deviceId] == seq`).
  const fileVv = profile.meta.sync.vector;
  if (profile.meta.playerId !== pid || profile.meta.seq !== seq || fileVv[did] !== seq) return done({ outcome: "rejected", reason: "identity_mismatch", trust: null, flags: [] });

  const pl = v.value.plausibility;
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

  // Promotion: compare again inside the transaction (another device may have pushed in between).
  const promoted = await db.runTransaction<boolean>(async (tx) => {
    const cur = await tx.get<SaveMetaDoc>(paths.saveMeta(pid));
    const dev = (await tx.get<DeviceDoc>(paths.device(pid, did))) ?? { platform: "web", lastSeq: seq, lastAckSeq: 0, lastSyncAt: clock.nowMs() };
    if (cur && compareVectors(fileVv, cur.vv) !== "ahead") return false;
    const history = cur ? [{ seq: cur.seq, deviceId: cur.deviceId, storagePath: storagePaths.history(pid, cur.seq) }, ...cur.history].slice(0, LIMITS.historyKeep) : [];
    const meta: SaveMetaDoc = { ...saveMetaOf(profile, bytes, fileVv, clock.nowMs()), deviceId: did, storagePath: storagePaths.current(pid), updatedAt: clock.nowMs(), history };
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

/** Wallet birth: once per `playerId`, `min(localPearls, cap)` (docs/40 s3.6). After that the Pearls in the file are ignored. */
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

/** A child profile cannot go public; the effective visibility is restricted (docs/29 s3.11). */
export function effectiveVisibility(p: Pick<PlayerDoc, "ageBand" | "visibility" | "flags">): Visibility {
  if (p.visibility === "public") return p.ageBand === "adult" && p.flags["adultVerified"] === true ? "public" : "friends";
  return p.visibility;
}

/** Snapshot publishing pipeline (docs/29 s3.9, docs/33 s3.4): derive -> validate -> pre-review -> publish. */
export async function snapshotPublish(env: Env, pid: string, profile: SaveRoot): Promise<Res<{ ver: number; status: IslandMetaDoc["status"] }>> {
  const { db, blobs, clock } = env.deps;
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player) return fail("no_player");
  const vis = effectiveVisibility(player);
  if (vis === "private") return fail("not_visible");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "friendsVisit"))) return fail("consent_required");
  const rl = await rateLimit(env.deps, "snapshotPublish", pid);
  if (!rl.ok) return rl;

  // Drawings do not go into the published snapshot (docs/32 s3.8 default).
  const bytes = exportIsland(profile, { exportedAt: clock.nowMs(), appVersion: env.appVersion, platform: "build", includeDrawings: false });
  const v = validateSnapshotUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) });
  if (!v.ok) return fail(v.code, v.detail);

  const prev = await db.get<IslandMetaDoc>(paths.island(pid));
  const ver = Math.max(prev?.snapshotVer ?? 0, prev?.pendingVer ?? 0) + 1;
  const path = storagePaths.snapshot(pid, ver);
  await blobs.put(path, bytes, "application/x-minik-island");

  // A name that failed the name filter was dropped (core importIsland `droppedNames`): human review is required.
  const needsHuman = v.value.report.droppedNames > 0 || vis === "public";
  const status: IslandMetaDoc["status"] = needsHuman ? "pending" : "approved";
  const base: IslandMetaDoc = { snapshotVer: prev?.snapshotVer ?? 0, storagePath: prev?.storagePath ?? "", visibility: vis, status: prev?.status ?? "pending", contentVersion: env.contentVersion, publishedAt: prev?.publishedAt ?? 0 };
  if (status === "approved") {
    await db.set(paths.island(pid), { ...base, snapshotVer: ver, storagePath: path, status: "approved", publishedAt: clock.nowMs() } satisfies IslandMetaDoc);
    await db.update(paths.profile(pid), { snapshotVer: ver });
    // The last approved + 1 previous are kept.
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
