import {
  Listeners,
  sErr,
  sOk,
  type AccountCapabilities,
  type AccountService,
  type AccountState,
  type ConsentFeatures,
  type ConsentRecord,
  type ConsentRequestOptions,
  type DataReview,
  type DeletionStatus,
  type DeletionTicket,
  type ExportTicket,
  type LinkOutcome,
  type LinkProvider,
  type ProfileCard,
  type RemoteExport,
  type SaveMeta,
  type ServiceResult,
  type Unsubscribe,
} from "@minik/services";
import {
  AccountDeleteResponse,
  AccountLinkResponse,
  ConsentGetResponse,
  ConsentRequestResponse,
  ConsentScopesResponse,
  DataSummaryResponse,
  EmptyRequest,
  ExportDataResponse,
  OkResponse,
  ProfileActivateResponse,
  type AccountDeleteRequest,
  type AccountLinkProfile,
  type AccountLinkRequest,
  type ConsentGetRequest,
  type ConsentRequestRequest,
  type ConsentRevokeRequest,
  type ConsentScopesRequest,
  type DeletionCancelRequest,
  type ExportDataRequest,
  type ProfileActivateRequest,
} from "@minik/schema";
import { callWire } from "./call-wire";
import { ConsentCache, featuresToWire, NO_CONSENT, recordFromWire } from "./consent";
import { guarded, isObj, num, str } from "./errors";
import { newRequestId } from "./request-id";
import type { ParentIdentitySource, Runtime } from "./ports";

/**
 * Account (docs/40 §3.2): guest (anonymous Auth) -> linking to a parent account. Auth STARTS only via
 * `requestConsent` / `linkWithParent` (no identity is created without consent). The server resolves
 * `playerId` collisions via `accountLink`; if `rekeyed`, the caller applies the `account.rekey` command.
 */

/** On the first `accountLink` call the account document may not be written yet (`no_account`): retry count and interval. */
const NO_ACCOUNT_RETRIES = 12;
const NO_ACCOUNT_DELAY_MS = 400;

export interface FirebaseAccountDeps {
  runtime: Runtime;
  playerId: string;
  deviceId: string;
  parentIdentity: ParentIdentitySource;
  consent: ConsentCache;
  onDeleteProfile?: () => void;
  onExport?: () => void;
  /** Save summary (sent to the server while linking the account); not sent if missing. */
  saveMeta?: () => SaveMeta;
  /** New profile card fields (age band, nickname, emblem); used only if `players/{playerId}` does not exist on the server. */
  profile?: () => AccountLinkProfile;
}

export class FirebaseAccountService implements AccountService {
  private readonly listeners = new Listeners<AccountState>();
  private identity: { playerId: string; deviceId: string };
  private deletionPending = false;
  private lastState: AccountState;
  private offAuth: Unsubscribe | null = null;
  private profileReady = false;

  constructor(private readonly d: FirebaseAccountDeps) {
    this.identity = { playerId: d.playerId, deviceId: d.deviceId };
    this.lastState = this.getState();
  }

  /** Listens for Auth changes (refreshes state if the session stayed signed in). */
  start(): void {
    this.offAuth ??= this.d.runtime.auth.onChange(() => this.emit());
  }
  dispose(): void {
    this.offAuth?.();
    this.offAuth = null;
  }

  private emit(): void {
    const s = this.getState();
    if (s !== this.lastState) {
      this.lastState = s;
      this.listeners.emit(s);
    }
  }

  capabilities(): AccountCapabilities {
    return { linking: true, multiProfile: false, remoteDeletion: true, dataExport: "remote" };
  }
  getLocalIdentity() {
    return this.identity;
  }
  getState(): AccountState {
    if (this.deletionPending) return "deletion_pending";
    const a = this.d.runtime.auth;
    if (a.uid() === null) return "local_only";
    return a.isAnonymous() ? "guest" : "linked";
  }

