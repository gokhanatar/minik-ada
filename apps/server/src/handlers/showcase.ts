import {
  inspectShowcasePhoto,
  planRejectKind,
  ShowcaseListRequest,
  ShowcaseReactRequest,
  ShowcaseRemoveRequest,
  ShowcaseSubmitRequest,
  SHOWCASE_PER_WEEK,
  weekEndMs,
  weekOfMs,
  type ShowcaseItemWire,
  type ShowcaseListResponse,
  type ShowcaseSubmitResponse,
} from "@minik/schema";
import { ACCOUNT_AGE_MIN, RETENTION, STICKER_IDS, type AgeBand } from "../config";
import { fail, ok, type Caller, type Deps, type Res } from "../ports";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { FriendDoc, ModerationQueueItem, PlayerDoc, PublishedPlanDoc, ShowcaseEntryDoc, ShowcaseReactionDoc } from "../types";
import { bandOf, hasConsent, idempotent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { blocked, cardFor } from "./social";

/**
 * Haftalık tema vitrini (B5; ADR 0010, docs/28 §3.7, docs/32 §3.7, docs/33). SUNUCU OTORİTERDİR; istemci yalnızca ister.
 *
 * - Gönderim: kendi YAYINDAKİ planı (`showcaseSubmit`) ya da oyun içi fotoğraf (Storage yüklemesi -> `showcasePhotoPublish`). 13 altı: ebeveyn
 *   izni kapsamı (`publishPlans`, doğrulanmış ebeveyn izni) şarttır; fotoğraf HER ZAMAN insan incelemesinden geçer; `public` kitle yalnız
 *   doğrulanmış yetişkin ve her zaman insan incelemesi. Hız sınırı + hafta başına üst sınır. Puan/sıralama/oy YOKTUR.
 * - Görünürlük (`canSee`): onaylı + engel yok + (arkadaş | `public` ve izleyici yetişkin | küratörlü ve izleyici yetişkin ya da öğe "çocuklara
 *   uygun"). 13 altı ve 13-17 `public` göremez; onaysız öğe sahibinden başkasına asla görünmez.
 * - Hafta değişince eski vitrin ARŞİVE geçer (okunur; yeni tepki yok); arşiv ve TTL süresi `RETENTION.showcaseArchiveMs`.
 * - Tepki yalnızca hazır çıkartma (`stickerLeave` deseni); öğe başına izleyici başına tek; hiçbir yerde sayı olarak gösterilmez
 *   (sahibine yalnızca alınan çıkartma TÜRLERİ gider).
 */

const SHOWCASE_INCOMING = /^showcase-incoming\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{8,40})\.jpg$/;
const queueId = (entryId: string): string => `showcase_${entryId}`;
/** Arşivde taranan hafta sayısı (herkese açık/küratörlü sorguları hafta eşitliğiyle çalışır). */
const ARCHIVE_WEEKS = 8;

const expireAtFor = (week: number): number => weekEndMs(week) + RETENTION.showcaseArchiveMs + RETENTION.ttlGraceMs;

export type ShowcasePhotoResult = { entryId: string; status: ShowcaseEntryDoc["status"] };

/**
 * Storage tetikleyicisi `showcasePhotoPublish`. `audience` nesne üst verisinden gelir. Karar: HER ZAMAN `pending` (insan); ret nedenleri
 * kategoriye çevrilir (`planRejectKind`): bozuk/EXIF'li/boyut -> `plan`, hız/hafta sınırı/hesap yaşı -> `limit`, onay yok -> `consent`.
 */
