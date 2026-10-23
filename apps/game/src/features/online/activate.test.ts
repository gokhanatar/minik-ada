import { describe, expect, it } from "vitest";
import { activateProfileSafely, type ProfileActivator } from "./activate";

function logger() {
  const events: Array<{ ev: string; data: unknown }> = [];
  return { events, log: { event: (_sys: string, ev: string, data?: Record<string, string | number | boolean>) => events.push({ ev, data }) } };
}

describe("açılışta profil etkinleştirme", () => {
  it("başarılı: profileActivate sonucu 'active'; günlüğe yazılır", async () => {
    let n = 0;
    const account: ProfileActivator = { activateProfile: async () => (n++, { ok: true, value: "active" }) };
    const l = logger();
    expect(await activateProfileSafely(account, l.log)).toBe(true);
    expect(n).toBe(1);
    expect(l.events).toEqual([{ ev: "profile_activate", data: { result: "active" } }]);
  });

  it("oturum yok: atlanır, hata değil", async () => {
    const l = logger();
    expect(await activateProfileSafely({ activateProfile: async () => ({ ok: true, value: "skipped" }) }, l.log)).toBe(false);
    expect(l.events[0]?.ev).toBe("profile_activate");
  });

  it("sunucu hatası oyunu bozmaz: false döner, günlüğe yazılır", async () => {
    const l = logger();
    const account: ProfileActivator = { activateProfile: async () => ({ ok: false, error: { code: "offline" } }) };
    expect(await activateProfileSafely(account, l.log)).toBe(false);
    expect(l.events).toEqual([{ ev: "profile_activate_fail", data: { err: "offline" } }]);
  });

  it("istisna fırlatılsa bile yakalanır", async () => {
    const l = logger();
    const account: ProfileActivator = {
      activateProfile: () => Promise.reject(new Error("boom")),
    };
    await expect(activateProfileSafely(account, l.log)).resolves.toBe(false);
    expect(l.events[0]?.ev).toBe("profile_activate_fail");
  });
});
