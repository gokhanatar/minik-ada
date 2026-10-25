import { PlanListRequest, PlanUnpublishRequest, planCategoryOf, planRejectKind, type PlanItemWire, type PlanListResponse } from "@minik/schema";
import { ACCOUNT_AGE_MIN } from "../config";
import { fail, ok, type Caller, type Res } from "../ports";
import { validatePlanUpload } from "../pure/validate";
import { buildQueueDoc } from "../shared/moderation-queue";
import type { ModerationQueueItem, PlayerDoc, PublishedPlanDoc } from "../types";
import { bandOf, hasConsent, paths, rateLimit, requireProfile, storagePaths, type Env } from "./common";
import { removeEntriesOfPlan } from "./showcase";
import { cardFor } from "./social";

const PLAN_INCOMING = /^plans-incoming\/([0-9a-f-]{36})\/([A-Za-z0-9_-]{8,40})\.minikplan$/;

export type PlanPublishResult = { planId: string; status: PublishedPlanDoc["status"] };

const queueId = (planId: string): string => `plan_${planId}`;

/**
 * Storage tetikleyicisi `planPublish` (docs/30 s3.9). Dogrulama istemcideki plan ice aktarma
 * hattinin AYNISIDIR (core `previewImport`): zarf, CRC, sema, butce, varlik cozumu, ad suzgeci.
 * `audience` nesne ozel metaverisinden gelir; cocuk profili `public` isteyemez.
 *
 * Sunucu otoriterdir (istemciye guvenilmez):
 *  - yukleme onayi (`publishPlans`), hesap yasi (7 gun), gunde 5 yayin;
 *  - 13 alti ve 13-17 (kapali kume, ADR 0010): plan ADI olamaz (yalnizca amblem); serbest ad yalniz yetiskin;
 *  - yetiskinin serbest adi sunucu suzgecinden gecer ve insan incelemesine duser (`pending`); adsiz plan otomatik `approved`;
 *  - `public` yalniz dogrulanmis yetiskin ve HER ZAMAN insan incelemesi;
 *  - planId baska bir profilin planiyla cakisirsa yazilmaz (`plan_id_taken`): yayin belgesi ele gecirilemez;
 *  - ayni yukleme tekrar islenirse (tetikleyici yeniden denemesi) mevcut sonuc doner, kota harcanmaz.
 */
export async function planPublish(env: Env, path: string, audience: "friends" | "public", category?: string): Promise<Res<PlanPublishResult>> {
  const { db, blobs, clock } = env.deps;
  const m = PLAN_INCOMING.exec(path);
  if (!m) return fail("bad_path");
  const pid = m[1]!;
  const planId = m[2]!;
  const reject = async (code: string, detail?: string): Promise<Res<PlanPublishResult>> => {
    // Once kayit (sahibi `planList` ile gorur), sonra yukleme kutusu temizligi: kutu bosaldiginda kayit hazirdir.
    const doc: Partial<PublishedPlanDoc> & { reason: string } = { ownerId: pid, planId, status: "rejected", nameStatus: "rejected", audience, publishedAt: clock.nowMs(), reason: code };
    await db.set(paths.plan(planId), doc);
    await blobs.delete(path);
    return fail(code, detail);
  };
  // Baska profilin plan kimligi: belgeye DOKUNULMAZ (ele gecirme yok); yalnizca yukleme kutusu temizlenir.
  const existing = await db.get<PublishedPlanDoc>(paths.plan(planId));
  if (existing && existing.ownerId !== pid) {
    await blobs.delete(path);
    return fail("plan_id_taken");
  }
  // Ayni yukleme yeniden islenirse (tetikleyici yeniden denemesi): mevcut sonuc, kota harcanmaz.
  if (existing && existing.status !== "rejected") {
    await blobs.delete(path);
    return ok({ planId, status: existing.status });
  }
  const player = await db.get<PlayerDoc>(paths.player(pid));
  if (!player || player.deleted === true) return reject("no_player");
  if (!(await hasConsent(env.deps, player.ownerUid, pid, "publishPlans"))) return reject("consent_required");
  if (clock.nowMs() - player.createdAt < (env.planMinAgeMs ?? ACCOUNT_AGE_MIN.planPublishMs)) return reject("account_too_new");
  const band = bandOf(env, player);
  if (audience === "public" && !(band === "adult" && player.flags["adultVerified"] === true)) return reject("public_not_allowed");

  const bytes = await blobs.get(path);
  if (!bytes) return fail("missing");
  const rl = await rateLimit(env.deps, "planPublish", pid);
  if (!rl.ok) return reject(rl.code);
  const v = validatePlanUpload(bytes, { content: env.content, contentVersion: env.contentVersion, ...(env.extraLists ? { extraLists: env.extraLists } : {}) });
  if (!v.ok) return reject(v.code, v.detail);
  // Kapali kume: 13 alti ve 13-17 icin serbest metin plan adi yoktur (yalnizca amblem).
  if (band !== "adult" && v.value.name !== null) return reject("name_not_allowed");

  // Insan incelemesi: herkese acik her zaman; arkadas kitlesinde yetiskinin serbest adi (docs/33 s3.4: serbest metin adi). Adsiz: otomatik.
  const review = audience === "public" || v.value.name !== null;
  const status: PublishedPlanDoc["status"] = review ? "pending" : "approved";
  const dest = storagePaths.plan(planId);
  await blobs.move(path, dest);
  const doc: PublishedPlanDoc = {
    ownerId: pid,
    planId,
    name: v.value.name === null ? {} : { text: v.value.name },
    nameStatus: status === "approved" ? "approved" : "pending",
    storagePath: dest,
    hash: v.value.hash,
    budget: v.value.budget,
    status,
    audience,
    publishedAt: clock.nowMs(),
    // Keşfet kategorisi: kapalı küme; bilinmeyen/eksik -> varsayılan (serbest metin hiçbir yerde saklanmaz).
    category: planCategoryOf(category),
  };
  await db.set(paths.plan(planId), doc);
  if (status === "pending") {
    const reason = audience === "public" ? "public_submit" : "name_pending";
    const item: ModerationQueueItem = buildQueueDoc({ targetType: "plan", targetId: planId, ownerId: pid, reason, ownerAgeBand: band, audience, nowMs: clock.nowMs(), ...(v.value.name !== null ? { text: v.value.name } : {}) });
    await db.set(paths.queue(queueId(planId)), item);
  }
  return ok({ planId, status });
}

