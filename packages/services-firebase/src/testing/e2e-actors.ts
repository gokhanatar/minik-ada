/**
 * e2e ONLY (online layer, B3): "other side" players on the emulator. The game in the browser is a parent's child profile;
 * friendship, stickers and island publishing need a second account. This small local HTTP server (127.0.0.1) sets up those
 * accounts in the emulator and the game's test file (Playwright, Node) talks to it via `fetch`. It NEVER CONNECTS TO THE REAL
 * PROJECT: the project is `demo-minik`, emulator only (`MINIK_FIREBASE_EMULATOR=1`), the App Check token is unsigned. Not production code.
 *
 *   POST /actor            {ageBand?, nickText?, country?, consent?}  -> {id, playerId, uid}
 *   POST /actor/:id/call   {name, data}                               -> {ok:true,value} | {ok:false,http,reason}
 *   POST /actor/:id/island {}                                         -> {snapshotVer}   (approved island snapshot open to friends)
 *   POST /moderator        {}                                         -> {id, uid}       (session with the moderator claim: only `moderationDecide`; B4 Blueprint approval)
 *   POST /actor/:id/consent {publish?}                                -> {}              (enables the publish scope: `publishPlans`; B5 showcase/Discover)
 *   POST /actor/:id/plan   {audience?, category?}                     -> {planId}        (uploads an unnamed Blueprint file to the Storage inbox; waits until the trigger finishes)
 *   POST /actor/:id/photo  {audience?, kind?}                         -> {entryId}       (uploads a showcase photo; kind="exif" with metadata)
 *   POST /seed/curated     {kidSafe, category}                        -> {planId}        (studio: public, approved, curated Blueprint; emulator admin write only)
 *   GET  /health
 */
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createProfile, exportIsland } from "@minik/core";
import { jpegFixture, jpegWithExif, planFileBytes } from "@minik/testkit";
import { planIncomingPath, PLAN_UPLOAD_CONTENT_TYPE, SHOWCASE_PHOTO_CONTENT_TYPE, showcaseIncomingPath } from "@minik/schema";
import { createEmulatorRuntime, EMU, EMU_HOST, EMU_PROJECT, grantConsentViaWebhook, setCustomClaims, splitPortError, waitStorageObjectGone } from "./emulator";
import type { CallableName, Runtime } from "../ports";

if (!EMU) {
  console.error("e2e-actors: MINIK_FIREBASE_EMULATOR=1 gerekir (yalnızca emülatör).");
  process.exit(2);
}

