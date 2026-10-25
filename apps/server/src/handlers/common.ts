import type { AgeBand, PlausibilityLimits, RateLimitName, ConsentFeature } from "../config";
import { fail, ok, type Caller, type Deps, type Doc, type Res } from "../ports";
import type { ServerContent } from "../pure/content";
import type { ProductCatalog, Verifiers } from "../pure/purchase";
import { consumeRate, rateConfig, rateDocPath } from "../pure/rate-limit";
import type { nameFilter } from "@minik/core";
import { effectiveBand, type AudienceMode } from "@minik/schema";
import type { VpcProvider } from "../vpc/provider";
import type { ConsentDoc, IdempotencyDoc, PlayerDoc, RateLimitDoc } from "../types";

/** Tum islemcilerin paylastigi ortam: portlar + icerik gorunumu + yapilandirma. */
export interface Env {
  deps: Deps;
  content: ServerContent;
  contentVersion: string;
  appVersion: string;
  extraLists?: Partial<nameFilter.FilterLists>;
  limits?: PlausibilityLimits;
  catalog: ProductCatalog;
  verifiers: Verifiers;
  /** Firebase Auth yonetimi (hesap silme). */
  auth: { deleteUser(uid: string): Promise<void> };
  /** Dogrulanabilir ebeveyn izni saglayicisi (saglayicidan bagimsiz arayuz; emulatorde sahte). */
  vpc: VpcProvider;
  /** `mixed` (varsayilan) | `kids` (Kids Category: herkese 13 alti kurallari). Tek yapilandirma noktasi: `parseAudienceMode`. */
  audienceMode: AudienceMode;
  /**
   * Plan yayını için asgari hesap yaşı (ms) geçersiz kılma: YALNIZCA emülatör sözleşme/e2e koşuları (`fakeStoreAllowed`) 0 verir;
   * üretimde yoktur ve `ACCOUNT_AGE_MIN.planPublishMs` (7 gün, docs/33 §3.6) geçerlidir.
   */
  planMinAgeMs?: number;
}

/** Profilin gecerli bandi: `kids` kipinde beyan edilen bant yok sayilir (hepsi `under_13`). */
export const bandOf = (env: Pick<Env, "audienceMode">, p: { ageBand: AgeBand }): AgeBand => effectiveBand(env.audienceMode, p.ageBand);

export const paths = {
  account: (uid: string) => `accounts/${uid}`,
  consent: (uid: string, pid: string) => `accounts/${uid}/consents/${pid}`,
  player: (pid: string) => `players/${pid}`,
  profile: (pid: string) => `profiles/${pid}`,
  island: (pid: string) => `islands/${pid}`,
  wallet: (pid: string) => `players/${pid}/private/wallet`,
  saveMeta: (pid: string) => `players/${pid}/private/save`,
  device: (pid: string, did: string) => `players/${pid}/devices/${did}`,
  friend: (pid: string, fid: string) => `players/${pid}/friends/${fid}`,
  block: (pid: string, oid: string) => `players/${pid}/blocks/${oid}`,
  hidden: (pid: string, key: string) => `players/${pid}/hidden/${key}`,
  entitlements: (pid: string) => `entitlements/${pid}`,
  pearlBalance: (pid: string) => `pearlLedger/${pid}`,
  pearlEntry: (pid: string, id: string) => `pearlLedger/${pid}/entries/${id}`,
  purchase: (key: string) => `purchases/${key}`,
  plan: (planId: string) => `publishedBlueprints/${planId}`,
  showcase: (entryId: string) => `showcaseEntries/${entryId}`,
  /** Vitrin çıkartması: öğe başına izleyici başına tek belge (sayı hiçbir yerde gösterilmez). */
  showcaseSticker: (entryId: string, viewerPid: string) => `showcaseEntries/${entryId}/stickers/${viewerPid}`,
  queue: (id: string) => `moderationQueue/${id}`,
  idem: (uid: string, requestId: string) => `idempotency/${uid}_${requestId}`,
};