/**
 * `planList({scope})`. `mine`: kendi planlarin, HER durum (bekliyor / yayinda / reddedildi + ret KATEGORISI), onay gerekmez
 * (sahibi kendi verisini her zaman gorur ve geri cekebilir). `friends`: aktif arkadaslarin YALNIZCA `approved` + arkadas kitleli
 * planlari; arkadaslik + `friendsVisit` onayi gerekir. Serbest metin plan adi 13 alti izleyiciye hic gonderilmez (ADR 0010).
 */
export async function planList(env: Env, caller: Caller, raw: unknown): Promise<Res<PlanListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = PlanListRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db } = env.deps;
  const pid = me.value.id;
  const items: PlanItemWire[] = [];
  const viewer = bandOf(env, me.value);

  if (parsed.data.scope === "mine") {
    const rows = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: pid }], 200);
    for (const { id, data: d } of rows) {
      items.push({
        planId: id,
        ownerId: pid,
        status: d.status,
        audience: d.audience,
        ...(d.name?.text ? { name: d.name.text } : {}),
        parts: d.budget?.parts ?? 0,
        publishedAt: d.publishedAt,
        ...(d.status === "rejected" ? { reason: planRejectKind(d.reason) } : {}),
        category: planCategoryOf(d.category),
        ...(d.curated === true ? { curated: true } : {}),
      });
    }
  } else {
    if (!(await hasConsent(env.deps, caller.uid, pid, "friendsVisit"))) return fail("consent_required");
    const friends = await db.query<{ status: string }>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
    for (const f of friends) {
      const rows = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 100);
      const card = await cardFor(env.deps, f.id, viewer);
      for (const { id, data: d } of rows) {
        if (d.audience !== "friends") continue;
        items.push({
          planId: id,
          ownerId: f.id,
          status: "approved",
          audience: "friends",
          ...(d.name?.text && viewer === "adult" ? { name: d.name.text } : {}),
          parts: d.budget?.parts ?? 0,
          publishedAt: d.publishedAt,
          category: planCategoryOf(d.category),
          owner: card,
        });
      }
    }
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
  return ok({ items });
}

/** `planUnpublish({planId})`: yalniz sahibi; sunucudaki kopya, belge ve acik inceleme kaydi silinir (docs/30 s3.9 geri cekme). */
export async function planUnpublish(env: Env, caller: Caller, raw: unknown): Promise<Res<void>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = PlanUnpublishRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const { db, blobs } = env.deps;
  const planId = parsed.data.planId;
  const doc = await db.get<PublishedPlanDoc>(paths.plan(planId));
  if (!doc || doc.ownerId !== me.value.id) return fail("not_found");
  await blobs.delete(storagePaths.plan(planId));
  await blobs.delete(storagePaths.planIncoming(me.value.id, planId));
  await db.delete(paths.plan(planId));
  // Plana bagli vitrin ogeleri de kalkar (vitrin plan olmadan anlamsiz).
  await removeEntriesOfPlan(env.deps, me.value.id, planId);
  // Acik inceleme kaydi (yayin ya da sikayet): konusu kalmadi.
  for (const qid of [queueId(planId), `report_plan_${planId}`]) {
    const q = await db.get<ModerationQueueItem>(paths.queue(qid));
    if (q && q.state !== "decided") await db.delete(paths.queue(qid));
  }
  return ok(undefined);
}
