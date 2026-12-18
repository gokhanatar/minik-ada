import { randomUUID } from "node:crypto";
import { ConsentRequestResponse, ProfileActivateResponse } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { expectFail, linkRequest, onboard, type WireHarness } from "./wire-harness";

/**
 * Contract for audience mode `kids` (ADR 0010 item 6; Kids Category listing): while the server has `audienceMode = "kids"`,
 * everyone is subject to the under-13 rules; the declared band is ignored. The `make` server must be set up in `kids` mode
 * (fake server `audienceMode`, Firebase `MINIK_AUDIENCE_MODE`). The emulator runs with the default `mixed`; there `kids`
 * is tested by the `apps/server` handler tests.
 */
export function audienceKidsContract(name: string, make: () => Promise<WireHarness> | WireHarness, opts: { skip?: boolean } = {}): void {
  describe.skipIf(opts.skip === true)(`Kitle kipi kids arka uç sözleşmesi: ${name}`, () => {
    it("AUD-W01: yetişkin beyanı yok sayılır: aktif profil talebi under_13; onay ebeveyn izni ister (granted değil)", async () => {
      const a = await onboard(await make(), { consent: null, profile: { ageBand: "adult" } });
      const claims = ProfileActivateResponse.parse(await a.call("profileActivate", { playerId: a.playerId }));
      expect(claims).toEqual({ pid: a.playerId, ab: "under_13" });
      const r = ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true, friendsVisit: true } }));
      expect(r.state).toBe("pending_verification");
      expect(r.session?.id).toEqual(expect.any(String));
      await expectFail(a.call("pairingCreate", {}), "permission-denied", "consent_required");
    });

    it("AUD-W02: 13_15 / 16_17 beyanı da under_13 olur (ülke eşiği devre dışı: ülke US olsa bile ebeveyn izni)", async () => {
      for (const ageBand of ["13_15", "16_17"]) {
        const a = await onboard(await make(), { consent: null, profile: { ageBand, country: "US" } });
        expect(ProfileActivateResponse.parse(await a.call("profileActivate", { playerId: a.playerId })).ab).toBe("under_13");
        expect(ConsentRequestResponse.parse(await a.call("consentRequest", { playerId: a.playerId, features: { cloudSave: true } })).state).toBe("pending_verification");
      }
    });

    it("AUD-W03: serbest metin takma ad kids kipinde hiçbir bantta kabul edilmez", async () => {
      const g = await (await make()).guest();
      const profile = { ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] as [number, number, number], nickText: "Deniz" };
      await expectFail(g.call("accountLink", linkRequest(randomUUID(), { profile })), "failed-precondition", "nick_text_not_allowed");
    });
  });
}
