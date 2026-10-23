import {
  Listeners,
  sErr,
  sOk,
  type AccountCapabilities,
  type AccountService,
  type AccountState,
  type ConsentFeatures,
  type ConsentRecord,
  type DeletionTicket,
  type ExportTicket,
  type LinkOutcome,
  type LinkProvider,
  type ProfileCard,
  type SaveMeta,
  type ServiceResult,
  type Unsubscribe,
} from "@minik/services";
import { AccountLinkResponse, type AccountLinkProfile, type AccountLinkRequest } from "@minik/schema";
import { ConsentCache, NO_CONSENT } from "./consent";
import { guarded, isObj, str } from "./errors";
import type { ParentIdentitySource, Runtime } from "./ports";

/**
 * Hesap (docs/40 §3.2): misafir (anonim Auth) -> ebeveyn hesabına bağlama. Auth yalnızca
 * `requestConsent` / `linkWithParent` ile BAŞLAR (onaysız kimlik oluşturulmaz). Sunucu `accountLink`
 * ile `playerId` çakışmasını çözer; `rekeyed` ise çağıran `account.rekey` komutunu uygular.
 */

export interface FirebaseAccountDeps {
  runtime: Runtime;
  playerId: string;
  deviceId: string;
  parentIdentity: ParentIdentitySource;
  consent: ConsentCache;
  onDeleteProfile?: () => void;
  onExport?: () => void;
  /** Kayıt özeti (hesap bağlanırken sunucuya gider); yoksa gönderilmez. */
  saveMeta?: () => SaveMeta;
  /** Yeni profil kartı alanları (yaş bandı, takma ad, amblem); yalnızca sunucuda `players/{playerId}` yoksa kullanılır. */
  profile?: () => AccountLinkProfile;
}

const asFeatures = (x: unknown): ConsentFeatures => {
  const o = isObj(x) ? x : {};
  return { cloudSave: o["cloudSave"] === true, friends: o["friends"] === true, stickers: o["stickers"] === true, publish: o["publish"] === true };
};

export function parseConsent(x: unknown): ConsentRecord {
  if (!isObj(x)) return NO_CONSENT;
  const s = x["state"];
  const state = s === "pending" || s === "granted" || s === "revoked" ? s : "none";
  return { state, features: asFeatures(x["features"]) };
}

export class FirebaseAccountService implements AccountService {
  private readonly listeners = new Listeners<AccountState>();
  private identity: { playerId: string; deviceId: string };
  private deletionPending = false;
  private lastState: AccountState;
  private offAuth: Unsubscribe | null = null;

  constructor(private readonly d: FirebaseAccountDeps) {
    this.identity = { playerId: d.playerId, deviceId: d.deviceId };
    this.lastState = this.getState();
  }

  /** Auth değişimini dinler (oturum açık kaldıysa durumu tazeler). */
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

  async linkWithParent(provider: LinkProvider): Promise<ServiceResult<LinkOutcome>> {
    // Onay akışı (docs/29 §3.6) başlamadan kimlik bağlanmaz.
    if (this.d.consent.current().state === "none" || this.d.consent.current().state === "revoked") return sErr("consent_required");
    return guarded(async () => {
      const rt = this.d.runtime;
      await rt.auth.ensureGuest();
      const ident = await this.d.parentIdentity(provider);
      if (!ident) throw Object.assign(new Error("cancelled"), { code: "denied" });
      await rt.auth.linkParent(ident);
      // Yuk bicimi ortak tel sozlesmesi (`@minik/schema` sync-wire, docs/40 §3.2 adim 3).
      const request: AccountLinkRequest = {
        requestId: `link-${this.identity.deviceId}-${rt.nowMs()}`.slice(0, 64),
        playerId: this.identity.playerId,
        deviceId: this.identity.deviceId,
        ...(this.d.saveMeta ? { saveMeta: this.d.saveMeta() } : {}),
        ...(this.d.profile ? { profile: this.d.profile() } : {}),
      };
      const raw = await rt.calls.call("accountLink", request);
      const parsed = AccountLinkResponse.safeParse(raw);
      if (!parsed.success) throw Object.assign(new Error("accountLink"), { code: "internal" });
      const { playerId, rekeyed, hadCloudSave } = parsed.data;
      if (rekeyed) this.identity = { playerId, deviceId: this.identity.deviceId };
      this.emit();
      return { playerId, rekeyed, hadCloudSave };
    }, 30_000);
  }

