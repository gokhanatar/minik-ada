import { randomUUID } from "node:crypto";
import { FakeServer, loadRepoContent } from "@minik/testkit";
import {
  accountBackendContract,
  audienceKidsContract,
  planBackendContract,
  purchaseBackendContract,
  rightsBackendContract,
  showcaseBackendContract,
  socialBackendContract,
  WireCallError,
  type WebhookOptions,
  type WireGuest,
  type WireHarness,
} from "@minik/testkit/contract";
import { planIncomingPath, planPublishedPath, PLAN_UPLOAD_CONTENT_TYPE, PLAN_UPLOAD_MAX_BYTES, SHOWCASE_PHOTO_CONTENT_TYPE, SHOWCASE_PHOTO_MAX_BYTES, showcaseIncomingPath, showcasePhotoPath, type ConsentFeaturesWire } from "@minik/schema";
import { PortError, type CallableName, type Runtime } from "./ports";
import { createEmulatorRuntime, EMU, grantConsentViaWebhook, setCustomClaims, splitPortError, waitStorageObjectGone } from "./testing/emulator";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Account / social / purchase WIRE contract (testkit/contract) against the Firebase implementation's runtime ports:
 *  (b) always runs with the fake server adapter (`FakeServerRuntime`: `PortError` classes + the document read path),
 *  (c) runs against the emulator only while `MINIK_FIREBASE_EMULATOR=1` (real SDK, App Check, Security Rules).
 * Observation (friend list, inbox, wallet) goes through the `DocPort` path the client uses.
 */

function guestOf(runtime: Runtime, uid: string, grant: (playerId: string, f: Partial<ConsentFeaturesWire>, o?: WebhookOptions) => Promise<void>, retryNoAccount: boolean, emulator = false): WireGuest {
  const call = async (name: CallableName, data: unknown): Promise<unknown> => {
    const deadline = Date.now() + 30_000;
    for (;;) {
      try {
        return await runtime.calls.call(name, data);
      } catch (e) {
        const split = splitPortError(e);
        // The Auth trigger writes the account document asynchronously: on a cold start the first `accountLink` may return `no_account` (a failed result is not cached).
        if (split && retryNoAccount && name === "accountLink" && split.reason === "no_account" && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        if (split) throw new WireCallError(split.http, split.reason);
        throw e;
      }
    }
  };
  /** Blueprint file: Storage write (rules) + trigger. A rule rejection is `storage_rules`; in the emulator, waits for the trigger to finish. */
  const uploadPlan: WireGuest["uploadPlan"] = async (playerId, id, bytes, o = {}) => {
    const path = planIncomingPath(playerId, id);
    try {
      await runtime.files.put(path, bytes, { contentType: o.contentType ?? PLAN_UPLOAD_CONTENT_TYPE, customMetadata: { audience: o.audience ?? "friends", ...(o.category ? { category: o.category } : {}) } });
    } catch (e) {
      const code = e instanceof PortError ? e.code : "";
      if (/unauthorized|unauthenticated|permission-denied/.test(code)) throw new WireCallError("permission-denied", "storage_rules");
      throw e;
    }
    if (!emulator) return;
    await waitStorageObjectGone(path);
    // The document should be visible right after the inbox empties; still, poll briefly (if the planId belongs to someone else it never appears).
    const until = Date.now() + 2_000;
    while (Date.now() < until) {
      const r = (await call("planList", { scope: "mine" })) as { items: Array<{ planId: string }> };
      if (r.items.some((i) => i.planId === id)) return;
      await new Promise((res) => setTimeout(res, 100));
    }
  };
  /** Showcase photo: same pattern (Storage rules + trigger); the result is read via `showcaseList({scope:"mine"})`. */
  const uploadShowcasePhoto: WireGuest["uploadShowcasePhoto"] = async (playerId, id, bytes, o = {}) => {
    const path = showcaseIncomingPath(playerId, id);
    try {
      await runtime.files.put(path, bytes, { contentType: o.contentType ?? SHOWCASE_PHOTO_CONTENT_TYPE, customMetadata: { audience: o.audience ?? "friends" } });
    } catch (e) {
      const code = e instanceof PortError ? e.code : "";
      if (/unauthorized|unauthenticated|permission-denied/.test(code)) throw new WireCallError("permission-denied", "storage_rules");
      throw e;
    }
    if (!emulator) return;
    await waitStorageObjectGone(path);
    const until = Date.now() + 2_000;
    while (Date.now() < until) {
      const r = (await call("showcaseList", { scope: "mine" })) as { items: Array<{ entryId: string }> };
      if (r.items.some((i) => i.entryId === id)) return;
      await new Promise((res) => setTimeout(res, 100));
    }
  };
  const download = (path: string, max: number) => async (): Promise<Uint8Array> => {
    try {
      return await runtime.files.get(path, max);
    } catch (e) {
      const code = e instanceof PortError ? e.code : "";
      if (/unauthorized|unauthenticated|permission-denied|object-not-found|not-found/.test(code)) throw new WireCallError("permission-denied", "storage_rules");
      throw e;
    }
  };
  return {
    uid,
    call,
    uploadPlan,
    uploadShowcasePhoto,
    downloadPlan: (planId) => download(planPublishedPath(planId), PLAN_UPLOAD_MAX_BYTES)(),
    downloadShowcasePhoto: (entryId) => download(showcasePhotoPath(entryId), SHOWCASE_PHOTO_MAX_BYTES)(),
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
    verifyAdult: (playerId) => server.world.markAdultVerified(playerId),
    async guest() {
      const uid = `uid-${randomUUID()}`;
      const runtime = new FakeServerRuntime(server, { uid });
      return guestOf(runtime, uid, async (playerId, features, opts) => {
        const r = server.world.grantConsent(uid, playerId, features, opts ?? {});
        if (!r.ok) throw new Error(r.code);
      }, false);
    },
    async moderator() {
      const uid = `uid-mod-${randomUUID()}`;
      return guestOf(new FakeServerRuntime(server, { uid, moderator: true }), uid, async () => {}, false);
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
      return guestOf(runtime, uid, (playerId, features, opts) => grantConsentViaWebhook({ uid, playerId, features: { ...features }, ...(opts?.sessionId ? { sessionId: opts.sessionId } : {}), ...(opts?.outcome ? { outcome: opts.outcome } : {}) }), true, true);
    },
    async moderator() {
      const runtime = await createEmulatorRuntime();
      runtimes.push(runtime);
      const uid = await runtime.auth.ensureGuest();
      await setCustomClaims(uid, { moderator: true });
      await runtime.auth.refreshToken?.();
      return guestOf(runtime, uid, async () => {}, false, true);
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
planBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);
showcaseBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", fakeAdapterHarness);

audienceKidsContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", () => fakeAdapterHarness("kids"));

accountBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
socialBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
purchaseBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
rightsBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
planBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });
showcaseBackendContract("Firebase uygulaması / emülatör", emulatorHarness, { skip: !EMU });

