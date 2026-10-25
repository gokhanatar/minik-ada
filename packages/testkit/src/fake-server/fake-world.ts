import { nameFilter, sha256, toHex, type ContentLookup } from "@minik/core";
import {
  AccountLinkRequest,
  classifyWireError,
  consentModeFor,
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
  ProfileActivateRequest,
  PurchaseVerifyRequest,
  ReportRequest,
  StickerDismissRequest,
  StickerLeaveRequest,
  VisitRecordRequest,
  type AccountLinkResponse,
  type AgeBandWire,
  type AudienceMode,
  type ConsentSessionWire,
  type ConsentFeaturesWire,
  type ConsentRecordWire,
  type FriendRequestState,
  type PairingMark,
  type ProfileCardWire,
  type PurchaseVerifyResponse,
  type WireErrorClass,
} from "@minik/schema";

/**
 * Sahte sunucunun hesap / onay / sosyal / satın alma tarafı (docs/29 §3.8–3.10, docs/33 §3.5, docs/42 §3.5.4).
 * `apps/server` işleyicileriyle AYNI kuralları bellek içinde uygular ve AYNI tel sözleşmesini (`@minik/schema`)
 * kullanır: istek şemayla ayrıştırılır, hata kodları (neden) gerçek sunucuyla aynıdır, sınıf `classifyWireError`
 * ile bulunur. Ortak sözleşme testleri (`testkit/contract`) bu sınıfa, Firebase bağdaştırıcısına ve emülatöre
 * AYNI senaryoları koşar. Güvenlik Kuralları ve Firestore modellenmez.
 */

export interface FakeCaller {
  uid: string;
  /** Aktif profil (gerçekte `pid` özel talebi; `profileActivate` sonrası). */
  playerId: string | null;
  appCheck: boolean;
}

export type WireOutcome = { ok: true; value: unknown } | { ok: false; reason: string; http: WireErrorClass };

type R<T> = { ok: true; value: T } | { ok: false; code: string };
const ok = <T>(value: T): R<T> => ({ ok: true, value });
const fail = (code: string): { ok: false; code: string } => ({ ok: false, code });

// Sabitler: apps/server/src/config.ts ile aynı (sözleşme testi emülatörde aynı değerleri doğrular).
const RATE = {
  pairingCreate: { limit: 10, windowMs: 3_600_000 },
  parentCodeAttempt: { limit: 5, windowMs: 3_600_000 },
  stickerPerHostPerDay: { limit: 3, windowMs: 86_400_000 },
  purchaseVerify: { limit: 30, windowMs: 3_600_000 },
  report: { limit: 10, windowMs: 86_400_000 },
} as const;
type RateName = keyof typeof RATE;
const PAIRING_TTL = { token: 120_000, parentCode: 48 * 3_600_000, request: 14 * 86_400_000 } as const;
const FRIEND_CAP = { child: 50, adult: 100, pending: 10 } as const;
const PROFILES_PER_ACCOUNT = 4;
const STICKERS = 8;
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const PEARL_PACKS: Readonly<Record<string, number>> = { "iap.inci.small_01": 80, "iap.inci.medium_01": 200, "iap.inci.large_01": 450 };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
const AGE_BANDS: readonly string[] = ["under_13", "13_15", "16_17", "adult"];

interface PlayerRec {
  ownerUid: string;
  ageBand: AgeBandWire;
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
  expiresAt: number;
}
interface ReactionRec {
  from: string;
  to: string;
  sticker: number;
  at: number;
}
/** Sunucudaki `ConsentDoc` ek alanlari (tel yanitinda yok): dogrulanmis azami kapsam ve bekleyen VPC oturumu. */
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

const hash = (s: string): string => toHex(sha256(new TextEncoder().encode(s)));