  /** `accountLink` call (payload per the shared wire contract, docs/40 §3.2 step 3). If `rekeyed`, the local identity is updated. */
  private async callAccountLink(): Promise<LinkOutcome> {
    const rt = this.d.runtime;
    const request: AccountLinkRequest = {
      requestId: `link-${this.identity.deviceId}-${rt.nowMs()}`.slice(0, 64),
      playerId: this.identity.playerId,
      deviceId: this.identity.deviceId,
      ...(this.d.saveMeta ? { saveMeta: this.d.saveMeta() } : {}),
      ...(this.d.profile ? { profile: this.d.profile() } : {}),
    };
    // The Auth trigger (`accountOnCreate`) writes the account document asynchronously: the first call right after a new guest
    // identity may return `no_account`. A failed result is not cached; it is retried a few times at a short interval (with a new requestId).
    let raw: unknown;
    for (let attempt = 0; ; attempt++) {
      try {
        raw = await rt.calls.call("accountLink", attempt === 0 ? request : { ...request, requestId: `${request.requestId}-${attempt}`.slice(0, 64) });
        break;
      } catch (e) {
        const noAccount = e instanceof Error && e.message.split(" ")[0] === "no_account";
        if (!noAccount || attempt >= NO_ACCOUNT_RETRIES) throw e;
        await new Promise((r) => setTimeout(r, NO_ACCOUNT_DELAY_MS));
      }
    }
    const parsed = AccountLinkResponse.safeParse(raw);
    if (!parsed.success) throw Object.assign(new Error("accountLink"), { code: "internal" });
    const { playerId, rekeyed, hadCloudSave } = parsed.data;
    if (rekeyed) this.identity = { playerId, deviceId: this.identity.deviceId };
    return { playerId, rekeyed, hadCloudSave };
  }

  async linkWithParent(provider: LinkProvider): Promise<ServiceResult<LinkOutcome>> {
    // No identity is linked before the consent flow (docs/29 §3.6) starts.
    if (this.d.consent.current().state === "none" || this.d.consent.current().state === "revoked") return sErr("consent_required");
    return guarded(async () => {
      const rt = this.d.runtime;
      await rt.auth.ensureGuest();
      const ident = await this.d.parentIdentity(provider);
      if (!ident) throw Object.assign(new Error("cancelled"), { code: "denied" });
      await rt.auth.linkParent(ident);
      const out = await this.callAccountLink();
      this.profileReady = true;
      this.emit();
      return out;
    }, 30_000);
  }

  /**
   * Sets up and activates the server profile BEFORE the consent request: the server takes the identity from the `pid`
   * custom claim (`requireProfile`), and the claim is written by `profileActivate` while the profile exists. The profile
   * document carries only the age band, nickname IDs and emblem; no other data is written before consent. Works with the
   * guest (anonymous) identity; the parent identity is linked later via `linkWithParent`. Skipped if `profile` is not
   * provided (test/legacy caller).
   */
  private async ensureServerProfile(): Promise<ServiceResult<void>> {
    if (this.profileReady || !this.d.profile) return sOk(undefined);
    const linked = await guarded(() => this.callAccountLink(), 30_000);
    if (!linked.ok) return linked;
    const act = await this.activateProfile();
    if (!act.ok) return act;
    this.profileReady = true;
    return sOk(undefined);
  }

  /**
   * Active profile selection (server `profileActivate`): the server writes the `pid`/`ab` custom claims and the client
   * refreshes its token; Security Rules check these claims. With no session, the server is not called (`skipped`).
   * Never throws: errors come back as a `ServiceResult` and the game carries on offline.
   */
  async activateProfile(): Promise<ServiceResult<"active" | "skipped">> {
    const rt = this.d.runtime;
    if (rt.auth.uid() === null) return sOk("skipped");
    const request: ProfileActivateRequest = { playerId: this.identity.playerId };
    const claims = await callWire(rt, "profileActivate", request, ProfileActivateResponse);
    if (!claims.ok) return claims;
    // Custom claims (`pid`, `ab`) were written on the server; Security Rules read the new token.
    const refreshed = await guarded(async () => {
      await rt.auth.refreshToken?.();
    });
    return refreshed.ok ? sOk("active") : refreshed;
  }