export const storagePaths = {
  incoming: (pid: string, did: string, seq: number) => `saves/${pid}/incoming/${did}-${seq}.minik`,
  current: (pid: string) => `saves/${pid}/current.minik`,
  history: (pid: string, seq: number) => `saves/${pid}/history/${seq}.minik`,
  conflict: (pid: string, did: string, seq: number) => `saves/${pid}/conflict/${did}-${seq}.minik`,
  snapshot: (pid: string, ver: number) => `snapshots/${pid}/${ver}.minik`,
  planIncoming: (pid: string, planId: string) => `plans-incoming/${pid}/${planId}.minikplan`,
  plan: (planId: string) => `plans/${planId}/plan.minikplan`,
  showcaseIncoming: (pid: string, entryId: string) => `showcase-incoming/${pid}/${entryId}.jpg`,
  showcasePhoto: (entryId: string) => `showcase/${entryId}/photo.jpg`,
  exportZip: (uid: string, requestId: string) => `exports/${uid}/${requestId}.zip`,
};

export async function ownsPlayer(deps: Deps, uid: string, pid: string): Promise<PlayerDoc | null> {
  const p = await deps.db.get<PlayerDoc>(paths.player(pid));
  return p && p.ownerUid === uid && p.deleted !== true ? p : null;
}

/** Herhangi bir kapsamda GRANTED onay var mı (13 altı: doğrulanmış ebeveyn izni). Keşfet/vitrin okuması için asgari koşul. */
export async function hasAnyConsent(deps: Deps, uid: string, pid: string): Promise<boolean> {
  const c = await deps.db.get<ConsentDoc>(paths.consent(uid, pid));
  return c?.state === "granted";
}

export async function hasConsent(deps: Deps, uid: string, pid: string, feature: ConsentFeature): Promise<boolean> {
  const c = await deps.db.get<ConsentDoc>(paths.consent(uid, pid));
  return c?.state === "granted" && c.features[feature] === true;
}

/** Cagiran dogrulanmis, App Check'li ve aktif profil sahibi mi. */
export async function requireProfile(deps: Deps, caller: Caller): Promise<Res<PlayerDoc & { id: string }>> {
  if (!caller.appCheck) return fail("app_check_required");
  if (!caller.playerId) return fail("no_active_profile");
  const p = await ownsPlayer(deps, caller.uid, caller.playerId);
  return p ? ok({ ...p, id: caller.playerId }) : fail("not_owner");
}

export async function rateLimit(deps: Deps, name: RateLimitName, key: string): Promise<Res<void>> {
  const { limit, windowMs } = rateConfig(name);
  const path = rateDocPath(name, key);
  return deps.db.runTransaction<Res<void>>(async (tx) => {
    const prev = await tx.get<RateLimitDoc>(path);
    const d = consumeRate(prev, deps.clock.nowMs(), limit, windowMs);
    if (!d.allowed) return fail("rate_limited", String(d.retryAfterMs));
    tx.set(path, d.next);
    return ok(undefined);
  });
}

/** `requestId` bicimi (docs/40 s3.10): 8-64 karakter, harf/rakam/`_`/`-`. Dizge olmayan deger gecersizdir. */
export const isRequestId = (v: unknown): boolean => typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v);

/** `requestId` anahtarli idempotency: ayni istek ikinci kez calismaz, ilk sonuc doner (docs/40 s3.10). */
export async function idempotent<T>(deps: Deps, uid: string, requestId: string, fn: () => Promise<Res<T>>, cacheable: (v: T) => boolean = () => true): Promise<Res<T>> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(requestId)) return fail("bad_request_id");
  const path = paths.idem(uid, requestId);
  const hit = await deps.db.get<IdempotencyDoc>(path);
  if (hit) return hit.result as Res<T>;
  const res = await fn();
  if (res.ok && cacheable(res.value)) await deps.db.set(path, { result: res, at: deps.clock.nowMs() } satisfies IdempotencyDoc);
  return res;
}

/** Istemcinin okudugu cuzdan yansimasi (`players/{p}/private/wallet`); kaynak: `pearlLedger` + `entitlements`. */
export function walletMirror(balance: number, ent: { products: Record<string, { state: string }> } | undefined, at: number): { pearls: number; entitlements: string[]; updatedAt: number } {
  return { pearls: balance, entitlements: Object.entries(ent?.products ?? {}).filter(([, v]) => v.state === "owned").map(([k]) => k).sort(), updatedAt: at };
}

export const isRecord = (v: unknown): v is Doc => v !== null && typeof v === "object" && !Array.isArray(v);
