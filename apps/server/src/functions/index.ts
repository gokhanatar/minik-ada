/**
 * Cloud Functions adapter (docs/40 s3.10). Business logic lives in `src/handlers/*` and knows nothing about Firebase;
 * this file only maps: identity/App Check -> `Caller`, trigger -> handler, error code -> HttpsError.
 * NOT DEPLOYED (plan s7.10, product owner decision). Build: `pnpm --filter @minik/server build:functions`.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import * as v1 from "firebase-functions/v1";
import { defineSecret, defineString } from "firebase-functions/params";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { HttpsError, onCall, onRequest, type CallableRequest } from "firebase-functions/v2/https";
import { onMessagePublished } from "firebase-functions/v2/pubsub";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onObjectFinalized } from "firebase-functions/v2/storage";
import { GoogleAuth } from "google-auth-library";
import { randomBytes } from "node:crypto";
import { classifyWireError, ConsentRevokeRequest, DeletionCancelRequest, parseAudienceMode, ProfileActivateRequest, type OkResponse } from "@minik/schema";
import { AppleVerifier } from "../adapters/apple";
import { FirestoreDb, StorageBlobs } from "../adapters/firestore-db";
import { emulatorVerifiers, fakeStoreAllowed } from "../adapters/emulator-store";
import { PlayDeveloperApi } from "../adapters/play";
import { FUNCTIONS_REGION } from "../config";
import * as h_account from "../handlers/account";
import * as h_client from "../handlers/client-api";
import type { Env } from "../handlers/common";
import * as h_lifecycle from "../handlers/lifecycle";
import * as h_moderation from "../handlers/moderation";
import * as h_discover from "../handlers/discover";
import * as h_plans from "../handlers/plans";
import * as h_showcase from "../handlers/showcase";
import * as h_purchase from "../handlers/purchase";
import * as h_social from "../handlers/social";
import * as h_sync from "../handlers/sync";
import type { Caller, Logger, Res } from "../ports";
import { isContentPack, packContent, type ContentPack } from "../pure/content";
import { buildCatalog } from "../pure/purchase";
import { EmulatorVpcProvider, ExternalVpcProvider } from "../vpc";

// --- configuration (values are not in code; provided as parameters/secrets at deployment) ---------------
const BUNDLE_ID = defineString("MINIK_BUNDLE_ID");
const PACKAGE_NAME = defineString("MINIK_ANDROID_PACKAGE");
const APPLE_ISSUER = defineString("MINIK_APPLE_ISSUER_ID");
const APPLE_KEY_ID = defineString("MINIK_APPLE_KEY_ID");
const APPLE_ROOT_FP = defineString("MINIK_APPLE_ROOT_SHA256");
const APPLE_ENV = defineString("MINIK_APPLE_ENV", { default: "production" });
const APP_VERSION = defineString("MINIK_SERVER_APP_VERSION", { default: "0.0.0" });
/** Audience mode: "mixed" (default) | "kids" (Kids Category: under-13 rules for everyone). Client counterpart `VITE_AUDIENCE_MODE`. */
const AUDIENCE_MODE = defineString("MINIK_AUDIENCE_MODE", { default: "mixed" });
/** Real VPC provider API URL; empty = not configured (online features do not open for under-13s). */
const VPC_API_URL = defineString("MINIK_VPC_API_URL", { default: "" });
const APPLE_KEY = defineSecret("MINIK_APPLE_PRIVATE_KEY");
const CONSENT_SECRET = defineSecret("MINIK_CONSENT_WEBHOOK_SECRET");
const DELETE_LINK_SECRET = defineSecret("MINIK_DELETE_LINK_SECRET");

const REGION = FUNCTIONS_REGION;
const callableOpts = { region: REGION, enforceAppCheck: true } as const;
const strictOpts = { region: REGION, enforceAppCheck: true, consumeAppCheckToken: true } as const;

initializeApp();

const log: Logger = {
  info: (m, d) => v1.logger.info(m, d),
  warn: (m, d) => v1.logger.warn(m, d),
  error: (m, d) => v1.logger.error(m, d),
};

