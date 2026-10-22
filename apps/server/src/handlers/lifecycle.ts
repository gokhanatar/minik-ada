import { zipSync, strToU8 } from "fflate";
import { DELETION, MS, RETENTION } from "../config";
import { fail, ok, toMs, type Caller, type Res } from "../ports";
import { accountBlobPrefixes, COLLECTION_POLICY, playerBlobPrefixes } from "../pure/deletion";
import type { AccountDoc, ConsentDoc, DeletionRequestDoc, DeletionScope, PlayerDoc, ProfileCard, PublishedPlanDoc } from "../types";
import { idempotent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";

const reqPath = (id: string) => `deletionRequests/${id}`;

/**
 * `deletionRequests/{id}` olusturma tetikleyicisi. Istemci yalnizca `requested` + `immediate:false` yazabilir
 * (kural); burada sahiplik dogrulanir, 30 gunluk geri alma penceresi hesaplanir ve icerik HEMEN gizlenir.
 */
export async function onDeletionRequested(env: Env, requestId: string): Promise<Res<{ executeAfter: number }>> {
  const { db, clock } = env.deps;
  const r = await db.get<DeletionRequestDoc>(reqPath(requestId));
  if (!r || r.state !== "requested") return fail("invalid");
  const reject = async (code: string): Promise<Res<{ executeAfter: number }>> => {
    await db.delete(reqPath(requestId));
    return fail(code);
  };
  const scope: DeletionScope = r.scope;
  const targets = await resolveTargets(env, r.uid, scope, r.playerId);
  if (!targets) return reject("not_owner");
  const rl = await rateLimit(env.deps, "deletionRequest", r.uid);
  if (!rl.ok) return reject(rl.code);
  const executeAfter = clock.nowMs() + DELETION.graceMs;
  await db.update(reqPath(requestId), { createdAtMs: toMs(r.createdAt) || clock.nowMs(), executeAfter, immediate: false });
  await db.update(paths.account(r.uid), { deletion: { state: "requested", requestId } });
  for (const pid of targets) await hide(env, pid, true);
  return ok({ executeAfter });
}

/** E-posta onayi baglantisindan: 30 gun penceresinden feragat, en gec 72 saat (docs/33 s3.12). */
export async function deletionExpedite(env: Env, input: { requestId: string; uid: string }): Promise<Res<{ executeAfter: number }>> {
  const { db, clock } = env.deps;
  const r = await db.get<DeletionRequestDoc>(reqPath(input.requestId));
  if (!r || r.uid !== input.uid || r.state !== "requested") return fail("invalid");
  const createdAt = r.createdAtMs ?? clock.nowMs();
  const executeAfter = Math.min(r.executeAfter ?? Infinity, Math.max(clock.nowMs(), createdAt + DELETION.immediateMs));
  await db.update(reqPath(input.requestId), { executeAfter, immediate: true });
  return ok({ executeAfter });
}

/** Geri alma penceresi icinde iptal: profil yeniden gorunur olur (ada, sonraki yayinla yeniden onaylanir). */
export async function deletionCancel(env: Env, caller: Caller, requestId: string): Promise<Res<void>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  const r = await db.get<DeletionRequestDoc>(reqPath(requestId));
  if (!r || r.uid !== caller.uid || r.state !== "requested") return fail("invalid");
  if (clock.nowMs() >= (r.executeAfter ?? 0)) return fail("window_closed");
  const targets = (await resolveTargets(env, r.uid, r.scope, r.playerId)) ?? [];
  for (const pid of targets) await hide(env, pid, false);
  await db.update(reqPath(requestId), { state: "cancelled" });
  await db.update(paths.account(r.uid), { deletion: { state: "none", requestId: null } });
  return ok(undefined);
}

async function resolveTargets(env: Env, uid: string, scope: DeletionScope, playerId: string | null): Promise<string[] | null> {
  const { db } = env.deps;
  const acc = await db.get<AccountDoc>(paths.account(uid));
  if (!acc) return null;
  if (scope === "account") return [...acc.profiles];
  if (!playerId || !acc.profiles.includes(playerId)) return null;
  return [playerId];
}

/** Silme beklerken profil baskalarina gorunmez (cocuk korumasi: gorunurluk hemen kapanir). */
async function hide(env: Env, pid: string, hidden: boolean): Promise<void> {
  const { db } = env.deps;
  const p = await db.get<PlayerDoc>(paths.player(pid));
  if (!p) return;
  await db.update(paths.player(pid), { deleted: hidden, ...(hidden ? { visibility: "private" } : {}) });
  if (await db.get<ProfileCard>(paths.profile(pid))) await db.update(paths.profile(pid), { hidden });
  if (hidden && (await db.get(paths.island(pid)))) await db.update(paths.island(pid), { status: "hidden", visibility: "private" });
}