  async signOut(): Promise<ServiceResult<void>> {
    const r = await guarded(() => this.d.runtime.auth.signOut());
    this.profileReady = false;
    this.d.consent.set(NO_CONSENT);
    this.emit();
    return r;
  }

  async listProfiles(): Promise<ServiceResult<ProfileCard[]>> {
    const local: ProfileCard = { playerId: this.identity.playerId, local: true };
    const uid = this.d.runtime.auth.uid();
    if (uid === null) return sOk([local]);
    const r = await guarded(() => this.d.runtime.docs.get(`accounts/${uid}`));
    if (!r.ok) return r;
    const arr = r.value?.["profiles"];
    const cards: ProfileCard[] = Array.isArray(arr) ? arr.flatMap((p) => (typeof p === "string" ? [{ playerId: p, local: p === this.identity.playerId }] : [])) : [];
    return sOk(cards.length > 0 ? cards : [local]);
  }

  switchProfile(_playerId: string): Promise<ServiceResult<void>> {
    // Multiple profiles are disabled (`multiProfile: false`).
    return Promise.resolve(sErr("unavailable"));
  }

  async getConsent(): Promise<ServiceResult<ConsentRecord>> {
    if (this.d.runtime.auth.uid() === null) return sOk(NO_CONSENT);
    const request: ConsentGetRequest = { playerId: this.identity.playerId };
    const r = await callWire(this.d.runtime, "consentGet", request, ConsentGetResponse);
    if (!r.ok) return r;
    const rec = recordFromWire(r.value);
    this.d.consent.set(rec);
    return sOk(rec);
  }

  async requestConsent(features: ConsentFeatures, opts: ConsentRequestOptions = {}): Promise<ServiceResult<ConsentRecord>> {
    // The anonymous identity is born here for the first time (consent request = first activation of the online switch).
    const guest = await guarded(() => this.d.runtime.auth.ensureGuest());
    if (!guest.ok) return guest;
    const profile = await this.ensureServerProfile();
    if (!profile.ok) return profile;
    // Who gives consent is decided on the server (age band + country threshold): a VPC session under 13, an adult gets `granted` directly.
    const request: ConsentRequestRequest = { playerId: this.identity.playerId, features: featuresToWire(features), ...(opts.parentContact ? { parentContact: opts.parentContact } : {}) };
    const r = await callWire(this.d.runtime, "consentRequest", request, ConsentRequestResponse);
    if (!r.ok) return r;
    const session = r.value.session ? { sessionId: r.value.session.id, expiresAt: r.value.session.expiresAt, url: r.value.session.url } : undefined;
    // The response carries only the status; read the keys of an already granted consent from the server (for `granted` under parental permission they arrive only via webhook).
    if (r.value.state === "granted") {
      const got = await this.getConsent();
      return got.ok && session ? sOk({ ...got.value, vpc: session }) : got;
    }
    const rec: ConsentRecord = { state: r.value.state === "revoked" || r.value.state === "none" ? r.value.state : "pending", features: NO_CONSENT.features, ...(session ? { vpc: session } : {}) };
    this.d.consent.set(rec);
    this.emit();
    return sOk(rec);
  }

  async updateConsentScopes(features: ConsentFeatures): Promise<ServiceResult<ConsentRecord>> {
    const request: ConsentScopesRequest = { playerId: this.identity.playerId, features: featuresToWire(features) };
    const r = await callWire(this.d.runtime, "consentScopes", request, ConsentScopesResponse);
    if (!r.ok) return r;
    const rec = recordFromWire(r.value);
    this.d.consent.set(rec);
    this.emit();
    return sOk(rec);
  }