let cached: Env | null = null;
function env(): Env {
  if (cached) return cached;
  const raw: unknown = JSON.parse(readFileSync(join(__dirname, "..", "content-pack.json"), "utf8"));
  if (!isContentPack(raw)) throw new Error("content-pack.json gecersiz");
  const pack: ContentPack = raw;
  const content = packContent(pack);
  const gauth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/androidpublisher"] });
  cached = {
    deps: {
      db: new FirestoreDb(getFirestore(), () => Date.now()),
      blobs: new StorageBlobs(getStorage().bucket()),
      clock: { nowMs: () => Date.now() },
      ids: { random: (n = 8) => randomBytes(n).toString("hex") },
      log,
    },
    content,
    contentVersion: pack.version,
    appVersion: APP_VERSION.value(),
    catalog: buildCatalog(content),
    // Emulator contract test: scriptable verifiers instead of the real store (only `demo-*` + emulator + flag).
    verifiers: fakeStoreAllowed(process.env) ? emulatorVerifiers() : {
      appstore: new AppleVerifier({
        bundleId: BUNDLE_ID.value(),
        issuerId: APPLE_ISSUER.value(),
        keyId: APPLE_KEY_ID.value(),
        privateKeyPem: APPLE_KEY.value(),
        rootFingerprintSha256: APPLE_ROOT_FP.value(),
        environment: APPLE_ENV.value() === "sandbox" ? "sandbox" : "production",
      }),
      play: new PlayDeveloperApi({
        packageName: PACKAGE_NAME.value(),
        getAccessToken: async () => {
          const t = await gauth.getAccessToken();
          if (!t) throw new Error("no_access_token");
          return t;
        },
      }),
    },
    auth: { deleteUser: (uid) => getAuth().deleteUser(uid) },
    // On the emulator (only `demo-*` + flag) a fake provider; otherwise the real provider skeleton (`vpc_unavailable` until one is chosen).
    vpc: fakeStoreAllowed(process.env)
      ? new EmulatorVpcProvider({ secret: () => CONSENT_SECRET.value(), nowMs: () => Date.now(), newId: () => randomBytes(8).toString("hex") })
      : new ExternalVpcProvider({ webhookSecret: () => CONSENT_SECRET.value(), ...(VPC_API_URL.value() ? { apiBaseUrl: VPC_API_URL.value() } : {}) }),
    audienceMode: parseAudienceMode(AUDIENCE_MODE.value()),
    // The blueprint publishing account age (7 days) is disabled ONLY in emulator runs (so a new test account can publish); in production this line has no effect.
    ...(fakeStoreAllowed(process.env) ? { planMinAgeMs: 0 } : {}),
  };
  return cached;
}

function caller(req: CallableRequest<unknown>): Caller {
  if (!req.auth) throw new HttpsError("unauthenticated", "auth_required");
  const t = req.auth.token as Record<string, unknown>;
  return {
    uid: req.auth.uid,
    playerId: typeof t["pid"] === "string" ? t["pid"] : null,
    ageBand: typeof t["ab"] === "string" ? t["ab"] : null,
    moderator: t["moderator"] === true,
    appCheck: req.app !== undefined,
  };
}

/** The error class is part of the wire contract (`@minik/schema` wire-errors): the fake server and the client use the same classes. */
function unwrap<T>(res: Res<T>): T {
  if (res.ok) return res.value;
  const cls = classifyWireError(res.code);
  if (cls === "resource-exhausted") throw new HttpsError(cls, res.code, { retryAfterMs: res.detail });
  if (cls === "failed-precondition") throw new HttpsError(cls, res.code, res.detail);
  throw new HttpsError(cls, res.code);
}
/** Bodiless success: the callable returns an empty object instead of `undefined` (wire contract `EmptyResponse`). */
function unwrapVoid(res: Res<void>): Record<string, never> {
  unwrap(res);
  return {};
}

const data = <T>(req: CallableRequest<unknown>): T => (req.data ?? {}) as T;

// --- account ---------------------------------------------------------------------------------------
export const accountOnCreate = v1.region(REGION).auth.user().onCreate(async (user) => {
  await h_account.onUserCreate(env(), { uid: user.uid });
});

export const accountLink = onCall(callableOpts, async (req) => unwrap(await h_account.accountLink(env(), caller(req), data(req))));

