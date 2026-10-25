import { describe, expect, it } from "vitest";
import { readAudienceMode, readFirebaseConfig } from "./config";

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
});
