import { createProfile, exportFullBackup, exportIsland } from "@minik/core";
import type { SaveRoot, SyncBeginRequest } from "@minik/schema";
import { loadRepoContent } from "@minik/testkit";
import type { Env } from "../handlers/common";
import { ManualClock, memoryDeps } from "../memory";
import { fail, ok, type Caller, type Res } from "../ports";
import type { ServerContent } from "../pure/content";
import { buildCatalog, type AppStoreVerifier, type PlayVerifier, type VerifiedPurchase } from "../pure/purchase";
import type { AccountDoc, ConsentDoc, FriendDoc, PlayerDoc, ProfileCard } from "../types";
import type { ConsentFeature, AgeBand } from "../config";
import { EmulatorVpcProvider } from "../vpc";

/** Test destegi: bellek ici ortam, sahte magaza dogrulayicilari, tohum belgeleri, gercek `.minik` dosyalari. */

export const CV = "1.0.0";
export const PLAYER_A = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
export const PLAYER_B = "6c2d3bae-1a4e-4b8c-8d22-3f9a7e5b2c81";
export const DEVICE_1 = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
export const DEVICE_2 = "1b2c3d4e-5f60-4b7c-9d8e-0f1a2b3c4d5e";

let cachedContent: ServerContent | null = null;
export function repoContent(): ServerContent {
  cachedContent ??= loadRepoContent() as unknown as ServerContent;
  return cachedContent;
}

export class FakeAppStore implements AppStoreVerifier {
  readonly txs = new Map<string, VerifiedPurchase>();
  calls = 0;
  async verifySignedTransaction(jws: string): Promise<Res<VerifiedPurchase>> {
    this.calls++;
    const t = this.txs.get(jws);
    return t ? ok(t) : fail("bad_signature");
  }
}

export class FakePlay implements PlayVerifier {
  readonly txs = new Map<string, VerifiedPurchase>();
  readonly acks: string[] = [];
  failAck = false;
  async verifyProduct(productId: string, token: string): Promise<Res<VerifiedPurchase>> {
    const t = this.txs.get(`${productId}:${token}`);
    return t ? ok(t) : fail("tx_not_found");
  }
  async acknowledge(productId: string, token: string, consumable: boolean): Promise<Res<void>> {
    if (this.failAck) return fail("ack_failed");
    this.acks.push(`${consumable ? "consume" : "ack"}:${productId}:${token}`);
    return ok(undefined);
  }
}

export interface TestEnv {
  env: Env;
  db: ReturnType<typeof memoryDeps>["db"];
  blobs: ReturnType<typeof memoryDeps>["blobs"];
  clock: ManualClock;
  appStore: FakeAppStore;
  play: FakePlay;
  deletedUsers: string[];
  vpc: EmulatorVpcProvider;
}

export const VPC_SECRET = "test-vpc-secret";

export function makeEnv(over: Partial<Pick<Env, "audienceMode">> = {}): TestEnv {
  const clock = new ManualClock(Date.UTC(2026, 9, 1));
  const deps = memoryDeps(clock);
  const content = repoContent();
  const appStore = new FakeAppStore();
  const play = new FakePlay();
  const deletedUsers: string[] = [];
  let vpcN = 0;
  const vpc = new EmulatorVpcProvider({ secret: VPC_SECRET, nowMs: () => clock.nowMs(), newId: () => `s${++vpcN}` });
  const env: Env = {
    deps,
    content,
    contentVersion: CV,
    appVersion: "1.5.0",
    catalog: buildCatalog(content),
    verifiers: { appstore: appStore, play },
    auth: { deleteUser: async (uid) => void deletedUsers.push(uid) },
    vpc,
    audienceMode: over.audienceMode ?? "mixed",
  };
  return { env, db: deps.db, blobs: deps.blobs, clock, appStore, play, deletedUsers, vpc };
}

export const caller = (uid: string, playerId: string | null, extra: Partial<Caller> = {}): Caller => ({ uid, playerId, ageBand: "under_13", moderator: false, appCheck: true, ...extra });

export interface SeedOptions {
  uid: string;
  pid: string;
  ageBand?: AgeBand;
  features?: ConsentFeature[];
  createdDaysAgo?: number;
  adultVerified?: boolean;
  visibility?: PlayerDoc["visibility"];
  country?: string;
}