/** Active profile selection: custom claims are written; the client refreshes its token. Existing claims (moderator) are preserved. */
export const profileActivate = onCall(callableOpts, async (req) => {
  const c = caller(req);
  const parsed = ProfileActivateRequest.safeParse(req.data ?? {});
  if (!parsed.success) throw new HttpsError("invalid-argument", "bad_request");
  const claims = unwrap(await h_account.profileClaims(env(), c, parsed.data.playerId));
  const auth = getAuth();
  const user = await auth.getUser(c.uid);
  await auth.setCustomUserClaims(c.uid, { ...(user.customClaims ?? {}), pid: claims.pid, ab: claims.ab });
  return claims;
});

export const consentRevoke = onCall(callableOpts, async (req) => {
  const c = caller(req);
  if (!c.appCheck) throw new HttpsError("permission-denied", "app_check_required");
  const parsed = ConsentRevokeRequest.safeParse(req.data ?? {});
  if (!parsed.success) throw new HttpsError("invalid-argument", "bad_request");
  unwrap(await h_account.consentRevoke(env(), { uid: c.uid, playerId: parsed.data.playerId }));
  return { ok: true } satisfies OkResponse;
});

/** Consent provider (VPC) webhook: HMAC-signed body (`x-minik-signature`); the provider object does the verification. */
export const consentWebhook = onRequest({ region: REGION, secrets: [CONSENT_SECRET] }, async (req, res) => {
  const sig = String(req.get("x-minik-signature") ?? "");
  const ev = env().vpc.verifyWebhook(req.rawBody, sig);
  if (!ev) {
    res.status(401).send("bad_signature");
    return;
  }
  const r = await h_account.consentGrant(env(), ev);
  res.status(r.ok ? 200 : 400).send(r.ok ? "ok" : r.code);
});

// --- sync and publishing ---------------------------------------------------------------------------------
export const syncBegin = onCall(callableOpts, async (req) => unwrap(await h_sync.syncBegin(env(), caller(req), data(req))));

export const saveUploaded = onObjectFinalized({ region: REGION, memory: "512MiB", timeoutSeconds: 120 }, async (event) => {
  const name = event.data.name;
  if (name.startsWith("saves/") && name.includes("/incoming/")) await h_sync.onSaveUploaded(env(), name);
  else if (name.startsWith("plans-incoming/")) {
    const audience = event.data.metadata?.["audience"] === "public" ? "public" : "friends";
    const category = event.data.metadata?.["category"];
    await h_plans.planPublish(env(), name, audience, typeof category === "string" ? category : undefined);
  } else if (name.startsWith("showcase-incoming/")) {
    // Weekly showcase photo (B5): always human review; the metadata ban and size are checked on the server.
    const audience = event.data.metadata?.["audience"] === "public" ? "public" : "friends";
    await h_showcase.showcasePhotoPublish(env(), name, audience);
  }
});

// --- social -------------------------------------------------------------------------------------------
export const pairingCreate = onCall(callableOpts, async (req) => unwrap(await h_social.pairingCreate(env(), caller(req), data(req))));
export const pairingRedeem = onCall(callableOpts, async (req) => unwrap(await h_social.pairingRedeem(env(), caller(req), data(req))));
export const pairingConfirm = onCall(callableOpts, async (req) => unwrap(await h_social.pairingConfirm(env(), caller(req), data(req))));
export const parentCodeCreate = onCall(callableOpts, async (req) => unwrap(await h_social.parentCodeCreate(env(), caller(req), data(req))));
export const parentCodeRedeem = onCall(callableOpts, async (req) => unwrap(await h_social.parentCodeRedeem(env(), caller(req), data(req))));
export const friendResolve = onCall(callableOpts, async (req) => unwrap(await h_social.friendResolve(env(), caller(req), data(req))));
export const friendRemove = onCall(callableOpts, async (req) => unwrapVoid(await h_social.friendRemove(env(), caller(req), data(req))));
// Parent area (B3): pending requests, friends, blocked users (cards come from the server); unblocking.
export const friendRequestList = onCall(callableOpts, async (req) => unwrap(await h_social.friendRequestList(env(), caller(req), data(req))));
export const friendList = onCall(callableOpts, async (req) => unwrap(await h_social.friendList(env(), caller(req), data(req))));
export const blockList = onCall(callableOpts, async (req) => unwrap(await h_social.blockList(env(), caller(req), data(req))));
export const blockRemove = onCall(callableOpts, async (req) => unwrapVoid(await h_social.blockRemove(env(), caller(req), data(req))));
// `reactions` CANNOT be created DIRECTLY by the client (rules closed): the only path is the `stickerLeave` callable; no trigger.
// Blueprint publishing (docs/30 §3.9): uploads go to Storage (the `saveUploaded` trigger calls `planPublish`); status and withdrawal are callables.
export const planList = onCall(callableOpts, async (req) => unwrap(await h_plans.planList(env(), caller(req), data(req))));
export const planUnpublish = onCall(callableOpts, async (req) => unwrapVoid(await h_plans.planUnpublish(env(), caller(req), data(req))));

