import { importIsland, readMinikHeader, sha256, toHex, type ImportContent } from "@minik/core";
import {
  Listeners,
  sErr,
  sOk,
  type BlockedPlayer,
  type Friend,
  type FriendRequest,
  type IslandCard,
  type IslandVisibility,
  type LocalSocialService,
  type OpenedSnapshot,
  type PairingPreview,
  type Page,
  type PlanCategory,
  type PlayerCard,
  type PublishedPlan,
  type PublishedPlanStatus,
  type ShowcaseEntry,
  type ShowcaseScope,
  type ShowcaseSnapshot,
  type Reaction,
  type ServiceResult,
  type SnapshotRef,
  type SocialCapabilities,
  type SocialEvent,
  type SocialService,
  type Unsubscribe,
  type Visit,
} from "@minik/services";
import type { ConsentGate } from "./consent";
import {
  BlockListResponse,
  decodePairingPayload,
  EmptyRequest,
  EmptyResponse,
  FriendListResponse,
  FriendRequestListResponse,
  encodePairingPayload,
  FriendResolveResponse,
  PairingConfirmResponse,
  PairingCreateResponse,
  PairingRedeemResponse,
  PLAN_UPLOAD_CONTENT_TYPE,
  PLAN_UPLOAD_MAX_BYTES,
  planIncomingPath,
  PlanListResponse,
  DiscoverListResponse,
  ShowcaseListResponse,
  ShowcaseSubmitResponse,
  planPublishedPath,
  SHOWCASE_PHOTO_CONTENT_TYPE,
  SHOWCASE_PHOTO_MAX_BYTES,
  showcaseIncomingPath,
  showcasePhotoPath,
  ParentCodeCreateResponse,
  ParentCodeRedeemResponse,
  StickerLeaveResponse,
  type BlockRemoveRequest,
  type FriendBlockRequest,
  type ProfileCardWire,
  type FriendRemoveRequest,
  type FriendResolveRequest,
  type PairingConfirmRequest,
  type DiscoverListRequest,
  type PlanItemWire,
  type PlanListRequest,
  type ShowcaseItemWire,
  type ShowcaseListRequest,
  type ShowcaseReactRequest,
  type ShowcaseRemoveRequest,
  type ShowcaseSubmitRequest,
  type PlanUnpublishRequest,
  type PairingCreateRequest,
  type PairingRedeemRequest,
  type ParentCodeCreateRequest,
  type ParentCodeRedeemRequest,
  type StickerDismissRequest,
  type StickerLeaveRequest,
  type VisitRecordRequest,
} from "@minik/schema";
import { callWire, type WireSchema } from "./call-wire";
import { guarded, isObj, num, str } from "./errors";
import { newRequestId } from "./request-id";
import type { Runtime } from "./ports";
import { paths, SNAPSHOT_MAX_BYTES, STICKER_COUNT } from "./wire";

/**
 * Social (docs/29 §3.5): friendship via QR/code, downloading read-only visit snapshots, preset sticker
 * reactions. Sample islands and imported files are left to the local implementation (`LocalSocialService`).
 * Every downloaded file goes through the SAME validator (`importIsland`) as the player's own files.
 * Friendship, sticker and visibility changes happen only via Functions (server-authoritative).
 */

export interface FirebaseSocialDeps {
  runtime: Runtime;
  consent: ConsentGate;
  local: LocalSocialService;
  playerId: () => string;
  content: ImportContent;
  contentVersion: string;
  /** The visit record is written via a command (services never write state directly, docs/46 §3.8). */
  onVisit?: (visit: Visit) => void;
}

const consentErr = <T>(): ServiceResult<T> => sErr("consent_required");

/** Wire card -> service card (no raw name; `nickText` exists only if the server sent it to an adult viewer). */
const cardOf = (c: ProfileCardWire): PlayerCard => ({ nick: { adjId: c.nick.adjId, nounId: c.nick.nounId }, emblem: [c.emblem[0], c.emblem[1], c.emblem[2]], ...(c.nickText ? { nickText: c.nickText } : {}) });

export class FirebaseSocialService implements SocialService {
  private readonly listeners = new Listeners<SocialEvent>();
  private visitSeq = 0;
  private reqN = 0;
  private offs: Unsubscribe[] = [];

  constructor(private readonly d: FirebaseSocialDeps) {}

