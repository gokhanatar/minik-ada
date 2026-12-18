import type { Unsubscribe } from "@minik/services";

/**
 * Narrow ports independent of the Firebase SDK (docs/40 §3.1). Service logic depends only on these;
 * `runtime.ts` implements them with the Firebase modular SDK (v10+), tests implement them with a fake server.
 * This way the protocol logic is tested without the SDK, and the SDK is confined to a single file.
 */

/** Callable Function names (docs/40 §3.10, docs/29 §3.8, docs/43 §3.9). The server work is separate. */
export type CallableName =
  | "accountLink"
  | "profileActivate"
  | "consentGet"
  | "consentRequest"
  | "consentScopes"
  | "consentRevoke"
  | "accountDelete"
  | "deletionCancel"
  | "exportData"
  | "syncBegin"
  | "syncResolve"
  | "backupList"
  | "backupRestore"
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
  | "visitRecord"
  | "stickerLeave"
  | "stickerDismiss"
  | "visibilitySet"
  | "purchaseVerify"
  | "moderationCheck"
  | "planList"
  | "planUnpublish"
  | "showcaseSubmit"
  | "showcaseList"
  | "showcaseReact"
  | "showcaseRemove"
  | "discoverList"
  | "moderationDecide"
  | "moderationCurate"
  | "report"
  | "analyticsIngest";

export interface CallPort {
  /** Throws `PortError` on error; the caller wraps the timeout. */
  call(name: CallableName, data: unknown): Promise<unknown>;
}

export interface FilePort {
  /** `path`: the upload path the server gives in the ticket (`UploadTicket.uploadPath`, docs/40 §3.4 step 2); Storage rules check the owner and size. */
  put(path: string, bytes: Uint8Array, meta?: { contentType?: string; customMetadata?: Readonly<Record<string, string>> }): Promise<void>;
  get(path: string, maxBytes: number): Promise<Uint8Array>;
}

export type DocData = Readonly<Record<string, unknown>>;

export interface DocPort {
  get(path: string): Promise<DocData | null>;
  /**
   * Lists a collection. `where` (a single `==` filter) is for queries the Security Rules allow
   * (e.g. `friendRequests` only lets you read documents that contain your own profile; an unfiltered list is rejected).
   */
  list(path: string, where?: { field: string; value: string | number | boolean }): Promise<{ id: string; data: DocData }[]>;
  watch(path: string, onData: (d: DocData | null) => void): Unsubscribe;
  watchList(path: string, onData: (items: { id: string; data: DocData }[]) => void): Unsubscribe;
}

export interface ParentIdentity {
  provider: "apple" | "google" | "email_link";
  /** Tokens from the provider; there is no raw password. */
  idToken?: string;
  accessToken?: string;
  rawNonce?: string;
  email?: string;
  emailLink?: string;
}

/** Native flow that collects the parent identity (Capacitor plugin / system sheet); called after the parent gate. */
export type ParentIdentitySource = (provider: ParentIdentity["provider"]) => Promise<ParentIdentity | null>;

export interface AuthPort {
  uid(): string | null;
  isAnonymous(): boolean;
  /** Signs in anonymously (called AFTER consent, docs/40 §3.2 step 1). */
  ensureGuest(): Promise<string>;
  /** Links the anonymous account to the parent identity; if the identity is registered to another account, signs in to that account. */
  linkParent(identity: ParentIdentity): Promise<{ uid: string; existing: boolean }>;
  signOut(): Promise<void>;
  onChange(fn: (uid: string | null) => void): Unsubscribe;
  /** Refreshes the ID token (after the server writes custom claims; e.g. `profileActivate`). */
  refreshToken?(): Promise<void>;
}

/** CDN fetch (content delivery); browser `fetch` signature. */
export type FetchBytes = (url: string) => Promise<Uint8Array>;
export type FetchJson = (url: string) => Promise<unknown>;

export interface Runtime {
  auth: AuthPort;
  calls: CallPort;
  files: FilePort;
  docs: DocPort;
  fetchBytes: FetchBytes;
  fetchJson: FetchJson;
  /** Version info/time for account and online surfaces; fixed in tests. */
  nowMs(): number;
}

/** The single error type of the port layer; `code` is a Firebase code (`functions/unavailable` etc.) or a short name. */
export class PortError extends Error {
  constructor(
    readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "PortError";
  }
}