const PORT = Number(process.env["MINIK_E2E_ACTOR_PORT"] ?? 5297);
const NICK = { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" } as const;
const REQUEST_ID_CALLS = new Set<string>(["pairingCreate", "pairingRedeem", "pairingConfirm", "parentCodeCreate", "parentCodeRedeem", "visitRecord", "stickerLeave", "report", "exportData", "accountDelete", "showcaseSubmit", "showcaseReact"]);

interface Actor {
  runtime: Awaited<ReturnType<typeof createEmulatorRuntime>>;
  uid: string;
  playerId: string;
}
const actors = new Map<string, Actor>();

async function linkWhenReady(rt: Runtime, uid: string, playerId: string, profile: Record<string, unknown>): Promise<void> {
  const deadline = Date.now() + 30_000;
  for (let attempt = 1; ; attempt++) {
    try {
      await rt.calls.call("accountLink", { requestId: `e2e-link-${uid}-${attempt}`, playerId, deviceId: randomUUID(), profile });
      return;
    } catch (e) {
      const split = splitPortError(e);
      if (split?.reason !== "no_account" || Date.now() > deadline) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

async function createActor(o: { ageBand?: string; nickText?: string; country?: string; consent?: boolean }): Promise<{ id: string; playerId: string; uid: string }> {
  const runtime = await createEmulatorRuntime();
  const uid = await runtime.auth.ensureGuest();
  const playerId = randomUUID();
  await linkWhenReady(runtime, uid, playerId, { ageBand: o.ageBand ?? "under_13", nick: NICK, emblem: [4, 5, 6], ...(o.country ? { country: o.country } : {}), ...(o.nickText ? { nickText: o.nickText } : {}) });
  if (o.consent !== false) await grantConsentViaWebhook({ uid, playerId, features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: false } });
  await runtime.calls.call("profileActivate", { playerId });
  await runtime.auth.refreshToken?.();
  const id = randomUUID().slice(0, 8);
  actors.set(id, { runtime, uid, playerId });
  return { id, playerId, uid };
}

/** Moderator session: a guest without a profile + the `moderator` custom claim (Auth emulator). `profileActivate` is not called (it would overwrite the claim). */
async function createModerator(): Promise<{ id: string; uid: string }> {
  const runtime = await createEmulatorRuntime();
  const uid = await runtime.auth.ensureGuest();
  await setCustomClaims(uid, { moderator: true });
  await runtime.auth.refreshToken?.();
  const id = randomUUID().slice(0, 8);
  actors.set(id, { runtime, uid, playerId: "" });
  return { id, uid };
}

// ---- admin writes (Firestore/Storage emulator REST, "Bearer owner" bypasses the rules; emulator only) ---------------------

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };
function fv(v: Json): Json {
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fv) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fv(x)])) } };
}
async function adminSet(path: string, data: { [k: string]: Json }): Promise<void> {
  const url = `http://${EMU_HOST}:8080/v1/projects/${EMU_PROJECT}/databases/(default)/documents/${path}`;
  const res = await fetch(url, { method: "PATCH", headers: { authorization: "Bearer owner", "content-type": "application/json" }, body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, fv(v)])) }) });
  if (!res.ok) throw new Error(`admin set ${path}: ${res.status} ${await res.text()}`);
}
async function adminPut(path: string, bytes: Uint8Array): Promise<void> {
  const url = `http://${EMU_HOST}:9199/upload/storage/v1/b/${EMU_PROJECT}.appspot.com/o?uploadType=media&name=${encodeURIComponent(path)}`;
  const res = await fetch(url, { method: "POST", headers: { authorization: "Bearer owner", "content-type": "application/octet-stream" }, body: bytes as BodyInit });
  if (!res.ok) throw new Error(`admin put ${path}: ${res.status} ${await res.text()}`);
}

/** Writes to the upload inbox (Storage rules apply: the actor's own session) and waits for the trigger to empty the inbox. */
async function uploadAndWait(a: Actor, path: string, bytes: Uint8Array, contentType: string, audience: string, category?: string): Promise<void> {
  await a.runtime.files.put(path, bytes, { contentType, customMetadata: { audience, ...(category ? { category } : {}) } });
  await waitStorageObjectGone(path);
}

let seedN = 0;
/** Studio content: a public + approved + curated Blueprint (in the real flow, a moderator via `moderationCurate`; the emulator has no adult verification). */
async function seedCurated(kidSafe: boolean, category: string): Promise<{ planId: string }> {
  const planId = `studio${Date.now().toString(36)}${++seedN}`.slice(0, 40).padEnd(8, "0");
  await adminPut(`plans/${planId}/plan.minikplan`, planFileBytes(null));
  await adminSet(`publishedBlueprints/${planId}`, { ownerId: "studio-adult", planId, name: {}, nameStatus: "approved", storagePath: `plans/${planId}/plan.minikplan`, hash: "studio", budget: { parts: 4, flat: 4 }, status: "approved", audience: "public", publishedAt: Date.now(), category, curated: true, kidSafe });
  return { planId };
}