// Weekly theme showcase and Discover (B5, ADR 0010): no rankings/scores/votes; the SERVER decides the audience. Photo uploads go to Storage (`saveUploaded`).
export const showcaseSubmit = onCall(callableOpts, async (req) => unwrap(await h_showcase.showcaseSubmit(env(), caller(req), data(req))));
export const showcaseList = onCall(callableOpts, async (req) => unwrap(await h_showcase.showcaseList(env(), caller(req), data(req))));
export const showcaseReact = onCall(callableOpts, async (req) => unwrap(await h_showcase.showcaseReact(env(), caller(req), data(req))));
export const showcaseRemove = onCall(callableOpts, async (req) => unwrapVoid(await h_showcase.showcaseRemove(env(), caller(req), data(req))));
export const discoverList = onCall(callableOpts, async (req) => unwrap(await h_discover.discoverList(env(), caller(req), data(req))));

export const visitCreated = onDocumentCreated({ region: REGION, document: "visits/{id}" }, async (e) => void (await h_social.onVisitCreated(env(), e.params["id"]!)));

// --- moderation ---------------------------------------------------------------------------------------
export const reportCreated = onDocumentCreated({ region: REGION, document: "reports/{id}" }, async (e) => void (await h_moderation.onReportCreated(env(), e.params["id"]!)));
export const moderationBlockUser = onCall(callableOpts, async (req) => unwrap(await h_moderation.moderationBlockUser(env(), caller(req), data(req))));
export const moderationResolveAppeal = onCall(callableOpts, async (req) => unwrap(await h_moderation.moderationResolveAppeal(env(), caller(req), data(req))));
export const moderationDecide = onCall(callableOpts, async (req) => unwrap(await h_moderation.moderationDecide(env(), caller(req), data(req))));
export const moderationCurate = onCall(callableOpts, async (req) => unwrap(await h_discover.moderationCurate(env(), caller(req), data(req))));

// --- purchases ---------------------------------------------------------------------------------------
export const purchaseVerify = onCall({ ...strictOpts, secrets: [APPLE_KEY] }, async (req) => unwrap(await h_purchase.purchaseVerify(env(), caller(req), data(req))));

/** App Store server notifications (v2): refund/revocation. */
export const appleNotification = onRequest({ region: REGION, secrets: [APPLE_KEY] }, async (req, res) => {
  const apple = env().verifiers.appstore as AppleVerifier;
  const n = apple.verifyNotification(String((req.body as { signedPayload?: string } | undefined)?.signedPayload ?? ""));
  if (!n.ok) {
    res.status(400).send(n.code);
    return;
  }
  if ((n.value.type === "REFUND" || n.value.type === "REVOKE") && n.value.transaction) {
    await h_purchase.applyRefund(env(), { store: "appstore", txId: String(n.value.transaction["originalTransactionId"] ?? "") });
  }
  res.status(200).send("ok");
});

/** Google Play real-time developer notifications (Pub/Sub): canceled purchase. */
export const playNotification = onMessagePublished({ region: REGION, topic: "minik-play-rtdn" }, async (event) => {
  const m = event.data.message.json as { voidedPurchaseNotification?: { orderId?: string } } | undefined;
  const orderId = m?.voidedPurchaseNotification?.orderId;
  if (orderId) await h_purchase.applyRefund(env(), { store: "play", txId: orderId });
});

