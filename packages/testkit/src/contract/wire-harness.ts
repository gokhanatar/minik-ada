import { randomUUID } from "node:crypto";
import { AccountLinkResponse, type AccountLinkProfile, type AccountLinkRequest, type ConsentFeaturesWire } from "@minik/schema";
import { expect } from "vitest";

/**
 * Harness for the callable Function (wire) contract: the account, consent, social and purchase contracts run the SAME scenarios
 * against (a) the fake server, (b) the Firebase adapter (backed by the fake server) and (c) the Firebase emulator.
 * The contract tests only the wire contract (`@minik/schema`) and the observable result (response, error class + reason,
 * documents the client can read); server-internal state is not read. Docs 29 §3.8–3.10, 33, 40 §3.10, 42 §3.5.4.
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
  | "showcaseSubmit"
  | "showcaseList"
  | "showcaseReact"
  | "showcaseRemove"
  | "discoverList"
  | "moderationDecide"
  | "moderationCurate"
  | "purchaseVerify";

/** Error class (`classifyWireError`) + server reason (`fail()` code). */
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

/** An account (guest session). Several profiles/accounts coexist in the same run (two parents). */
export interface WireGuest {
  readonly uid: string;
  /** Raw response on success; `WireCallError` on error. */
  call(name: CallableName, data: unknown): Promise<unknown>;
  /**
   * Consent provider (VPC) webhook (docs/29 §3.6 step 5): `granted` only arrives this way. If `sessionId` is given it must
   * match the pending session; `outcome: "denied"` simulates a parental denial (default `approved`).
   */
  grantConsent(playerId: string, features: Partial<ConsentFeaturesWire>, opts?: WebhookOptions): Promise<void>;
  /** Refreshes the token after the server writes custom claims (real SDK) / does nothing (fake). */
  refreshClaims(): Promise<void>;
  /**
   * Writes the Blueprint file (`MNKP` envelope) to `plans-incoming/{playerId}/{planId}.minikplan` (Storage rules apply) and waits for the server
   * trigger (`planPublish`) to finish; the result is read via `planList`. A rules rejection returns as `WireCallError("permission-denied",
   * "storage_rules")` (a server rejection shows up as `rejected` in the document).
   */
  uploadPlan(playerId: string, planId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string; category?: string }): Promise<void>;
  /**
   * Weekly showcase photo (B5): `showcase-incoming/{playerId}/{entryId}.jpg` (Storage rules + `showcasePhotoPublish` trigger);
   * the decision is ALWAYS human. Rules rejection: `WireCallError("permission-denied", "storage_rules")`; a server rejection is read via `showcaseList({scope:"mine"})`.
   */
  uploadShowcasePhoto(playerId: string, entryId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string }): Promise<void>;
  /** Downloads a published Blueprint file under the Storage READ rules (shelving); rules rejection is `storage_rules`. */
  downloadPlan(planId: string): Promise<Uint8Array>;
  /** Downloads a showcase photo under the Storage read rules; rules rejection is `storage_rules`. */
  downloadShowcasePhoto(entryId: string): Promise<Uint8Array>;
  /** Documents the client can read under the Security Rules (the owner reads them). */
  friends(playerId: string): Promise<{ id: string; status: string }[]>;
  inbox(playerId: string): Promise<{ id: string; sticker: number }[]>;
  wallet(playerId: string): Promise<{ pearls: number; entitlements: string[] }>;
}

export interface WireHarness {
  /** New guest account (new `uid`); server state does not leak between tests. */
  guest(): Promise<WireGuest>;
  /** Moderator session (custom claim `moderator`): `moderationDecide` only. A flag on the fake server, an Auth custom claim in the emulator. */
  moderator(): Promise<WireGuest>;
  /** Fake server only: advances the server clock (expiry scenarios). */
  advanceTime?(ms: number): void;
  /**
   * Fake server only: makes an adult profile a "verified adult" (in the real flow a verification provider does this in 1.6; the webhook
   * body does not carry it, so it does not exist in the emulator). `public` audience scenarios need this.
   */
  verifyAdult?(playerId: string): void;
  dispose?(): Promise<void>;
}

export const ALL_FEATURES: ConsentFeaturesWire = { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false };
export const NO_FEATURES: ConsentFeaturesWire = { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false };

const NICK = { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" } as const;

/** A player after onboarding (a parent's single child profile). */
export interface Actor {
  readonly guest: WireGuest;
  readonly playerId: string;
  /** Client behavior: `requestId` is added to social calls that create documents (if not given). Use `guest.call` for a raw call. */
  call(name: CallableName, data: unknown): Promise<unknown>;
  /** Blueprint file upload (see `WireGuest.uploadPlan`). */
  upload(planId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string; category?: string }): Promise<void>;
  /** Showcase photo upload (see `WireGuest.uploadShowcasePhoto`). */
  uploadPhoto(entryId: string, bytes: Uint8Array, opts?: { audience?: "friends" | "public"; contentType?: string }): Promise<void>;
  download(planId: string): Promise<Uint8Array>;
  downloadPhoto(entryId: string): Promise<Uint8Array>;
}

/** Social calls that require `requestId` (docs/40 §3.10; `social-wire`). */
export const REQUEST_ID_CALLS: ReadonlySet<CallableName> = new Set(["pairingCreate", "pairingRedeem", "pairingConfirm", "parentCodeCreate", "parentCodeRedeem", "visitRecord", "stickerLeave", "report", "exportData", "accountDelete", "deletionCancel", "showcaseSubmit", "showcaseReact"]);

export function requestId(tag: string): string {
  return `${tag}-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function withRequestId(name: CallableName, data: unknown): unknown {
  if (!REQUEST_ID_CALLS.has(name) || data === null || typeof data !== "object" || "requestId" in data) return data;
  return { requestId: requestId("act"), ...data };
}

/** `accountLink` request (with profile fields); a new UUID v4 if `playerId` is not given. */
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
 * Guest -> profile (`accountLink`) -> [consent webhook] -> `profileActivate` -> token refresh.
 * `consent: null` = consent never granted (features closed).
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
  return {
    guest,
    playerId,
    call: (name, data) => guest.call(name, withRequestId(name, data)),
    upload: (planId, bytes, o) => guest.uploadPlan(playerId, planId, bytes, o),
    uploadPhoto: (entryId, bytes, o) => guest.uploadShowcasePhoto(playerId, entryId, bytes, o),
    download: (planId) => guest.downloadPlan(planId),
    downloadPhoto: (entryId) => guest.downloadShowcasePhoto(entryId),
  };
}

/** Expected error (class + reason). */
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