  async revokeConsent(): Promise<ServiceResult<void>> {
    const request: ConsentRevokeRequest = { playerId: this.identity.playerId };
    const r = await callWire(this.d.runtime, "consentRevoke", request, OkResponse);
    if (r.ok) this.d.consent.set({ state: "revoked", features: NO_CONSENT.features });
    return r.ok ? sOk(undefined) : r;
  }

  /**
   * Deletion (docs/33 §3.12). `profile`: local data is deleted (the app wires this); the server profile goes with
   * account deletion. `account`: server account deletion request (`accountDelete`): a 30-day undo window, during which
   * profiles are invisible to others. If a deletion is already pending, the SAME request is returned. `immediate` is
   * expedited only via the email confirmation link (the client cannot shorten the window; the flag is ignored).
   */
  async requestDeletion(scope: "profile" | "account", _immediate = false): Promise<ServiceResult<DeletionTicket>> {
    if (scope === "profile") this.d.onDeleteProfile?.();
    if (this.d.runtime.auth.uid() === null) {
      return scope === "account" ? sErr("unavailable") : sOk({ id: "local-profile", scope, local: true });
    }
    if (scope === "profile") return sOk({ id: "local-profile", scope, local: true });
    const request: AccountDeleteRequest = { requestId: newRequestId("del") };
    const r = await callWire(this.d.runtime, "accountDelete", request, AccountDeleteResponse);
    if (!r.ok) return r;
    this.deletionPending = true;
    this.emit();
    return sOk({ id: r.value.requestId, scope, local: false, executeAfter: r.value.executeAfter });
  }

  async cancelDeletion(ticketId: string): Promise<ServiceResult<void>> {
    const request: DeletionCancelRequest = { requestId: ticketId };
    const r = await callWire(this.d.runtime, "deletionCancel", request, OkResponse);
    if (r.ok) {
      this.deletionPending = false;
      this.emit();
    }
    return r.ok ? sOk(undefined) : r;
  }

  async getDeletionStatus(): Promise<ServiceResult<DeletionStatus>> {
    const uid = this.d.runtime.auth.uid();
    const none: DeletionStatus = { state: "none", requestId: null, executeAfter: null };
    if (uid === null) return sOk(none);
    const acc = await guarded(() => this.d.runtime.docs.get(`accounts/${uid}`));
    if (!acc.ok) return acc;
    const del = acc.value?.["deletion"];
    const requestId = isObj(del) && del["state"] === "requested" ? str(del["requestId"]) : undefined;
    this.deletionPending = requestId !== undefined;
    this.emit();
    if (!requestId) return sOk(none);
    const doc = await guarded(() => this.d.runtime.docs.get(`deletionRequests/${requestId}`));
    if (!doc.ok) return doc;
    return sOk({ state: "requested", requestId, executeAfter: doc.value ? (num(doc.value["executeAfter"]) ?? null) : null });
  }

  /** Wires the local `.minik` export flow; use `exportRemoteData` for server data. */
  async requestDataExport(): Promise<ServiceResult<ExportTicket>> {
    this.d.onExport?.();
    return sOk({ kind: this.d.runtime.auth.uid() === null || this.getState() === "guest" ? ("local_file" as const) : ("remote" as const) });
  }

  async reviewData(): Promise<ServiceResult<DataReview>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    return callWire(this.d.runtime, "dataSummary", {} satisfies EmptyRequest, DataSummaryResponse);
  }

  /** Builds and downloads the server data package (zip). At most 2 distinct requests per day; the same request can be retried. */
  async exportRemoteData(): Promise<ServiceResult<RemoteExport>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const request: ExportDataRequest = { requestId: newRequestId("exp") };
    const made = await callWire(this.d.runtime, "exportData", request, ExportDataResponse, 60_000);
    if (!made.ok) return made;
    const path = made.value.path;
    const dl = await guarded(() => this.d.runtime.files.get(path, 16 * 1024 * 1024), 60_000);
    if (!dl.ok) return dl;
    return sOk({ fileName: path.slice(path.lastIndexOf("/") + 1), bytes: dl.value });
  }

  onChange(listener: (s: AccountState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