let islandBytes: Uint8Array | null = null;
async function publishIsland(a: Actor): Promise<{ snapshotVer: number }> {
  if (!islandBytes) {
    const root = createProfile({ playerId: a.playerId, deviceId: randomUUID(), createdAt: 1_790_000_000_000, seed: 3, contentVersion: "1.0.0", appBuild: 1, manifestHash: "e2e" });
    islandBytes = exportIsland(root, { exportedAt: 1_790_000_001_000, appVersion: "1.0.0", platform: "web", includeDrawings: false });
  }
  const ver = 1;
  await adminPut(`snapshots/${a.playerId}/${ver}.minik`, islandBytes);
  const now = Date.now();
  await adminSet(`islands/${a.playerId}`, { snapshotVer: ver, storagePath: `snapshots/${a.playerId}/${ver}.minik`, visibility: "friends", status: "approved", contentVersion: "1.0.0", publishedAt: now });
  await adminSet(`profiles/${a.playerId}`, { nick: { adjId: NICK.adjId, nounId: NICK.nounId }, emblem: [4, 5, 6], snapshotVer: ver, thumbPath: null });
  return { snapshotVer: ver };
}

// ---- HTTP -----------------------------------------------------------------------------------------------------

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}
const send = (res: ServerResponse, code: number, data: unknown): void => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(data));
};

createServer((req, res) => {
  void (async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
      if (req.method === "POST" && url.pathname === "/actor") {
        const b = await body(req);
        return send(res, 200, await createActor({ ...(typeof b["ageBand"] === "string" ? { ageBand: b["ageBand"] } : {}), ...(typeof b["nickText"] === "string" ? { nickText: b["nickText"] } : {}), ...(typeof b["country"] === "string" ? { country: b["country"] } : {}), ...(b["consent"] === false ? { consent: false } : {}) }));
      }
      if (req.method === "POST" && url.pathname === "/moderator") return send(res, 200, await createModerator());
      if (req.method === "POST" && url.pathname === "/seed/curated") {
        const b = await body(req);
        return send(res, 200, await seedCurated(b["kidSafe"] === true, typeof b["category"] === "string" ? b["category"] : "decor"));
      }
      const m = /^\/actor\/([a-z0-9-]+)\/(call|island|consent|plan|photo)$/.exec(url.pathname);
      const actor = m ? actors.get(m[1]!) : undefined;
      if (req.method === "POST" && m && actor) {
        if (m[2] === "island") return send(res, 200, await publishIsland(actor));
        const b = await body(req);
        if (m[2] === "consent") {
          await grantConsentViaWebhook({ uid: actor.uid, playerId: actor.playerId, features: { cloudSave: true, friendsVisit: true, receiveStickers: true, publishPlans: b["publish"] !== false } });
          return send(res, 200, {});
        }
        if (m[2] === "plan") {
          const planId = `plan${randomUUID().replace(/-/g, "").slice(0, 16)}`;
          await uploadAndWait(actor, planIncomingPath(actor.playerId, planId), planFileBytes(null), PLAN_UPLOAD_CONTENT_TYPE, b["audience"] === "public" ? "public" : "friends", typeof b["category"] === "string" ? b["category"] : undefined);
          return send(res, 200, { planId });
        }
        if (m[2] === "photo") {
          const entryId = `photo${randomUUID().replace(/-/g, "").slice(0, 16)}`;
          await uploadAndWait(actor, showcaseIncomingPath(actor.playerId, entryId), b["kind"] === "exif" ? jpegWithExif() : jpegFixture(), SHOWCASE_PHOTO_CONTENT_TYPE, b["audience"] === "public" ? "public" : "friends");
          return send(res, 200, { entryId });
        }
        const name = String(b["name"]) as CallableName;
        let data = b["data"] ?? {};
        if (REQUEST_ID_CALLS.has(name) && typeof data === "object" && data !== null && !("requestId" in data)) data = { requestId: `e2e-${randomUUID().replace(/-/g, "").slice(0, 16)}`, ...data };
        try {
          return send(res, 200, { ok: true, value: await actor.runtime.calls.call(name, data) });
        } catch (e) {
          const split = splitPortError(e);
          return send(res, 200, { ok: false, http: split?.http ?? "internal", reason: split?.reason ?? String(e) });
        }
      }
      send(res, 404, { error: "not_found" });
    } catch (e) {
      send(res, 500, { error: String(e) });
    }
  })();
}).listen(PORT, "127.0.0.1", () => console.log(`e2e-actors: http://127.0.0.1:${PORT}`));