/** Mağaza kanıtı (sahte mağaza): testkit `contract/fake-store.ts` ile aynı biçim. */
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
  private readonly friends = new Map<string, Map<string, { via: "qr" | "code"; status: "active" }>>();
  private readonly blocks = new Set<string>();
  private readonly reactions = new Map<string, ReactionRec>();
  private readonly inbox = new Map<string, Map<string, { sticker: number; state: "new" }>>();
  private readonly visits: { visitor: string; host: string; snapshotVer: number }[] = [];
  private readonly reports: { id: string; reporter: string; targetType: string; targetId: string; category: string }[] = [];
  private readonly purchases = new Map<string, PurchaseRec>();
  private readonly wallets = new Map<string, WalletRec>();

  constructor(private readonly o: { content: ContentLookup; hasCloudSave: (playerId: string) => boolean; audienceMode?: AudienceMode }) {}

  private get mode(): AudienceMode {
    return this.o.audienceMode ?? "mixed";
  }
  /** Gecerli bant: `kids` kipinde beyan edilen bant yok sayilir (ADR 0010). */
  private bandOf(p: PlayerRec): AgeBandWire {
    return effectiveBand(this.mode, p.ageBand);
  }

  // ---- zaman ve kimlik ------------------------------------------------------------------------------------------

  now(): number {
    return this.clockMs;
  }
  advance(ms: number): void {
    this.clockMs += ms;
  }
  private random(bytes: number): string {
    // Tekrarlanabilir, tahmin edilemez-benzeri: sayaç + saat özeti (test sahtesi; gizlilik amacı yok).
    return hash(`fake-${++this.idN}-${this.clockMs}`).slice(0, bytes * 2);
  }

  // ---- ortak denetimler -----------------------------------------------------------------------------------------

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

  // ---- hesap ----------------------------------------------------------------------------------------------------

  private checkProfileFields(p: { ageBand: string; nick: { adjId: string; nounId: string }; emblem: readonly number[]; country?: string | undefined; nickText?: string | undefined }): R<void> {
    if (!AGE_BANDS.includes(p.ageBand)) return fail("bad_age_band");
    const wp = this.o.content.rule<{ adjectives?: string[]; nouns?: string[] }>("word-picker");
    if (!wp || !(wp.adjectives ?? []).includes(p.nick.adjId) || !(wp.nouns ?? []).includes(p.nick.nounId)) return fail("bad_nick");
    if (p.emblem.length !== 3 || !p.emblem.every((n) => Number.isInteger(n) && n >= 0 && n < 4096)) return fail("bad_emblem");
    if (p.country !== undefined && !/^[A-Z]{2}$/.test(p.country)) return fail("bad_country");
    if (p.nickText !== undefined) {
      if (nickModeFor(effectiveBand(this.mode, p.ageBand as AgeBandWire)) !== "free") return fail("nick_text_not_allowed");
      // Sunucu `checkNameServer` ile ayni cekirdek suzgec (ek liste yok).
      if (!nameFilter.checkText(p.nickText, nameFilter.filterLists(this.o.content), { maxGraphemes: nameFilter.NAME_MAX_GRAPHEMES }).ok) return fail("bad_nick_text");
    }
    return ok(undefined);
  }

  private createPlayer(uid: string, pid: string, p: { ageBand: string; nick: { adjId: string; nounId: string }; emblem: readonly number[]; country?: string | undefined; nickText?: string | undefined }): void {
    this.players.set(pid, {
      ownerUid: uid,
      ageBand: effectiveBand(this.mode, p.ageBand as AgeBandWire),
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

  /** Belirteç yenilendikten sonra sunucunun gördüğü aktif profil (özel talepler). */
  activeProfile(uid: string): string | null {
    return this.active.get(uid)?.pid ?? null;
  }

  /**
   * Test kancası: onay sağlayıcısı (VPC) webhook'u (gerçekte HMAC imzalı HTTP; `consentWebhook`). Sunucu `consentGrant` ile
   * AYNI kurallar: oturum kimliği verilirse bekleyen oturumla eşleşmeli; `denied` -> `none` (verilmiş onay bozulmaz);
   * `approved` -> `granted`, doğrulanmış kapsam eklenir.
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

  consentGet(c: FakeCaller, raw: unknown): R<ConsentRecordWire | null> {
    const me = this.requireProfile(c);
    if (!me.ok) return me;
    const parsed = ConsentGetRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    if (parsed.data.playerId !== me.value.id) return fail("not_owner");
    // Bekleyen VPC oturumunu sağlayıcıya sor (sunucu `consentReconcile` ile aynı).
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

  /** Sunucu `consentRequest` ile aynı: kimin onay vereceği bant + ülke eşiğiyle belirlenir; VPC oturumu sahte. */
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
    // Sahte ebeveyn doğrulaması senaryosu (`EmulatorVpcProvider` ile aynı): ebeveyn e-postası önekiyle seçilir.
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
    return ok({ ok: true });
  }

  /** Sunucu `moderationCheck` ile aynı tel sözleşmesi (`ModerationCheckRequest` -> `{status, category}`). */
  moderationCheck(c: FakeCaller, raw: unknown): R<{ status: "approved" | "rejected" | "pending"; category: string | null }> {
    if (!c.appCheck) return fail("app_check_required");
    const parsed = ModerationCheckRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    const v = nameFilter.checkText(parsed.data.text, nameFilter.filterLists(this.o.content), { maxGraphemes: nameFilter.NAME_MAX_GRAPHEMES });
    return ok(v.ok ? { status: "approved", category: null } : { status: "rejected", category: (v.category ?? v.code).slice(0, 32) });
  }

  // ---- arkadaşlık -----------------------------------------------------------------------------------------------

  private friendCap(pid: string, p: PlayerRec): R<void> {
    const cap = this.bandOf(p) === "adult" ? FRIEND_CAP.adult : FRIEND_CAP.child;
    const pendingOut = [...this.requests.values()].filter((r) => r.from === pid && r.state === "pending_parent").length;
    if ((this.friends.get(pid)?.size ?? 0) >= cap) return fail("friend_cap");
    if (pendingOut >= FRIEND_CAP.pending) return fail("pending_cap");
    return ok(undefined);
  }

  /** Yeniden deneme (aynı `requestId`) aynı sonucu verir; ikinci belge ve kota harcanmaz. */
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

  /** 13 altı izleyiciye yetişkinin serbest takma adı (`nickText`) gönderilmez. */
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
      this.requests.set(requestId, { from: p.guest, to: me.value.id, via: "qr", state: "pending_parent", parentOk: { from: false, to: false }, expiresAt: this.clockMs + PAIRING_TTL.request });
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
      // Hatalı deneme sınırı: saatte 5 (yanlış kodlar da sayılır).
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
      this.requests.set(requestId, { from: me.value.id, to: doc.playerId, via: "code", state: "pending_parent", parentOk: { from: false, to: false }, expiresAt: this.clockMs + PAIRING_TTL.request });
      doc.used = true;
      return ok({ requestId, host: this.cardFor(host.card, viewer) });
    });
  }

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
    r.parentOk[side] = true;
    if (r.parentOk.from && r.parentOk.to) {
      this.setFriend(r.from, r.to, r.via);
      this.setFriend(r.to, r.from, r.via);
      r.state = "active";
      return ok({ state: "active" });
    }
    return ok({ state: "pending_parent" });
  }

  private setFriend(owner: string, other: string, via: "qr" | "code"): void {
    let m = this.friends.get(owner);
    if (!m) this.friends.set(owner, (m = new Map()));
    m.set(other, { via, status: "active" });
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
      this.blocks.add(`${me.value.id}>${friendId}`);
      // Engellenen profilin bırakılmış çıkartmaları silinir.
      for (const [id, r] of this.reactions) if (r.to === me.value.id && r.from === friendId) this.dropReaction(id);
    }
    return ok(undefined);
  }

  friendBlock(c: FakeCaller, raw: unknown): R<undefined> {
    const parsed = FriendBlockRequest.safeParse(raw);
    if (!parsed.success) return fail("bad_request");
    return this.friendRemove(c, { friendId: parsed.data.friendId, block: true });
  }

  // ---- ziyaret ve çıkartma --------------------------------------------------------------------------------------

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
      // Sunucu kuralları (`onReactionCreated`): arkadaşlık + engel + ev sahibi onayı + günlük kota. `reactions` istemciden
      // doğrudan yazılamaz; tek yol bu çağrılabilir işlem.
      if (!this.isActiveFriend(input.hostId, me.value.id) || this.blocked(input.hostId, me.value.id)) return fail("rejected");
      const host = this.players.get(input.hostId);
      if (!host || host.deleted || !this.hasConsent(host.ownerUid, input.hostId, "receiveStickers")) return fail("rejected");
      if (!this.rate("stickerPerHostPerDay", `${me.value.id}_${input.hostId}`).ok) return fail("rejected");
      const id = this.random(10);
      this.reactions.set(id, { from: me.value.id, to: input.hostId, sticker: input.sticker, at: this.clockMs });
      let box = this.inbox.get(input.hostId);
      if (!box) this.inbox.set(input.hostId, (box = new Map()));
      box.set(id, { sticker: input.sticker, state: "new" });
      // Ada başına saklanan çıkartma 40: dolunca en eski düşer.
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
      // Hız sınırı aşılırsa şikâyet sessizce yok sayılır (belge kalır, işlenmez); istemci başarı görür.
      if (this.rate("report", me.value.id).ok) this.reports.push({ id, reporter: me.value.id, targetType: parsed.data.targetType, targetId: parsed.data.targetId, category: parsed.data.category });
      return ok({ id });
    });
  }

  // ---- satın alma -----------------------------------------------------------------------------------------------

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

  /** İstemcinin okuduğu cüzdan yansıması (`players/{p}/private/wallet`). */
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

  /** İade/iptal: yetki düşer; İnci bakiyesi 0'ın altına inmez (docs/42 §3.5.4). */
  private applyRefund(key: string): void {
    const rec = this.purchases.get(key);
    if (!rec || rec.refunded) return;
    rec.refunded = true;
    const w = this.wallet(rec.playerId);
    if (rec.kind === "pearls") w.pearls = Math.max(0, w.pearls - (PEARL_PACKS[rec.productId] ?? 0));
    else if (w.products.has(rec.productId)) w.products.set(rec.productId, "refunded");
  }

  // ---- gözlem (test) --------------------------------------------------------------------------------------------

  friendsOf(pid: string): { id: string; status: string }[] {
    return [...(this.friends.get(pid) ?? [])].map(([id, f]) => ({ id, status: f.status })).sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  inboxOf(pid: string): { id: string; sticker: number }[] {
    return [...(this.inbox.get(pid) ?? [])].map(([id, r]) => ({ id, sticker: r.sticker }));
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

  // ---- gönderim -------------------------------------------------------------------------------------------------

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
      default:
        return fail("unimplemented");
    }
  }
}
