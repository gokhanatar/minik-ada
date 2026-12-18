import type { Log } from "@minik/core";

/** Same surface as `FirebaseAccountService.activateProfile` (the game does not statically import services-firebase). */
export interface ProfileActivator {
  activateProfile(): Promise<{ ok: true; value: "active" | "skipped" } | { ok: false; error: { code: string } }>;
}

/**
 * Activates the active profile on the server at startup (`profileActivate` -> `pid`/`ab` claims -> token refresh).
 * Called only when the online layer is set up (backend on). Offline-first: an error or exception
 * never breaks the game; it is only logged and `false` is returned.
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