/** Tek bir profilin tum verisini `COLLECTION_POLICY` bildirimine gore siler. */
export async function purgePlayer(env: Env, pid: string, uid: string): Promise<{ docs: number; blobs: number }> {
  const { db, blobs } = env.deps;
  let docs = 0;
  let nBlobs = 0;
  // Karsi taraftaki arkadaslik ve engel girisleri: arkadaslik bitince aninda (docs/33 s4).
  for (const f of await db.query(`players/${pid}/friends`)) {
    await db.delete(paths.friend(f.id, pid));
    await db.delete(paths.block(f.id, pid));
  }
  for (const [col, pol] of Object.entries(COLLECTION_POLICY)) {
    if (pol.kind === "player-tree") docs += await db.deleteTree(`${col}/${pid}`);
    else if (pol.kind === "doc-by-player") docs += await db.deleteTree(`${col}/${pid}`);
    else if (pol.kind === "by-field") {
      for (const f of pol.fields) for (const d of await db.query(col, [{ field: f, op: "==", value: pid }])) docs += await db.deleteTree(`${col}/${d.id}`);
    }
  }
  // Satin alma kayitlari yasal olarak saklanir; kimlik alani bosaltilir.
  for (const d of await db.query("purchases", [{ field: "playerId", op: "==", value: pid }])) await db.update(`purchases/${d.id}`, { playerId: "" });
  // Moderasyon kuyrugunda sahibin kimligi anonimlesir.
  for (const d of await db.query("moderationQueue", [{ field: "ownerId", op: "==", value: pid }])) await db.update(`moderationQueue/${d.id}`, { ownerId: "" });
  for (const d of await db.query("appeals", [{ field: "ownerId", op: "==", value: pid }])) await db.update(`appeals/${d.id}`, { ownerId: "" });
  const plans = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: pid }]);
  const prefixes = [...plans.map((pl) => `plans/${pl.id}/`), ...playerBlobPrefixes(pid)];
  for (const prefix of prefixes) {
    for (const f of await blobs.list(prefix)) {
      await blobs.delete(f.path);
      nBlobs++;
    }
  }
  // Onay kaydi hesap altindadir.
  docs += await db.deleteTree(paths.consent(uid, pid));
  return { docs, blobs: nBlobs };
}

/** Zamanlanmis `processDeletions`: suresi dolan silme istekleri. Tekrar calistirilabilir (idempotent). */
export async function processDeletions(env: Env): Promise<number> {
  const { db, blobs, clock, log } = env.deps;
  const due = await db.query<DeletionRequestDoc>("deletionRequests", [
    { field: "state", op: "==", value: "requested" },
    { field: "executeAfter", op: "<=", value: clock.nowMs() },
  ]);
  let done = 0;
  for (const { id, data: r } of due) {
    const acc = await db.get<AccountDoc>(paths.account(r.uid));
    const targets = acc ? ((await resolveTargets(env, r.uid, r.scope, r.playerId)) ?? []) : [];
    for (const pid of targets) await purgePlayer(env, pid, r.uid);
    if (acc && r.scope === "profile") {
      await db.update(paths.account(r.uid), { profiles: acc.profiles.filter((p) => !targets.includes(p)), deletion: { state: "none", requestId: null } });
    }
    if (r.scope === "account") {
      for (const prefix of accountBlobPrefixes(r.uid)) for (const f of await blobs.list(prefix)) await blobs.delete(f.path);
      await db.deleteTree(paths.account(r.uid));
      await env.auth.deleteUser(r.uid).catch((e: unknown) => log.warn("auth_delete_failed", { uid: r.uid, e: String(e) }));
    }
    await db.update(reqPath(id), { state: "done", doneAt: clock.nowMs() });
    done++;
  }
  return done;
}