/** Hesap + oyuncu + profil karti + onay. */
export async function seedPlayer(t: TestEnv, o: SeedOptions): Promise<void> {
  const now = t.clock.nowMs();
  const created = now - (o.createdDaysAgo ?? 30) * 86_400_000;
  const acc = (await t.db.get<AccountDoc>(`accounts/${o.uid}`)) ?? { profiles: [], locale: "tr", policyVersion: "1", createdAt: created, deletion: { state: "none", requestId: null } };
  await t.db.set(`accounts/${o.uid}`, { ...acc, profiles: [...acc.profiles, o.pid] });
  await t.db.set(`players/${o.pid}`, { ownerUid: o.uid, ageBand: o.ageBand ?? "under_13", createdAt: created, trust: "plausible", flags: { adultVerified: o.adultVerified ?? false }, visibility: o.visibility ?? "private", ...(o.country ? { country: o.country } : {}) } satisfies PlayerDoc);
  await t.db.set(`profiles/${o.pid}`, { nick: { adjId: "nick.adj.parlak_01", nounId: "x" }, emblem: [1, 2, 3], snapshotVer: 0, thumbPath: null } satisfies ProfileCard);
  const features: ConsentDoc["features"] = {};
  for (const f of o.features ?? []) features[f] = true;
  await t.db.set(`accounts/${o.uid}/consents/${o.pid}`, { state: (o.features ?? []).length > 0 ? "granted" : "none", features, policyVersion: "1", method: "test", at: now } satisfies ConsentDoc);
}

export async function makeFriends(t: TestEnv, a: string, b: string): Promise<void> {
  const now = t.clock.nowMs();
  await t.db.set(`players/${a}/friends/${b}`, { playerId: b, addedVia: "qr", status: "active", at: now } satisfies FriendDoc);
  await t.db.set(`players/${b}/friends/${a}`, { playerId: a, addedVia: "qr", status: "active", at: now } satisfies FriendDoc);
}

export interface SaveOptions {
  playerId: string;
  deviceId: string;
  seq: number;
  vv?: Record<string, number>;
  createdAt: number;
  mutate?: (r: SaveRoot) => SaveRoot;
}

export function saveRoot(o: SaveOptions): SaveRoot {
  let root = createProfile({ playerId: o.playerId, deviceId: o.deviceId, createdAt: o.createdAt, seed: 5, contentVersion: CV, appBuild: 1, manifestHash: "t" });
  root = { ...root, meta: { ...root.meta, seq: o.seq, writtenAt: o.createdAt + 1000, sync: { ...root.meta.sync, vector: o.vv ?? { [o.deviceId]: o.seq } } } };
  return o.mutate ? o.mutate(root) : root;
}

export function fullSaveBytes(o: SaveOptions, exportedAt: number): Uint8Array {
  return exportFullBackup(saveRoot(o), { exportedAt, appVersion: "1.0.0", platform: "ios" });
}

export function snapshotBytes(root: SaveRoot, exportedAt: number): Uint8Array {
  return exportIsland(root, { exportedAt, appVersion: "1.0.0", platform: "ios", includeDrawings: false });
}

/** Tel sozlesmesine uygun `syncBegin` istegi (docs/40 s3.4); alanlar gecersiz kilinabilir. */
export function beginReq(o: { requestId: string; deviceId: string; seq: number; vv: Record<string, number>; playerId?: string; platform?: "ios" | "android" | "web"; appContentVersion?: string; checksum?: string }): SyncBeginRequest {
  return {
    requestId: o.requestId,
    meta: { playerId: o.playerId ?? PLAYER_A, deviceId: o.deviceId, seq: o.seq, vv: o.vv, checksum: o.checksum ?? "c".repeat(64), size: 1000, saveVersion: 1, contentVersion: CV, as: 1, playTimeSec: 0, objectCount: 0, lastChangeAt: 0 },
    appContentVersion: o.appContentVersion ?? CV,
    ...(o.platform ? { platform: o.platform } : {}),
  };
}

/** Benzersiz `requestId` (idempotency anahtari kalibi `[A-Za-z0-9_-]{8,64}`). */
let ridN = 0;
export const rid = (tag = "req"): string => `${tag}-t${String(++ridN).padStart(6, "0")}`;
