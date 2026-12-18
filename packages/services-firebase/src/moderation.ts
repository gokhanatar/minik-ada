import { ModerationCheckResponse, ReportCategoryWire, ReportResponse, type ModerationCheckRequest, type NameStatus, type ReportRequest } from "@minik/schema";
import { sErr, sOk, type LocalModerationService, type ModerationService, type ServiceResult } from "@minik/services";
import { callWire } from "./call-wire";
import type { Runtime } from "./ports";
import { newRequestId } from "./request-id";

/**
 * Moderation (docs/33): pre-publish SERVER check call. The local filter always runs first (on-device word
 * list + patterns); a local block is final and never goes to the server. The server verdict may be
 * `pending` (human review); publishing opens only with `approved`.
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
    // Single wire contract (`@minik/schema` account-wire): request `{kind, text, locale}`, response `{status, category}`.
    const request: ModerationCheckRequest = { kind: "name", text, locale };
    const r = await callWire(this.d.runtime, "moderationCheck", request, ModerationCheckResponse);
    return r.ok ? sOk(r.value.status) : r;
  }
  /** Drawing publishing is not in 1.5 (`ugc.drawings_publish` is a separate decision): there is no server call. */
  async checkDrawing(_id: string): Promise<ServiceResult<NameStatus>> {
    return this.d.runtime.auth.uid() === null ? sOk("local_ok") : sErr("unavailable");
  }
  async report(target: { kind: "island" | "creation" | "name" | "profile" | "showcase"; id: string }, reason: string, note?: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    // Wire contract (docs/33 §3.5, `social-wire`): target type + ID + one of four pictured categories.
    // In the service interface, `creation` (published Blueprint) -> `plan`, `name` (name/profile) -> `profile`.
    const category = ReportCategoryWire.safeParse(reason);
    // The note is optional and at most 200 characters; under 13 the server does not store it (the UI does not ask anyway).
    const text = note?.trim().slice(0, 200);
    const request: ReportRequest = { requestId: newRequestId("rp"), targetType: target.kind === "island" ? "island" : target.kind === "creation" ? "plan" : target.kind === "showcase" ? "showcase" : "profile", targetId: target.id, category: category.success ? category.data : "other", ...(text ? { note: text } : {}) };
    const r = await callWire(this.d.runtime, "report", request, ReportResponse);
    return r.ok ? sOk(undefined) : r;
  }
  /** There is no server call for the status query (the content status is in the publication document); `unavailable` in 1.5. */
  async status(_pubId: string): Promise<ServiceResult<NameStatus>> {
    return sErr("unavailable");
  }
}

