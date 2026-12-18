import { nameFilter, planFileToCode, previewImport, sha256, toHex, type ContentLookup } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import {
  AccountDeleteRequest,
  AccountLinkRequest,
  BlockRemoveRequest,
  classifyWireError,
  consentModeFor,
  DeletionCancelRequest,
  EmptyRequest,
  ExportDataRequest,
  ConsentGetRequest,
  ConsentRequestRequest,
  ConsentRevokeRequest,
  ConsentScopesRequest,
  effectiveBand,
  ModerationCheckRequest,
  nickModeFor,
  PairingCreateRequest,
  ParentCodeCreateRequest,
  FriendBlockRequest,
  FriendRemoveRequest,
  FriendResolveRequest,
  PairingConfirmRequest,
  PairingRedeemRequest,
  ParentCodeRedeemRequest,
  parsePlayProof,
  PLAN_ID_RE,
  PLAN_UPLOAD_CONTENT_TYPE,
  PLAN_UPLOAD_MAX_BYTES,
  planCategoryOf,
  DiscoverListRequest,
  DISCOVER_MAX_ITEMS,
  inspectShowcasePhoto,
  ModerationCurateRequest,
  SHOWCASE_ENTRY_ID_RE,
  SHOWCASE_PER_WEEK,
  SHOWCASE_PHOTO_CONTENT_TYPE,
  SHOWCASE_PHOTO_MAX_BYTES,
  ShowcaseListRequest,
  ShowcaseReactRequest,
  ShowcaseRemoveRequest,
  ShowcaseSubmitRequest,
  weekEndMs,
  weekOfMs,
  PlanListRequest,
  PlanUnpublishRequest,
  planRejectKind,
  ProfileActivateRequest,
  PurchaseVerifyRequest,
  ReportRequest,
  StickerDismissRequest,
  StickerLeaveRequest,
  VisitRecordRequest,
  type AccountLinkResponse,
  type AgeBandWire,
  type AudienceMode,
  type BlockListResponse,
  type ConsentSessionWire,
  type DataSummaryResponse,
  type FriendListResponse,
  type FriendRequestListResponse,
  type ConsentFeaturesWire,
  type ConsentRecordWire,
  type FriendRequestState,
  type PairingMark,
  type DiscoverListResponse,
  type ModerationCurateResponse,
  type PlanItemWire,
  type PlanListResponse,
  type ShowcaseItemWire,
  type ShowcaseListResponse,
  type ShowcaseSubmitResponse,
  type ProfileCardWire,
  type PurchaseVerifyResponse,
  type WireErrorClass,
} from "@minik/schema";

/**
 * Account / consent / social / purchase side of the fake server (docs/29 §3.8–3.10, docs/33 §3.5, docs/42 §3.5.4).
 * Applies the SAME rules as the `apps/server` handlers in memory and uses the SAME wire contract (`@minik/schema`):
 * requests are parsed with the schema, error codes (reasons) match the real server, and the class is found with
 * `classifyWireError`. The shared contract tests (`testkit/contract`) run the SAME scenarios against this class,
 * the Firebase adapter and the emulator. Security Rules and Firestore are not modeled.
 */

export interface FakeCaller {
  uid: string;
  /** Moderator custom claim (`moderator`): only the moderation decision call. */
  moderator?: boolean;
  /** Active profile (really the `pid` custom claim; after `profileActivate`). */
  playerId: string | null;
  appCheck: boolean;
}

export type WireOutcome = { ok: true; value: unknown } | { ok: false; reason: string; http: WireErrorClass };

type R<T> = { ok: true; value: T } | { ok: false; code: string };
const ok = <T>(value: T): R<T> => ({ ok: true, value });
const fail = (code: string): { ok: false; code: string } => ({ ok: false, code });

// Constants: same as apps/server/src/config.ts (the contract test verifies the same values in the emulator).
const RATE = {
  pairingCreate: { limit: 10, windowMs: 3_600_000 },
  parentCodeAttempt: { limit: 5, windowMs: 3_600_000 },
  stickerPerHostPerDay: { limit: 3, windowMs: 86_400_000 },
  purchaseVerify: { limit: 30, windowMs: 3_600_000 },
  report: { limit: 10, windowMs: 86_400_000 },
  planPublish: { limit: 5, windowMs: 86_400_000 },
  showcaseSubmit: { limit: 3, windowMs: 86_400_000 },
  showcaseReact: { limit: 30, windowMs: 86_400_000 },
  exportData: { limit: 2, windowMs: 86_400_000 },
} as const;
type RateName = keyof typeof RATE;
const PAIRING_TTL = { token: 120_000, parentCode: 48 * 3_600_000, request: 14 * 86_400_000 } as const;
const FRIEND_CAP = { child: 50, adult: 100, pending: 10 } as const;
const PROFILES_PER_ACCOUNT = 4;
const DELETION_GRACE = 30 * 86_400_000;
/** Minimum account age for Blueprint publishing (docs/33 §3.6). */
const PLAN_MIN_AGE = 7 * 86_400_000;
const STICKERS = 8;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const PEARL_PACKS: Readonly<Record<string, number>> = { "iap.inci.small_01": 80, "iap.inci.medium_01": 200, "iap.inci.large_01": 450 };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const AGE_BANDS: readonly string[] = ["under_13", "13_15", "16_17", "adult"];

interface PlanRec {
  ownerId: string;
  name: string | null;
  status: "pending" | "approved" | "rejected" | "hidden";
  audience: "friends" | "public";
  parts: number;
  publishedAt: number;
  /** `rejected` only: the server rejection code. */
  reason?: string;
  bytes?: Uint8Array;
  category?: string;
  /** Moderator curated selection and the "suitable for children" flag (`moderationCurate` only). */
  curated?: boolean;
  kidSafe?: boolean;
}
/** Weekly showcase item (server `ShowcaseEntryDoc`): no ranking/score/vote fields; reactions are one preset sticker per viewer. */
interface ShowcaseRec {
  ownerId: string;
  week: number;
  kind: "plan" | "photo";
  planId?: string;
  bytes?: Uint8Array;
  status: "pending" | "approved" | "rejected" | "hidden";
  audience: "friends" | "public";
  publishedAt: number;
  reason?: string;
  ownerBand: AgeBandWire;
  curated?: boolean;
  kidSafe?: boolean;
  expireAt: number;
  stickers: Map<string, number>;
}
/** Showcase archive lifetime (server `RETENTION.showcaseArchiveMs` + `ttlGraceMs`): end of week + 52 weeks + 7 days of slack. */
const SHOWCASE_ARCHIVE_MS = 364 * 86_400_000;
const TTL_GRACE_MS = 7 * 86_400_000;
const ARCHIVE_WEEKS = 8;
interface PlayerRec {
  ownerUid: string;
  createdAt: number;
  ageBand: AgeBandWire;
  /** Declared band (in `kids` mode `ageBand` is pulled to the effective band): for the curation check only. */
  declaredBand: AgeBandWire;
  country: string | null;
  adultVerified: boolean;
  card: ProfileCardWire;
  deleted: boolean;
}
interface PairingRec {
  host: string;
  tokenHash: string;
  mark: PairingMark;
  guest: string | null;
  state: "open" | "redeemed" | "confirmed";
  expiresAt: number;
}
interface RequestRec {
  from: string;
  to: string;
  via: "qr" | "code";
  state: FriendRequestState;
  parentOk: { from: boolean; to: boolean };
  approvedBy: { from?: string; to?: string };
  expiresAt: number;
}
interface ReactionRec {
  from: string;
  to: string;
  sticker: number;
  at: number;
}
/** Extra fields of `ConsentDoc` on the server (not in the wire response): the verified maximum scope and the pending VPC session. */
interface ConsentExtra {
  approved: ConsentFeaturesWire;
  vpc: { id: string; expiresAt: number; scenario: "approve" | "deny" | "expire" | "manual"; requested: Partial<ConsentFeaturesWire> } | null;
}
interface WalletRec {
  pearls: number;
  products: Map<string, "owned" | "refunded">;
}
interface PurchaseRec {
  playerId: string;
  productId: string;
  kind: "pearls" | "entitlement";
  refunded: boolean;
}

const isRequestId = (v: unknown): boolean => typeof v === "string" && REQUEST_ID.test(v);
const hash = (s: string): string => toHex(sha256(new TextEncoder().encode(s)));

/** Store proof (fake store): same format as testkit `contract/fake-store.ts`. */
interface StoreTx {
  txId: string;
  productId: string;
  state: "purchased" | "pending" | "refunded" | "revoked";
  unavailable: boolean;
}

function decodeFakeJws(proof: string): R<StoreTx> {
  const parts = proof.split(".");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return fail("bad_jws");
  try {
    const p = JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8")) as Record<string, unknown>;
    return txOf(p["txId"], p["productId"], p["state"], p["fault"] === "unavailable");
  } catch {
    return fail("bad_jws");
  }
}

function txOf(txId: unknown, productId: unknown, state: unknown, unavailable: boolean): R<StoreTx> {
  if (typeof txId !== "string" || typeof productId !== "string" || (state !== "purchased" && state !== "pending" && state !== "refunded" && state !== "revoked")) return fail("bad_payload");
  return ok({ txId, productId, state, unavailable });
}