  /**
   * Aktif profil seçimi (sunucu `profileActivate`): sunucu `pid`/`ab` özel taleplerini yazar, istemci
   * belirteci yeniler; Güvenlik Kuralları bu taleplere bakar. Oturum yoksa sunucuya gidilmez (`skipped`).
   * Hiçbir zaman fırlatmaz: hata `ServiceResult` olarak döner, oyun çevrimdışı sürer.
   */
  async activateProfile(): Promise<ServiceResult<"active" | "skipped">> {
    const rt = this.d.runtime;
    if (rt.auth.uid() === null) return sOk("skipped");
    const r = await guarded(async () => {
      await rt.calls.call("profileActivate", { playerId: this.identity.playerId });
      await rt.auth.refreshToken?.();
    });
    return r.ok ? sOk("active") : r;
  }

  async signOut(): Promise<ServiceResult<void>> {
    const r = await guarded(() => this.d.runtime.auth.signOut());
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
    // Çoklu profil kapalı (`multiProfile: false`).
    return Promise.resolve(sErr("unavailable"));
  }

  async getConsent(): Promise<ServiceResult<ConsentRecord>> {
    if (this.d.runtime.auth.uid() === null) return sOk(NO_CONSENT);
    const r = await guarded(() => this.d.runtime.calls.call("consentGet", { playerId: this.identity.playerId }));
    if (!r.ok) return r;
    const rec = parseConsent(r.value);
    this.d.consent.set(rec);
    return sOk(rec);
  }

  async requestConsent(features: ConsentFeatures): Promise<ServiceResult<ConsentRecord>> {
    // Anonim kimlik ilk kez burada doğar (onay talebi = çevrim içi anahtarın ilk açılışı).
    const r = await guarded(async () => {
      await this.d.runtime.auth.ensureGuest();
      return this.d.runtime.calls.call("consentRequest", { playerId: this.identity.playerId, features });
    });
    if (!r.ok) return r;
    const rec = parseConsent(r.value);
    this.d.consent.set(rec);
    this.emit();
    return sOk(rec);
  }

  async revokeConsent(): Promise<ServiceResult<void>> {
    const r = await guarded(async () => {
      await this.d.runtime.calls.call("consentRevoke", { playerId: this.identity.playerId });
    });
    if (r.ok) this.d.consent.set({ state: "revoked", features: NO_CONSENT.features });
    return r;
  }

  async requestDeletion(scope: "profile" | "account", immediate: boolean): Promise<ServiceResult<DeletionTicket>> {
    if (scope === "profile") this.d.onDeleteProfile?.();
    if (this.d.runtime.auth.uid() === null) {
      return scope === "account" ? sErr("unavailable") : sOk({ id: "local-profile", scope, local: true });
    }
    const r = await guarded(() => this.d.runtime.calls.call("accountDelete", { playerId: this.identity.playerId, scope, immediate }));
    if (!r.ok) {
      // Yerel silme yine de yapıldı; sunucu isteği sonra yinelenebilir.
      return scope === "profile" ? sOk({ id: "local-profile", scope, local: true }) : r;
    }
    const id = isObj(r.value) ? (str(r.value["id"]) ?? "pending") : "pending";
    if (scope === "account" && !immediate) {
      this.deletionPending = true;
      this.emit();
    }
    return sOk({ id, scope, local: scope === "profile" });
  }

  async cancelDeletion(ticketId: string): Promise<ServiceResult<void>> {
    const r = await guarded(async () => {
      await this.d.runtime.calls.call("deletionCancel", { id: ticketId });
    });
    if (r.ok) {
      this.deletionPending = false;
      this.emit();
    }
    return r;
  }

  async requestDataExport(): Promise<ServiceResult<ExportTicket>> {
    this.d.onExport?.();
    if (this.d.runtime.auth.uid() === null || this.getState() === "guest") return sOk({ kind: "local_file" });
    const r = await guarded(() => this.d.runtime.calls.call("exportData", { playerId: this.identity.playerId }));
    return r.ok ? sOk({ kind: "remote" as const }) : sOk({ kind: "local_file" as const });
  }

  onChange(listener: (s: AccountState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
