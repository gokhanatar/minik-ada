import { ReportCategoryWire, ReportResponse, type NameStatus, type ReportRequest } from "@minik/schema";
import { sErr, sOk, type LocalModerationService, type ModerationService, type ServiceResult } from "@minik/services";
import { callWire } from "./call-wire";
import { guarded, isObj } from "./errors";
import type { Runtime } from "./ports";

/**
 * Moderasyon (docs/33): yayın öncesi SUNUCU kontrol çağrısı. Yerel süzgeç her zaman önce çalışır
 * (cihaz içi kelime listesi + desen); yerel engel kesindir, sunucuya gitmez. Sunucu kararı
 * `pending` olabilir (insan denetimi); yayın yalnızca `approved` ile açılır.
 */

const STATUSES: readonly NameStatus[] = ["local_ok", "local_blocked", "pending", "approved", "rejected", "hidden", "picker_ok"];
const asStatus = (x: unknown): NameStatus | null => (typeof x === "string" && (STATUSES as readonly string[]).includes(x) ? (x as NameStatus) : null);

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

  private async ask(data: Record<string, unknown>): Promise<ServiceResult<NameStatus>> {
    const r = await guarded(() => this.d.runtime.calls.call("moderationCheck", { playerId: this.d.playerId(), ...data }));
    if (!r.ok) return r;
    const s = isObj(r.value) ? asStatus(r.value["status"]) : null;
    return s ? sOk(s) : sErr("internal", "status");
  }

  async checkName(text: string, locale: string): Promise<ServiceResult<NameStatus>> {
    if (!this.d.local.allowsLocal(text, locale)) return sOk("local_blocked");
    if (this.d.runtime.auth.uid() === null) return sOk("local_ok");
    return this.ask({ kind: "name", text, locale });
  }
  async checkDrawing(id: string): Promise<ServiceResult<NameStatus>> {
    if (this.d.runtime.auth.uid() === null) return sOk("local_ok");
    return this.ask({ kind: "drawing", id });
  }
  async report(target: { kind: "island" | "creation" | "name"; id: string }, reason: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    // Tel sözleşmesi (docs/33 §3.5, `social-wire`): hedef türü + kimlik + dört resimli kategoriden biri.
    // Servis arayüzündeki `creation` (yayımlanmış plan) -> `plan`, `name` (ad/profil) -> `profile`.
    const category = ReportCategoryWire.safeParse(reason);
    const request: ReportRequest = { targetType: target.kind === "island" ? "island" : target.kind === "creation" ? "plan" : "profile", targetId: target.id, category: category.success ? category.data : "other" };
    const r = await callWire(this.d.runtime, "report", request, ReportResponse);
    return r.ok ? sOk(undefined) : r;
  }
  async status(pubId: string): Promise<ServiceResult<NameStatus>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    return this.ask({ kind: "status", id: pubId });
  }
}