export class FakeWorld {
  private clockMs = 1_790_000_000_000;
  private idN = 0;
  private readonly accounts = new Map<string, string[]>();
  private readonly players = new Map<string, PlayerRec>();
  private readonly consents = new Map<string, ConsentRecordWire>();
  private readonly consentExtra = new Map<string, ConsentExtra>();
  private vpcN = 0;
  private readonly active = new Map<string, { pid: string; ab: AgeBandWire }>();
  private readonly idem = new Map<string, R<unknown>>();
  private readonly rates = new Map<string, { start: number; count: number }>();
  private readonly pairings = new Map<string, PairingRec>();
  private readonly codes = new Map<string, { playerId: string; expiresAt: number; used: boolean }>();
  private readonly requests = new Map<string, RequestRec>();
  private readonly friends = new Map<string, Map<string, { via: "qr" | "code"; status: "active"; at: number }>>();
  private readonly blocks = new Map<string, number>();
  /** Account deletion requests (one pending per uid): window of 30 days (`DELETION_GRACE`). */
  private readonly deletions = new Map<string, { requestId: string; executeAfter: number; state: "requested" | "cancelled" }>();
  private readonly exportFiles = new Map<string, Uint8Array>();
  private readonly reactions = new Map<string, ReactionRec>();
  private readonly inbox = new Map<string, Map<string, { sticker: number; state: "new"; at: number }>>();
  private readonly plans = new Map<string, PlanRec>();
  private readonly showcase = new Map<string, ShowcaseRec>();
  /** Showcase review queue (`showcase_<id>`): `open` | `decided`. */
  private readonly showcaseQueue = new Map<string, "open" | "decided">();
  /** Blueprint review queue (`plan_<id>`): `open` | `decided`. */
  private readonly planQueue = new Map<string, "open" | "decided">();
  private readonly visits: { visitor: string; host: string; snapshotVer: number }[] = [];
  private readonly reports: { id: string; reporter: string; targetType: string; targetId: string; category: string }[] = [];
  private readonly purchases = new Map<string, PurchaseRec>();
  private readonly wallets = new Map<string, WalletRec>();

  constructor(private readonly o: { content: ContentLookup; contentVersion?: string; planMinAgeMs?: number; hasCloudSave: (playerId: string) => boolean; backupCount?: (playerId: string) => number; audienceMode?: AudienceMode }) {}

  private get mode(): AudienceMode {
    return this.o.audienceMode ?? "mixed";
  }
  /** Effective band: in `kids` mode the declared band is ignored (ADR 0010). */
  private bandOf(p: PlayerRec): AgeBandWire {
    return effectiveBand(this.mode, p.ageBand);
  }

  // ---- time and identity ------------------------------------------------------------------------------------------

  now(): number {
    return this.clockMs;
  }
  advance(ms: number): void {
    this.clockMs += ms;
  }
  private random(bytes: number): string {
    // Repeatable, unpredictable-looking: counter + clock digest (test fake; no privacy purpose).
    return hash(`fake-${++this.idN}-${this.clockMs}`).slice(0, bytes * 2);
  }

  // ---- shared checks -----------------------------------------------------------------------------------------

  private ensureAccount(uid: string): string[] {
    let a = this.accounts.get(uid);
    if (!a) this.accounts.set(uid, (a = []));
    return a;
  }

  private ownsPlayer(uid: string, pid: string): PlayerRec | null {
    const p = this.players.get(pid);
    return p && p.ownerUid === uid && !p.deleted ? p : null;
  }

  private requireProfile(c: FakeCaller): R<{ id: string; p: PlayerRec }> {
    if (!c.appCheck) return fail("app_check_required");
    if (!c.playerId) return fail("no_active_profile");
    const p = this.ownsPlayer(c.uid, c.playerId);
    return p ? ok({ id: c.playerId, p }) : fail("not_owner");
  }

  private hasConsent(uid: string, pid: string, feature: keyof ConsentFeaturesWire): boolean {
    const c = this.consents.get(`${uid}/${pid}`);
    return c?.state === "granted" && c.features[feature] === true;
  }

