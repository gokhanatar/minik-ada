import { sha256, toHex } from "@minik/core";
import { LIMITS, STICKER_IDS, VISIBILITIES, type ConsentFeature, type Visibility } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { checkNameServer } from "../pure/moderation";
import type { ConsentDoc, DeletionRequestDoc, DeviceDoc, PlayerDoc, ReactionDoc, ReportDoc, SaveMetaDoc, VisitDoc } from "../types";
import { hasConsent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { onDeletionRequested } from "./lifecycle";
import { onReportCreated } from "./moderation";
import { friendRemove, onReactionCreated, onVisitCreated } from "./social";

/**
 * Istemci sozlesmesindeki (packages/services-firebase `CallableName`) geri kalan cagrilabilir islemciler.
 * Adlar ve yollar istemciyle birebir; kurallar tarafindaki yazma yetkisi degismez (hepsi Admin SDK).
 */

export async function consentGet(env: Env, caller: Caller): Promise<Res<ConsentDoc | null>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  return ok((await env.deps.db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id))) ?? null);
}

/** Onay baslatma: dogrulanabilir ebeveyn onayi (VPC) bekleme durumu. `granted` yalniz webhook ile gelir. */
export async function consentRequest(env: Env, caller: Caller, input: { features?: Partial<Record<ConsentFeature, boolean>>; method?: string }): Promise<Res<{ state: ConsentDoc["state"] }>> {
  const { db, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const cur = await db.get<ConsentDoc>(paths.consent(caller.uid, me.value.id));
  if (cur?.state === "granted") return ok({ state: "granted" });
  const doc: ConsentDoc & { requested: unknown } = { state: "pending_verification", features: {}, policyVersion: cur?.policyVersion ?? "0", method: String(input.method ?? "pending").slice(0, 32), at: clock.nowMs(), requested: input.features ?? {} };
  await db.set(paths.consent(caller.uid, me.value.id), doc);
  return ok({ state: "pending_verification" });
}

export async function accountDelete(env: Env, caller: Caller, input: { requestId: string }): Promise<Res<{ requestId: string; executeAfter: number }>> {
  const { db, clock } = env.deps;
  if (!caller.appCheck) return fail("app_check_required");
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(input.requestId)) return fail("bad_request_id");
  const req: DeletionRequestDoc = { uid: caller.uid, scope: "account", playerId: null, immediate: false, state: "requested", createdAt: clock.nowMs() };
  await db.set(`deletionRequests/${input.requestId}`, req);
  const r = await onDeletionRequested(env, input.requestId);
  return r.ok ? ok({ requestId: input.requestId, executeAfter: r.value.executeAfter }) : r;
}

/** Cakisma cozumu: `server` -> yerel dal birakilir; `local` -> conflict/ dosyasi baslangic olur (vektorler birlesir). */
export async function syncResolve(env: Env, caller: Caller, input: { requestId: string; deviceId: string; seq: number; choice: "server" | "local" }): Promise<Res<{ seq: number }>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const pid = me.value.id;
  if (!(await hasConsent(env.deps, caller.uid, pid, "cloudSave"))) return fail("consent_required");
  const cpath = storagePaths.conflict(pid, input.deviceId, input.seq);
  const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const dev = await db.get<DeviceDoc>(paths.device(pid, input.deviceId));
  if (!meta || !dev || dev.syncState !== "conflict") return fail("no_conflict");
  if (input.choice === "server") {
    await blobs.delete(cpath);
    await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
    return ok({ seq: meta.seq });
  }
  const bytes = await blobs.get(cpath);
  if (!bytes) return fail("conflict_expired");
  const old = await blobs.get(storagePaths.current(pid));
  const history = [{ seq: meta.seq, storagePath: storagePaths.history(pid, meta.seq) }, ...meta.history].slice(0, LIMITS.historyKeep);
  if (old) await blobs.put(history[0]!.storagePath, old, "application/x-minik-island");
  await blobs.put(storagePaths.current(pid), bytes, "application/x-minik-island");
  await blobs.delete(cpath);
  const vv = { ...meta.vv, [input.deviceId]: Math.max(meta.vv[input.deviceId] ?? 0, input.seq) };
  const next: SaveMetaDoc = { seq: input.seq, vv, checksum: toHex(sha256(bytes)), storagePath: storagePaths.current(pid), updatedAt: clock.nowMs(), history };
  await db.set(paths.saveMeta(pid), next);
  await db.update(paths.device(pid, input.deviceId), { syncState: "ok", lastAckSeq: input.seq });
  return ok({ seq: input.seq });
}

