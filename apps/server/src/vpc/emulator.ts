import type { ConsentWebhookBody } from "@minik/schema";
import { MS } from "../config";
import { parseWebhook, signWebhook, type VpcProvider, type VpcSession, type VpcStartRequest, type VpcStatus } from "./provider";

/**
 * Emulator/test VPC provider: there is NO REAL parental verification (fake). Scenarios are selected by the `parentContact` prefix:
 *   `approve*` -> `status()` immediately `approved`; `deny*` -> `denied`; `expire*` -> `expired`; other -> `pending` (completed manually
 *   with `resolve()`). NOT USED in production (`functions/index.ts` selects it only in a `demo-*` emulator project).
 */

export interface EmulatorVpcOptions {
  /** Webhook HMAC secret; in Functions the secret is bound only to the webhook function, so it is provided lazily. */
  secret: string | (() => string);
  nowMs: () => number;
  newId: () => string;
  /** Session lifetime (default 7 days: a `pending` record drops after 7 days, docs/29 §3.6). */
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
    // The scenario is embedded in the session ID (`vpc_<a|d|e|m>_...`): in the Functions emulator functions may run in separate processes and
    // the in-memory session record may not be visible; the state must also be derivable from the ID.
    const scenario = scenarioOf(req.parentContact);
    const id = `vpc_${scenario[0]!}_${this.o.newId()}`;
    this.sessions.set(id, { req, expiresAt: this.o.nowMs() + (this.o.sessionTtlMs ?? 7 * MS.day), forced: null, scenario });
    return { id, method: "emulator", expiresAt: this.sessions.get(id)!.expiresAt, url: null };
  }

  async status(sessionId: string): Promise<VpcStatus> {
    const r = this.sessions.get(sessionId);
    if (!r) {
      // The record is not in this process (another process/restart): the scenario is read from the ID; an unknown ID counts as expired.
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

  /** Manual completion (instead of the parent verifying on the provider page). The returned pair is the body + signature to send to the webhook. */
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