  private eligible(c: FakeCaller): R<{ id: string; p: PlayerRec }> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    return this.hasConsent(c.uid, me.value.id, "friendsVisit") ? me : fail("consent_required");
  }

  private rate(name: RateName, key: string): R<void> {
    const { limit, windowMs } = RATE[name];
    const k = `${name}__${key}`;
    const now = this.clockMs;
    const prev = this.rates.get(k);
    const cur = !prev || now - prev.start >= windowMs ? { start: now, count: 0 } : prev;
    if (cur.count >= limit) return fail("rate_limited");
    this.rates.set(k, { start: cur.start, count: cur.count + 1 });
    return ok(undefined);
  }

  private async idempotent<T>(uid: string, requestId: string, fn: () => Promise<R<T>> | R<T>, cacheable: (v: T) => boolean = () => true): Promise<R<T>> {
    if (!REQUEST_ID.test(requestId)) return fail("bad_request_id");
    const k = `${uid}_${requestId}`;
    const hit = this.idem.get(k);
    if (hit) return hit as R<T>;
    const res = await fn();
    if (res.ok && cacheable(res.value)) this.idem.set(k, res);
    return res;
  }

  private isActiveFriend(owner: string, other: string): boolean {
    return this.friends.get(owner)?.get(other)?.status === "active";
  }
  private blocked(a: string, b: string): boolean {
    return this.blocks.has(`${a}>${b}`) || this.blocks.has(`${b}>${a}`);
  }
  /** Who grants this profile's friendship consent (`consentModeFor`): a verified parent for under-13s and for 13-17s below the threshold. */
  private needsParent(p: PlayerRec): boolean {
    return consentModeFor(this.bandOf(p), p.country) === "parent";
  }

  // ---- account ----------------------------------------------------------------------------------------------------

  private checkProfileFields(p: { ageBand: string; nick: { adjId: string; nounId: string }; emblem: readonly number[]; country?: string | undefined; nickText?: string | undefined }): R<void> {
    if (!AGE_BANDS.includes(p.ageBand)) return fail("bad_age_band");
    const wp = this.o.content.rule<{ adjectives?: string[]; nouns?: string[] }>("word-picker");
    if (!wp || !(wp.adjectives ?? []).includes(p.nick.adjId) || !(wp.nouns ?? []).includes(p.nick.nounId)) return fail("bad_nick");
    if (p.emblem.length !== 3 || !p.emblem.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) return fail("bad_emblem");
    if (p.country !== undefined && !/^[A-Z]{2}$/.test(p.country)) return fail("bad_country");
    if (p.nickText !== undefined) {
      if (nickModeFor(effectiveBand(this.mode, p.ageBand as AgeBandWire)) !== "free") return fail("nick_text_not_allowed");
      // Same core filter as the server's `checkNameServer` (no extra list).
      if (!nameFilter.checkText(p.nickText, nameFilter.filterLists(this.o.content), { maxGraphemes: nameFilter.NAME_MAX_GRAPHEMES }).ok) return fail("bad_nick_text");
    }
    return ok(undefined);
  }

  private createPlayer(uid: string, pid: string, p: { ageBand: string; nick: { adjId: string; nounId: string }; emblem: readonly number[]; country?: string | undefined; nickText?: string | undefined }): void {
    this.players.set(pid, {
      ownerUid: uid,
      createdAt: this.clockMs,
      ageBand: effectiveBand(this.mode, p.ageBand as AgeBandWire),
      declaredBand: p.ageBand as AgeBandWire,
      country: p.country ?? null,
      adultVerified: false,
      card: { nick: { adjId: p.nick.adjId, nounId: p.nick.nounId }, emblem: [p.emblem[0]!, p.emblem[1]!, p.emblem[2]!], snapshotVer: 0, thumbPath: null, ...(p.nickText ? { nickText: p.nickText } : {}) },
      deleted: false,
    });
    this.consents.set(`${uid}/${pid}`, { state: "none", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false }, policyVersion: "0", method: "none", at: this.clockMs });
    this.ensureAccount(uid).push(pid);
  }

  accountLink(c: FakeCaller, raw: unknown): R<AccountLinkResponse> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = AccountLinkRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const input = parsed.data;
    if (!UUID_V4.test(input.playerId)) return fail("bad_player_id");
    if (input.profile) {
      const f = this.checkProfileFields(input.profile);
      if (!f.ok) return f;
    }
    const key = `${c.uid}_${input.requestId}`;
    const hit = this.idem.get(key);
    if (hit) return hit as R<AccountLinkResponse>;
    const acc = this.ensureAccount(c.uid);
    const existing = this.players.get(input.playerId);
    let res: R<AccountLinkResponse>;
    if (existing && existing.ownerUid === c.uid && !existing.deleted) {
      res = ok({ playerId: input.playerId, rekeyed: false, hadCloudSave: this.o.hasCloudSave(input.playerId) });
    } else if (!input.profile) {
      return fail("profile_required");
    } else if (acc.length >= PROFILES_PER_ACCOUNT) {
      return fail("profile_limit");
    } else {
      const rekeyed = existing !== undefined;
      const pid = rekeyed ? this.uuidV4(this.random(16)) : input.playerId;
      this.createPlayer(c.uid, pid, input.profile);
      res = ok({ playerId: pid, rekeyed, hadCloudSave: false });
    }
    this.idem.set(key, res);
    return res;
  }

  private uuidV4(hex: string): string {
    const h = hex.padEnd(32, "0").slice(0, 32);
    const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
  }

  profileActivate(c: FakeCaller, raw: unknown): R<{ pid: string; ab: AgeBandWire }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = ProfileActivateRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const p = this.ownsPlayer(c.uid, parsed.data.playerId);
    if (!p) return fail("not_owner");
    const claims = { pid: parsed.data.playerId, ab: this.bandOf(p) };
    this.active.set(c.uid, claims);
    return ok(claims);
  }

  /** The active profile the server sees after the token is refreshed (custom claims). */
  activeProfile(uid: string): string | null {
    return this.active.get(uid)?.pid ?? null;
  }

  /**
   * Test hook: the consent provider (VPC) webhook (really an HMAC-signed HTTP call; `consentWebhook`). The SAME rules as the
   * server's `consentGrant`: if a session ID is given it must match the pending session; `denied` -> `none` (granted consent
   * is not broken); `approved` -> `granted`, and the verified scope is added.
   */
  grantConsent(uid: string, pid: string, features: Partial<ConsentFeaturesWire>, opts: { adultVerified?: boolean; sessionId?: string; outcome?: "approved" | "denied" } = {}): R<void> {
    const p = this.players.get(pid);
    if (!p || p.ownerUid !== uid) return fail("not_owner");
    const key = `${uid}/${pid}`;
    const prev = this.consents.get(key);
    const extra = this.consentExtra.get(key);
    if (opts.sessionId !== undefined && extra?.vpc?.id !== opts.sessionId) return fail("session_mismatch");
    if (opts.outcome === "denied") {
      if (prev?.state === "granted") this.consentExtra.set(key, { approved: extra?.approved ?? { ...prev.features }, vpc: null });
      else {
        this.consents.set(key, { state: "none", features: { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false }, policyVersion: "1", method: "vpc_denied", at: this.clockMs });
        this.consentExtra.delete(key);
      }
      return ok(undefined);
    }
    const keep = prev?.state === "granted" ? prev : undefined;
    const merged = (f: keyof ConsentFeaturesWire): boolean => features[f] === true || keep?.features[f] === true;
    const mergedApproved = (f: keyof ConsentFeaturesWire): boolean => features[f] === true || (extra?.approved ?? keep?.features)?.[f] === true;
    const feats: ConsentFeaturesWire = { cloudSave: merged("cloudSave"), friendsVisit: merged("friendsVisit"), receiveStickers: merged("receiveStickers"), publishPlans: merged("publishPlans") };
    const approved: ConsentFeaturesWire = { cloudSave: mergedApproved("cloudSave"), friendsVisit: mergedApproved("friendsVisit"), receiveStickers: mergedApproved("receiveStickers"), publishPlans: mergedApproved("publishPlans") };
    this.consents.set(key, { state: "granted", features: feats, policyVersion: "1", method: "test", at: this.clockMs });
    this.consentExtra.set(key, { approved, vpc: null });
    if (opts.adultVerified === true && p.ageBand === "adult") p.adultVerified = true;
    return ok(undefined);
  }

  /** Test: counts an adult profile as verified (in the real flow, the verification provider, 1.6). */
  markAdultVerified(pid: string): void {
    const p = this.players.get(pid);
    if (p && p.declaredBand === "adult") p.adultVerified = true;
  }

  consentGet(c: FakeCaller, raw: unknown): R<ConsentRecordWire | null> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ConsentGetRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
    // Ask the provider about the pending VPC session (same as the server's `consentReconcile`).
    const key = `${c.uid}/${me.value.id}`;
    const vpc = this.consentExtra.get(key)?.vpc;
    if (vpc) {
      if (vpc.scenario === "approve") this.grantConsent(c.uid, me.value.id, vpc.requested, { sessionId: vpc.id, outcome: "approved" });
      else if (vpc.scenario === "deny") this.grantConsent(c.uid, me.value.id, {}, { sessionId: vpc.id, outcome: "denied" });
      else if (vpc.expiresAt <= this.clockMs) this.grantConsent(c.uid, me.value.id, {}, { sessionId: vpc.id, outcome: "denied" });
    }
    return ok(this.consents.get(key) ?? null);
  }

  private static readonly NO: ConsentFeaturesWire = { cloudSave: false, friendsVisit: false, receiveStickers: false, publishPlans: false };
  private static readonly KEYS = ["cloudSave", "friendsVisit", "receiveStickers", "publishPlans"] as const;
  private static consistent(f: Partial<ConsentFeaturesWire>): boolean {
    return f.friendsVisit === true || (f.receiveStickers !== true && f.publishPlans !== true);
  }

  /** Same as the server's `consentRequest`: who grants consent is decided by band + country threshold; the VPC session is fake. */
  consentRequest(c: FakeCaller, raw: unknown): R<{ state: ConsentRecordWire["state"]; session?: ConsentSessionWire }> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ConsentRequestRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
    const key = `${c.uid}/${me.value.id}`;
    const cur = this.consents.get(key);
    const extra = this.consentExtra.get(key);
    const requested: Partial<ConsentFeaturesWire> = {};
    for (const f of FakeWorld.KEYS) if (parsed.data.features[f] === true) requested[f] = true;
    if (!FakeWorld.consistent({ ...(cur?.state === "granted" ? cur.features : {}), ...requested })) return fail("bad_scopes");
    const band = this.bandOf(me.value.p);
    const mode = consentModeFor(band, me.value.p.country);
    const now = this.clockMs;
    const policyVersion = cur?.policyVersion && cur.policyVersion !== "0" ? cur.policyVersion : "1";

    if (mode === "self") {
      const f = (k: keyof ConsentFeaturesWire): boolean => requested[k] === true || (cur?.state === "granted" && cur.features[k] === true);
      const features: ConsentFeaturesWire = { cloudSave: f("cloudSave"), friendsVisit: f("friendsVisit"), receiveStickers: f("receiveStickers"), publishPlans: f("publishPlans") };
      if (!FakeWorld.consistent(features)) return fail("bad_scopes");
      const approved: ConsentFeaturesWire = { ...features };
      for (const k of FakeWorld.KEYS) if (extra?.approved[k]) approved[k] = true;
      this.consents.set(key, { state: "granted", features, policyVersion, method: band === "adult" ? "self_adult" : "self_teen", at: now });
      this.consentExtra.set(key, { approved, vpc: null });
      return ok({ state: "granted" });
    }

    const verified = cur?.state === "granted" ? (extra?.approved ?? cur.features) : FakeWorld.NO;
    const extraScopes = FakeWorld.KEYS.filter((k) => requested[k] === true && verified[k] !== true);
    if (cur?.state === "granted" && extraScopes.length === 0) return ok({ state: "granted" });
    if (extra?.vpc && extra.vpc.expiresAt > now && (cur?.state === "pending_verification" || cur?.state === "granted")) {
      return ok({ state: cur.state, session: { id: extra.vpc.id, expiresAt: extra.vpc.expiresAt, url: null } });
    }
    // Fake parent verification scenario (same as `EmulatorVpcProvider`): selected by the parent email prefix.
    const contact = (parsed.data.parentContact ?? "").toLowerCase();
    const scenario = contact.startsWith("approve") ? "approve" : contact.startsWith("deny") ? "deny" : contact.startsWith("expire") ? "expire" : "manual";
    const vpc = { id: `vpc_f${++this.vpcN}`, expiresAt: now + 7 * 86_400_000, scenario, requested: cur?.state === "granted" ? Object.fromEntries(extraScopes.map((k) => [k, true])) : { ...requested } } as const;
    const session: ConsentSessionWire = { id: vpc.id, expiresAt: vpc.expiresAt, url: null };
    if (cur?.state === "granted") {
      this.consentExtra.set(key, { approved: extra?.approved ?? { ...cur.features }, vpc });
      return ok({ state: "granted", session });
    }
    this.consents.set(key, { state: "pending_verification", features: { ...FakeWorld.NO }, policyVersion, method: (parsed.data.method ?? "emulator").slice(0, 32), at: now });
    this.consentExtra.set(key, { approved: { ...FakeWorld.NO }, vpc });
    return ok({ state: "pending_verification", session });
  }

  consentScopes(c: FakeCaller, raw: unknown): R<ConsentRecordWire> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ConsentScopesRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
    const key = `${c.uid}/${me.value.id}`;
    const cur = this.consents.get(key);
    if (cur?.state !== "granted") return fail("consent_required");
    const wanted = parsed.data.features;
    if (!FakeWorld.consistent(wanted)) return fail("bad_scopes");
    const mode = consentModeFor(this.bandOf(me.value.p), me.value.p.country);
    const extra = this.consentExtra.get(key);
    const approved: ConsentFeaturesWire = { ...(extra?.approved ?? cur.features) };
    for (const k of FakeWorld.KEYS) {
      if (wanted[k] && !approved[k]) {
        if (mode === "parent") return fail("scope_not_verified");
        approved[k] = true;
      }
    }
    const next: ConsentRecordWire = { ...cur, features: { ...wanted }, at: this.clockMs };
    this.consents.set(key, next);
    this.consentExtra.set(key, { approved, vpc: extra?.vpc ?? null });
    return ok(next);
  }

  consentRevoke(c: FakeCaller, raw: unknown): R<{ ok: true }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = ConsentRevokeRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const p = this.players.get(parsed.data.playerId);
    if (!p || p.ownerUid !== c.uid) return fail("not_owner");
    const prev = this.consents.get(`${c.uid}/${parsed.data.playerId}`);
    this.consents.set(`${c.uid}/${parsed.data.playerId}`, { state: "revoked", features: { ...FakeWorld.NO }, policyVersion: prev?.policyVersion ?? "0", method: prev?.method ?? "none", at: this.clockMs });
    this.consentExtra.delete(`${c.uid}/${parsed.data.playerId}`);
    // When consent is withdrawn, pending friendship requests drop silently; open parent codes become unusable.
    for (const r of this.requests.values()) if ((r.from === parsed.data.playerId || r.to === parsed.data.playerId) && r.state === "pending_parent") r.state = "declined";
    for (const code of this.codes.values()) if (code.playerId === parsed.data.playerId) code.used = true;
    return ok({ ok: true });
  }

  /** Same wire contract as the server's `moderationCheck` (`ModerationCheckRequest` -> `{status, category}`). */
  moderationCheck(c: FakeCaller, raw: unknown): R<{ status: "approved" | "rejected" | "pending"; category: string | null }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = ModerationCheckRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const v = nameFilter.checkText(parsed.data.text, nameFilter.filterLists(this.o.content), { maxGraphemes: nameFilter.NAME_MAX_GRAPHEMES });
    return ok(v.ok ? { status: "approved", category: null } : { status: "rejected", category: (v.category ?? v.code).slice(0, 32) });
  }

  // ---- friendship -----------------------------------------------------------------------------------------------

  private friendCap(pid: string, p: PlayerRec): R<void> {
    const cap = this.bandOf(p) === "adult" ? FRIEND_CAP.adult : FRIEND_CAP.child;
    const pendingOut = [...this.requests.values()].filter((r) => r.from === pid && r.state === "pending_parent").length;
    if ((this.friends.get(pid)?.size ?? 0) >= cap) return fail("friend_cap");
    if (pendingOut >= FRIEND_CAP.pending) return fail("pending_cap");
    return ok(undefined);
  }

  /** A retry (same `requestId`) returns the same result; no second document and no quota is spent. */
  async pairingCreate(c: FakeCaller, raw: unknown): Promise<R<{ pairingId: string; token: string; expiresAt: number }>> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    const parsed = PairingCreateRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const rl = this.rate("pairingCreate", me.value.id);
      if (!rl.ok) return rl;
      const token = this.random(16);
      const pairingId = this.random(8);
      const m = this.random(3).match(/../g)!.map((h) => parseInt(h, 16) % 12);
      const rec: PairingRec = { host: me.value.id, tokenHash: hash(token), mark: [m[0]!, m[1]!, m[2]!], guest: null, state: "open", expiresAt: this.clockMs + PAIRING_TTL.token };
      this.pairings.set(pairingId, rec);
      return ok({ pairingId, token, expiresAt: rec.expiresAt });
    });
  }

  /** An adult's free nickname (`nickText`) is not sent to an under-13 viewer. */
  private cardFor(card: ProfileCardWire, viewer: AgeBandWire): ProfileCardWire {
    const { nickText, ...rest } = card;
    return nickText && viewer !== "under_13" ? { ...rest, nickText } : rest;
  }

  async pairingRedeem(c: FakeCaller, raw: unknown): Promise<R<{ host: ProfileCardWire; mark: PairingMark }>> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    const parsed = PairingRedeemRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const p = this.pairings.get(parsed.data.pairingId);
      if (!p || p.state !== "open") return fail("pairing_invalid");
      if (this.clockMs > p.expiresAt) return fail("pairing_expired");
      if (p.tokenHash !== hash(parsed.data.token)) return fail("pairing_invalid");
      if (p.host === me.value.id) return fail("self_pairing");
      if (this.blocked(p.host, me.value.id)) return fail("pairing_invalid");
      const host = this.players.get(p.host);
      if (!host) return fail("pairing_invalid");
      p.guest = me.value.id;
      p.state = "redeemed";
      return ok({ host: this.cardFor(host.card, viewer), mark: p.mark });
    });
  }

  async pairingConfirm(c: FakeCaller, raw: unknown): Promise<R<{ requestId: string; fromPlayerId: string }>> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    const parsed = PairingConfirmRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const p = this.pairings.get(parsed.data.pairingId);
      if (!p || p.state !== "redeemed" || p.host !== me.value.id || !p.guest) return fail("pairing_invalid");
      if (this.clockMs > p.expiresAt) return fail("pairing_expired");
      if (parsed.data.mark.some((m, i) => m !== p.mark[i])) return fail("mark_mismatch");
      const guest = this.players.get(p.guest);
      if (!guest) return fail("pairing_invalid");
      for (const [pid, pd] of [[me.value.id, me.value.p], [p.guest, guest]] as const) {
        const cap = this.friendCap(pid, pd);
        if (!cap.ok) return cap;
      }
      const requestId = this.random(10);
      this.requests.set(requestId, { from: p.guest, to: me.value.id, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, approvedBy: {}, expiresAt: this.clockMs + PAIRING_TTL.request });
      p.state = "confirmed";
      return ok({ requestId, fromPlayerId: p.guest });
    });
  }

  async parentCodeCreate(c: FakeCaller, raw: unknown): Promise<R<{ code: string; expiresAt: number }>> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    const parsed = ParentCodeCreateRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const rl = this.rate("pairingCreate", me.value.id);
      if (!rl.ok) return rl;
      const bytes = this.random(CODE_LENGTH).match(/../g)!.map((h) => parseInt(h, 16));
      const code = bytes.map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
      const expiresAt = this.clockMs + PAIRING_TTL.parentCode;
      this.codes.set(hash(code), { playerId: me.value.id, expiresAt, used: false });
      return ok({ code, expiresAt });
    });
  }

  async parentCodeRedeem(c: FakeCaller, raw: unknown): Promise<R<{ requestId: string; host: ProfileCardWire }>> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    const parsed = ParentCodeRedeemRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      // Failed attempt limit: 5 per hour (wrong codes count too).
      const rl = this.rate("parentCodeAttempt", me.value.id);
      if (!rl.ok) return rl;
      const h = hash(parsed.data.code.trim().toUpperCase());
      const doc = this.codes.get(h);
      if (!doc || doc.used || this.clockMs > doc.expiresAt) return fail("code_invalid");
      if (doc.playerId === me.value.id || this.blocked(doc.playerId, me.value.id)) return fail("code_invalid");
      const host = this.players.get(doc.playerId);
      if (!host) return fail("code_invalid");
      for (const [pid, pd] of [[me.value.id, me.value.p], [doc.playerId, host]] as const) {
        const cap = this.friendCap(pid, pd);
        if (!cap.ok) return cap;
      }
      const requestId = this.random(10);
      this.requests.set(requestId, { from: me.value.id, to: doc.playerId, via: "code", state: "pending_parent", parentOk: { from: false, to: false }, approvedBy: {}, expiresAt: this.clockMs + PAIRING_TTL.request });
      doc.used = true;
      return ok({ requestId, host: this.cardFor(host.card, viewer) });
    });
  }

  /** Same as the server's `friendResolve`: EACH friendship individually; verified parental approval on the side that needs parental permission (`parent_approval_required`). */
  friendResolve(c: FakeCaller, raw: unknown): R<{ state: FriendRequestState }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = FriendResolveRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const r = this.requests.get(parsed.data.requestId);
    if (!r || r.state !== "pending_parent") return fail("request_invalid");
    if (this.clockMs > r.expiresAt) {
      r.state = "expired";
      return ok({ state: "expired" });
    }
    const from = this.players.get(r.from);
    const to = this.players.get(r.to);
    if (!from || !to) return fail("request_invalid");
    const side = from.ownerUid === c.uid ? "from" : to.ownerUid === c.uid ? "to" : null;
    if (side === null) return fail("not_party");
    if (!parsed.data.approve) {
      r.state = "declined";
      return ok({ state: "declined" });
    }
    if (from.deleted || to.deleted) return fail("request_invalid");
    const mine = side === "from" ? from : to;
    const myId = side === "from" ? r.from : r.to;
    const myConsent = this.consents.get(`${c.uid}/${myId}`);
    if (myConsent?.state !== "granted" || myConsent.features.friendsVisit !== true) return fail("consent_required");
    const parentVerified = (rec: ConsentRecordWire | undefined): boolean => rec?.state === "granted" && rec.features.friendsVisit === true && !rec.method.startsWith("self_");
    if (this.needsParent(mine) && !parentVerified(myConsent)) return fail("parent_approval_required");
    const parentOk = { ...r.parentOk, [side]: true };
    const approvedBy = { ...r.approvedBy, [side]: c.uid };
    if (!(parentOk.from && parentOk.to)) {
      r.parentOk = parentOk;
      r.approvedBy = approvedBy;
      return ok({ state: "pending_parent" });
    }
    for (const [sd, pd, pid] of [["from", from, r.from], ["to", to, r.to]] as const) {
      const cons = this.consents.get(`${pd.ownerUid}/${pid}`);
      if (cons?.state !== "granted" || cons.features.friendsVisit !== true) return fail(sd === side ? "consent_required" : "request_invalid");
      if (this.needsParent(pd) && (approvedBy[sd] !== pd.ownerUid || !parentVerified(cons))) return fail("parent_approval_required");
    }
    if (this.blocked(r.from, r.to)) return fail("request_invalid");
    r.parentOk = parentOk;
    r.approvedBy = approvedBy;
    this.setFriend(r.from, r.to, r.via);
    this.setFriend(r.to, r.from, r.via);
    r.state = "active";
    return ok({ state: "active" });
  }

  private cardOrNull(pid: string, viewer: AgeBandWire): ProfileCardWire | null {
    const p = this.players.get(pid);
    return p && !p.deleted ? this.cardFor(p.card, viewer) : null;
  }

  friendRequestList(c: FakeCaller, raw: unknown): R<FriendRequestListResponse> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    const needs = this.needsParent(me.value.p);
    const items: FriendRequestListResponse["items"] = [];
    for (const [requestId, r] of this.requests) {
      if (r.state !== "pending_parent" || this.clockMs > r.expiresAt) continue;
      const side = r.from === me.value.id ? "from" : r.to === me.value.id ? "to" : null;
      if (!side) continue;
      const other = this.cardOrNull(side === "from" ? r.to : r.from, viewer);
      if (!other) continue;
      items.push({ requestId, via: r.via, side, mineApproved: r.parentOk[side], theirApproved: r.parentOk[side === "from" ? "to" : "from"], needsParent: needs, expiresAt: r.expiresAt, other });
    }
    items.sort((a, b) => a.expiresAt - b.expiresAt || (a.requestId < b.requestId ? -1 : 1));
    return ok({ items });
  }

  friendList(c: FakeCaller, raw: unknown): R<FriendListResponse> {
    const me = this.eligible(c);
    if (!me.ok) return me;
    if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    const items = [...(this.friends.get(me.value.id) ?? [])].map(([friendId, f]) => ({ friendId, addedVia: f.via, at: f.at, card: this.cardOrNull(friendId, viewer) }));
    return ok({ items });
  }

  blockList(c: FakeCaller, raw: unknown): R<BlockListResponse> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    const items: BlockListResponse["items"] = [];
    for (const [key, at] of this.blocks) {
      const [owner, other] = key.split(">") as [string, string];
      if (owner === me.value.id) items.push({ playerId: other, at, card: this.cardOrNull(other, viewer) });
    }
    return ok({ items });
  }

  blockRemove(c: FakeCaller, raw: unknown): R<undefined> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = BlockRemoveRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    this.blocks.delete(`${me.value.id}>${parsed.data.playerId}`);
    return ok(undefined);
  }

  // ---- data rights (docs/33 s3.12) -----------------------------------------------------------------------------------

  private counts(pid: string): DataSummaryResponse["counts"] {
    return {
      friends: this.friends.get(pid)?.size ?? 0,
      pendingRequests: [...this.requests.values()].filter((r) => (r.from === pid || r.to === pid) && r.state === "pending_parent").length,
      blocked: [...this.blocks.keys()].filter((k) => k.startsWith(`${pid}>`)).length,
      visitsMade: this.visits.filter((v) => v.visitor === pid).length,
      stickersReceived: this.inbox.get(pid)?.size ?? 0,
      reportsFiled: this.reports.filter((r) => r.reporter === pid).length,
      plansPublished: [...this.plans.values()].filter((x) => x.ownerId === pid).length,
      backups: this.o.backupCount?.(pid) ?? 0,
    };
  }

  dataSummary(c: FakeCaller, raw: unknown): R<DataSummaryResponse> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    if (!EmptyRequest.safeParse(raw ?? {}).success) return fail("bad_request");
    const rec = this.consents.get(`${c.uid}/${me.value.id}`);
    return ok({
      profile: { ageBand: this.bandOf(me.value.p), createdAt: 0, visibility: "private", card: this.cardFor(me.value.p.card, this.bandOf(me.value.p)) },
      consent: rec ? { ...rec, features: { ...rec.features } } : null,
      counts: this.counts(me.value.id),
      hasCloudSave: this.o.hasCloudSave(me.value.id),
    });
  }

  /** Fake download bundle (the real server writes a zip; the client does not interpret the content). The path has the same format as the real server. */
  async exportData(c: FakeCaller, raw: unknown): Promise<R<{ path: string; bytes: number }>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ExportDataRequest.safeParse(raw);
    if (!parsed.success) return fail(isRequestId((raw as { requestId?: unknown } | null)?.requestId) ? "bad_request" : "bad_request_id");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const rl = this.rate("exportData", c.uid);
      if (!rl.ok) return rl;
      const body = new TextEncoder().encode(JSON.stringify({ exportedAt: this.clockMs, player: { id: me.value.id, ageBand: this.bandOf(me.value.p) }, counts: this.counts(me.value.id) }));
      const path = `exports/${c.uid}/${parsed.data.requestId}.zip`;
      this.exportFiles.set(path, body);
      return ok({ path, bytes: body.length });
    });
  }

  /** Storage read (fake): the download bundle. */
  exportBytes(path: string): Uint8Array | null {
    return this.exportFiles.get(path)?.slice() ?? null;
  }

  /** Account document read (the owner reads it): deletion status. */
  accountDoc(uid: string): { profiles: string[]; deletion: { state: "none" | "requested"; requestId: string | null } } {
    const d = this.deletions.get(uid);
    return { profiles: [...(this.accounts.get(uid) ?? [])], deletion: d?.state === "requested" ? { state: "requested", requestId: d.requestId } : { state: "none", requestId: null } };
  }
  deletionDoc(uid: string, requestId: string): { uid: string; state: string; executeAfter: number } | null {
    const d = this.deletions.get(uid);
    return d && d.requestId === requestId ? { uid, state: d.state, executeAfter: d.executeAfter } : null;
  }

  /** Same as the server's `accountDelete`: if a deletion is pending the SAME request is returned (the window is not extended); all profiles are hidden. */
  accountDelete(c: FakeCaller, raw: unknown): R<{ requestId: string; executeAfter: number }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = AccountDeleteRequest.safeParse(raw);
    if (!parsed.success) return fail(isRequestId((raw as { requestId?: unknown } | null)?.requestId) ? "bad_request" : "bad_request_id");
    const acc = this.accounts.get(c.uid);
    if (!acc) return fail("no_account");
    const cur = this.deletions.get(c.uid);
    if (cur?.state === "requested") return ok({ requestId: cur.requestId, executeAfter: cur.executeAfter });
    const executeAfter = this.clockMs + DELETION_GRACE;
    this.deletions.set(c.uid, { requestId: parsed.data.requestId, executeAfter, state: "requested" });
    for (const pid of acc) {
      const p = this.players.get(pid);
      if (p) p.deleted = true;
    }
    return ok({ requestId: parsed.data.requestId, executeAfter });
  }

  deletionCancel(c: FakeCaller, raw: unknown): R<{ ok: true }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = DeletionCancelRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const d = this.deletions.get(c.uid);
    if (!d || d.requestId !== parsed.data.requestId || d.state !== "requested") return fail("invalid");
    if (this.clockMs >= d.executeAfter) return fail("window_closed");
    d.state = "cancelled";
    for (const pid of this.accounts.get(c.uid) ?? []) {
      const p = this.players.get(pid);
      if (p) p.deleted = false;
    }
    return ok({ ok: true });
  }

  private setFriend(owner: string, other: string, via: "qr" | "code"): void {
    let m = this.friends.get(owner);
    if (!m) this.friends.set(owner, (m = new Map()));
    m.set(other, { via, status: "active", at: this.clockMs });
  }

  friendRemove(c: FakeCaller, raw: unknown): R<undefined> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = FriendRemoveRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const { friendId, block } = parsed.data;
    this.friends.get(me.value.id)?.delete(friendId);
    this.friends.get(friendId)?.delete(me.value.id);
    if (block) {
      this.blocks.set(`${me.value.id}>${friendId}`, this.clockMs);
      // Stickers left by the blocked profile are deleted.
      for (const [id, r] of this.reactions) if (r.to === me.value.id && r.from === friendId) this.dropReaction(id);
    }
    return ok(undefined);
  }

  friendBlock(c: FakeCaller, raw: unknown): R<undefined> {
    const parsed = FriendBlockRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.friendRemove(c, { friendId: parsed.data.friendId, block: true });
  }

  // ---- visits and stickers --------------------------------------------------------------------------------------

  async visitRecord(c: FakeCaller, raw: unknown): Promise<R<Record<string, never>>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    if (!this.hasConsent(c.uid, me.value.id, "friendsVisit")) return fail("consent_required");
    const parsed = VisitRecordRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      if (!this.isActiveFriend(parsed.data.hostId, me.value.id) || !this.players.has(me.value.id)) return fail("not_friend");
      this.visits.push({ visitor: me.value.id, host: parsed.data.hostId, snapshotVer: parsed.data.snapshotVer });
      return ok({});
    });
  }

  async stickerLeave(c: FakeCaller, raw: unknown): Promise<R<{ id: string }>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = StickerLeaveRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const input = parsed.data;
    if (input.sticker >= STICKERS) return fail("bad_sticker");
    if (!this.hasConsent(c.uid, me.value.id, "friendsVisit")) return fail("consent_required");
    return this.idempotent(c.uid, input.requestId, () => {
      // Server rules (`onReactionCreated`): friendship + block + host consent + daily quota. `reactions` cannot be written
      // directly by the client; this callable is the only path.
      if (!this.isActiveFriend(input.hostId, me.value.id) || this.blocked(input.hostId, me.value.id)) return fail("rejected");
      const host = this.players.get(input.hostId);
      if (!host || host.deleted || !this.hasConsent(host.ownerUid, input.hostId, "receiveStickers")) return fail("rejected");
      if (!this.rate("stickerPerHostPerDay", `${me.value.id}_${input.hostId}`).ok) return fail("rejected");
      const id = this.random(10);
      this.reactions.set(id, { from: me.value.id, to: input.hostId, sticker: input.sticker, at: this.clockMs });
      let box = this.inbox.get(input.hostId);
      if (!box) this.inbox.set(input.hostId, (box = new Map()));
      box.set(id, { sticker: input.sticker, state: "new", at: this.clockMs });
      // 40 stickers are kept per island: when full, the oldest drops.
      if (box.size > 40) {
        const oldest = [...box.keys()].find((k) => k !== id);
        if (oldest) this.dropReaction(oldest);
      }
      return ok({ id });
    });
  }

  stickerDismiss(c: FakeCaller, raw: unknown): R<undefined> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = StickerDismissRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const r = this.reactions.get(parsed.data.reactionId);
    if (!r || r.to !== me.value.id) return fail("not_found");
    this.dropReaction(parsed.data.reactionId);
    return ok(undefined);
  }

  private dropReaction(id: string): void {
    const r = this.reactions.get(id);
    this.reactions.delete(id);
    if (r) this.inbox.get(r.to)?.delete(id);
  }

  async report(c: FakeCaller, raw: unknown): Promise<R<{ id: string }>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ReportRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.idempotent(c.uid, parsed.data.requestId, () => {
      const id = this.random(10);
      // If the rate limit is exceeded the report is silently ignored (the document stays, unprocessed); the client sees success.
      if (this.rate("report", me.value.id).ok) this.reports.push({ id, reporter: me.value.id, targetType: parsed.data.targetType, targetId: parsed.data.targetId, category: parsed.data.category });
      return ok({ id });
    });
  }


  // ---- Blueprint publishing (docs/30 §3.9, B4) ---------------------------------------------------------------------------

  /**
   * Storage write + `planPublish` trigger (synchronous): first the Storage RULES (owner + `publishPlans` consent + size + type +
   * file name + audience metadata; `public` only with the `ab=adult` claim), then server validation. A rules rejection is a `rules` error
   * (the client sees `PortError("unauthorized")`); a server rejection is written to the document as `rejected` (the client reads it via `planList`).
   */
  planUploaded(c: FakeCaller, path: string, bytes: Uint8Array, meta: { contentType?: string; audience?: string; category?: string }): R<{ planId: string; status: PlanRec["status"] }> {
    const m = /^plans-incoming\/([^/]+)\/([^/]+)\.minikplan$/.exec(path);
    if (!m) return fail("rules");
    const pid = m[1]!;
    const planId = m[2]!;
    // -- Storage rules --
    const act = this.active.get(c.uid);
    const owner = this.ownsPlayer(c.uid, pid);
    if (!owner || act?.pid !== pid || !this.hasConsent(c.uid, pid, "publishPlans")) return fail("rules");
    if (bytes.length > PLAN_UPLOAD_MAX_BYTES || meta.contentType !== PLAN_UPLOAD_CONTENT_TYPE || !PLAN_ID_RE.test(planId)) return fail("rules");
    const audience = meta.audience ?? "friends";
    if (audience !== "friends" && audience !== "public") return fail("rules");
    if (audience === "public" && act.ab !== "adult") return fail("rules");

    // -- Trigger (server authoritative) --
    const existing = this.plans.get(planId);
    if (existing && existing.ownerId !== pid) return fail("plan_id_taken");
    if (existing && existing.status !== "rejected") return ok({ planId, status: existing.status });
    const rejectDoc = (code: string): R<never> => {
      this.plans.set(planId, { ownerId: pid, name: null, status: "rejected", audience, parts: 0, publishedAt: this.clockMs, reason: code });
      return fail(code);
    };
    const player = owner;
    if (this.clockMs - player.createdAt < (this.o.planMinAgeMs ?? PLAN_MIN_AGE)) return rejectDoc("account_too_new");
    const band = this.bandOf(player);
    if (audience === "public" && !(band === "adult" && player.adultVerified)) return rejectDoc("public_not_allowed");
    if (!this.rate("planPublish", pid).ok) return rejectDoc("rate_limited");
    const code = planFileToCode(bytes);
    if (code === null) return rejectDoc("not_a_plan");
    const stub = { meta: { contentVersion: this.o.contentVersion ?? "1.0.0" }, blueprints: [], inventory: { recipes: [] }, idTable: [] } as unknown as SaveRoot;
    const pv = previewImport(stub, this.o.content, code);
    if ("ok" in pv) return rejectDoc(pv.code);
    if (pv.nameDropped) return rejectDoc("name_blocked");
    const name = pv.body[2];
    if (name !== null && !nameFilter.checkText(name, nameFilter.filterLists(this.o.content), { maxGraphemes: nameFilter.NAME_MAX_GRAPHEMES }).ok) return rejectDoc("name_blocked");
    if (band !== "adult" && name !== null) return rejectDoc("name_not_allowed");
    const review = audience === "public" || name !== null;
    const status: PlanRec["status"] = review ? "pending" : "approved";
    this.plans.set(planId, { ownerId: pid, name, status, audience, parts: pv.parts, publishedAt: this.clockMs, bytes, category: planCategoryOf(meta.category) });
    if (review) this.planQueue.set(`plan_${planId}`, "open");
    return ok({ planId, status });
  }

  planList(c: FakeCaller, raw: unknown): R<PlanListResponse> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = PlanListRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const viewer = this.bandOf(me.value.p);
    const items: PlanItemWire[] = [];
    if (parsed.data.scope === "mine") {
      for (const [planId, d] of this.plans) {
        if (d.ownerId !== me.value.id) continue;
        items.push({ planId, ownerId: d.ownerId, status: d.status, audience: d.audience, ...(d.name ? { name: d.name } : {}), parts: d.parts, publishedAt: d.publishedAt, ...(d.status === "rejected" ? { reason: planRejectKind(d.reason) } : {}), category: planCategoryOf(d.category), ...(d.curated === true ? { curated: true } : {}) });
      }
    } else {
      if (!this.hasConsent(c.uid, me.value.id, "friendsVisit")) return fail("consent_required");
      for (const [planId, d] of this.plans) {
        if (d.status !== "approved" || d.audience !== "friends" || !this.isActiveFriend(me.value.id, d.ownerId)) continue;
        items.push({ planId, ownerId: d.ownerId, status: "approved", audience: "friends", ...(d.name && viewer === "adult" ? { name: d.name } : {}), parts: d.parts, publishedAt: d.publishedAt, category: planCategoryOf(d.category), owner: this.cardOrNull(d.ownerId, viewer) });
      }
    }
    items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
    return ok({ items });
  }

  planUnpublish(c: FakeCaller, raw: unknown): R<undefined> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = PlanUnpublishRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const d = this.plans.get(parsed.data.planId);
    if (!d || d.ownerId !== me.value.id) return fail("not_found");
    this.plans.delete(parsed.data.planId);
    if (this.planQueue.get(`plan_${parsed.data.planId}`) === "open") this.planQueue.delete(`plan_${parsed.data.planId}`);
    for (const [id, e] of [...this.showcase]) if (e.ownerId === me.value.id && e.planId === parsed.data.planId) this.removeShowcase(id);
    return ok(undefined);
  }

  /** Server `moderationDecide` (Blueprint and showcase items): moderator claim + App Check; the decision updates the queued item. */
  moderationDecide(c: FakeCaller, raw: unknown): R<{ status: "approved" | "rejected" | "hidden" }> {
    if (!c.appCheck) return fail("app_check_required");
    if (!c.moderator) return fail("moderator_required");
    const r = raw as { itemId?: unknown; queueId?: unknown; decision?: unknown };
    const queueId = String(r.itemId ?? r.queueId ?? "");
    const decision = r.decision === "hide" ? "severe" : r.decision;
    if (decision !== "approve" && decision !== "reject" && decision !== "severe") return fail("bad_decision");
    const isShowcase = queueId.startsWith("showcase_");
    const queue = isShowcase ? this.showcaseQueue : this.planQueue;
    const st = queue.get(queueId);
    if (!st) return fail("not_found");
    if (st === "decided") return fail("already_decided");
    const status = decision === "approve" ? "approved" : decision === "severe" ? "hidden" : "rejected";
    if (isShowcase) {
      const e = this.showcase.get(queueId.slice("showcase_".length));
      if (e) e.status = status;
    } else {
      const d = this.plans.get(queueId.slice("plan_".length));
      if (d) d.status = status;
    }
    queue.set(queueId, "decided");
    return ok({ status });
  }

  /** Observation (test): the published file exists only for an approved Blueprint (Storage `plans/{id}/plan.minikplan`). */
  publishedPlanBytes(planId: string): Uint8Array | null {
    const d = this.plans.get(planId);
    return d && d.status === "approved" ? (d.bytes ?? null) : null;
  }

  // ---- weekly theme showcase, Explore, curation (B5, ADR 0010) ---------------------------------------------------

  private removeShowcase(id: string): void {
    this.showcase.delete(id);
    this.showcaseQueue.delete(`showcase_${id}`);
  }

  private weekNow(): number {
    return weekOfMs(this.clockMs);
  }
  private weekCount(pid: string, week: number): number {
    return [...this.showcase.values()].filter((e) => e.ownerId === pid && e.week === week && e.status !== "rejected").length;
  }

  /**
   * Showcase photo: Storage RULES (owner + `publishPlans` + 192 KB + `image/jpeg` + name + audience metadata), then the trigger
   * (`showcasePhotoPublish`): account age, `public` for verified adults only, rate limit, weekly limit, format/metadata; the decision is ALWAYS human.
   */
  showcasePhotoUploaded(c: FakeCaller, path: string, bytes: Uint8Array, meta: { contentType?: string; audience?: string }): R<{ entryId: string; status: ShowcaseRec["status"] }> {
    const m = /^showcase-incoming\/([^/]+)\/([^/]+)\.jpg$/.exec(path);
    if (!m) return fail("rules");
    const pid = m[1]!;
    const entryId = m[2]!;
    const act = this.active.get(c.uid);
    const owner = this.ownsPlayer(c.uid, pid);
    if (!owner || act?.pid !== pid || !this.hasConsent(c.uid, pid, "publishPlans")) return fail("rules");
    if (bytes.length > SHOWCASE_PHOTO_MAX_BYTES || meta.contentType !== SHOWCASE_PHOTO_CONTENT_TYPE || !SHOWCASE_ENTRY_ID_RE.test(entryId)) return fail("rules");
    const audience = meta.audience ?? "friends";
    if (audience !== "friends" && audience !== "public") return fail("rules");
    if (audience === "public" && act.ab !== "adult") return fail("rules");

    const week = this.weekNow();
    const expireAt = weekEndMs(week) + SHOWCASE_ARCHIVE_MS + TTL_GRACE_MS;
    const existing = this.showcase.get(entryId);
    if (existing && existing.ownerId !== pid) return fail("entry_id_taken");
    if (existing && existing.status !== "rejected") return ok({ entryId, status: existing.status });
    const rejectDoc = (code: string): R<never> => {
      this.showcase.set(entryId, { ownerId: pid, week, kind: "photo", status: "rejected", audience, publishedAt: this.clockMs, reason: code, ownerBand: "under_13", expireAt, stickers: new Map() });
      return fail(code);
    };
    if (this.clockMs - owner.createdAt < (this.o.planMinAgeMs ?? PLAN_MIN_AGE)) return rejectDoc("account_too_new");
    const band = this.bandOf(owner);
    if (audience === "public" && !(band === "adult" && owner.adultVerified)) return rejectDoc("public_not_allowed");
    if (!this.rate("showcaseSubmit", pid).ok) return rejectDoc("rate_limited");
    if (this.weekCount(pid, week) >= SHOWCASE_PER_WEEK) return rejectDoc("week_limit");
    const check = inspectShowcasePhoto(bytes);
    if (!check.ok) return rejectDoc(check.code);
    this.showcase.set(entryId, { ownerId: pid, week, kind: "photo", bytes, status: "pending", audience, publishedAt: this.clockMs, ownerBand: band, expireAt, stickers: new Map() });
    this.showcaseQueue.set(`showcase_${entryId}`, "open");
    return ok({ entryId, status: "pending" });
  }

  async showcaseSubmit(c: FakeCaller, raw: unknown): Promise<R<ShowcaseSubmitResponse>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ShowcaseSubmitRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const input = parsed.data;
    if (!this.hasConsent(c.uid, me.value.id, "publishPlans")) return fail("consent_required");
    const audience = input.audience ?? "friends";
    const band = this.bandOf(me.value.p);
    if (audience === "public" && !(band === "adult" && me.value.p.adultVerified)) return fail("public_not_allowed");
    return this.idempotent(c.uid, input.requestId, () => {
      const plan = this.plans.get(input.planId);
      if (!plan || plan.ownerId !== me.value.id) return fail("not_found");
      if (plan.status !== "approved") return fail("plan_not_approved");
      if (audience === "public" && plan.audience !== "public") return fail("plan_not_public");
      const week = this.weekNow();
      const live = [...this.showcase.values()].filter((e) => e.ownerId === me.value.id && e.week === week && e.status !== "rejected");
      if (live.some((e) => e.planId === input.planId)) return fail("already_submitted");
      if (live.length >= SHOWCASE_PER_WEEK) return fail("week_limit");
      if (!this.rate("showcaseSubmit", me.value.id).ok) return fail("rate_limited");
      const status: ShowcaseRec["status"] = audience === "public" ? "pending" : "approved";
      const entryId = this.random(10);
      this.showcase.set(entryId, { ownerId: me.value.id, week, kind: "plan", planId: input.planId, status, audience, publishedAt: this.clockMs, ownerBand: band, expireAt: weekEndMs(week) + SHOWCASE_ARCHIVE_MS + TTL_GRACE_MS, stickers: new Map() });
      if (status === "pending") this.showcaseQueue.set(`showcase_${entryId}`, "open");
      return ok({ entryId, week, status });
    });
  }

  /** Audience decision (server `canSee`): the owner always; otherwise approved + not blocked + (friend | public+adult | curated). */
  private canSeeShowcase(viewer: { id: string; band: AgeBandWire }, e: ShowcaseRec): boolean {
    if (e.ownerId === viewer.id) return true;
    if (e.status !== "approved") return false;
    if (e.kind === "plan") {
      const plan = this.plans.get(e.planId ?? "");
      if (!plan || plan.status !== "approved" || plan.ownerId !== e.ownerId) return false;
    }
    if (this.blocked(viewer.id, e.ownerId)) return false;
    if (this.isActiveFriend(viewer.id, e.ownerId)) return true;
    if (e.audience === "public" && e.ownerBand === "adult" && viewer.band === "adult") return true;
    return e.curated === true && e.audience === "public" && (viewer.band === "adult" || e.kidSafe === true);
  }

  showcaseList(c: FakeCaller, raw: unknown): R<ShowcaseListResponse> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ShowcaseListRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const scope = parsed.data.scope;
    if (scope !== "mine" && !this.hasConsent(c.uid, me.value.id, "friendsVisit")) return fail("consent_required");
    const week = this.weekNow();
    const viewer = { id: me.value.id, band: this.bandOf(me.value.p) };
    const items: ShowcaseItemWire[] = [];
    for (const [entryId, e] of this.showcase) {
      // An expired item (end of week + 52 weeks) is invisible even if the cleanup job has not deleted it yet.
      if (e.expireAt <= this.clockMs) continue;
      if (scope === "week" ? e.week !== week : scope === "archive" ? e.week >= week : false) continue;
      // Public / curated queries cover only the last `ARCHIVE_WEEKS` weeks of the archive (friend items: all of them).
      const own = e.ownerId === me.value.id;
      if (scope === "archive" && !own && !this.isActiveFriend(me.value.id, e.ownerId) && e.week < week - ARCHIVE_WEEKS) continue;
      if (scope === "archive" && e.status !== "approved") continue;
      if (!this.canSeeShowcase(viewer, e)) continue;
      let status: ShowcaseItemWire["status"] = e.status;
      let parts: number | undefined;
      if (e.kind === "plan") {
        const plan = this.plans.get(e.planId ?? "");
        parts = plan?.parts;
        if (own && e.status === "approved" && (!plan || plan.status !== "approved")) status = "hidden";
      }
      const owner = own ? undefined : e.curated === true && !this.isActiveFriend(me.value.id, e.ownerId) ? null : this.cardOrNull(e.ownerId, viewer.band);
      const mine = e.stickers.get(me.value.id);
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
        ...(own ? { mine: true as const, received: [...new Set(e.stickers.values())].sort((a, b) => a - b) } : {}),
        ...(!own && mine !== undefined ? { myReaction: mine } : {}),
      });
    }
    items.sort((a, b) => b.publishedAt - a.publishedAt || (a.entryId < b.entryId ? -1 : 1));
    return ok({ week, items });
  }

  async showcaseReact(c: FakeCaller, raw: unknown): Promise<R<Record<string, never>>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ShowcaseReactRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const input = parsed.data;
    if (!this.hasConsent(c.uid, me.value.id, "friendsVisit")) return fail("consent_required");
    return this.idempotent(c.uid, input.requestId, () => {
      const e = this.showcase.get(input.entryId);
      if (!e) return fail("not_found");
      if (e.ownerId === me.value.id) return fail("own_entry");
      if (!this.canSeeShowcase({ id: me.value.id, band: this.bandOf(me.value.p) }, e)) return fail("not_found");
      if (e.week !== this.weekNow()) return fail("archived");
      const owner = this.players.get(e.ownerId);
      if (!owner || owner.deleted || !this.hasConsent(owner.ownerUid, e.ownerId, "receiveStickers")) return fail("rejected");
      if (!this.rate("showcaseReact", me.value.id).ok) return fail("rate_limited");
      e.stickers.set(me.value.id, input.sticker);
      return ok({});
    });
  }

  showcaseRemove(c: FakeCaller, raw: unknown): R<undefined> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ShowcaseRemoveRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const e = this.showcase.get(parsed.data.entryId);
    if (!e || e.ownerId !== me.value.id) return fail("not_found");
    this.removeShowcase(parsed.data.entryId);
    return ok(undefined);
  }

  discoverList(c: FakeCaller, raw: unknown): R<DiscoverListResponse> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = DiscoverListRequest.safeParse(raw ?? {});
    if (!parsed.success) return fail("bad_request");
    const consent = this.consents.get(`${c.uid}/${me.value.id}`);
    if (consent?.state !== "granted") return fail("consent_required");
    const viewer = this.bandOf(me.value.p);
    const want = parsed.data.category;
    const items: PlanItemWire[] = [];
    for (const [planId, d] of this.plans) {
      if (d.ownerId === me.value.id || d.status !== "approved") continue;
      if (want !== undefined && planCategoryOf(d.category) !== want) continue;
      if (this.blocked(me.value.id, d.ownerId)) continue;
      const friend = this.isActiveFriend(me.value.id, d.ownerId);
      const publicOk = d.audience === "public" && viewer === "adult";
      const curatedOk = d.curated === true && d.audience === "public" && (viewer === "adult" || d.kidSafe === true);
      if (!friend && !publicOk && !curatedOk) continue;
      items.push({
        planId,
        ownerId: d.ownerId,
        status: "approved",
        audience: d.audience,
        ...(d.name && viewer === "adult" ? { name: d.name } : {}),
        parts: d.parts,
        publishedAt: d.publishedAt,
        category: planCategoryOf(d.category),
        ...(d.curated === true ? { curated: true } : {}),
        owner: friend || publicOk ? this.cardOrNull(d.ownerId, viewer) : null,
      });
    }
    items.sort((a, b) => b.publishedAt - a.publishedAt || (a.planId < b.planId ? -1 : 1));
    return ok({ items: items.slice(0, DISCOVER_MAX_ITEMS) });
  }

  moderationCurate(c: FakeCaller, raw: unknown): R<ModerationCurateResponse> {
    if (!c.appCheck) return fail("app_check_required");
    if (!c.moderator) return fail("moderator_required");
    const parsed = ModerationCurateRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const input = parsed.data;
    const rec = input.targetType === "plan" ? this.plans.get(input.targetId) : this.showcase.get(input.targetId);
    if (!rec) return fail("not_found");
    const curated = input.curated;
    const kidSafe = curated && input.kidSafe === true;
    if (curated && rec.status !== "approved") return fail("not_approved");
    if (curated && rec.audience !== "public") return fail("not_public");
    if (curated) {
      const owner = this.players.get(rec.ownerId);
      // Curation looks at the declared band (works in `kids` mode too; server `owner.ageBand`).
      if (!owner || owner.deleted || owner.declaredBand !== "adult") return fail("not_public");
    }
    rec.curated = curated;
    rec.kidSafe = kidSafe;
    if (input.category && input.targetType === "plan") (rec as PlanRec).category = input.category;
    return ok({ curated, kidSafe });
  }

  /** Blueprint file read (Storage rule `plans/{id}/plan.minikplan`): the owner; or approved + (friend | public+adult | curated). */
  planDownload(c: FakeCaller, planId: string): R<Uint8Array> {
    const me = this.requireProfile(c);
    if (!me.ok) return fail("rules");
    const d = this.plans.get(planId);
    if (!d?.bytes) return fail("rules");
    const viewer = this.bandOf(me.value.p);
    if (d.ownerId === me.value.id) return ok(d.bytes);
    if (d.status !== "approved") return fail("rules");
    const friend = d.audience === "friends" && this.isActiveFriend(me.value.id, d.ownerId) && this.hasConsent(c.uid, me.value.id, "friendsVisit");
    const friendPublic = d.audience === "public" && this.isActiveFriend(me.value.id, d.ownerId) && this.hasConsent(c.uid, me.value.id, "friendsVisit");
    const publicOk = d.audience === "public" && viewer === "adult";
    const consent = this.consents.get(`${c.uid}/${me.value.id}`)?.state === "granted";
    const curatedOk = d.curated === true && d.audience === "public" && consent && (viewer === "adult" || d.kidSafe === true);
    return friend || friendPublic || publicOk || curatedOk ? ok(d.bytes) : fail("rules");
  }

  /** Showcase photo read (Storage rule `showcase/{id}/photo.jpg`): moderator, owner; or approved + audience. */
  showcasePhotoDownload(c: FakeCaller, entryId: string): R<Uint8Array> {
    const e = this.showcase.get(entryId);
    if (!e?.bytes) return fail("rules");
    if (c.moderator) return ok(e.bytes);
    const me = this.requireProfile(c);
    if (!me.ok) return fail("rules");
    if (e.ownerId === me.value.id) return ok(e.bytes);
    return e.status === "approved" && this.canSeeShowcase({ id: me.value.id, band: this.bandOf(me.value.p) }, e) && this.hasConsent(c.uid, me.value.id, "friendsVisit") ? ok(e.bytes) : fail("rules");
  }

  // ---- purchases -----------------------------------------------------------------------------------------------

  private catalog(productId: string): { kind: "pearls"; amount: number } | { kind: "entitlement" } | undefined {
    if (!/^iap\.[a-z0-9]+\.[a-z0-9_]+_[0-9]{2}$/.test(productId)) return undefined;
    const amount = PEARL_PACKS[productId];
    if (amount !== undefined) return { kind: "pearls", amount };
    const def = this.o.content.get<{ productId?: string; type?: string }>(productId);
    return def && def.productId === productId && def.type === "non_consumable" ? { kind: "entitlement" } : undefined;
  }

  private wallet(pid: string): WalletRec {
    let w = this.wallets.get(pid);
    if (!w) this.wallets.set(pid, (w = { pearls: 0, products: new Map() }));
    return w;
  }

  /** Wallet mirror the client reads (`players/{p}/private/wallet`). */
  walletOf(pid: string): { pearls: number; entitlements: string[] } {
    const w = this.wallets.get(pid);
    return { pearls: w?.pearls ?? 0, entitlements: [...(w?.products ?? [])].filter(([, s]) => s === "owned").map(([k]) => k).sort() };
  }

  async purchaseVerify(c: FakeCaller, raw: unknown): Promise<R<PurchaseVerifyResponse>> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = PurchaseVerifyRequest.safeParse(raw);
    if (!parsed.success) return fail(REQUEST_ID.test(String((raw as { requestId?: unknown } | null)?.requestId)) ? "bad_request" : "bad_request_id");
    const input = parsed.data;
    const rl = this.rate("purchaseVerify", me.value.id);
    if (!rl.ok) return rl;
    return this.idempotent(c.uid, input.requestId, () => {
      let tx: R<StoreTx>;
      if (input.platform === "appstore") tx = decodeFakeJws(input.proof);
      else {
        const p = parsePlayProof(input.proof);
        if (!p) return fail("bad_proof");
        const [prefix, state, txId, fault] = p.token.split(":");
        tx = prefix === "fake" && txId ? txOf(txId, p.productId, state, fault === "unavailable") : fail("tx_not_found");
      }
      if (!tx.ok) return tx;
      if (tx.value.unavailable) return fail("store_unavailable");
      return this.deliver(me.value.id, input.platform, tx.value);
    }, (r) => r.status !== "pending");
  }

  private deliver(pid: string, store: "appstore" | "play", tx: StoreTx): R<PurchaseVerifyResponse> {
    const entry = this.catalog(tx.productId);
    if (!entry) return fail("unknown_product");
    if (tx.state === "pending") return ok({ status: "pending", productId: tx.productId, pearls: null, balance: null });
    const key = `${store}_${hash(tx.txId).slice(0, 40)}`;
    if (tx.state === "refunded" || tx.state === "revoked") {
      this.applyRefund(key);
      return ok({ status: "refunded", productId: tx.productId, pearls: null, balance: null });
    }
    const prior = this.purchases.get(key);
    const w = this.wallet(pid);
    if (prior) {
      if (prior.playerId !== pid) return fail("tx_owned_by_other");
      return ok({ status: "already_delivered", productId: tx.productId, pearls: null, balance: prior.kind === "pearls" ? w.pearls : null });
    }
    this.purchases.set(key, { playerId: pid, productId: tx.productId, kind: entry.kind, refunded: false });
    if (entry.kind === "pearls") {
      w.pearls += entry.amount;
      return ok({ status: "delivered", productId: tx.productId, pearls: entry.amount, balance: w.pearls });
    }
    w.products.set(tx.productId, "owned");
    return ok({ status: "delivered", productId: tx.productId, pearls: null, balance: null });
  }

  /** Refund/cancellation: the entitlement drops; the Pearls balance never goes below 0 (docs/42 §3.5.4). */
  private applyRefund(key: string): void {
    const rec = this.purchases.get(key);
    if (!rec || rec.refunded) return;
    rec.refunded = true;
    const w = this.wallet(rec.playerId);
    if (rec.kind === "pearls") w.pearls = Math.max(0, w.pearls - (PEARL_PACKS[rec.productId] ?? 0));
    else if (w.products.has(rec.productId)) w.products.set(rec.productId, "refunded");
  }

  // ---- observation (test) --------------------------------------------------------------------------------------------

  friendsOf(pid: string): { id: string; status: string }[] {
    return [...(this.friends.get(pid) ?? [])].map(([id, f]) => ({ id, status: f.status })).sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  inboxOf(pid: string): { id: string; sticker: number; from?: string; at: number }[] {
    return [...(this.inbox.get(pid) ?? [])].map(([id, r]) => {
      const from = this.reactions.get(id)?.from;
      return { id, sticker: r.sticker, at: r.at, ...(from ? { from } : {}) };
    });
  }
  requestsOf(pid: string, where: "from" | "to"): { id: string; state: FriendRequestState; fromPlayerId: string; toPlayerId: string; parentOk: { from: boolean; to: boolean } }[] {
    return [...this.requests]
      .filter(([, r]) => (where === "from" ? r.from : r.to) === pid)
      .map(([id, r]) => ({ id, state: r.state, fromPlayerId: r.from, toPlayerId: r.to, parentOk: { ...r.parentOk } }));
  }
  visitCount(host: string): number {
    return this.visits.filter((v) => v.host === host).length;
  }
  reportCount(reporter: string): number {
    return this.reports.filter((r) => r.reporter === reporter).length;
  }

  // ---- dispatch -------------------------------------------------------------------------------------------------

  async call(c: FakeCaller, name: string, raw: unknown): Promise<WireOutcome> {
    const res = await this.dispatch(c, name, raw);
    if (res.ok) return { ok: true, value: res.value === undefined ? {} : res.value };
    return { ok: false, reason: res.code, http: classifyWireError(res.code) };
  }

  private async dispatch(c: FakeCaller, name: string, raw: unknown): Promise<R<unknown>> {
    switch (name) {
      case "accountLink":
        return this.accountLink(c, raw);
      case "profileActivate":
        return this.profileActivate(c, raw);
      case "consentGet":
        return this.consentGet(c, raw);
      case "consentRequest":
        return this.consentRequest(c, raw);
      case "consentScopes":
        return this.consentScopes(c, raw);
      case "consentRevoke":
        return this.consentRevoke(c, raw);
      case "moderationCheck":
        return this.moderationCheck(c, raw);
      case "pairingCreate":
        return this.pairingCreate(c, raw);
      case "pairingRedeem":
        return this.pairingRedeem(c, raw);
      case "pairingConfirm":
        return this.pairingConfirm(c, raw);
      case "parentCodeCreate":
        return this.parentCodeCreate(c, raw);
      case "parentCodeRedeem":
        return this.parentCodeRedeem(c, raw);
      case "friendResolve":
        return this.friendResolve(c, raw);
      case "friendRemove":
        return this.friendRemove(c, raw);
      case "friendBlock":
        return this.friendBlock(c, raw);
      case "friendRequestList":
        return this.friendRequestList(c, raw);
      case "friendList":
        return this.friendList(c, raw);
      case "blockList":
        return this.blockList(c, raw);
      case "blockRemove":
        return this.blockRemove(c, raw);
      case "dataSummary":
        return this.dataSummary(c, raw);
      case "exportData":
        return this.exportData(c, raw);
      case "accountDelete":
        return this.accountDelete(c, raw);
      case "deletionCancel":
        return this.deletionCancel(c, raw);
      case "visitRecord":
        return this.visitRecord(c, raw);
      case "stickerLeave":
        return this.stickerLeave(c, raw);
      case "stickerDismiss":
        return this.stickerDismiss(c, raw);
      case "report":
        return this.report(c, raw);
      case "purchaseVerify":
        return this.purchaseVerify(c, raw);
      case "planList":
        return this.planList(c, raw);
      case "planUnpublish":
        return this.planUnpublish(c, raw);
      case "moderationDecide":
        return this.moderationDecide(c, raw);
      case "moderationCurate":
        return this.moderationCurate(c, raw);
      case "showcaseSubmit":
        return this.showcaseSubmit(c, raw);
      case "showcaseList":
        return this.showcaseList(c, raw);
      case "showcaseReact":
        return this.showcaseReact(c, raw);
      case "showcaseRemove":
        return this.showcaseRemove(c, raw);
      case "discoverList":
        return this.discoverList(c, raw);
      default:
        return fail("unimplemented");
    }
  }
}
