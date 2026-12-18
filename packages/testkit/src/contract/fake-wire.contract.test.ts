import { randomUUID } from "node:crypto";
import { loadRepoContent } from "../content-fixture";
import { FakeServer } from "../fake-server";
import { accountBackendContract } from "./account-backend-contract";
import { audienceKidsContract } from "./audience-contract";
import { planBackendContract } from "./plan-backend-contract";
import { showcaseBackendContract } from "./showcase-backend-contract";
import { purchaseBackendContract } from "./purchase-backend-contract";
import { rightsBackendContract } from "./rights-backend-contract";
import { socialBackendContract } from "./social-backend-contract";
import { WireCallError, type WebhookOptions, type WireGuest, type WireHarness } from "./wire-harness";
import { planIncomingPath, PLAN_UPLOAD_CONTENT_TYPE, SHOWCASE_PHOTO_CONTENT_TYPE, showcaseIncomingPath, type ConsentFeaturesWire } from "@minik/schema";

/** The fake server is the reference implementation: the account/social/purchase contract goes green here first (directly via `FakeServer.call`). */
function fakeHarness(audienceMode?: "kids"): WireHarness {
  const server = new FakeServer({ content: loadRepoContent(), contentVersion: "1.0.0", ...(audienceMode ? { audienceMode } : {}) });
  const guestFor = (uid: string, moderator = false): WireGuest => ({
    uid,
    async call(name, data) {
      const out = await server.call({ uid, playerId: server.world.activeProfile(uid), appCheck: true, ...(moderator ? { moderator: true } : {}) }, name, data);
      if (!out.ok) throw new WireCallError(out.http, out.reason);
      return out.value;
    },
    async uploadPlan(playerId, id, bytes, o = {}) {
      const r = server.world.planUploaded({ uid, playerId: server.world.activeProfile(uid), appCheck: true }, planIncomingPath(playerId, id), bytes, { contentType: o.contentType ?? PLAN_UPLOAD_CONTENT_TYPE, audience: o.audience ?? "friends", ...(o.category ? { category: o.category } : {}) });
      if (!r.ok && r.code === "rules") throw new WireCallError("permission-denied", "storage_rules");
    },
    async uploadShowcasePhoto(playerId, id, bytes, o = {}) {
      const r = server.world.showcasePhotoUploaded({ uid, playerId: server.world.activeProfile(uid), appCheck: true }, showcaseIncomingPath(playerId, id), bytes, { contentType: o.contentType ?? SHOWCASE_PHOTO_CONTENT_TYPE, audience: o.audience ?? "friends" });
      if (!r.ok && r.code === "rules") throw new WireCallError("permission-denied", "storage_rules");
    },
    async downloadPlan(planId) {
      const r = server.world.planDownload({ uid, playerId: server.world.activeProfile(uid), appCheck: true }, planId);
      if (!r.ok) throw new WireCallError("permission-denied", "storage_rules");
      return r.value;
    },
    async downloadShowcasePhoto(entryId) {
      const r = server.world.showcasePhotoDownload({ uid, playerId: server.world.activeProfile(uid), appCheck: true, ...(moderator ? { moderator: true } : {}) }, entryId);
      if (!r.ok) throw new WireCallError("permission-denied", "storage_rules");
      return r.value;
    },
    async grantConsent(playerId: string, features: Partial<ConsentFeaturesWire>, opts: WebhookOptions = {}) {
      const r = server.world.grantConsent(uid, playerId, features, opts);
      if (!r.ok) throw new Error(r.code);
    },
    async refreshClaims() {},
    async friends(playerId) {
      return server.world.friendsOf(playerId);
    },
    async inbox(playerId) {
      return server.world.inboxOf(playerId).map((x) => ({ id: x.id, sticker: x.sticker }));
    },
    async wallet(playerId) {
      return server.world.walletOf(playerId);
    },
  });
  return {
    advanceTime: (ms) => server.world.advance(ms),
    verifyAdult: (playerId) => server.world.markAdultVerified(playerId),
    async guest(): Promise<WireGuest> {
      return guestFor(`uid-${randomUUID()}`);
    },
    async moderator(): Promise<WireGuest> {
      return guestFor(`uid-mod-${randomUUID()}`, true);
    },
  };
}

accountBackendContract("sahte sunucu", fakeHarness);
socialBackendContract("sahte sunucu", fakeHarness);
purchaseBackendContract("sahte sunucu", fakeHarness);
rightsBackendContract("sahte sunucu", fakeHarness);
planBackendContract("sahte sunucu", fakeHarness);
showcaseBackendContract("sahte sunucu", fakeHarness);
audienceKidsContract("sahte sunucu", () => fakeHarness("kids"));