// --- deletion and export -----------------------------------------------------------------------------------
export const deletionRequested = onDocumentCreated({ region: REGION, document: "deletionRequests/{id}" }, async (e) => void (await h_lifecycle.onDeletionRequested(env(), e.params["id"]!)));
export const deletionCancel = onCall(callableOpts, async (req) => {
  const parsed = DeletionCancelRequest.safeParse(req.data ?? {});
  if (!parsed.success) throw new HttpsError("invalid-argument", "bad_request");
  unwrap(await h_lifecycle.deletionCancel(env(), caller(req), parsed.data.requestId));
  return { ok: true } satisfies OkResponse;
});
/** The "delete immediately and permanently" link in the email: HMAC-signed (`uid`, `requestId`, `sig`). */
export const deletionExpediteLink = onRequest({ region: REGION, secrets: [DELETE_LINK_SECRET] }, async (req, res) => {
  const uid = String(req.query["uid"] ?? "");
  const requestId = String(req.query["requestId"] ?? "");
  const sig = Buffer.from(String(req.query["sig"] ?? ""), "hex");
  const mac = createHmac("sha256", DELETE_LINK_SECRET.value()).update(`${uid}.${requestId}`).digest();
  if (sig.length !== mac.length || !timingSafeEqual(sig, mac)) {
    res.status(401).send("bad_signature");
    return;
  }
  const r = await h_lifecycle.deletionExpedite(env(), { uid, requestId });
  res.status(r.ok ? 200 : 400).send(r.ok ? "ok" : r.code);
});
export const exportData = onCall(strictOpts, async (req) => unwrap(await h_lifecycle.exportData(env(), caller(req), data(req))));
export const dataSummary = onCall(callableOpts, async (req) => unwrap(await h_lifecycle.dataSummary(env(), caller(req), data(req))));

// --- scheduled jobs --------------------------------------------------------------------------------------
export const cleanupDaily = onSchedule({ region: REGION, schedule: "every day 03:30", timeZone: "Europe/Istanbul" }, async () => void log.info("cleanup", { ...(await h_lifecycle.runCleanup(env())) }));
export const processDeletionsHourly = onSchedule({ region: REGION, schedule: "every 60 minutes" }, async () => void log.info("deletions", { done: await h_lifecycle.processDeletions(env()) }));

// --- other callables in the client contract (packages/services-firebase CallableName) ----------------
export const consentGet = onCall(callableOpts, async (req) => unwrap(await h_client.consentGet(env(), caller(req), data(req))));
export const consentRequest = onCall(callableOpts, async (req) => unwrap(await h_client.consentRequest(env(), caller(req), data(req))));
export const consentScopes = onCall(callableOpts, async (req) => unwrap(await h_client.consentScopes(env(), caller(req), data(req))));
export const accountDelete = onCall(strictOpts, async (req) => unwrap(await h_client.accountDelete(env(), caller(req), data(req))));
export const syncResolve = onCall(callableOpts, async (req) => unwrap(await h_client.syncResolve(env(), caller(req), data(req))));
export const backupList = onCall(callableOpts, async (req) => unwrap(await h_client.backupList(env(), caller(req))));
export const backupRestore = onCall(strictOpts, async (req) => unwrap(await h_client.backupRestore(env(), caller(req), data(req))));
export const friendBlock = onCall(callableOpts, async (req) => unwrapVoid(await h_client.friendBlock(env(), caller(req), data(req))));
export const visitRecord = onCall(callableOpts, async (req) => unwrap(await h_client.visitRecord(env(), caller(req), data(req))));
export const stickerLeave = onCall(callableOpts, async (req) => unwrap(await h_client.stickerLeave(env(), caller(req), data(req))));
export const stickerDismiss = onCall(callableOpts, async (req) => unwrapVoid(await h_client.stickerDismiss(env(), caller(req), data(req))));
export const visibilitySet = onCall(callableOpts, async (req) => unwrap(await h_client.visibilitySet(env(), caller(req), data(req))));
export const moderationCheck = onCall(callableOpts, async (req) => unwrap(h_client.moderationCheck(env(), caller(req), data(req))));
export const report = onCall(callableOpts, async (req) => unwrap(await h_client.report(env(), caller(req), data(req))));
export const analyticsIngest = onCall(callableOpts, async (req) => unwrap(await h_client.analyticsIngest(env(), caller(req), data(req))));