export async function backupList(env: Env, caller: Caller): Promise<Res<Array<{ seq: number }>>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const meta = await env.deps.db.get<SaveMetaDoc>(paths.saveMeta(me.value.id));
  return ok((meta?.history ?? []).map((h) => ({ seq: h.seq })));
}

export async function backupRestore(env: Env, caller: Caller, input: { seq: number }): Promise<Res<{ seq: number }>> {
  const { db, blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const pid = me.value.id;
  const meta = await db.get<SaveMetaDoc>(paths.saveMeta(pid));
  const entry = meta?.history.find((h) => h.seq === input.seq);
  if (!meta || !entry) return fail("not_found");
  const src = await blobs.get(entry.storagePath);
  if (!src) return fail("not_found");
  const cur = await blobs.get(storagePaths.current(pid));
  // Mevcut kayit gecmise yazilir (geri alinabilir); gecmis tavani korunur.
  const history = [{ seq: meta.seq, storagePath: storagePaths.history(pid, meta.seq) }, ...meta.history.filter((h) => h.seq !== input.seq)].slice(0, LIMITS.historyKeep);
  if (cur) await blobs.put(history[0]!.storagePath, cur, "application/x-minik-island");
  await blobs.put(storagePaths.current(pid), src, "application/x-minik-island");
  await db.set(paths.saveMeta(pid), { ...meta, checksum: toHex(sha256(src)), updatedAt: clock.nowMs(), history } satisfies SaveMetaDoc);
  return ok({ seq: meta.seq });
}

export const friendBlock = (env: Env, caller: Caller, input: { friendId: string }): Promise<Res<void>> => friendRemove(env, caller, { friendId: input.friendId, block: true });

export async function visitRecord(env: Env, caller: Caller, input: { hostId: string; snapshotVer: number }): Promise<Res<void>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  if (typeof input.hostId !== "string" || !Number.isInteger(input.snapshotVer) || input.snapshotVer < 0) return fail("bad_request");
  const id = ids.random(10);
  await db.set(`visits/${id}`, { visitorId: me.value.id, hostId: input.hostId, snapshotVer: input.snapshotVer, at: clock.nowMs() } satisfies VisitDoc);
  const r = await onVisitCreated(env, id);
  return r === "kept" ? ok(undefined) : fail("not_friend");
}

/** `sticker`: `STICKER_IDS` sirasi (istemci sozlesmesi). Tepki hem `reactions` hem sahibin `inbox` kutusuna yazilir. */
export async function stickerLeave(env: Env, caller: Caller, input: { hostId: string; sticker: number; cell: number; targetUid?: number }): Promise<Res<{ id: string }>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const stickerId = STICKER_IDS[input.sticker];
  if (stickerId === undefined) return fail("bad_sticker");
  if (!Number.isInteger(input.cell) || input.cell < 0 || input.cell >= 65536) return fail("bad_request");
  if (input.targetUid !== undefined && (!Number.isInteger(input.targetUid) || input.targetUid < 0)) return fail("bad_request");
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const id = ids.random(10);
  const doc: ReactionDoc = { fromPlayerId: me.value.id, toPlayerId: input.hostId, stickerId, cell: input.cell, ...(input.targetUid !== undefined ? { targetUid: input.targetUid } : {}), state: "new", createdAt: clock.nowMs() };
  await db.set(`reactions/${id}`, doc);
  if ((await onReactionCreated(env, id)) !== "kept") return fail("rejected");
  await db.set(`players/${input.hostId}/inbox/${id}`, { reactionId: id, fromPlayerId: me.value.id, sticker: input.sticker, cell: input.cell, state: "new", at: clock.nowMs() });
  return ok({ id });
}

