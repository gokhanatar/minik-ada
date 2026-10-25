import { ModerationCheckResponse, ReportCategoryWire, ReportResponse, type ModerationCheckRequest, type NameStatus, type ReportRequest } from "@minik/schema";
import { sErr, sOk, type LocalModerationService, type ModerationService, type ServiceResult } from "@minik/services";
import { callWire } from "./call-wire";
import type { Runtime } from "./ports";
import { newRequestId } from "./request-id";

/**
 * Moderasyon (docs/33): yayın öncesi SUNUCU kontrol çağrısı. Yerel süzgeç her zaman önce çalışır
 * (cihaz içi kelime listesi + desen); yerel engel kesindir, sunucuya gitmez. Sunucu kararı
 * `pending` olabilir (insan denetimi); yayın yalnızca `approved` ile açılır.
 */

export interface FirebaseModerationDeps {
  runtime: Runtime;
  local: LocalModerationService;
  playerId: () => string;
}

export class FirebaseModerationService implements ModerationService {
  constructor(private readonly d: FirebaseModerationDeps) {}

  capabilities() {
    return { server: this.d.runtime.auth.uid() !== null };
  }
  allowsLocal(text: string, locale: string): boolean {
    return this.d.local.allowsLocal(text, locale);
  }

  async checkName(text: string, locale: string): Promise<ServiceResult<NameStatus>> {
    if (!this.d.local.allowsLocal(text, locale)) return sOk("local_blocked");
    if (this.d.runtime.auth.uid() === null) return sOk("local_ok");
    // Tek tel sözleşmesi (`@minik/schema` account-wire): istek `{kind, text, locale}`, yanıt `{status, category}`.
    const request: ModerationCheckRequest = { kind: "name", text, locale };
    const r = await callWire(this.d.runtime, "moderationCheck", request, ModerationCheckResponse);
    return r.ok ? sOk(r.value.status) : r;
  }
  /** Çizim yayını 1.5'te yok (`ugc.drawings_publish` ayrı karar): sunucu çağrısı yoktur. */
  async checkDrawing(_id: string): Promise<ServiceResult<NameStatus>> {
    return this.d.runtime.auth.uid() === null ? sOk("local_ok") : sErr("unavailable");
  }
  async report(target: { kind: "island" | "creation" | "name" | "profile" | "showcase"; id: string }, reason: string, note?: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    // Tel sözleşmesi (docs/33 §3.5, `social-wire`): hedef türü + kimlik + dört resimli kategoriden biri.
    // Servis arayüzündeki `creation` (yayımlanmış plan) -> `plan`, `name` (ad/profil) -> `profile`.
    const category = ReportCategoryWire.safeParse(reason);
    // Not yalnızca isteğe bağlı ve en çok 200 karakter; 13 altında sunucu saklamaz (arayüz zaten sormaz).
    const text = note?.trim().slice(0, 200);
    const request: ReportRequest = { requestId: newRequestId("rp"), targetType: target.kind === "island" ? "island" : target.kind === "creation" ? "plan" : target.kind === "showcase" ? "showcase" : "profile", targetId: target.id, category: category.success ? category.data : "other", ...(text ? { note: text } : {}) };
    const r = await callWire(this.d.runtime, "report", request, ReportResponse);
    return r.ok ? sOk(undefined) : r;
  }
  /** Durum sorgusu için sunucu çağrısı yoktur (içerik durumu yayın belgesinde); 1.5'te `unavailable`. */
  async status(_pubId: string): Promise<ServiceResult<NameStatus>> {
    return sErr("unavailable");
  }
}

