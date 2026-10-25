import type { Unsubscribe } from "@minik/services";

/**
 * Firebase SDK'sından bağımsız dar portlar (docs/40 §3.1). Servis mantığı yalnızca bunlara bağlıdır;
 * `runtime.ts` bunları Firebase modüler SDK'sıyla (v10+) uygular, testler sahte sunucuyla uygular.
 * Böylece protokol mantığı SDK olmadan sınanır ve SDK tek dosyaya hapsolur.
 */

/** Çağrılabilir Function adları (docs/40 §3.10, docs/29 §3.8, docs/43 §3.9). Sunucu işi ayrıdır. */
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
  /** Hata durumunda `PortError` fırlatır; zaman aşımını çağıran sarar. */
  call(name: CallableName, data: unknown): Promise<unknown>;
}

export interface FilePort {
  /** `path`: sunucunun bilette verdiği yükleme yolu (`UploadTicket.uploadPath`, docs/40 §3.4 adım 2); Storage kuralları sahibi ve boyutu denetler. */
  put(path: string, bytes: Uint8Array, meta?: { contentType?: string; customMetadata?: Readonly<Record<string, string>> }): Promise<void>;
  get(path: string, maxBytes: number): Promise<Uint8Array>;
}

export type DocData = Readonly<Record<string, unknown>>;

export interface DocPort {
  get(path: string): Promise<DocData | null>;
  /**
   * Koleksiyonu listeler. `where` (tek `==` süzgeci) Güvenlik Kuralları'nın izin verdiği sorgular içindir
   * (ör. `friendRequests` yalnızca kendi profilini içeren belgeleri okutur; süzgeçsiz liste reddedilir).
   */
  list(path: string, where?: { field: string; value: string | number | boolean }): Promise<{ id: string; data: DocData }[]>;
  watch(path: string, onData: (d: DocData | null) => void): Unsubscribe;
  watchList(path: string, onData: (items: { id: string; data: DocData }[]) => void): Unsubscribe;
}

export interface ParentIdentity {
  provider: "apple" | "google" | "email_link";
  /** Sağlayıcıdan gelen belirteçler; ham parola yoktur. */
  idToken?: string;
  accessToken?: string;
  rawNonce?: string;
  email?: string;
  emailLink?: string;
}

/** Ebeveyn kimliğini toplayan yerel akış (Capacitor eklentisi / sistem sayfası); ebeveyn kapısı sonrası çağrılır. */
export type ParentIdentitySource = (provider: ParentIdentity["provider"]) => Promise<ParentIdentity | null>;

export interface AuthPort {
  uid(): string | null;
  isAnonymous(): boolean;
  /** Anonim oturum açar (onaydan SONRA çağrılır, docs/40 §3.2 adım 1). */
  ensureGuest(): Promise<string>;
  /** Anonim hesabı ebeveyn kimliğine bağlar; kimlik başka hesapta kayıtlıysa o hesaba girer. */
  linkParent(identity: ParentIdentity): Promise<{ uid: string; existing: boolean }>;
  signOut(): Promise<void>;
  onChange(fn: (uid: string | null) => void): Unsubscribe;
  /** Kimlik belirtecini yeniler (sunucu özel talepleri yazdıktan sonra; ör. `profileActivate`). */
  refreshToken?(): Promise<void>;
}

/** CDN getirme (içerik teslimi); tarayıcı `fetch` imzası. */
export type FetchBytes = (url: string) => Promise<Uint8Array>;
export type FetchJson = (url: string) => Promise<unknown>;

export interface Runtime {
  auth: AuthPort;
  calls: CallPort;
  files: FilePort;
  docs: DocPort;
  fetchBytes: FetchBytes;
  fetchJson: FetchJson;
  /** Hesap ve çevrim içi yüzeyler için sürüm bilgisi/zaman; testte sabitlenir. */
  nowMs(): number;
}

/** Port katmanının tek hata türü; `code` Firebase kodları (`functions/unavailable` vb.) veya kısa ad. */
export class PortError extends Error {
  constructor(
    readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "PortError";
  }
}
