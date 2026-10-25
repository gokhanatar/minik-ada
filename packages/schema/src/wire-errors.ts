/**
 * Çağrılabilir Function hata sınıflandırması (docs/40 §3.10): sunucu işleyicilerinin `fail(code)` kodları
 * HTTPS hata sınıfına BURADA eşlenir. Bağlayıcı (`apps/server/src/functions`) ve sahte sunucu (`testkit`) AYNI
 * fonksiyonu kullanır; istemci de `mapError` ile aynı sınıfları tanır. Sunucu kodu hata iletisinde taşınır
 * (`HttpsError.message`), istemci ilk sözcüğünü "neden" olarak okur.
 */

export type WireErrorClass = "resource-exhausted" | "permission-denied" | "invalid-argument" | "unavailable" | "failed-precondition";

/** Yetki/sahiplik/onay reddi: istemci `denied` (ya da `consent_required`) görür. */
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
 * Mağaza kanıtı/ürün geçersiz: yeniden denemek sonucu değiştirmez -> `invalid`.
 * (`store_unavailable` ayrıdır: geçici, `unavailable`.)
 */
const INVALID_PROOF = new Set(["bad_jws", "bad_chain", "bad_signature", "bundle_mismatch", "bad_payload", "tx_mismatch", "tx_not_found", "unknown_product"]);

export function classifyWireError(code: string): WireErrorClass {
  if (code === "rate_limited") return "resource-exhausted";
  if (PERMISSION.has(code)) return "permission-denied";
  if (code.startsWith("bad_") || code === "invalid" || INVALID_PROOF.has(code)) return "invalid-argument";
  if (code === "store_unavailable" || code === "vpc_unavailable") return "unavailable";
  return "failed-precondition";
}
