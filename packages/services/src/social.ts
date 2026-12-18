import { importIsland, readMinikHeader, sha256, toHex, type ImportContent, type ImportReport, type IslandSnapshot, type MinikHeader } from "@minik/core";
import { Listeners, now, sErr, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Social contract (docs/29 §3.5). 1.0 `LocalSocialService`: only bundled sample islands and imported `.minik`
 * files can be visited; friendship/stickers/visibility are `unavailable`.
 * Every visited file goes through the same validator (`importIsland`) as the player's own files.
 */

export type SnapshotRef = { source: "sample"; id: string } | { source: "imported"; localId: string } | { source: "remote"; ownerId: string; snapshotVer: number };

export interface SocialCapabilities {
  samples: boolean;
  imports: boolean;
  friends: boolean;
  visitRemote: boolean;
  stickers: boolean;
  challenge: boolean;
  discovery: boolean;
  /** Publishing Blueprints to friends (docs/30 §3.9, B4): online + publish consent (`publishPlans`). */
  publishPlans: boolean;
}

export interface IslandCard {
  ref: SnapshotRef;
  header: MinikHeader | null;
}

export interface OpenedSnapshot {
  ref: SnapshotRef;
  snapshot: IslandSnapshot;
  report: ImportReport;
  /** Immutable reference for quests/saves (docs/47 Visit.snapshotHash). */
  snapshotHash: string;
  /** Raw `.minik` bytes to hand to visit mode (filled by online implementations). */
  bytes?: Uint8Array;
}

/** The other profile's card (docs/29 §3.8): emblem + nickname IDs; no raw name. `nickText` only for an adult viewer (ADR 0010). */
export interface PlayerCard {
  nick: { adjId: string; nounId: string };
  emblem: readonly [number, number, number];
  nickText?: string;
}

export interface Friend {
  playerId: string;
  addedVia: "qr" | "code";
  status: "pending_parent" | "active" | "blocked";
  /** Card from the server (filled by online implementations; for the parent area). */
  card?: PlayerCard | null;
}

export interface FriendRequest {
  id: string;
  fromPlayerId: string;
  /** Parent area fields (filled by online implementations). */
  other?: PlayerCard;
  side?: "from" | "to";
  /** Whether this side's parental consent was given / whether the other side approved. */
  mineApproved?: boolean;
  theirApproved?: boolean;
  /** This side needs verifiable parental consent (under 13; 13-17 below the country threshold). */
  needsParent?: boolean;
  expiresAt?: number;
}

export interface BlockedPlayer {
  playerId: string;
  at: number;
  card: PlayerCard | null;
}

/** Preview shown when a QR is scanned (docs/29 §3.8 steps 2-3): the host's emblem + nickname and the pairing sign. */
export interface PairingPreview {
  pairingId: string;
  /** 3 pictogram indices (0..11); the local code only returns `unavailable`. */
  mark?: readonly [number, number, number];
  host?: { nick: { adjId: string; nounId: string }; emblem: readonly [number, number, number] };
}

export interface Reaction {
  id: string;
  sticker: number;
  seen: boolean;
  /** Sender profile (for report / block; filled by online implementations). */
  fromPlayerId?: string;
  /** The moment it was left (ms; server time). Guestbook date. */
  at?: number;
}

/** Server status of a published Blueprint (docs/33 §3.4): pending / published / rejected / hidden (after a report). */
export type PublishedPlanStatus = "pending" | "approved" | "rejected" | "hidden";
/** Rejection reason CATEGORY (pictured; no free-text explanation): name / Blueprint format / limit / consent / human review. */
export type PlanRejectKind = "name" | "plan" | "limit" | "consent" | "review";

/** Discover category (closed set, pictured browsing; no free text/search): same as `PLAN_CATEGORIES`. */
export type PlanCategory = "home" | "nature" | "lights" | "decor" | "paths";
export const PLAN_CATEGORY_LIST: readonly PlanCategory[] = ["home", "nature", "lights", "decor", "paths"];

export interface PublishedPlan {
  planId: string;
  ownerId: string;
  status: PublishedPlanStatus;
  audience: "friends" | "public";
  /** Free-text Blueprint name: delivered only to the owner and adult viewers; never to viewers under 13. */
  name?: string;
  parts: number;
  publishedAt: number;
  reason?: PlanRejectKind;
  /** Friends scope only: the owner's card. */
  owner?: PlayerCard | null;
  /** Browsing category (closed set). */
  category?: PlanCategory;
  /** In the moderator-curated selection (Discover). There are NO score/ranking/vote fields (ADR 0010). */
  curated?: boolean;
}

/** Weekly theme showcase entry (ADR 0010): NO score, ranking or vote count; the only reaction is a preset sticker. */
export interface ShowcaseEntry {
  entryId: string;
  ownerId: string;
  /** Continuous week index (server time); the theme is resolved on the client. */
  week: number;
  kind: "plan" | "photo";
  planId?: string;
  /** Every status for the owner; only `approved` for others. `hidden` = hidden after a report ("under review" for the owner). */
  status: PublishedPlanStatus;
  audience: "friends" | "public";
  parts?: number;
  publishedAt: number;
  reason?: PlanRejectKind;
  /** Someone else's entry: the owner's card; null for curated/stranger entries. */
  owner?: PlayerCard | null;
  mine?: boolean;
  /** The preset sticker I left (0..7). */
  myReaction?: number;
  /** Owner only: the sticker TYPES received (no counts or senders). */
  received?: number[];
}
export type ShowcaseScope = "week" | "archive" | "mine";
export interface ShowcaseSnapshot {
  week: number;
  items: ShowcaseEntry[];
}

export interface Visit {
  id: string;
  direction: "out" | "in";
  otherPlayerId: string | null;
  source: "builtin" | "file" | "online";
  islandRef: string;
  snapshotHash: string;
}

export interface Page<T> {
  items: T[];
  cursor: string | null;
}

export type IslandVisibility = "private" | "friends" | "public";
export type SocialEvent = { type: "friends_changed" } | { type: "sticker_received" };

export interface SocialService {
  capabilities(): SocialCapabilities;
  listSampleIslands(): Promise<ServiceResult<IslandCard[]>>;
  listVisitedImports(): Promise<ServiceResult<IslandCard[]>>;
  openSnapshot(ref: SnapshotRef): Promise<ServiceResult<OpenedSnapshot>>;
  listFriends(): Promise<ServiceResult<Friend[]>>;
  createPairingToken(): Promise<ServiceResult<{ payload: string }>>;
  redeemPairingToken(payload: string): Promise<ServiceResult<PairingPreview>>;
  /** `confirmGlyphs`: indices of the 3 pictograms on the other screen, as decimal number strings ("0".."11"; wire contract `mark`). */
  confirmPairing(pairingId: string, confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>>;
  createParentCode(): Promise<ServiceResult<{ code: string }>>;
  redeemParentCode(code: string): Promise<ServiceResult<FriendRequest>>;
  listPendingRequests(): Promise<ServiceResult<FriendRequest[]>>;
  resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<ServiceResult<void>>;
  removeFriend(friendId: string): Promise<ServiceResult<void>>;
  blockPlayer(playerId: string): Promise<ServiceResult<void>>;
  /** Blocked profiles (parent area). Only `unblockPlayer` removes a block. */
  listBlocked(): Promise<ServiceResult<BlockedPlayer[]>>;
  unblockPlayer(playerId: string): Promise<ServiceResult<void>>;
  getFriendIsland(friendId: string): Promise<ServiceResult<IslandCard>>;
  recordVisit(target: SnapshotRef): Promise<ServiceResult<Visit>>;
  /** `cell`/`targetUid`: where the sticker is left (docs/29 §3.10 item 2); ground cell 0 if not given. */
  leaveSticker(input: { target: SnapshotRef; sticker: number; cell?: number; targetUid?: number }): Promise<ServiceResult<Reaction>>;
  listReceivedStickers(sinceCursor?: string): Promise<ServiceResult<Page<Reaction>>>;
  dismissSticker(reactionId: string): Promise<ServiceResult<void>>;
  getVisibility(): Promise<ServiceResult<IslandVisibility>>;
  setVisibility(v: IslandVisibility): Promise<ServiceResult<void>>;
  /**
   * Blueprint publishing (docs/30 §3.9): `file` = the Blueprint file (`MNKP` envelope; the caller prepares the name according
   * to the age band). The upload goes to Storage; the server validates. The response is `planId`; the status is read via
   * `listPublishedPlans` (pending / published / rejected).
   */
  publishPlan(input: { file: Uint8Array; category?: PlanCategory }): Promise<ServiceResult<{ planId: string }>>;
  /** Your own publications (any status). */
  listPublishedPlans(): Promise<ServiceResult<PublishedPlan[]>>;
  /** ONLY the approved Blueprints of active friends. */
  listFriendPlans(): Promise<ServiceResult<PublishedPlan[]>>;
  /** Unpublish: the copy on the server is deleted (copies on friends' shelves remain). */
  unpublishPlan(planId: string): Promise<ServiceResult<void>>;
  /** Downloads the file (`MNKP` envelope) of a published Blueprint (add to shelf); read permission lives in the server/Storage rules. The caller runs the file through the import pipeline. */
  fetchPlanFile(planId: string): Promise<ServiceResult<Uint8Array>>;

  // ---- Weekly theme showcase and Discover (B5, ADR 0010) ----
  /** Showcase: `week` the visible entries of this week, `archive` approved entries of past weeks (read-only), `mine` your own entries. */
  listShowcase(scope: ShowcaseScope): Promise<ServiceResult<ShowcaseSnapshot>>;
  /** Submit your own PUBLISHED Blueprint to this week's showcase (friends audience; `public` only for a verified adult, with human review). */
  submitShowcasePlan(planId: string, audience?: "friends" | "public"): Promise<ServiceResult<{ entryId: string; week: number; status: PublishedPlanStatus }>>;
  /** In-game photo (JPEG, ≤ 192 KB, no metadata): always human-reviewed; status via `listShowcase("mine")`. */
  submitShowcasePhoto(input: { file: Uint8Array }): Promise<ServiceResult<{ entryId: string }>>;
  /** Preset sticker (0..7); one per entry, on someone else's entry from this week. */
  reactShowcase(entryId: string, sticker: number): Promise<ServiceResult<void>>;
  /** Withdraw your own entry immediately. */
  removeShowcase(entryId: string): Promise<ServiceResult<void>>;
  /** Bytes (JPEG) of an approved showcase photo. */
  fetchShowcasePhoto(entryId: string): Promise<ServiceResult<Uint8Array>>;
  /** Discover: browse by closed category (no search); the server decides the audience. */
  listDiscover(category?: PlanCategory): Promise<ServiceResult<PublishedPlan[]>>;
  onChange(listener: (e: SocialEvent) => void): Unsubscribe;
}

export interface LocalSocialDeps {
  content: ImportContent;
  contentVersion: string;
  /** `.minik` bytes of the bundled sample islands (from the content pack, docs/29 §3.2). */
  samples: readonly { id: string; bytes: Uint8Array }[];
  /** The visit record is written via a command (services never write state directly, docs/46 §3.8). */
  onVisit?: (visit: Visit) => void;
  nameFilter?: (text: string) => boolean;
}

/** "Visited islands" shelf: at most 12, the oldest drops; a cache, not save data (docs/29 §3.4). */
export const VISITED_SHELF_MAX = 12;

export class LocalSocialService implements SocialService {
  private readonly listeners = new Listeners<SocialEvent>();
  private readonly shelf: { localId: string; bytes: Uint8Array }[] = [];
  private visitSeq = 0;
  private importSeq = 0;

  constructor(private readonly deps: LocalSocialDeps) {}

  capabilities(): SocialCapabilities {
    return { samples: true, imports: true, friends: false, visitRemote: false, stickers: false, challenge: false, discovery: false, publishPlans: false };
  }

  /** Puts an imported file on the shelf (validation happens in `openSnapshot`). If the shelf is full, the oldest drops. */
  addImported(bytes: Uint8Array): string {
    const localId = `imp-${++this.importSeq}`;
    this.shelf.push({ localId, bytes });
    while (this.shelf.length > VISITED_SHELF_MAX) this.shelf.shift();
    return localId;
  }

  listSampleIslands(): Promise<ServiceResult<IslandCard[]>> {
    return now(sOk(this.deps.samples.map((s) => ({ ref: { source: "sample" as const, id: s.id }, header: readMinikHeader(s.bytes) }))));
  }

  listVisitedImports(): Promise<ServiceResult<IslandCard[]>> {
    return now(sOk(this.shelf.map((s) => ({ ref: { source: "imported" as const, localId: s.localId }, header: readMinikHeader(s.bytes) }))));
  }

  private bytesOf(ref: SnapshotRef): Uint8Array | null {
    if (ref.source === "sample") return this.deps.samples.find((s) => s.id === ref.id)?.bytes ?? null;
    if (ref.source === "imported") return this.shelf.find((s) => s.localId === ref.localId)?.bytes ?? null;
    return null;
  }

  openSnapshot(ref: SnapshotRef): Promise<ServiceResult<OpenedSnapshot>> {
    if (ref.source === "remote") return now(UNAVAILABLE);
    const bytes = this.bytesOf(ref);
    if (!bytes) return now(sErr("not_found"));
    const res = importIsland(bytes, { content: this.deps.content, contentVersion: this.deps.contentVersion, ...(this.deps.nameFilter ? { nameFilter: this.deps.nameFilter } : {}) });
    if (!res.ok) return now(sErr("invalid", res.report.reason ?? "rejected"));
    return now(sOk({ ref, snapshot: res.snapshot, report: res.report, snapshotHash: toHex(sha256(bytes)).slice(0, 16) }));
  }

  listFriends(): Promise<ServiceResult<Friend[]>> {
    return now(sOk([]));
  }
  createPairingToken(): Promise<ServiceResult<{ payload: string }>> {
    return now(UNAVAILABLE);
  }
  redeemPairingToken(_payload: string): Promise<ServiceResult<{ pairingId: string }>> {
    return now(UNAVAILABLE);
  }
  confirmPairing(_pairingId: string, _confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>> {
    return now(UNAVAILABLE);
  }
  createParentCode(): Promise<ServiceResult<{ code: string }>> {
    return now(UNAVAILABLE);
  }
  redeemParentCode(_code: string): Promise<ServiceResult<FriendRequest>> {
    return now(UNAVAILABLE);
  }
  listPendingRequests(): Promise<ServiceResult<FriendRequest[]>> {
    return now(sOk([]));
  }
  resolveRequest(_requestId: string, _decision: "approve" | "decline"): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  removeFriend(_friendId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  blockPlayer(_playerId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  listBlocked(): Promise<ServiceResult<BlockedPlayer[]>> {
    return now(sOk([]));
  }
  unblockPlayer(_playerId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  getFriendIsland(_friendId: string): Promise<ServiceResult<IslandCard>> {
    return now(UNAVAILABLE);
  }

  recordVisit(target: SnapshotRef): Promise<ServiceResult<Visit>> {
    if (target.source === "remote") return now(UNAVAILABLE);
    const bytes = this.bytesOf(target);
    if (!bytes) return now(sErr("not_found"));
    const visit: Visit = {
      id: `v-${String(++this.visitSeq).padStart(6, "0")}`,
      direction: "out",
      otherPlayerId: null,
      source: target.source === "sample" ? "builtin" : "file",
      islandRef: target.source === "sample" ? target.id : target.localId,
      snapshotHash: toHex(sha256(bytes)).slice(0, 16),
    };
    this.deps.onVisit?.(visit);
    return now(sOk(visit));
  }

  leaveSticker(_input: { target: SnapshotRef; sticker: number }): Promise<ServiceResult<Reaction>> {
    return now(UNAVAILABLE);
  }
  listReceivedStickers(_sinceCursor?: string): Promise<ServiceResult<Page<Reaction>>> {
    return now(sOk({ items: [], cursor: null }));
  }
  dismissSticker(_reactionId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  getVisibility(): Promise<ServiceResult<IslandVisibility>> {
    return now(sOk("private" as const));
  }
  setVisibility(_v: IslandVisibility): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  publishPlan(_input: { file: Uint8Array; category?: PlanCategory }): Promise<ServiceResult<{ planId: string }>> {
    return now(UNAVAILABLE);
  }
  listPublishedPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  listFriendPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  unpublishPlan(_planId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  fetchPlanFile(_planId: string): Promise<ServiceResult<Uint8Array>> {
    return now(UNAVAILABLE);
  }
  listShowcase(_scope: ShowcaseScope): Promise<ServiceResult<ShowcaseSnapshot>> {
    return now(sOk({ week: 0, items: [] }));
  }
  submitShowcasePlan(_planId: string, _audience?: "friends" | "public"): Promise<ServiceResult<{ entryId: string; week: number; status: PublishedPlanStatus }>> {
    return now(UNAVAILABLE);
  }
  submitShowcasePhoto(_input: { file: Uint8Array }): Promise<ServiceResult<{ entryId: string }>> {
    return now(UNAVAILABLE);
  }
  reactShowcase(_entryId: string, _sticker: number): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  removeShowcase(_entryId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  fetchShowcasePhoto(_entryId: string): Promise<ServiceResult<Uint8Array>> {
    return now(UNAVAILABLE);
  }
  listDiscover(_category?: PlanCategory): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  onChange(listener: (e: SocialEvent) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