export async function showcasePhotoPublish(env: Env, path: string, audience: "friends" | "public"): Promise<Res<ShowcasePhotoResult>> {
  const { db, blobs, clock } = env.deps;
  const m = SHOWCASE_INCOMING.exec(path);
  if (!m) return fail("bad_path");
  const pid = m[1]!;
  const entryId = m[2]!;
  const now = clock.nowMs();
  const week = weekOfMs(now);
  const reject = async (code: string, detail?: string): Promise<Res<ShowcasePhotoResult>> => {
    const doc: Partial<ShowcaseEntryDoc> & { reason: string } = { ownerId: pid, week, kind: "photo", status: "rejected", audience, publishedAt: now, ownerBand: "under_13", reason: code, expireAt: expireAtFor(week) };
    await db.set(paths.showcase(entryId), doc);
    await blobs.delete(path);
    return fail(code, detail);
  };
  const existing = await db.get<ShowcaseEntryDoc>(paths.showcase(entryId));
  if (existing && existing.ownerId !== pid) {
    await blobs.delete(path);
    return fail("entry_id_taken");
  }
  if (existing && existing.status !== "rejected") {
    await blobs.delete(path);
    return ok({ entryId, status: existing.status });
  }
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return reject("no_player");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "publishPlans"))) return reject("consent_required");
  if (now - player.createdAt < (env.planMinAgeMs ?? ACCOUNT_AGE_MIN.planPublishMs)) return reject("account_too_new");
  const band = bandOf(env, player);
  if (audience === "public" && !(band === "adult" && player.flags["adultVerified"] === true)) return reject("public_not_allowed");
  const bytes = await blobs.get(path);
  if (!bytes) return fail("missing");
  const rl = await rateLimit(env.deps, "showcaseSubmit", pid);
  if (!rl.ok) return reject(rl.code);
  if ((await weekCount(env.deps, pid, week)) >= SHOWCASE_PER_WEEK) return reject("week_limit");
  const check = inspectShowcasePhoto(bytes);
  if (!check.ok) return reject(check.code);

  const dest = storagePaths.showcasePhoto(entryId);
  await blobs.move(path, dest);
  const doc: ShowcaseEntryDoc = { ownerId: pid, week, kind: "photo", storagePath: dest, bytes: bytes.length, status: "pending", audience, publishedAt: now, ownerBand: band, expireAt: expireAtFor(week) };
  await db.set(paths.showcase(entryId), doc);
  const item: ModerationQueueItem = { ...buildQueueDoc({ targetType: "showcase", targetId: entryId, ownerId: pid, reason: "showcase_submit", high: audience === "public", ownerAgeBand: band, audience, nowMs: now }), reviewImagePaths: [dest] };
  await db.set(paths.queue(queueId(entryId)), item);
  return ok({ entryId, status: "pending" });
}

/** Sahibin bu haftaki (reddedilmemiş) öğe sayısı. */
async function weekCount(deps: Deps, pid: string, week: number): Promise<number> {
  const rows = await deps.db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: pid }], 200);
  return rows.filter((r) => r.data.week === week && r.data.status !== "rejected").length;
}

/** `showcaseSubmit`: kendi yayındaki planını bu haftanın vitrinine gönderir. */
export async function showcaseSubmit(env: Env, caller: Caller, raw: unknown): Promise<Res<ShowcaseSubmitResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseSubmitRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const { db, clock, ids } = env.deps;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "publishPlans"))) return fail("consent_required");
  const audience = input.audience ?? "friends";
  const band = bandOf(env, me.value);
  if (audience === "public" && !(band === "adult" && me.value.flags["adultVerified"] === true)) return fail("public_not_allowed");
  return idempotent<ShowcaseSubmitResponse>(env.deps, caller.uid, input.requestId, async () => {
    const plan = await db.get<PublishedPlanDoc>(paths.plan(input.planId));
    if (!plan || plan.ownerId !== me.value.id) return fail("not_found");
    if (plan.status !== "approved") return fail("plan_not_approved");
    // Herkese açık vitrin yalnız herkese açık (insan onaylı) plana dayanır; arkadaş planı yabancıya taşınmaz.
    if (audience === "public" && plan.audience !== "public") return fail("plan_not_public");
    const now = clock.nowMs();
    const week = weekOfMs(now);
    const mine = await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: me.value.id }], 200);
    const live = mine.filter((r) => r.data.week === week && r.data.status !== "rejected");
    if (live.some((r) => r.data.planId === input.planId)) return fail("already_submitted");
    if (live.length >= SHOWCASE_PER_WEEK) return fail("week_limit");
    const rl = await rateLimit(env.deps, "showcaseSubmit", me.value.id);
    if (!rl.ok) return rl;
    // Plan zaten onaylı: arkadaş kitlesi hemen yayında; `public` yeniden insan incelemesi (vitrin yüzeyi başka bir kitledir).
    const status: ShowcaseEntryDoc["status"] = audience === "public" ? "pending" : "approved";
    const entryId = ids.random(10);
    const doc: ShowcaseEntryDoc = { ownerId: me.value.id, week, kind: "plan", planId: input.planId, status, audience, publishedAt: now, ownerBand: band, expireAt: expireAtFor(week) };
    await db.set(paths.showcase(entryId), doc);
    if (status === "pending") {
      await db.set(paths.queue(queueId(entryId)), buildQueueDoc({ targetType: "showcase", targetId: entryId, ownerId: me.value.id, reason: "showcase_submit", high: true, ownerAgeBand: band, audience, nowMs: now }));
    }
    return ok({ entryId, week, status });
  });
}