/** `exportData`: kullanici verisi indirme paketi (zip). Baskalarinin verisi icermez. */
export async function exportData(env: Env, caller: Caller, input: { requestId: string }): Promise<Res<{ path: string; bytes: number }>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const rl = await rateLimit(env.deps, "exportData", caller.uid);
  if (!rl.ok) return rl;
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    const pid = me.value.id;
    const acc = await db.get<AccountDoc>(paths.account(caller.uid));
    const consent = await db.get<ConsentDoc>(paths.consent(caller.uid, pid));
    const card = await db.get<ProfileCard>(paths.profile(pid));
    const friends = await db.query(`players/${pid}/friends`);
    const wallet = await db.get(paths.pearlBalance(pid));
    const ents = await db.get(paths.entitlements(pid));
    const dump = {
      exportedAt: clock.nowMs(),
      account: acc ? { locale: acc.locale, policyVersion: acc.policyVersion, createdAt: acc.createdAt } : null,
      player: { id: pid, ageBand: me.value.ageBand, createdAt: me.value.createdAt, visibility: me.value.visibility },
      profile: card,
      consent,
      friendCount: friends.length,
      pearls: wallet,
      entitlements: ents,
    };
    const files: Record<string, Uint8Array> = {
      "README.txt": strToU8("Minik veri indirme paketi. save/current.minik dosyasini oyunda 'Ice aktar' ile acabilirsin.\n"),
      "data.json": strToU8(JSON.stringify(dump, null, 2)),
    };
    const save = await blobs.get(storagePaths.current(pid));
    if (save) files["save/current.minik"] = save;
    const zip = zipSync(files, { level: 6 });
    const path = storagePaths.exportZip(caller.uid, input.requestId);
    await blobs.put(path, zip, "application/zip");
    return ok({ path, bytes: zip.length });
  });
}

export interface CleanupReport {
  docs: Record<string, number>;
  blobs: Record<string, number>;
}

/** Zamanlanmis `cleanup*` isleri (docs/40 s3.10, docs/33 s4 saklama sureleri). */
export async function runCleanup(env: Env): Promise<CleanupReport> {
  const { db, blobs, clock } = env.deps;
  const now = clock.nowMs();
  const rep: CleanupReport = { docs: {}, blobs: {} };
  const sweep = async (col: string, field: string, cutoff: number, extra: Array<{ field: string; op: "=="; value: unknown }> = []): Promise<void> => {
    const old = await db.query(col, [{ field, op: "<", value: cutoff }, ...extra], 500);
    for (const d of old) await db.deleteTree(`${col}/${d.id}`);
    rep.docs[col] = (rep.docs[col] ?? 0) + old.length;
  };
  await sweep("visits", "createdAtMs", now - RETENTION.visitsMs);
  await sweep("reactions", "createdAtMs", now - RETENTION.reactionsMs);
  await sweep("pairings", "expiresAt", now - RETENTION.pairingMs);
  await sweep("parentCodes", "expiresAt", now - RETENTION.pairingMs);
  await sweep("idempotency", "at", now - RETENTION.idempotencyMs);
  await sweep("rateLimits", "windowStart", now - MS.day);
  await sweep("reports", "createdAtMs", now - RETENTION.reportsMs);
  await sweep("deletionRequests", "doneAt", now - 90 * MS.day);
  // Bekleyen ebeveyn onayi suresi dolan istekler once `expired`, sonra silinir.
  const pending = await db.query<{ expiresAt: number }>("friendRequests", [{ field: "expiresAt", op: "<", value: now }, { field: "state", op: "==", value: "pending_parent" }], 500);
  for (const d of pending) await db.update(`friendRequests/${d.id}`, { state: "expired" });
  rep.docs["friendRequests"] = pending.length;
  const gone = await db.query("friendRequests", [{ field: "expiresAt", op: "<", value: now - RETENTION.pendingMs }], 500);
  for (const d of gone) await db.delete(`friendRequests/${d.id}`);
  // Uzun suredir kullanilmayan cihaz girisleri (180 gun).
  const idle = await db.queryGroup("devices", [{ field: "lastSyncAt", op: "<", value: now - RETENTION.deviceIdleMs }], 500);
  for (const d of idle) await db.delete(d.path);
  rep.docs["devices"] = idle.length;

  const sweepBlobs = async (key: string, prefix: string, match: RegExp, maxAgeMs: number): Promise<void> => {
    let n = 0;
    for (const f of await blobs.list(prefix)) {
      if (match.test(f.path) && now - f.updatedAt > maxAgeMs) {
        await blobs.delete(f.path);
        n++;
      }
    }
    rep.blobs[key] = n;
  };
  await sweepBlobs("incoming", "saves/", /\/incoming\//, RETENTION.incomingMs);
  await sweepBlobs("conflict", "saves/", /\/conflict\//, RETENTION.conflictMs);
  await sweepBlobs("planIncoming", "plans-incoming/", /.*/, RETENTION.incomingMs);
  await sweepBlobs("analytics", "analytics/", /.*/, RETENTION.analyticsMs);
  await sweepBlobs("exports", "exports/", /.*/, RETENTION.exportMs);
  await sweepBlobs("review", "review/", /.*/, RETENTION.reviewImagesMs);
  return rep;
}
