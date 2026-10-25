import { randomUUID } from "node:crypto";
import { AccountLinkResponse, type AccountLinkProfile, type AccountLinkRequest, type ConsentFeaturesWire } from "@minik/schema";
import { expect } from "vitest";

/**
 * Çağrılabilir Function (tel) sözleşmesi donanımı: hesap, onay, sosyal ve satın alma sözleşmeleri AYNI senaryoları
 * (a) sahte sunucuya, (b) Firebase bağdaştırıcısına (sahte sunucu arkasında) ve (c) Firebase emülatörüne koşar.
 * Sözleşme yalnızca tel sözleşmesini (`@minik/schema`) ve gözlemlenebilir sonucu (yanıt, hata sınıfı + neden,
 * istemcinin okuyabildiği belgeler) sınar; sunucu içi durum okunmaz. Docs 29 §3.8–3.10, 33, 40 §3.10, 42 §3.5.4.
 */

export type CallableName =
  | "accountLink"
  | "profileActivate"
  | "consentGet"
  | "consentRequest"
  | "consentScopes"
  | "consentRevoke"
  | "moderationCheck"
  | "pairingCreate"
  | "pairingRedeem"
  | "pairingConfirm"
  | "parentCodeCreate"
  | "parentCodeRedeem"
  | "friendResolve"
  | "friendRemove"
  | "friendBlock"
  | "friendRequestList"
  | "friendList"
  | "blockList"
  | "blockRemove"
  | "dataSummary"
  | "exportData"
  | "accountDelete"
  | "deletionCancel"
  | "visitRecord"
  | "stickerLeave"
  | "stickerDismiss"
  | "report"
  | "planList"
  | "planUnpublish"
  | "moderationDecide"
  | "purchaseVerify";

/** Hata sınıfı (`classifyWireError`) + sunucu nedeni (`fail()` kodu). */
export class WireCallError extends Error {
  constructor(
    readonly http: string,
    readonly reason: string,
  ) {
    super(`${http}:${reason}`);
    this.name = "WireCallError";
  }
}

export interface WebhookOptions {
  sessionId?: string;
  outcome?: "approved" | "denied";
}

/** Bir hesap (misafir oturumu). Birden çok profil/hesap aynı koşuda bir arada yaşar (iki ebeveyn). */
export interface WireGuest {
  readonly uid: string;
  /** Başarıda ham yanıt; hatada `WireCallError`. */
  call(name: CallableName, data: unknown): Promise<unknown>;
  /**
   * Onay sağlayıcısı (VPC) webhook'u (docs/29 §3.6 adım 5): `granted` yalnızca böyle gelir. `sessionId` verilirse bekleyen
   * oturumla eşleşmelidir; `outcome: "denied"` ebeveyn reddini taklit eder (varsayılan `approved`).
   */
  grantConsent(playerId: string, features: Partial<ConsentFeaturesWire>, opts?: WebhookOptions): Promise<void>;
  /** Sunucu özel talepleri yazdıktan sonra belirteci yeniler (gerçek SDK) / hiçbir şey (sahte). */
  refreshClaims(): Promise<void>;
  /**
   * Plan dosyasını (`MNKP` zarfı) `plans-incoming/{playerId}/{planId}.minikplan` yoluna yazar (Storage kuralları geçerli) ve sunucu
   * tetikleyicisinin (`planPublish`) bitmesini bekler; sonuç `planList` ile okunur. Kural reddi `WireCallError("permission-denied",
   * "storage_rules")` olarak döner (sunucu reddi ise belgede `rejected` görünür).
   */
  uploadPlan(playerId: string, planId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string }): Promise<void>;
  /** İstemcinin Güvenlik Kuralları altında okuyabildiği belgeler (sahibi okur). */
  friends(playerId: string): Promise<{ id: string; status: string }[]>;
  inbox(playerId: string): Promise<{ id: string; sticker: number }[]>;
  wallet(playerId: string): Promise<{ pearls: number; entitlements: string[] }>;
}

