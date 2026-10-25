import type { ConsentWebhookBody } from "@minik/schema";
import { MS } from "../config";
import { parseWebhook, signWebhook, type VpcProvider, type VpcSession, type VpcStartRequest, type VpcStatus } from "./provider";

/**
 * Emülatör/test VPC sağlayıcısı: GERÇEK ebeveyn doğrulaması YOKTUR (sahte). Senaryolar `parentContact` önekiyle seçilir:
 *   `approve*` -> `status()` hemen `approved`; `deny*` -> `denied`; `expire*` -> `expired`; diğer -> `pending` (elle
 *   `resolve()` ile tamamlanır). Üretimde KULLANILMAZ (`functions/index.ts` yalnızca `demo-*` emülatör projesinde seçer).
 */

export interface EmulatorVpcOptions {
  /** Webhook HMAC gizli degeri; Functions'ta gizli deger yalniz webhook islevine baglidir, bu yuzden tembel verilir. */
  secret: string | (() => string);
  nowMs: () => number;
  newId: () => string;
  /** Oturum ömrü (varsayılan 7 gün: `pending` kayıt 7 günde düşer, docs/29 §3.6). */
  sessionTtlMs?: number;
}

interface Rec {
  req: VpcStartRequest;
  expiresAt: number;
  forced: VpcStatus | null;
  scenario: "approve" | "deny" | "expire" | "manual";
}

const scenarioOf = (contact: string | undefined): Rec["scenario"] => {
  const c = (contact ?? "").toLowerCase();
  return c.startsWith("approve") ? "approve" : c.startsWith("deny") ? "deny" : c.startsWith("expire") ? "expire" : "manual";
};

export class EmulatorVpcProvider implements VpcProvider {
  readonly id = "emulator";
  private readonly sessions = new Map<string, Rec>();

  constructor(private readonly o: EmulatorVpcOptions) {}

  async start(req: VpcStartRequest): Promise<VpcSession> {
    // Senaryo oturum kimliğine gömülür (`vpc_<a|d|e|m>_...`): Functions emülatöründe işlevler ayrı süreçlerde koşabilir ve
    // bellekteki oturum kaydı görünmeyebilir; durum kimlikten de türetilebilmelidir.
    const scenario = scenarioOf(req.parentContact);
    const id = `vpc_${scenario[0]!}_${this.o.newId()}`;
    this.sessions.set(id, { req, expiresAt: this.o.nowMs() + (this.o.sessionTtlMs ?? 7 * MS.day), forced: null, scenario });
    return { id, method: "emulator", expiresAt: this.sessions.get(id)!.expiresAt, url: null };
  }

  async status(sessionId: string): Promise<VpcStatus> {
    const r = this.sessions.get(sessionId);
    if (!r) {
      // Kayıt bu süreçte yok (başka süreç/yeniden başlatma): senaryo kimlikten okunur; bilinmeyen kimlik süresi dolmuş sayılır.
      const m = /^vpc_([adem])_/.exec(sessionId);
      return m?.[1] === "a" ? "approved" : m?.[1] === "d" ? "denied" : m?.[1] === "m" ? "pending" : "expired";
    }
    if (r.forced) return r.forced;
    if (this.o.nowMs() > r.expiresAt || r.scenario === "expire") return "expired";
    return r.scenario === "approve" ? "approved" : r.scenario === "deny" ? "denied" : "pending";
  }

  verifyWebhook(rawBody: string | Uint8Array, signatureHex: string): ConsentWebhookBody | null {
    return parseWebhook(typeof this.o.secret === "function" ? this.o.secret() : this.o.secret, rawBody, signatureHex);
  }

  /** Elle tamamlama (ebeveynin sağlayıcı sayfasında doğrulaması yerine). Dönen çift webhook'a gönderilecek gövde + imzadır. */
  resolve(sessionId: string, outcome: "approved" | "denied"): { body: string; signature: string } | null {
    const r = this.sessions.get(sessionId);
    if (!r) return null;
    r.forced = outcome === "approved" ? "approved" : "denied";
    const event: ConsentWebhookBody = {
      uid: r.req.uid,
      playerId: r.req.playerId,
      sessionId,
      outcome,
      features: outcome === "approved" ? r.req.features : {},
      method: "emulator",
      policyVersion: r.req.policyVersion,
    };
    const body = JSON.stringify(event);
    return { body, signature: signWebhook(typeof this.o.secret === "function" ? this.o.secret() : this.o.secret, body) };
  }
}
