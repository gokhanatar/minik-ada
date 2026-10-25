import { describe, expect, it } from "vitest";
import { emulatorAppCheckToken, readAudienceMode, readFirebaseConfig } from "./config";

describe("kitle kipi yapılandırması (VITE_AUDIENCE_MODE)", () => {
  it("varsayılan mixed; kids; tanınmayan değer kids (güvenli taraf)", () => {
    expect(readAudienceMode({})).toBe("mixed");
    expect(readAudienceMode({ VITE_AUDIENCE_MODE: "" })).toBe("mixed");
    expect(readAudienceMode({ VITE_AUDIENCE_MODE: "mixed" })).toBe("mixed");
    expect(readAudienceMode({ VITE_AUDIENCE_MODE: "kids" })).toBe("kids");
    expect(readAudienceMode({ VITE_AUDIENCE_MODE: "KIDS " })).toBe("kids");
    expect(readAudienceMode({ VITE_AUDIENCE_MODE: "kid" })).toBe("kids");
  });
  it("Firebase yapılandırması yoksa katman kurulmaz (varsayılan derlemede null)", () => {
    expect(readFirebaseConfig({})).toBeNull();
  });

  it("emülatör: App Check belirteci yerelde üretilir (dış ağ yok); gerçek proje reCAPTCHA anahtarı ister", async () => {
    const base = { VITE_FIREBASE_API_KEY: "k", VITE_FIREBASE_PROJECT_ID: "demo-minik", VITE_FIREBASE_APP_ID: "a" };
    expect(readFirebaseConfig(base)).toBeNull();
    const emu = readFirebaseConfig({ ...base, VITE_FIREBASE_EMULATOR: "1" })!;
    expect(emu.emulator).toEqual({});
    expect(emu.appCheck.provider).toBe("custom");
    if (emu.appCheck.provider !== "custom") throw new Error("custom bekleniyordu");
    const t = await emu.appCheck.getToken();
    const [h, p, sig] = t.token.split(".");
    expect(JSON.parse(atob(h!.replace(/-/g, "+").replace(/_/g, "/")))).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(atob(p!.replace(/-/g, "+").replace(/_/g, "/")))).toMatchObject({ iss: "https://firebaseappcheck.googleapis.com/demo-minik", aud: ["projects/demo-minik"] });
    expect(sig).toBe("sig");
    expect(emulatorAppCheckToken("demo-minik", 1_000_000).expireTimeMillis).toBe(4_600_000);
    expect(readFirebaseConfig({ ...base, VITE_APPCHECK_SITE_KEY: "site" })!.appCheck).toEqual({ provider: "recaptcha_enterprise", siteKey: "site" });
  });
});
