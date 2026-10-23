import type { Log } from "@minik/core";

/** `FirebaseAccountService.activateProfile` ile aynı yüz (oyun services-firebase'i statik içe aktarmaz). */
export interface ProfileActivator {
  activateProfile(): Promise<{ ok: true; value: "active" | "skipped" } | { ok: false; error: { code: string } }>;
}

/**
 * Açılışta aktif profili sunucuda etkinleştirir (`profileActivate` -> `pid`/`ab` talepleri -> belirteç yenileme).
 * Yalnızca çevrim içi katman kurulduğunda (backend açık) çağrılır. Çevrimdışı öncelikli: hata veya istisna
 * oyunu bozmaz; yalnızca günlüğe yazılır ve `false` döner.
 */
export async function activateProfileSafely(account: ProfileActivator, log: Pick<Log, "event">): Promise<boolean> {
  try {
    const r = await account.activateProfile();
    if (r.ok) {
      log.event("online", "profile_activate", { result: r.value });
      return r.value === "active";
    }
    log.event("online", "profile_activate_fail", { err: r.error.code });
  } catch (e) {
    log.event("online", "profile_activate_fail", { err: String(e) });
  }
  return false;
}