/** Kitle kararı: bu izleyici bu öğeyi görebilir mi (sahibi hariç; sahibi her zaman görür). Sunucu otoriterdir. */
async function canSee(deps: Deps, viewer: { id: string; band: AgeBand }, e: ShowcaseEntryDoc, cache: Map<string, boolean>): Promise<boolean> {
  if (e.ownerId === viewer.id) return true;
  if (e.status !== "approved") return false;
  if (e.kind === "plan") {
    const plan = await deps.db.get<PublishedPlanDoc>(paths.plan(e.planId ?? ""));
    if (!plan || plan.status !== "approved" || plan.ownerId !== e.ownerId) return false;
  }
  let friend = cache.get(e.ownerId);
  if (friend === undefined) {
    friend = (await deps.db.get<FriendDoc>(paths.friend(viewer.id, e.ownerId)))?.status === "active";
    cache.set(e.ownerId, friend);
  }
  if (friend) return !(await blocked(deps, viewer.id, e.ownerId));
  if (await blocked(deps, viewer.id, e.ownerId)) return false;
  if (e.audience === "public" && e.ownerBand === "adult" && viewer.band === "adult") return true;
  // Küratörlü seçki (yalnız herkese açık, insan onaylı öğe): yetişkin hepsini, 13 altı ve 13-17 yalnız "çocuklara uygun" işaretliyi görür.
  if (e.curated === true && e.audience === "public" && (viewer.band === "adult" || e.kidSafe === true)) return true;
  return false;
}

async function stickersOf(deps: Deps, entryId: string): Promise<number[]> {
  const rows = await deps.db.query<ShowcaseReactionDoc>(`showcaseEntries/${entryId}/stickers`, [], 100);
  return [...new Set(rows.map((r) => r.data.sticker))].sort((a, b) => a - b);
}

/** `showcaseList({scope})`. */
export async function showcaseList(env: Env, caller: Caller, raw: unknown): Promise<Res<ShowcaseListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseListRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, clock } = env.deps;
  const scope = parsed.data.scope;
  const pid = me.value.id;
  const viewer = { id: pid, band: bandOf(env, me.value) };
  const week = weekOfMs(clock.nowMs());
  if (scope !== "mine" && !(await hasConsent(env.deps, caller.uid, pid, "friendsVisit"))) return fail("consent_required");

  const now = clock.nowMs();
  // Süresi (hafta sonu + 52 hafta) dolan öğe, temizlik işi henüz silmemiş olsa da görünmez (zaman doğruluğu temizlik saatine bağlı değildir).
  const inScope = (e: ShowcaseEntryDoc): boolean => (e.expireAt === undefined || e.expireAt > now) && (scope === "week" ? e.week === week : scope === "archive" ? e.week < week : true);
  const found = new Map<string, ShowcaseEntryDoc>();
  const add = (id: string, e: ShowcaseEntryDoc): void => {
    if (inScope(e)) found.set(id, e);
  };
  // Kendi öğelerim (her durum; `archive` kapsamında yalnız onaylılar gösterilir, aşağıda).
  for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: pid }], 200)) add(r.id, r.data);
  if (scope !== "mine") {
    // Arkadaşlarımın onaylı öğeleri.
    const friends = await db.query<FriendDoc>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
    for (const f of friends) for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 200)) add(r.id, r.data);
    // Herkese açık (yetişkin izleyici) ve küratörlü: hafta eşitliğiyle (arşivde son `ARCHIVE_WEEKS` hafta).
    const weeks = scope === "week" ? [week] : Array.from({ length: ARCHIVE_WEEKS }, (_, i) => week - 1 - i);
    for (const w of weeks) {
      if (viewer.band === "adult") for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "audience", op: "==", value: "public" }, { field: "status", op: "==", value: "approved" }, { field: "week", op: "==", value: w }], 200)) add(r.id, r.data);
      for (const r of await db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "curated", op: "==", value: true }, { field: "status", op: "==", value: "approved" }, { field: "week", op: "==", value: w }], 200)) add(r.id, r.data);
    }
  }

  const cache = new Map<string, boolean>();
  const items: ShowcaseItemWire[] = [];
  for (const [entryId, e] of found) {
    const own = e.ownerId === pid;
    // Arşiv: yalnız onaylı (kendi reddedilen/bekleyen eski öğelerim de listelenmez; `mine` kapsamında her şey görünür).
    if (scope === "archive" && e.status !== "approved") continue;
    if (!(await canSee(env.deps, viewer, e, cache))) continue;
    let status: ShowcaseItemWire["status"] = e.status;
    let parts: number | undefined;
    if (e.kind === "plan") {
      const plan = await db.get<PublishedPlanDoc>(paths.plan(e.planId ?? ""));
      parts = plan?.budget?.parts;
      // Bağlı plan artık yayında değilse (şikâyetle gizlendi / geri çekildi): sahibine "gizli", başkasına görünmez (canSee zaten eledi).
      if (own && e.status === "approved" && (!plan || plan.status !== "approved")) status = "hidden";
    }
    const owner = own ? undefined : e.curated === true && !(await isFriend(env.deps, pid, e.ownerId)) ? null : await cardFor(env.deps, e.ownerId, viewer.band);
    const mySticker = own ? undefined : (await db.get<ShowcaseReactionDoc>(paths.showcaseSticker(entryId, pid)))?.sticker;
    items.push({
      entryId,
      ownerId: e.ownerId,
      week: e.week,
      kind: e.kind,
      ...(e.planId ? { planId: e.planId } : {}),
      status,
      audience: e.audience,
      ...(parts !== undefined ? { parts } : {}),
      publishedAt: e.publishedAt,
      ...(own && e.status === "rejected" ? { reason: planRejectKind(e.reason) } : {}),
      ...(owner !== undefined ? { owner } : {}),
      ...(own ? { mine: true as const, received: await stickersOf(env.deps, entryId) } : {}),
      ...(mySticker !== undefined ? { myReaction: mySticker } : {}),
    });
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.entryId < b.entryId ? -1 : 1));
  return ok({ week, items });
}