  /** Listens for friend/inbox changes (only with consent and while signed in). */
  start(): void {
    if (this.offs.length > 0 || !this.d.consent.allows("friends") || this.d.runtime.auth.uid() === null) return;
    const rt = this.d.runtime;
    const me = this.d.playerId();
    let friendsInit = false;
    let inboxInit = false;
    this.offs.push(
      rt.docs.watchList(paths.friends(me), () => {
        if (friendsInit) this.listeners.emit({ type: "friends_changed" });
        friendsInit = true;
      }),
      rt.docs.watchList(paths.inbox(me), () => {
        if (inboxInit) this.listeners.emit({ type: "sticker_received" });
        inboxInit = true;
      }),
    );
  }
  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
  }

  capabilities(): SocialCapabilities {
    const online = this.d.runtime.auth.uid() !== null;
    return {
      samples: true,
      imports: true,
      friends: online && this.d.consent.allows("friends"),
      visitRemote: online && this.d.consent.allows("friends"),
      stickers: online && this.d.consent.allows("stickers"),
      // Showcase: seeing this week's entries requires friends consent; submitting also requires publish permission (`publishPlans`). Discover: any granted consent.
      challenge: online && this.d.consent.allows("friends"),
      discovery: online && this.d.consent.current().state === "granted",
      publishPlans: online && this.d.consent.allows("publish"),
    };
  }

  listSampleIslands() {
    return this.d.local.listSampleIslands();
  }
  listVisitedImports() {
    return this.d.local.listVisitedImports();
  }

  private friendsOk(): boolean {
    return this.d.consent.allows("friends") && this.d.runtime.auth.uid() !== null;
  }

  private async download(ref: Extract<SnapshotRef, { source: "remote" }>): Promise<ServiceResult<Uint8Array>> {
    return guarded(() => this.d.runtime.files.get(paths.snapshot(ref.ownerId, ref.snapshotVer), SNAPSHOT_MAX_BYTES), 20_000);
  }

  async openSnapshot(ref: SnapshotRef): Promise<ServiceResult<OpenedSnapshot>> {
    if (ref.source !== "remote") return this.d.local.openSnapshot(ref);
    if (!this.friendsOk()) return consentErr();
    const dl = await this.download(ref);
    if (!dl.ok) return dl;
    // The visit payload is only `island_snapshot`: private progress (PRIV) never reaches the visitor.
    const res = importIsland(dl.value, { content: this.d.content, contentVersion: this.d.contentVersion, expectKind: "island_snapshot" });
    if (!res.ok) return sErr("invalid", res.report.reason ?? "rejected");
    return sOk({ ref, snapshot: res.snapshot, report: res.report, snapshotHash: toHex(sha256(dl.value)).slice(0, 16), bytes: dl.value });
  }

  /**
   * Active friends. Server first (`friendList`: with cards; for the parent area); if unreachable, the local document list
   * (without cards). Empty without consent.
   */
  async listFriends(): Promise<ServiceResult<Friend[]>> {
    if (!this.friendsOk()) return sOk([]);
    const wire = await callWire(this.d.runtime, "friendList", {} satisfies EmptyRequest, FriendListResponse);
    if (wire.ok) return sOk(wire.value.items.map((f) => ({ playerId: f.friendId, addedVia: f.addedVia, status: "active" as const, card: f.card ? cardOf(f.card) : null })));
    const r = await guarded(() => this.d.runtime.docs.list(paths.friends(this.d.playerId())));
    if (!r.ok) return r;
    return sOk(
      r.value.flatMap(({ id, data }) => {
        const via = data["addedVia"] === "code" ? "code" : "qr";
        const s = data["status"];
        const status = s === "active" || s === "blocked" || s === "pending_parent" ? s : null;
        return status ? [{ playerId: id, addedVia: via as "qr" | "code", status }] : [];
      }),
    );
  }

  /** Friendship calls sit behind the consent gate; request/response are in the shared wire contract (`@minik/schema`). */
  private callFriends<T>(name: Parameters<Runtime["calls"]["call"]>[0], request: unknown, response: WireSchema<T>): Promise<ServiceResult<T>> {
    if (!this.friendsOk()) return Promise.resolve(consentErr());
    return callWire(this.d.runtime, name, request, response);
  }

  /**
   * Calls that require a `requestId` (docs/40 §3.10): the ID is generated once; on a transient error (offline/timeout) the
   * call is retried once with the SAME ID: if the response was lost, the server returns the first result and no second
   * document/quota is spent.
   */
  private async callIdem<Rq extends { requestId: string }, T>(name: Parameters<Runtime["calls"]["call"]>[0], tag: string, build: (requestId: string) => Rq, response: WireSchema<T>): Promise<ServiceResult<T>> {
    const request = build(newRequestId(tag));
    const first = await this.callFriends(name, request, response);
    if (first.ok || !first.error.retryable || (first.error.code !== "offline" && first.error.code !== "timeout")) return first;
    return this.callFriends(name, request, response);
  }

  async createPairingToken(): Promise<ServiceResult<{ payload: string }>> {
    const r = await this.callIdem("pairingCreate", "pc", (requestId): PairingCreateRequest => ({ requestId }), PairingCreateResponse);
    return r.ok ? sOk({ payload: encodePairingPayload(r.value) }) : r;
  }
  async redeemPairingToken(payload: string): Promise<ServiceResult<PairingPreview>> {
    const p = decodePairingPayload(payload);
    if (!p) return sErr("invalid", "payload");
    const r = await this.callIdem("pairingRedeem", "pr", (requestId): PairingRedeemRequest => ({ requestId, pairingId: p.pid, token: p.tok }), PairingRedeemResponse);
    return r.ok ? sOk({ pairingId: p.pid, mark: r.value.mark, host: { nick: r.value.host.nick, emblem: r.value.host.emblem } }) : r;
  }
  async confirmPairing(pairingId: string, confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>> {
    // Pairing sign: 3 pictogram indices (0..11); on the service surface, decimal number strings ("0".."11").
    const mark = confirmGlyphs.map((g) => (/^\d{1,2}$/.test(g) ? Number(g) : -1));
    if (mark.length !== 3 || mark.some((m) => m < 0 || m > 11)) return sErr("invalid", "glyphs");
    const r = await this.callIdem("pairingConfirm", "cf", (requestId): PairingConfirmRequest => ({ requestId, pairingId, mark: [mark[0]!, mark[1]!, mark[2]!] }), PairingConfirmResponse);
    return r.ok ? sOk({ id: r.value.requestId, fromPlayerId: r.value.fromPlayerId }) : r;
  }
  async createParentCode(): Promise<ServiceResult<{ code: string }>> {
    const r = await this.callIdem("parentCodeCreate", "kc", (requestId): ParentCodeCreateRequest => ({ requestId }), ParentCodeCreateResponse);
    return r.ok ? sOk({ code: r.value.code }) : r;
  }
  async redeemParentCode(code: string): Promise<ServiceResult<FriendRequest>> {
    const r = await this.callIdem("parentCodeRedeem", "kr", (requestId): ParentCodeRedeemRequest => ({ requestId, code }), ParentCodeRedeemResponse);
    // The request goes from the profile that entered the code (this one) to the host.
    return r.ok ? sOk({ id: r.value.requestId, fromPlayerId: this.d.playerId() }) : r;
  }

  /**
   * Pending friend requests (parent area). Server first (`friendRequestList`: the other party's card, side, approval state);
   * if unreachable, a document query (those not yet approved by our side, without cards).
   */
  async listPendingRequests(): Promise<ServiceResult<FriendRequest[]>> {
    if (!this.friendsOk()) return sOk([]);
    const wire = await callWire(this.d.runtime, "friendRequestList", {} satisfies EmptyRequest, FriendRequestListResponse);
    if (wire.ok) {
      const me = this.d.playerId();
      return sOk(
        wire.value.items.map((i) => ({
          id: i.requestId,
          fromPlayerId: i.side === "from" ? me : "",
          other: cardOf(i.other),
          side: i.side,
          mineApproved: i.mineApproved,
          theirApproved: i.theirApproved,
          needsParent: i.needsParent,
          expiresAt: i.expiresAt,
        })),
      );
    }
    const me = this.d.playerId();
    // Pending requests live in `friendRequests/{id}` documents (readable only by the approved profiles of both sides); a two-way query.
    const [from, to] = await Promise.all([
      guarded(() => this.d.runtime.docs.list(paths.friendRequests, { field: "fromPlayerId", value: me })),
      guarded(() => this.d.runtime.docs.list(paths.friendRequests, { field: "toPlayerId", value: me })),
    ]);
    if (!from.ok) return from;
    if (!to.ok) return to;
    const items = [...from.value.map((x) => ({ ...x, side: "from" as const })), ...to.value.map((x) => ({ ...x, side: "to" as const }))].flatMap((x) => {
      const parentOk = isObj(x.data["parentOk"]) ? x.data["parentOk"] : {};
      const fromId = str(x.data["fromPlayerId"]);
      // If my own parent has not approved yet, it is in my pending list.
      return x.data["state"] === "pending_parent" && parentOk[x.side] !== true && fromId ? [{ id: x.id, fromPlayerId: fromId, side: x.side, mineApproved: false }] : [];
    });
    return sOk(items);
  }
  async resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<ServiceResult<void>> {
    const request: FriendResolveRequest = { requestId, approve: decision === "approve" };
    const r = await this.callFriends("friendResolve", request, FriendResolveResponse);
    return r.ok ? sOk(undefined) : r;
  }
  async removeFriend(friendId: string): Promise<ServiceResult<void>> {
    const request: FriendRemoveRequest = { friendId, block: false };
    const r = await this.callFriends("friendRemove", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }
  async blockPlayer(playerId: string): Promise<ServiceResult<void>> {
    const request: FriendBlockRequest = { friendId: playerId };
    const r = await this.callFriends("friendBlock", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async listBlocked(): Promise<ServiceResult<BlockedPlayer[]>> {
    if (this.d.runtime.auth.uid() === null) return sOk([]);
    const r = await callWire(this.d.runtime, "blockList", {} satisfies EmptyRequest, BlockListResponse);
    return r.ok ? sOk(r.value.items.map((b) => ({ playerId: b.playerId, at: b.at, card: b.card ? cardOf(b.card) : null }))) : r;
  }
  async unblockPlayer(playerId: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const request: BlockRemoveRequest = { playerId };
    const r = await callWire(this.d.runtime, "blockRemove", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async getFriendIsland(friendId: string): Promise<ServiceResult<IslandCard>> {
    if (!this.friendsOk()) return consentErr();
    const prof = await guarded(() => this.d.runtime.docs.get(paths.profile(friendId)));
    if (!prof.ok) return prof;
    const ver = prof.value ? num(prof.value["snapshotVer"]) : undefined;
    if (ver === undefined) return sErr("not_found");
    const ref = { source: "remote" as const, ownerId: friendId, snapshotVer: ver };
    const dl = await this.download(ref);
    return dl.ok ? sOk({ ref, header: readMinikHeader(dl.value) }) : dl;
  }

  async recordVisit(target: SnapshotRef): Promise<ServiceResult<Visit>> {
    if (target.source !== "remote") return this.d.local.recordVisit(target);
    const r = await this.callIdem("visitRecord", "vr", (requestId): VisitRecordRequest => ({ requestId, hostId: target.ownerId, snapshotVer: target.snapshotVer }), EmptyResponse);
    if (!r.ok) return r;
    const hash = "";
    const visit: Visit = {
      id: `ov-${String(++this.visitSeq).padStart(6, "0")}`,
      direction: "out",
      otherPlayerId: target.ownerId,
      source: "online",
      islandRef: `${target.ownerId}:${target.snapshotVer}`,
      snapshotHash: hash,
    };
    this.d.onVisit?.(visit);
    return sOk(visit);
  }

  async leaveSticker(input: { target: SnapshotRef; sticker: number; cell?: number; targetUid?: number }): Promise<ServiceResult<Reaction>> {
    if (input.target.source !== "remote") return sErr("unavailable");
    if (!Number.isInteger(input.sticker) || input.sticker < 0 || input.sticker >= STICKER_COUNT) return sErr("invalid", "sticker");
    if (!this.d.consent.allows("stickers")) return consentErr();
    // A sticker is dropped somewhere (docs/29 §3.10 item 2): with no position, ground cell 0.
    const hostId = input.target.ownerId;
    const r = await this.callIdem(
      "stickerLeave",
      "st",
      (requestId): StickerLeaveRequest => ({ requestId, hostId, sticker: input.sticker, cell: input.cell ?? 0, ...(input.targetUid !== undefined ? { targetUid: input.targetUid } : {}) }),
      StickerLeaveResponse,
    );
    return r.ok ? sOk({ id: r.value.id, sticker: input.sticker, seen: false }) : r;
  }

  async listReceivedStickers(sinceCursor?: string): Promise<ServiceResult<Page<Reaction>>> {
    if (!this.d.consent.allows("stickers") || this.d.runtime.auth.uid() === null) return sOk({ items: [], cursor: null });
    const r = await guarded(() => this.d.runtime.docs.list(paths.inbox(this.d.playerId())));
    if (!r.ok) return r;
    const items = r.value
      .filter((x) => x.data["state"] !== "collected" && (sinceCursor === undefined || x.id > sinceCursor))
      .sort((a, b) => (a.id < b.id ? -1 : 1))
      .flatMap((x) => {
        const sticker = num(x.data["sticker"]);
        const from = str(x.data["fromPlayerId"]);
        const at = num(x.data["at"]);
        return sticker === undefined ? [] : [{ id: x.id, sticker, seen: x.data["state"] === "seen", ...(from ? { fromPlayerId: from } : {}), ...(at !== undefined ? { at } : {}) }];
      });
    return sOk({ items, cursor: items.length > 0 ? items[items.length - 1]!.id : (sinceCursor ?? null) });
  }
  async dismissSticker(reactionId: string): Promise<ServiceResult<void>> {
    const request: StickerDismissRequest = { reactionId };
    const r = await this.callFriends("stickerDismiss", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async getVisibility(): Promise<ServiceResult<IslandVisibility>> {
    if (this.d.runtime.auth.uid() === null) return sOk("private");
    const r = await guarded(() => this.d.runtime.docs.get(paths.island(this.d.playerId())));
    if (!r.ok) return r;
    const v = r.value?.["visibility"];
    return sOk(v === "friends" || v === "public" ? v : "private");
  }
  async setVisibility(v: IslandVisibility): Promise<ServiceResult<void>> {
    // Publish consent (docs/33 §3.9): without `publish` consent nothing can go beyond "private".
    if (v !== "private" && !this.d.consent.allows("publish")) return consentErr();
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const r = await guarded(() => this.d.runtime.calls.call("visibilitySet", { playerId: this.d.playerId(), visibility: v }));
    return r.ok ? sOk(undefined) : r;
  }

  /**
   * Blueprint publishing (docs/30 §3.9): the file is written to `plans-incoming/{p}/{planId}.minikplan` with the
   * `application/x-minik-plan` type and audience metadata (Storage rules: owner + `publishPlans` consent + 64 KB; a child
   * cannot request `public`). Validation and the decision happen on the server (trigger); the result is read via
   * `listPublishedPlans`. The thumbnail is NOT sent to the server (SHR-C05).
   */
  async publishPlan(input: { file: Uint8Array; category?: PlanCategory }): Promise<ServiceResult<{ planId: string }>> {
    if (!this.d.consent.allows("publish")) return consentErr();
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    if (input.file.length === 0 || input.file.length > PLAN_UPLOAD_MAX_BYTES) return sErr("invalid", "plan_size");
    const planId = newRequestId("pl").slice(0, 40);
    const r = await guarded(() => this.d.runtime.files.put(planIncomingPath(this.d.playerId(), planId), input.file, { contentType: PLAN_UPLOAD_CONTENT_TYPE, customMetadata: { audience: "friends", ...(input.category ? { category: input.category } : {}) } }), 30_000);
    return r.ok ? sOk({ planId }) : r;
  }

  private planOf(i: PlanItemWire): PublishedPlan {
    return {
      planId: i.planId,
      ownerId: i.ownerId,
      status: i.status,
      audience: i.audience,
      ...(i.name ? { name: i.name } : {}),
      parts: i.parts,
      publishedAt: i.publishedAt,
      ...(i.reason ? { reason: i.reason } : {}),
      ...(i.owner !== undefined ? { owner: i.owner ? cardOf(i.owner) : null } : {}),
      ...(i.category ? { category: i.category } : {}),
      ...(i.curated === true ? { curated: true } : {}),
    };
  }

  async listPublishedPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    if (this.d.runtime.auth.uid() === null) return sOk([]);
    const request: PlanListRequest = { scope: "mine" };
    const r = await callWire(this.d.runtime, "planList", request, PlanListResponse);
    return r.ok ? sOk(r.value.items.map((i) => this.planOf(i))) : r;
  }

  async listFriendPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    if (!this.friendsOk()) return sOk([]);
    const request: PlanListRequest = { scope: "friends" };
    const r = await callWire(this.d.runtime, "planList", request, PlanListResponse);
    return r.ok ? sOk(r.value.items.map((i) => this.planOf(i))) : r;
  }

  async unpublishPlan(planId: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const request: PlanUnpublishRequest = { planId };
    const r = await callWire(this.d.runtime, "planUnpublish", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async fetchPlanFile(planId: string): Promise<ServiceResult<Uint8Array>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    // Read permission lives in the Storage rules (owner, friend, public adult, curated); the file still goes through the import pipeline.
    return guarded(() => this.d.runtime.files.get(planPublishedPath(planId), PLAN_UPLOAD_MAX_BYTES), 20_000);
  }

  // ---- Weekly theme showcase and Discover (B5, ADR 0010) --------------------------------------------------------------------

  private entryOf(i: ShowcaseItemWire): ShowcaseEntry {
    return {
      entryId: i.entryId,
      ownerId: i.ownerId,
      week: i.week,
      kind: i.kind,
      ...(i.planId ? { planId: i.planId } : {}),
      status: i.status,
      audience: i.audience,
      ...(i.parts !== undefined ? { parts: i.parts } : {}),
      publishedAt: i.publishedAt,
      ...(i.reason ? { reason: i.reason } : {}),
      ...(i.owner !== undefined ? { owner: i.owner ? cardOf(i.owner) : null } : {}),
      ...(i.mine ? { mine: true } : {}),
      ...(i.myReaction !== undefined ? { myReaction: i.myReaction } : {}),
      ...(i.received ? { received: [...i.received] } : {}),
    };
  }

  async listShowcase(scope: ShowcaseScope): Promise<ServiceResult<ShowcaseSnapshot>> {
    if (this.d.runtime.auth.uid() === null) return sOk({ week: 0, items: [] });
    // Seeing others' entries requires friends consent; your own entries can be read without consent (the server enforces the same).
    if (scope !== "mine" && !this.friendsOk()) return sOk({ week: 0, items: [] });
    const request: ShowcaseListRequest = { scope };
    const r = await callWire(this.d.runtime, "showcaseList", request, ShowcaseListResponse);
    return r.ok ? sOk({ week: r.value.week, items: r.value.items.map((i) => this.entryOf(i)) }) : r;
  }

  async submitShowcasePlan(planId: string, audience?: "friends" | "public"): Promise<ServiceResult<{ entryId: string; week: number; status: PublishedPlanStatus }>> {
    if (!this.d.consent.allows("publish")) return consentErr();
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const r = await this.callIdem("showcaseSubmit", "ss", (requestId): ShowcaseSubmitRequest => ({ requestId, planId, ...(audience ? { audience } : {}) }), ShowcaseSubmitResponse);
    return r.ok ? sOk({ entryId: r.value.entryId, week: r.value.week, status: r.value.status }) : r;
  }

  /** Photo: `showcase-incoming/{p}/{entryId}.jpg` (Storage rules: owner + publish permission + 192 KB + JPEG); the server validates the metadata/format, the decision is human. */
  async submitShowcasePhoto(input: { file: Uint8Array }): Promise<ServiceResult<{ entryId: string }>> {
    if (!this.d.consent.allows("publish")) return consentErr();
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    if (input.file.length === 0 || input.file.length > SHOWCASE_PHOTO_MAX_BYTES) return sErr("invalid", "photo_size");
    const entryId = newRequestId("ph").slice(0, 40);
    const r = await guarded(() => this.d.runtime.files.put(showcaseIncomingPath(this.d.playerId(), entryId), input.file, { contentType: SHOWCASE_PHOTO_CONTENT_TYPE, customMetadata: { audience: "friends" } }), 30_000);
    return r.ok ? sOk({ entryId }) : r;
  }

  async reactShowcase(entryId: string, sticker: number): Promise<ServiceResult<void>> {
    if (!Number.isInteger(sticker) || sticker < 0 || sticker >= STICKER_COUNT) return sErr("invalid", "sticker");
    const r = await this.callIdem("showcaseReact", "sr", (requestId): ShowcaseReactRequest => ({ requestId, entryId, sticker }), EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async removeShowcase(entryId: string): Promise<ServiceResult<void>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const request: ShowcaseRemoveRequest = { entryId };
    const r = await callWire(this.d.runtime, "showcaseRemove", request, EmptyResponse);
    return r.ok ? sOk(undefined) : r;
  }

  async fetchShowcasePhoto(entryId: string): Promise<ServiceResult<Uint8Array>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    return guarded(() => this.d.runtime.files.get(showcasePhotoPath(entryId), SHOWCASE_PHOTO_MAX_BYTES), 20_000);
  }

  async listDiscover(category?: PlanCategory): Promise<ServiceResult<PublishedPlan[]>> {
    if (this.d.runtime.auth.uid() === null || this.d.consent.current().state !== "granted") return sOk([]);
    const request: DiscoverListRequest = category ? { category } : {};
    const r = await callWire(this.d.runtime, "discoverList", request, DiscoverListResponse);
    return r.ok ? sOk(r.value.items.map((i) => this.planOf(i))) : r;
  }

  onChange(listener: (e: SocialEvent) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
