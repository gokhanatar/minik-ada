/**
 * Callable Function error classification (docs/40 §3.10): the server handlers' `fail(code)` codes
 * are mapped to the HTTPS error class HERE. The adapter (`apps/server/src/functions`) and the fake server (`testkit`) use the SAME
 * function; the client also recognises the same classes with `mapError`. The server code is carried in the error message
 * (`HttpsError.message`), the client reads its first word as the "reason".
 */

export type WireErrorClass = "resource-exhausted" | "permission-denied" | "invalid-argument" | "unavailable" | "failed-precondition";

/** Authorisation/ownership/consent rejection: the client sees `denied` (or `consent_required`). */
const PERMISSION = new Set([
  "app_check_required",
  "not_owner",
  "not_party",
  "consent_required",
  "moderator_required",
  "no_active_profile",
  "public_not_allowed",
  "tx_owned_by_other",
  "scope_not_verified",
  "parent_approval_required",
]);

/**
 * Store proof/product invalid: retrying does not change the result -> `invalid`.
 * (`store_unavailable` is separate: temporary, `unavailable`.)
 */
const INVALID_PROOF = new Set(["bad_jws", "bad_chain", "bad_signature", "bundle_mismatch", "bad_payload", "tx_mismatch", "tx_not_found", "unknown_product"]);

export function classifyWireError(code: string): WireErrorClass {
  if (code === "rate_limited") return "resource-exhausted";
  if (PERMISSION.has(code)) return "permission-denied";
  if (code.startsWith("bad_") || code === "invalid" || INVALID_PROOF.has(code)) return "invalid-argument";
  if (code === "store_unavailable" || code === "vpc_unavailable") return "unavailable";
  return "failed-precondition";
}
