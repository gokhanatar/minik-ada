import { DiscoverListRequest, DISCOVER_MAX_ITEMS, ModerationCurateRequest, planCategoryOf, type DiscoverListResponse, type ModerationCurateResponse, type PlanItemWire } from "@minik/schema";
import { fail, ok, type Caller, type Res } from "../ports";
import type { FriendDoc, PlayerDoc, PublishedPlanDoc, ShowcaseEntryDoc } from "../types";
import { bandOf, hasAnyConsent, paths, requireProfile, type Env } from "./common";
import { blocked, cardFor } from "./social";

/**
 * Keşfet (B5; ADR 0010, docs/29 §3.11, docs/32 §3.7). Yalnız moderasyon ONAYLI ve yayında planlar; arama yok, serbest metin yok, yalnız
 * kapalı kategori ile göz atma. SUNUCU KİTLEYİ BELİRLER:
 *  - 13 altı (ve 13-17): yalnız küratörlü + "çocuklara uygun" işaretli planlar ve ONAYLI arkadaş planları;
 *  - yetişkin: küratörlü + `public` onaylı planlar + arkadaş planları.
 * `public` plan yalnız doğrulanmış yetişkin sahibin, insan onaylı planıdır (`planPublish`); çocuğun planı arkadaşı dışında kimseye gitmez.
 * Serbest plan adı yalnız yetişkin izleyiciye gider. Sıralama/puan/oy alanı yoktur.
 */
export async function discoverList(env: Env, caller: Caller, raw: unknown): Promise<Res<DiscoverListResponse>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = DiscoverListRequest.safeParse(raw ?? {});
  if (!parsed.success) return fail("bad_request");
  const { db } = env.deps;
  const pid = me.value.id;
  // Okuma için asgari koşul: etkin onay (13 altı: doğrulanmış ebeveyn izni). Küratörlü içerik kişisel veri toplamaz ama oturum çocuğundur.
  if (!(await hasAnyConsent(env.deps, caller.uid, pid))) return fail("consent_required");
  const viewer = bandOf(env, me.value);
  const want = parsed.data.category;
  const seen = new Map<string, { d: PublishedPlanDoc; friend: boolean }>();

  const friends = await db.query<FriendDoc>(`players/${pid}/friends`, [{ field: "status", op: "==", value: "active" }], 200);
  const friendIds = new Set(friends.map((f) => f.id));
  for (const f of friends) {
    for (const r of await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "ownerId", op: "==", value: f.id }, { field: "status", op: "==", value: "approved" }], 100)) seen.set(r.id, { d: r.data, friend: true });
  }
  const curated = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "curated", op: "==", value: true }, { field: "status", op: "==", value: "approved" }], DISCOVER_MAX_ITEMS * 2);
  for (const r of curated) if (!seen.has(r.id)) seen.set(r.id, { d: r.data, friend: false });
  if (viewer === "adult") {
    const pub = await db.query<PublishedPlanDoc>("publishedBlueprints", [{ field: "audience", op: "==", value: "public" }, { field: "status", op: "==", value: "approved" }], DISCOVER_MAX_ITEMS * 2);
    for (const r of pub) if (!seen.has(r.id)) seen.set(r.id, { d: r.data, friend: false });
  }

  const items: PlanItemWire[] = [];
  for (const [planId, { d, friend }] of seen) {
    if (d.ownerId === pid) continue;
    if (d.status !== "approved") continue;
    if (want !== undefined && planCategoryOf(d.category) !== want) continue;
    if (await blocked(env.deps, pid, d.ownerId)) continue;
    const isFriend = friend || friendIds.has(d.ownerId);
    // Kitle: arkadaş (arkadaş kitleli ya da herkese açık) | herkese açık + yetişkin izleyici | küratörlü herkese açık + (yetişkin ya da çocuklara uygun).
    const publicOk = d.audience === "public" && viewer === "adult";
    const curatedOk = d.curated === true && d.audience === "public" && (viewer === "adult" || d.kidSafe === true);
    if (!isFriend && !publicOk && !curatedOk) continue;
    const owner = isFriend || publicOk ? await cardFor(env.deps, d.ownerId, viewer) : null;
    items.push({
      planId,
      ownerId: d.ownerId,
      status: "approved",
      audience: d.audience,
      ...(d.name?.text && viewer === "adult" ? { name: d.name.text } : {}),
      parts: d.budget?.parts ?? 0,
      publishedAt: d.publishedAt,
      category: planCategoryOf(d.category),
      ...(d.curated === true ? { curated: true } : {}),
      owner,
    });
  }
  items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
  return ok({ items: items.slice(0, DISCOVER_MAX_ITEMS) });
}

/**
 * `moderationCurate`: yalnızca moderatör (+ App Check). Onaylı VE herkese açık (insan onaylı, yetişkin) planı ya da vitrin öğesini küratörlü
 * seçkiye alır/çıkarır; `kidSafe` = "çocuklara uygun" (13 altı yalnız bunları görür). Çocuğun arkadaş kitleli içeriği küratörlüğe ALINAMAZ
 * (yabancıya gitmez): `not_public`. Karar denetim günlüğüne yazılır.
 */
export async function moderationCurate(env: Env, caller: Caller, raw: unknown): Promise<Res<ModerationCurateResponse>> {
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.moderator) return fail("moderator_required");
  const parsed = ModerationCurateRequest.safeParse(raw);
  if (!parsed.success) return fail("bad_request");
  const input = parsed.data;
  const { db, clock } = env.deps;
  const curated = input.curated;
  const kidSafe = curated && input.kidSafe === true;
  const path = input.targetType === "plan" ? paths.plan(input.targetId) : paths.showcase(input.targetId);
  const doc = await db.get<PublishedPlanDoc & ShowcaseEntryDoc>(path);
  if (!doc) return fail("not_found");
  if (curated && doc.status !== "approved") return fail("not_approved");
  if (curated && doc.audience !== "public") return fail("not_public");
  if (curated) {
    const owner = await db.get<PlayerDoc>(paths.player(doc.ownerId));
    // Küratörlük beyan edilen banda bakar (stüdyo/doğrulanmış yetişkin hesabı); `kids` kipinde de çalışır.
    if (!owner || owner.deleted === true || owner.ageBand !== "adult") return fail("not_public");
  }
  await db.update(path, { curated, kidSafe, ...(input.category && input.targetType === "plan" ? { category: input.category } : {}) });
  await db.set(`auditLog/${clock.nowMs()}_${env.deps.ids.random(4)}`, { at: clock.nowMs(), actorUid: caller.uid, action: curated ? (kidSafe ? "curate:kid_safe" : "curate") : "curate:remove", itemId: `${input.targetType}_${input.targetId}` });
  return ok({ curated, kidSafe });
}
