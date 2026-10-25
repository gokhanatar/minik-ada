import type { DataSummaryResponse } from "@minik/schema";
import { Listeners, now, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/** Hesap (docs/40 §3.2). 1.0: yalnızca yerel `playerId` + `deviceId`; bağlama yok (K0). */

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
  /** Doğrulanabilir ebeveyn izni (VPC) oturumu: ebeveynin doğrulamayı tamamlayacağı bekleyen oturum varsa. */
  vpc?: { sessionId: string; expiresAt: number; url: string | null };
}

/** Onay talebi seçenekleri. `parentContact` yalnızca onay sağlayıcısına iletilir; hiçbir yerde saklanmaz. */
export interface ConsentRequestOptions {
  parentContact?: string;
}

export interface DeletionTicket {
  id: string;
  scope: "profile" | "account";
  /** Yerel silme akışı uygulamada başlatıldı mı (docs/33 §3.12). */
  local: boolean;
  /** Sunucu silmesinde kalıcı silmenin başlayacağı an (ms): bundan önce geri alınabilir (30 gün pencere). */
  executeAfter?: number;
}

/** Bekleyen hesap silme (sunucu): pencere içinde `cancelDeletion(requestId)` ile geri alınır. */
export interface DeletionStatus {
  state: "none" | "requested";
  requestId: string | null;
  executeAfter: number | null;
}

/** Sunucudaki verinin özeti (ebeveyn alanı "veriyi incele"); tel sözleşmesiyle aynı tür. */
export type DataReview = DataSummaryResponse;

/** Sunucudan indirilen veri paketi (zip): ebeveyn kapısı sonrası paylaşılır/kaydedilir. */
export interface RemoteExport {
  fileName: string;
  bytes: Uint8Array;
}

export interface ExportTicket {
  /** 1.0: `.minik` dışa aktarma akışı (docs/41 §3.4) başlatıldı. */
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
  /** Eşzamanlı; her zaman çalışır (ACC-C01). */
  getLocalIdentity(): { playerId: string; deviceId: string };
  getState(): AccountState;
  linkWithParent(provider: LinkProvider): Promise<ServiceResult<LinkOutcome>>;
  signOut(): Promise<ServiceResult<void>>;
  listProfiles(): Promise<ServiceResult<ProfileCard[]>>;
  switchProfile(playerId: string): Promise<ServiceResult<void>>;
  getConsent(): Promise<ServiceResult<ConsentRecord>>;
  requestConsent(features: ConsentFeatures, opts?: ConsentRequestOptions): Promise<ServiceResult<ConsentRecord>>;
  /** Verilmiş onayın kapsamlarını aç/kapa (ebeveyn alanı). Doğrulanmış kapsamın ötesi yeni `requestConsent` ister. */
  updateConsentScopes(features: ConsentFeatures): Promise<ServiceResult<ConsentRecord>>;
  revokeConsent(): Promise<ServiceResult<void>>;
  requestDeletion(scope: "profile" | "account", immediate: boolean): Promise<ServiceResult<DeletionTicket>>;
  cancelDeletion(ticketId: string): Promise<ServiceResult<void>>;
  requestDataExport(): Promise<ServiceResult<ExportTicket>>;
  /** Sunucudaki verinin özeti (uyum C-04). Yerel uygulama: `unavailable`. */
  reviewData(): Promise<ServiceResult<DataReview>>;
  /** Sunucu veri paketini (zip) oluşturur ve indirir (uyum C-04). Yerel uygulama: `unavailable`. */
  exportRemoteData(): Promise<ServiceResult<RemoteExport>>;
  /** Bekleyen hesap silme durumu (sunucu belgesinden). Yerel uygulama: her zaman `none`. */
  getDeletionStatus(): Promise<ServiceResult<DeletionStatus>>;
  onChange(listener: (s: AccountState) => void): Unsubscribe;
}

export interface LocalAccountDeps {
  playerId: string;
  deviceId: string;
  /** "Verilerimi sil" yerel akışı (docs/33 §3.12); uygulama bağlar. */
  onDeleteProfile?: () => void;
  /** `.minik` dışa aktarma akışı (docs/41 §3.4); uygulama bağlar. */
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