const isFriend = async (deps: Deps, a: string, b: string): Promise<boolean> => (await deps.db.get<FriendDoc>(paths.friend(a, b)))?.status === "active";

/**
 * `showcaseReact`: hazır çıkartma. Yalnız bu haftanın, görebildiğin, başkasının öğesine; öğe başına tek (değişir). Arşivlenmiş öğe `archived`.
 * Sahibi çıkartma almıyorsa (`receiveStickers` kapalı) sessizce `rejected` (gönderen nedenini öğrenmez).
 */
export async function showcaseReact(env: Env, caller: Caller, raw: unknown): Promise<Res<Record<string, never>>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseReactRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  if (STICKER_IDS[input.sticker] === undefined) return fail("bad_sticker");
  const { db, clock } = env.deps;
  if (!(await hasConsent(env.deps, caller.uid, me.value.id, "friendsVisit"))) return fail("consent_required");
  // Önbelleğe alınan sonuç Firestore belgesidir: `undefined` değer yazılamaz, bu yüzden boş nesne döner (tel sözleşmesi `{}`).
  return idempotent<Record<string, never>>(env.deps, caller.uid, input.requestId, async () => {
    const e = await db.get<ShowcaseEntryDoc>(paths.showcase(input.entryId));
    if (!e) return fail("not_found");
    if (e.ownerId === me.value.id) return fail("own_entry");
    const viewer = { id: me.value.id, band: bandOf(env, me.value) };
    if (!(await canSee(env.deps, viewer, e, new Map()))) return fail("not_found");
    const now = clock.nowMs();
    if (e.week !== weekOfMs(now)) return fail("archived");
    const owner = await db.get<PlayerDoc>(paths.player(e.ownerId));
    if (!owner || owner.deleted === true || !(await hasConsent(env.deps, owner.ownerUid, e.ownerId, "receiveStickers"))) return fail("rejected");
    const rl = await rateLimit(env.deps, "showcaseReact", me.value.id);
    if (!rl.ok) return rl;
    const doc: ShowcaseReactionDoc = { fromPlayerId: me.value.id, sticker: input.sticker, at: now };
    await db.set(paths.showcaseSticker(input.entryId, me.value.id), doc);
    return ok({});
  });
}

/** `showcaseRemove`: sahibi öğeyi anında geri çeker (belge + tepkiler + dosya + açık inceleme kaydı). */
export async function showcaseRemove(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = ShowcaseRemoveRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const e = await env.deps.db.get<ShowcaseEntryDoc>(paths.showcase(parsed.data.entryId));
  if (!e || e.ownerId !== me.value.id) return fail("not_found");
  await removeEntry(env.deps, parsed.data.entryId);
  return ok(undefined);
}

/** Öğeyi tümüyle kaldırır (sahibin geri çekmesi, plan geri çekilmesi, silme). Tekrarlanabilir. */
export async function removeEntry(deps: Deps, entryId: string): Promise<void> {
  const { db, blobs } = deps;
  await blobs.delete(storagePaths.showcasePhoto(entryId));
  await db.deleteTree(paths.showcase(entryId));
  for (const qid of [queueId(entryId), `report_showcase_${entryId}`]) {
    const q = await db.get<ModerationQueueItem>(paths.queue(qid));
    if (q && q.state !== "decided") await db.delete(paths.queue(qid));
  }
}

/** Bir plana bağlı tüm vitrin öğelerini kaldırır (plan geri çekildiğinde). */
export async function removeEntriesOfPlan(deps: Deps, ownerId: string, planId: string): Promise<number> {
  const rows = await deps.db.query<ShowcaseEntryDoc>("showcaseEntries", [{ field: "ownerId", op: "==", value: ownerId }], 200);
  let n = 0;
  for (const r of rows) {
    if (r.data.planId === planId) {
      await removeEntry(deps, r.id);
      n++;
    }
  }
  return n;
}
