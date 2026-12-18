import type { DataSummaryResponse } from "@minik/schema";
import { Listeners, now, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/** Account (docs/40 §3.2). 1.0: only a local `playerId` + `deviceId`; no linking (K0). */

export type AccountState = "local_only" | "guest" | "linked" | "deletion_pending";
export type LinkProvider = "apple" | "google" | "email_link";

export interface LinkOutcome {
  playerId: string;
  rekeyed: boolean;
  hadCloudSave: boolean;
}

export interface ProfileCard {
  playerId: string;
  local: boolean;
}

export interface ConsentFeatures {
  cloudSave: boolean;
  friends: boolean;
  stickers: boolean;
  publish: boolean;
}

export interface ConsentRecord {
  state: "none" | "pending" | "granted" | "revoked";
  features: ConsentFeatures;
  /** Verifiable parental consent (VPC) session: if there is a pending session in which the parent will complete verification. */
  vpc?: { sessionId: string; expiresAt: number; url: string | null };
}

/** Consent request options. `parentContact` is passed only to the consent provider; it is never stored anywhere. */
export interface ConsentRequestOptions {
  parentContact?: string;
}

export interface DeletionTicket {
  id: string;
  scope: "profile" | "account";
  /** Whether the local deletion flow was started in the app (docs/33 §3.12). */
  local: boolean;
  /** For a server deletion, the moment permanent deletion begins (ms): it can be undone before then (30-day window). */
  executeAfter?: number;
}

/** Pending account deletion (server): undone within the window via `cancelDeletion(requestId)`. */
export interface DeletionStatus {
  state: "none" | "requested";
  requestId: string | null;
  executeAfter: number | null;
}

/** Summary of the data on the server (parent area "review data"); same type as the wire contract. */
export type DataReview = DataSummaryResponse;

/** Data package (zip) downloaded from the server: shared/saved after the parent gate. */
export interface RemoteExport {
  fileName: string;
  bytes: Uint8Array;
}

export interface ExportTicket {
  /** 1.0: the `.minik` export flow (docs/41 §3.4) was started. */
  kind: "local_file" | "remote";
}

export interface AccountCapabilities {
  linking: boolean;
  multiProfile: boolean;
  remoteDeletion: boolean;
  dataExport: "local" | "remote";
}

export interface AccountService {
  capabilities(): AccountCapabilities;
  /** Synchronous; always works (ACC-C01). */
  getLocalIdentity(): { playerId: string; deviceId: string };
  getState(): AccountState;
  linkWithParent(provider: LinkProvider): Promise<ServiceResult<LinkOutcome>>;
  signOut(): Promise<ServiceResult<void>>;
  listProfiles(): Promise<ServiceResult<ProfileCard[]>>;
  switchProfile(playerId: string): Promise<ServiceResult<void>>;
  getConsent(): Promise<ServiceResult<ConsentRecord>>;
  requestConsent(features: ConsentFeatures, opts?: ConsentRequestOptions): Promise<ServiceResult<ConsentRecord>>;
  /** Toggles the scopes of a granted consent (parent area). Going beyond the verified scope requires a new `requestConsent`. */
  updateConsentScopes(features: ConsentFeatures): Promise<ServiceResult<ConsentRecord>>;
  revokeConsent(): Promise<ServiceResult<void>>;
  requestDeletion(scope: "profile" | "account", immediate: boolean): Promise<ServiceResult<DeletionTicket>>;
  cancelDeletion(ticketId: string): Promise<ServiceResult<void>>;
  requestDataExport(): Promise<ServiceResult<ExportTicket>>;
  /** Summary of the data on the server (compliance C-04). Local implementation: `unavailable`. */
  reviewData(): Promise<ServiceResult<DataReview>>;
  /** Builds and downloads the server data package (zip) (compliance C-04). Local implementation: `unavailable`. */
  exportRemoteData(): Promise<ServiceResult<RemoteExport>>;
  /** Pending account deletion status (from the server document). Local implementation: always `none`. */
  getDeletionStatus(): Promise<ServiceResult<DeletionStatus>>;
  onChange(listener: (s: AccountState) => void): Unsubscribe;
}

export interface LocalAccountDeps {
  playerId: string;
  deviceId: string;
  /** Local "delete my data" flow (docs/33 §3.12); wired by the app. */
  onDeleteProfile?: () => void;
  /** `.minik` export flow (docs/41 §3.4); wired by the app. */
  onExport?: () => void;
}

const NO_FEATURES: ConsentFeatures = { cloudSave: false, friends: false, stickers: false, publish: false };

export class LocalAccountService implements AccountService {
  private readonly listeners = new Listeners<AccountState>();
  private readonly identity: { playerId: string; deviceId: string };

  constructor(private readonly deps: LocalAccountDeps) {
    this.identity = Object.freeze({ playerId: deps.playerId, deviceId: deps.deviceId });
  }

  capabilities(): AccountCapabilities {
    return { linking: false, multiProfile: false, remoteDeletion: false, dataExport: "local" };
  }
  getLocalIdentity() {
    return this.identity;
  }
  getState(): AccountState {
    return "local_only";
  }
  linkWithParent(_provider: LinkProvider): Promise<ServiceResult<LinkOutcome>> {
    return now(UNAVAILABLE);
  }
  signOut(): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  listProfiles(): Promise<ServiceResult<ProfileCard[]>> {
    return now(sOk([{ playerId: this.identity.playerId, local: true }]));
  }
  switchProfile(_playerId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  getConsent(): Promise<ServiceResult<ConsentRecord>> {
    return now(sOk({ state: "none", features: NO_FEATURES }));
  }
  requestConsent(_features: ConsentFeatures, _opts?: ConsentRequestOptions): Promise<ServiceResult<ConsentRecord>> {
    return now(UNAVAILABLE);
  }
  updateConsentScopes(_features: ConsentFeatures): Promise<ServiceResult<ConsentRecord>> {
    return now(UNAVAILABLE);
  }
  revokeConsent(): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  requestDeletion(scope: "profile" | "account", _immediate = false): Promise<ServiceResult<DeletionTicket>> {
    if (scope === "account") return now(UNAVAILABLE);
    this.deps.onDeleteProfile?.();
    return now(sOk({ id: "local-profile", scope, local: true }));
  }
  cancelDeletion(_ticketId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  requestDataExport(): Promise<ServiceResult<ExportTicket>> {
    this.deps.onExport?.();
    return now(sOk({ kind: "local_file" }));
  }
  reviewData(): Promise<ServiceResult<DataReview>> {
    return now(UNAVAILABLE);
  }
  exportRemoteData(): Promise<ServiceResult<RemoteExport>> {
    return now(UNAVAILABLE);
  }
  getDeletionStatus(): Promise<ServiceResult<DeletionStatus>> {
    return now(sOk({ state: "none" as const, requestId: null, executeAfter: null }));
  }
  onChange(listener: (s: AccountState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