export interface WireHarness {
  /** Yeni misafir hesap (yeni `uid`); sunucu durumu testler arasında sızmaz. */
  guest(): Promise<WireGuest>;
  /** Moderatör oturumu (özel talep `moderator`): yalnızca `moderationDecide`. Sahte sunucuda bayrak, emülatörde Auth özel talebi. */
  moderator(): Promise<WireGuest>;
  /** Yalnızca sahte sunucuda: sunucu saatini ilerletir (süre dolumu senaryoları). */
  advanceTime?(ms: number): void;
  dispose?(): Promise<void>;
}

export const ALL_FEATURES: ConsentFeaturesWire = { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false };
export const NO_FEATURES: ConsentFeaturesWire = { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false };

const NICK = { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" } as const;

/** Onboarding sonrası oyuncu (bir ebeveynin tek çocuk profili). */
export interface Actor {
  readonly guest: WireGuest;
  readonly playerId: string;
  /** İstemci davranışı: belge oluşturan sosyal çağrılara `requestId` eklenir (verilmediyse). Ham çağrı için `guest.call`. */
  call(name: CallableName, data: unknown): Promise<unknown>;
  /** Plan dosyası yükleme (bkz. `WireGuest.uploadPlan`). */
  upload(planId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string }): Promise<void>;
}

/** `requestId` zorunlu sosyal çağrılar (docs/40 §3.10; `social-wire`). */
export const REQUEST_ID_CALLS: ReadonlySet<CallableName> = new Set(["pairingCreate", "pairingRedeem", "pairingConfirm", "parentCodeCreate", "parentCodeRedeem", "visitRecord", "stickerLeave", "report", "exportData", "accountDelete", "deletionCancel"]);

export function requestId(tag: string): string {
  return `${tag}-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function withRequestId(name: CallableName, data: unknown): unknown {
  if (!REQUEST_ID_CALLS.has(name) || data === null || typeof data !== "object" || "requestId" in data) return data;
  return { requestId: requestId("act"), ...data };
}

/** `accountLink` isteği (profil alanlarıyla); `playerId` verilmezse yeni UUID v4. */
export function linkRequest(playerId: string, over: Partial<AccountLinkRequest> = {}): AccountLinkRequest {
  return {
    requestId: requestId("link"),
    playerId,
    deviceId: randomUUID(),
    profile: { ageBand: "under_13", nick: { ...NICK }, emblem: [1, 2, 3] },
    ...over,
  };
}

/**
 * Misafir -> profil (`accountLink`) -> [onay webhook'u] -> `profileActivate` -> belirteç yenile.
 * `consent: null` = onay hiç verilmedi (özellikler kapalı).
 */
export async function onboard(h: WireHarness, opts: { consent?: ConsentFeaturesWire | null; profile?: Partial<AccountLinkProfile> } = {}): Promise<Actor> {
  const guest = await h.guest();
  const playerId = randomUUID();
  const linked = AccountLinkResponse.parse(await guest.call("accountLink", linkRequest(playerId, opts.profile ? { profile: { ...linkRequest(playerId).profile!, ...opts.profile } } : {})));
  expect(linked).toEqual({ playerId, rekeyed: false, hadCloudSave: false });
  const consent = opts.consent === undefined ? ALL_FEATURES : opts.consent;
  if (consent) await guest.grantConsent(playerId, consent);
  await guest.call("profileActivate", { playerId });
  await guest.refreshClaims();
  return { guest, playerId, call: (name, data) => guest.call(name, withRequestId(name, data)), upload: (planId, bytes, o) => guest.uploadPlan(playerId, planId, bytes, o) };
}

/** Beklenen hata (sınıf + neden). */
export async function expectFail(p: Promise<unknown>, http: string, reason: string): Promise<void> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(WireCallError);
    expect({ http: (e as WireCallError).http, reason: (e as WireCallError).reason }).toEqual({ http, reason });
    return;
  }
  throw new Error(`hata bekleniyordu: ${http}:${reason}`);
}
