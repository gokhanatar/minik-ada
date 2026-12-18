import { sErr, type ServiceResult } from "@minik/services";
import { PortError } from "./ports";

/** Call timeout: the game never waits at any moment for the cloud to respond (docs/40 §1.1, docs/41). */
export const DEFAULT_TIMEOUT_MS = 5_000;

export function mapError(e: unknown): ServiceResult<never> {
  const code = e instanceof PortError ? e.code : typeof (e as { code?: unknown })?.code === "string" ? (e as { code: string }).code : "internal";
  const c = code.replace(/^(functions|auth|storage|firestore|app-check)\//, "");
  // Server reason (`HttpsError.message` = the `fail()` code, e.g. `tx_owned_by_other`): kept in the details; the class comes from `code`.
  const first = e instanceof Error ? (e.message.split(" ")[0] ?? "") : "";
  const detail = /^[a-z][a-z0-9_]{2,47}$/.test(first) && first !== c ? first : code;
  switch (c) {
    case "unavailable":
    case "network-request-failed":
    case "retry-limit-exceeded":
      return sErr("offline", detail, true);
    case "deadline-exceeded":
    case "timeout":
      return sErr("timeout", detail, true);
    case "permission-denied":
    case "unauthenticated":
    case "unauthorized":
    case "forbidden":
    case "denied":
      return detail === "consent_required" ? sErr("consent_required", detail) : sErr("denied", detail);
    case "invalid-argument":
    case "invalid":
    case "invalid-checksum":
    case "out-of-range":
      return sErr("invalid", detail);
    case "not-found":
    case "object-not-found":
      return sErr("not_found", detail);
    case "resource-exhausted":
    case "quota-exceeded":
    case "rate_limited":
      return sErr("rate_limited", detail, true);
    case "aborted":
    case "already-exists":
    case "failed-precondition":
    case "conflict":
      return sErr("conflict", detail);
    case "consent_required":
      return sErr("consent_required", detail);
    case "appCheck/token-error":
    case "fetch-status-error":
      return sErr("unavailable", detail);
    default:
      return sErr("internal", detail, true);
  }
}

/** Contract: never throws, never hangs. */
export async function guarded<T>(fn: () => Promise<T>, ms = DEFAULT_TIMEOUT_MS): Promise<ServiceResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, rej) => {
      timer = setTimeout(() => rej(new PortError("timeout")), ms);
    });
    const value = await Promise.race([fn(), timeout]);
    return { ok: true, value };
  } catch (e) {
    return mapError(e);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
export const str = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);
export const num = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