export async function stickerDismiss(env: Env, caller: Caller, input: { reactionId: string }): Promise<Res<void>> {
  const { db } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const r = await db.get<ReactionDoc>(`reactions/${input.reactionId}`);
  if (!r || r.toPlayerId !== me.value.id) return fail("not_found");
  await db.delete(`reactions/${input.reactionId}`);
  await db.delete(`players/${me.value.id}/inbox/${input.reactionId}`);
  return ok(undefined);
}

/** Kurallardaki gorunurluk kuraliyla ayni: cocuk `public` yok, onay gerekir. */
export async function visibilitySet(env: Env, caller: Caller, input: { visibility: string }): Promise<Res<{ visibility: Visibility }>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const v = input.visibility as Visibility;
  if (!(VISIBILITIES as readonly string[]).includes(v)) return fail("bad_visibility");
  if (v !== "private" && !(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  const p: PlayerDoc = me.value;
  if (v === "public" && !(p.ageBand === "adult" && p.flags["adultVerified"] === true)) return fail("public_not_allowed");
  await env.deps.db.update(paths.player(me.value.id), { visibility: v });
  return ok({ visibility: v });
}

/** Sunucu ad suzgeci (core ile ayni kod + genisletilmis liste). Kimlik gerekmez, App Check gerekir. */
export function moderationCheck(env: Env, caller: Caller, input: { text: string }): Res<{ allowed: boolean; code: string | null }> {
  if (!caller.appCheck) return fail("app_check_required");
  if (typeof input.text !== "string" || input.text.length > 200) return fail("bad_request");
  const v = checkNameServer(input.text, env.content, env.extraLists);
  return ok({ allowed: v.ok, code: v.ok ? null : v.code });
}

export async function report(env: Env, caller: Caller, input: { targetType: ReportDoc["targetType"]; targetId: string; category: ReportDoc["category"]; note?: string }): Promise<Res<{ id: string }>> {
  const { db, clock, ids } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const id = ids.random(10);
  const doc: ReportDoc = { reporterPid: me.value.id, targetType: input.targetType, targetId: input.targetId, category: input.category, ...(input.note !== undefined ? { note: input.note } : {}), createdAt: clock.nowMs() };
  await db.set(`reports/${id}`, doc);
  await onReportCreated(env, id);
  const kept = await db.get(`reports/${id}`);
  return kept ? ok({ id }) : fail("bad_request");
}

const EVENT_NAME = /^[a-z0-9_.]{1,48}$/;

/** Analitik yukleme (varsayilan kapali; docs/43 s3.9): yalniz sayi/kisa kimlik alanli olaylar, 200 olay, 64 KB. */
export async function analyticsIngest(env: Env, caller: Caller, input: { events: unknown }): Promise<Res<{ accepted: number }>> {
  const { blobs, clock } = env.deps;
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  if (!Array.isArray(input.events) || input.events.length > 200) return fail("bad_request");
  const rl = await rateLimit(env.deps, "analytics", me.value.id);
  if (!rl.ok) return rl;
  const clean: unknown[] = [];
  for (const e of input.events) {
    if (e === null || typeof e !== "object") continue;
    const o = e as { name?: unknown; props?: unknown };
    if (typeof o.name !== "string" || !EVENT_NAME.test(o.name)) continue;
    const props: Record<string, number | boolean | string> = {};
    for (const [k, v] of Object.entries((o.props ?? {}) as Record<string, unknown>)) {
      if (!EVENT_NAME.test(k)) continue;
      if (typeof v === "number" && Number.isFinite(v)) props[k] = v;
      else if (typeof v === "boolean") props[k] = v;
      else if (typeof v === "string" && /^[a-z0-9_.]{1,32}$/.test(v)) props[k] = v; // serbest metin yok
    }
    clean.push({ name: o.name, props });
  }
  const body = new TextEncoder().encode(JSON.stringify(clean));
  if (body.length > 64 * 1024) return fail("too_large");
  // Oyuncu kimligi dosya adinda degil: yalnizca anonim kova.
  if (clean.length > 0) await blobs.put(`analytics/${clock.nowMs()}-${toHex(sha256(body)).slice(0, 12)}.json`, body, "application/json");
  return ok({ accepted: clean.length });
}
