import { randomUUID } from "node:crypto";
import { FakeServer, loadRepoContent } from "@minik/testkit";
import {
  accountBackendContract,
  audienceKidsContract,
  purchaseBackendContract,
  rightsBackendContract,
  socialBackendContract,
  WireCallError,
  type WebhookOptions,
  type WireGuest,
  type WireHarness,
} from "@minik/testkit/contract";
import type { ConsentFeaturesWire } from "@minik/schema";
import type { CallableName, Runtime } from "./ports";
import { createEmulatorRuntime, EMU, grantConsentViaWebhook, splitPortError } from "./testing/emulator";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Hesap / sosyal / satın alma TEL sözleşmesi (testkit/contract) Firebase uygulamasının çalışma zamanı portlarına karşı:
 *  (b) sahte sunucu bağdaştırıcısıyla her zaman koşar (`FakeServerRuntime`: `PortError` sınıfları + belge okuma yolu),
 *  (c) emülatörle yalnızca `MINIK_FIREBASE_EMULATOR=1` iken koşar (gerçek SDK, App Check, Güvenlik Kuralları).
 * Gözlem (arkadaş listesi, gelen kutusu, cüzdan) istemcinin kullandığı `DocPort` yoluyla yapılır.
 */

function guestOf(runtime: Runtime, uid: string, grant: (playerId: string, f: Partial<ConsentFeaturesWire>, o?: WebhookOptions) => Promise<void>, retryNoAccount: boolean): WireGuest {
  const call = async (name: CallableName, data: unknown): Promise<unknown> => {
    const deadline = Date.now() + 30_000;
    for (;;) {
      try {
        return await runtime.calls.call(name, data);
      } catch (e) {
        const split = splitPortError(e);
        // Hesap belgesini Auth tetikleyicisi eşzamansız yazar: soğuk başlangıçta ilk `accountLink` `no_account` dönebilir (başarısız sonuç önbelleğe alınmaz).
        if (split && retryNoAccount && name === "accountLink" && split.reason === "no_account" && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        if (split) throw new WireCallError(split.http, split.reason);
        throw e;
      }
    }
  };
  return {
    uid,
    call,
    grantConsent: grant,
    refreshClaims: async () => void (await runtime.auth.refreshToken?.()),
    friends: async (playerId) => (await runtime.docs.list(`players/${playerId}/friends`)).map((d) => ({ id: d.id, status: String(d.data["status"]) })).sort((a, b) => (a.id < b.id ? -1 : 1)),
    inbox: async (playerId) => (await runtime.docs.list(`players/${playerId}/inbox`)).map((d) => ({ id: d.id, sticker: Number(d.data["sticker"]) })),
    wallet: async (playerId) => {
      const d = await runtime.docs.get(`players/${playerId}/private/wallet`);
      return { pearls: Number(d?.["pearls"] ?? 0), entitlements: Array.isArray(d?.["entitlements"]) ? d["entitlements"].filter((x): x is string => typeof x === "string").sort() : [] };
    },
  };
}

function fakeAdapterHarness(audienceMode?: "kids"): WireHarness {
  const server = new FakeServer({ content: loadRepoContent(), contentVersion: "1.0.0", ...(audienceMode ? { audienceMode } : {}) });
  return {
    advanceTime: (ms) => server.world.advance(ms),
    async guest() {
      const uid = `uid-${randomUUID()}`;
      const runtime = new FakeServerRuntime(server, { uid });
      return guestOf(runtime, uid, async (playerId, features, opts) => {
        const r = server.world.grantConsent(uid, playerId, features, opts ?? {});
        if (!r.ok) throw new Error(r.code);
      }, false);
    },
  };
}

function emulatorHarness(): WireHarness {
  const runtimes: Array<{ dispose(): Promise<void> }> = [];
  return {
    async guest() {
      const runtime = await createEmulatorRuntime();
      runtimes.push(runtime);
      const uid = await runtime.auth.ensureGuest();
      return guestOf(runtime, uid, (playerId, features, opts) => grantConsentViaWebhook({ uid, playerId, features: { ...features }, ...(opts?.sessionId ? { sessionId: opts.sessionId } : {}), ...(opts?.outcome ? { outcome: opts.outcome } : {}) }), true);
    },
    async dispose() {
      await Promise.all(runtimes.map((r) => r.dispose()));
    },
  };
}

accountBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);
socialBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);
purchaseBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);
rightsBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);

audienceKidsContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", () => fakeAdapterHarness("kids"));

accountBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
socialBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
purchaseBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
rightsBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });

