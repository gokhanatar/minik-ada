import { describe, expect, it } from "vitest";
import { createParentIdentitySource } from "./parent-identity";

describe("ebeveyn kimliği toplama (parentIdentity bağlaması)", () => {
  it("yerel eklenti varsa ona devredilir", async () => {
    const calls: string[] = [];
    const src = createParentIdentitySource({ emulator: false, deviceId: "d1", plugin: async (p) => (calls.push(p), { provider: p, idToken: "gercek" }) });
    expect(await src("apple")).toEqual({ provider: "apple", idToken: "gercek" });
    expect(calls).toEqual(["apple"]);
  });
  it("eklenti yoksa ve emülatör değilse null: bağlama reddedilir, oyun yerelde sürer (gerçek kimlik bilgisi uydurulmaz)", async () => {
    const src = createParentIdentitySource({ emulator: false, deviceId: "d1" });
    for (const p of ["apple", "google", "email_link"] as const) expect(await src(p)).toBeNull();
  });
  it("yalnız emülatörde: imzasız sahte Google kimliği, cihaz kimliğinden türetilir, kararlıdır; gerçek sağlayıcı yok", async () => {
    const a = createParentIdentitySource({ emulator: true, deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d" });
    const id = (await a("apple"))!;
    expect(id.provider).toBe("google");
    const claims = JSON.parse(id.idToken!) as { sub: string; email: string; email_verified: boolean };
    expect(claims.sub).toMatch(/^emu-[a-z0-9]+$/);
    expect(claims.email).toMatch(/@emulator\.invalid$/);
    expect(await a("google")).toEqual(id);
    const b = createParentIdentitySource({ emulator: true, deviceId: "baska-cihaz" });
    expect((await b("google"))!.idToken).not.toBe(id.idToken);
  });
});
