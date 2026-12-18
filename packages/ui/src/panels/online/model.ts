/**
 * Online panels contract (docs/40 §3.5, docs/29 §3.3/§3.8). The UI knows no services, Firebase or
 * network: the game feature (`apps/game/src/features/online`) computes the view and handles the actions
 * (parent gate included) through `args.source`. The panels open only when the flag is ON and a source is
 * given; in the 1.0 release they cannot be opened from anywhere (K0).
 */

export type AccountStateView = "local_only" | "guest" | "linked" | "deletion_pending";
/** Age band (the ONLY age data stored on the device; no date of birth/age number). */
export type AgeBandView = "under_13" | "13_15" | "16_17" | "adult";
/** Who gives consent: `parent` = verifiable parental consent (VPC); `self` = the person's own consent (one screen). */
export type ConsentModeView = "parent" | "self";
export type ConsentStateView = "none" | "pending" | "granted" | "revoked";
export type SyncStateView = "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error";

export interface AccountView {
  account: AccountStateView;
  consent: ConsentStateView;
  sync: SyncStateView;
  /** Whether the service is usable (e.g. false if App Check fails). */
  available: boolean;
  /** Age band on the device; `under_13` if the age screen was not done (or in `kids` mode). Otherwise null. */
  ageBand: AgeBandView | null;
  /** `kids` mode (Kids Category): no age screen, under-13 rules for everyone. */
  kidsMode: boolean;
  /** Who gives consent, based on the band and the country threshold. */
  consentMode: ConsentModeView;
}

export type OnlineResult = { ok: true } | { ok: false; code: string };

export interface AccountActions {
  /** Consent request after the parent gate (cloud backup). */
  requestConsent(): Promise<OnlineResult>;
  /** Consent and consent-scopes panel in the parent area (behind the gate). */
  openConsent(): Promise<OnlineResult>;
  /** Change the age band: behind the parent gate; locked if a server profile exists (`band_locked`). */
  changeAge(): Promise<OnlineResult>;
  /** Account linking after the parent gate. */
  link(provider: "apple" | "google" | "email_link"): Promise<OnlineResult>;
  syncNow(): Promise<OnlineResult>;
  signOut(): Promise<OnlineResult>;
}

export interface OnlineSourceBase<V> {
  view(): V;
  subscribe(fn: () => void): () => void;
}

export interface AccountSource extends AccountActions, OnlineSourceBase<AccountView> {}

/** Conflict card (docs/40 §3.5): only objective indicators; no recommended card and no preselection. */
export interface ConflictCardView {
  device: "this" | "other";
  as: number;
  playTimeSec: number;
  objectCount: number;
  lastChangeAt: number;
  /** Whether this card is newer than the other (sun mark). */
  newer: boolean;
}

export interface ConflictView {
  local: ConflictCardView;
  remote: ConflictCardView;
}

export interface ConflictSource extends OnlineSourceBase<ConflictView | null> {
  /** Tour the remote or local candidate in read-only visit mode. */
  preview(which: "local" | "remote"): Promise<OnlineResult>;
  choose(which: "local" | "remote"): Promise<OnlineResult>;
  /** "Sonra karar ver" ("Decide later"): play continues locally, sync stops. */
  defer(): void;
}

export interface FriendRow {
  playerId: string;
  /** Nickname / emblem resolution is in the app; the UI only draws the chosen pictogram sequence. */
  glyphs: readonly string[];
  status: "pending_parent" | "active" | "blocked";
}

export interface RequestRow {
  id: string;
  fromPlayerId: string;
}

export interface FriendsView {
  friends: readonly FriendRow[];
  /** Requests awaiting the other parent's approval (indicator only: accept/decline is in the Parent area). */
  pending: readonly RequestRow[];
  /** The shown QR (module matrix) and pairing payload; null if none. */
  qr: { size: number; modules: readonly boolean[]; payload: string } | null;
  /** Parent code (if any). */
  parentCode: string | null;
  canScan: boolean;
}

export interface FriendsSource extends OnlineSourceBase<FriendsView> {
  showQr(): Promise<OnlineResult>;
  showParentCode(): Promise<OnlineResult>;
  /** The QR is used via camera or a pasted code. */
  redeem(payload: string): Promise<OnlineResult>;
  scan(): Promise<OnlineResult>;
  redeemParentCode(code: string): Promise<OnlineResult>;
}

export interface VisitRow {
  /** Visitable island: a friend's read-only snapshot. */
  ownerId: string;
  as: number;
  objectCount: number;
  glyphs: readonly string[];
}

export interface VisitsView {
  islands: readonly VisitRow[];
  /** Preset stickers that can be left while visiting (0..n-1); if empty, stickers are off. */
  stickers: number;
  /** Number of received reactions not yet seen. */
  received: number;
  /** Incoming stickers (report / remove). */
  inbox: readonly InboxRow[];
  /** My friends' published blueprints (B5: add to shelf). */
  plans: readonly FriendPlanView[];
}

export interface VisitsSource extends OnlineSourceBase<VisitsView> {
  visit(ownerId: string): Promise<OnlineResult>;
  leaveSticker(ownerId: string, sticker: number): Promise<OnlineResult>;
  /** Report an incoming sticker: opens the report panel (no parent gate needed). */
  reportSticker(reactionId: string): void;
  /** Remove an incoming sticker. */
  dismissSticker(reactionId: string): Promise<OnlineResult>;
  /** Add my friend's blueprint to the local shelf (with the source emblem; parent gate: blueprint import). */
  shelvePlan(planId: string): Promise<OnlineResult>;
  /** Report my friend's blueprint (report panel; no parent gate needed). */
  reportPlan(planId: string): void;
}

export function isSource<V>(x: unknown): x is OnlineSourceBase<V> {
  const s = x as OnlineSourceBase<V> | null;
  return typeof s === "object" && s !== null && typeof s.view === "function" && typeof s.subscribe === "function";
}

/** 0..1 for the playtime bar (capped at 20 hours at most; text-free indicator). */
export function playBar(sec: number): number {
  return Math.max(0, Math.min(1, sec / (20 * 3600)));
}

/** Object count -> island silhouette size (small / medium / large). */
export function sizeClass(objects: number): "s" | "m" | "l" {
  return objects < 150 ? "s" : objects < 500 ? "m" : "l";
}

// ---- Neutral age screen (ADR 0010 item 3) --------------------------------------------------------------------

/**
 * Age screen: appears only when an online feature is opened for the FIRST time. No nudging: there is no default age and no hint.
 * The chosen age number is only converted to a band; the age is not stored on the device.
 */
export interface AgeGateView {
  /** Wheel range (ascending, fixed order). */
  min: number;
  max: number;
  /** true if a band already exists and is being changed. */
  changing: boolean;
}

export interface AgeGateSource extends OnlineSourceBase<AgeGateView> {
  confirm(age: number): Promise<OnlineResult>;
  /** Cancel: the online feature does not open. */
  cancel(): void;
}

// ---- Parental consent and consent scopes (docs/29 §3.6, docs/33 §4) -----------------------------------------------

export interface ConsentScopeFlags {
  cloudSave: boolean;
  friends: boolean;
  stickers: boolean;
  publish: boolean;
}

export type ConsentScopeName = keyof ConsentScopeFlags;

export interface ConsentView {
  mode: ConsentModeView;
  state: ConsentStateView;
  /** Currently enabled scopes (the server record if consent was given). */
  scopes: ConsentScopeFlags;
  /** Scopes that can be offered in this build (based on the flags). */
  offered: ConsentScopeFlags;
  /** Expiry time (ms) while verification is pending; null otherwise. */
  pendingUntil: number | null;
  band: AgeBandView | null;
}

export interface ConsentSource extends OnlineSourceBase<ConsentView> {
  /** Request consent. In `ebeveyn` (parent) mode the parent's email is passed to the provider (not stored); in `kendi` (self) mode, a one-screen consent. */
  request(scopes: ConsentScopeFlags, parentContact?: string): Promise<OnlineResult>;
  /** Toggle the scopes of the given consent. */
  setScopes(scopes: ConsentScopeFlags): Promise<OnlineResult>;
  /** Ask the provider about the pending verification / refresh the status. */
  refresh(): Promise<OnlineResult>;
  /** Withdraw consent (at any time). */
  revoke(): Promise<OnlineResult>;
}

// ---- Parent area (B3): friendships, backups, data rights, report/block -----------------------------------

/** Online entries in the parent area. All open from behind the parent gate; they are not in the child HUD. */
export type ParentEntryId = "consent" | "friends" | "backups" | "data";

/** Profile card (docs/29 §3.7): emblem (3 dots) + nickname IDs from a closed set. There is no raw name. */
export interface CardView {
  adjId: string;
  nounId: string;
  emblem: readonly [number, number, number];
  /** A free nickname that arrives only for an adult viewer; the server does not send it to an under-13 viewer. */
  nickText?: string;
}

export interface ParentRequestRow {
  id: string;
  card: CardView;
  via: "qr" | "code";
  /** Whether this side's parent approved / whether the other side approved. */
  mineApproved: boolean;
  theirApproved: boolean;
  /** This side needs verifiable parental consent (under 13; 13-17 below the country threshold). */
  needsParent: boolean;
}

export interface ParentPlayerRow {
  playerId: string;
  card: CardView | null;
}

export interface ParentFriendsView {
  /** Whether the friends scope is on (while off, there is no list; it is turned on from the consent panel). */
  enabled: boolean;
  loaded: boolean;
  pending: readonly ParentRequestRow[];
  friends: readonly ParentPlayerRow[];
  blocked: readonly ParentPlayerRow[];
}

/** After the parent gate: accept/decline each friendship one by one; remove/block an existing friend; unblock (docs/29 §3.8). */
export interface ParentFriendsSource extends OnlineSourceBase<ParentFriendsView> {
  refresh(): Promise<OnlineResult>;
  resolve(requestId: string, decision: "approve" | "decline"): Promise<OnlineResult>;
  remove(playerId: string): Promise<OnlineResult>;
  block(playerId: string): Promise<OnlineResult>;
  unblock(playerId: string): Promise<OnlineResult>;
}

/** Cloud backup row (docs/40 §3.3 `CloudBackup`): the same objective indicators as the Conflict screen. */
export interface BackupRow {
  id: string;
  /** `history`: an earlier version; `conflict`: the branch not chosen (30 days). */
  kind: "history" | "conflict";
  device: "this" | "other";
  as: number;
  playTimeSec: number;
  objectCount: number;
  /** Last change (ms). */
  at: number;
}

export interface BackupsView {
  /** Whether the cloud backup scope is on. */
  enabled: boolean;
  loaded: boolean;
  items: readonly BackupRow[];
}

export interface BackupsSource extends OnlineSourceBase<BackupsView> {
  refresh(): Promise<OnlineResult>;
  /** Fresh parent gate; the current island is first backed up on this device, then the chosen backup becomes the new head. */
  restore(id: string): Promise<OnlineResult>;
}

export type ConsentStateName = ConsentStateView;

export interface DataRightsView {
  loaded: boolean;
  /** Error code if the summary could not be fetched from the server (offline, etc.). */
  error: string | null;
  /** Whether online consent is currently on (stopping only makes sense while it is on). */
  consent: ConsentStateView;
  ageBand: AgeBandView | null;
  counts: { friends: number; pendingRequests: number; blocked: number; visitsMade: number; stickersReceived: number; reportsFiled: number; plansPublished: number; backups: number } | null;
  hasCloudSave: boolean;
  /** Pending account deletion: `executeAfter` (ms) is the day permanent deletion starts (no countdown is shown, K15). */
  deletion: { state: "none" | "requested"; executeAfter: number | null };
  /** 4-digit number shown on screen for the deletion confirmation (null if not yet shown). */
  confirmCode: string | null;
}

export interface DataRightsSource extends OnlineSourceBase<DataRightsView> {
  refresh(): Promise<OnlineResult>;
  /** Downloads the data package from the server and shares/saves it. */
  exportData(): Promise<OnlineResult>;
  /** Withdraw consent + stop cloud sync; local play continues. */
  stopOnline(): Promise<OnlineResult>;
  /** Shows the deletion confirmation number. */
  beginDelete(): void;
  cancelBeginDelete(): void;
  /** Fresh parent gate + the correct number: deletes the account (30-day undo window). */
  deleteAccount(typed: string): Promise<OnlineResult>;
  /** Undo the pending deletion within the window. */
  cancelDeletion(): Promise<OnlineResult>;
}

/** Report / block (docs/33 §3.5): a child needs no parent gate; preset categories, no note field under 13. */
export type ReportCategoryName = "offensive" | "bothering";
export const REPORT_CATEGORIES_UI: readonly ReportCategoryName[] = ["offensive", "bothering"];

export interface ReportView {
  target: "island" | "sticker" | "plan" | "showcase";
  /** An optional 200-character note is asked only on an adult profile. */
  allowNote: boolean;
  /** Whether the report was already sent (thanks + "büyüğüne de söyle" ("tell a grown-up too") is shown). */
  sent: boolean;
  blocked: boolean;
}

export interface ReportSource extends OnlineSourceBase<ReportView> {
  report(category: ReportCategoryName, note?: string): Promise<OnlineResult>;
  block(): Promise<OnlineResult>;
}

/** Incoming sticker row (in the Visit panel): report or remove. */
export interface InboxRow {
  id: string;
  sticker: number;
  fromPlayerId: string | null;
}

// ---- Blueprint publishing (B4, docs/30 §3.9, docs/32, docs/33 §3.4) ------------------------------------------------------------

/**
 * Status on the server (pictured): pending / published / rejected / under review. `reviewing` = a blueprint hidden after a complaint (`hidden`): the owner sees
 * "under review", NOT "pending" (a moderator is looking; it is not an upload wait). It is never visible to others.
 */
export type PublishStatusView = "pending" | "approved" | "rejected" | "reviewing";
/** Rejection reason category (pictured; no free explanation): name / blueprint format / limit / consent / human review. */
export type PublishReasonView = "name" | "plan" | "limit" | "consent" | "review";

/** A publishing candidate on the local blueprint shelf. The thumbnail is made LOCALLY and is not sent to the server (SHR-C05). */
export interface PublishCandidate {
  id: number;
  /** Local blueprint name (free text; only adults can publish it); null if none (emblem only). */
  name: string | null;
  parts: number;
  /** Local thumbnail ref (`-<yaratımId>`); null for a blueprint without a creation (imported). */
  thumbRef: string | null;
  /** Contains unsupported parts: cannot be published. */
  draft: boolean;
}

export interface PublishedRow {
  planId: string;
  status: PublishStatusView;
  name: string | null;
  parts: number;
  reason: PublishReasonView | null;
  thumbRef: string | null;
  /** PERSISTENT data URL of the local thumbnail (~96 px; cross-session cache; kept even if the creation is deleted); null if none. */
  thumbData: string | null;
  /** The server has not seen it yet (upload in progress); shown as pending. */
  uploading: boolean;
  /** Browse category (closed set). */
  category: PlanCategoryView | null;
}

/** Discover categories (closed set; no free text/tags/search). The icon comes from the catalog category. */
export type PlanCategoryView = "home" | "nature" | "lights" | "decor" | "paths";
export const PLAN_CATEGORY_VIEWS: readonly PlanCategoryView[] = ["home", "nature", "lights", "decor", "paths"];
export const PLAN_CATEGORY_ICON: Readonly<Record<PlanCategoryView, string>> = {
  home: "icon.cat.furniture",
  nature: "icon.cat.plants",
  lights: "icon.cat.lights",
  decor: "icon.cat.decor",
  paths: "icon.cat.paths_fences",
};

export interface PublishView {
  /** Whether the publish consent (scope) is on and online. If off, only a hint + a pointer to the parent area appear. */
  enabled: boolean;
  loaded: boolean;
  /** Name rule: `closed` = under 13 and 13-17 (emblem only, closed set); `free` = adult free name (server filter + human review). */
  nameMode: "closed" | "free";
  /** Publishing needs the parent gate (under 13). */
  needsGate: boolean;
  candidates: readonly PublishCandidate[];
  published: readonly PublishedRow[];
}

export interface PublishSource extends OnlineSourceBase<PublishView> {
  refresh(): Promise<OnlineResult>;
  /**
   * Publish the selected blueprint. `withName` is meaningful only when `nameMode === "free"`. Under 13, the parent gate, `moderationCheck`
   * (free name) and upload are done in the source; the decision is on the server (status `view().published`).
   */
  publish(planId: number, opts: { withName: boolean; category?: PlanCategoryView }): Promise<OnlineResult>;
  /** Unpublish (instantly). */
  unpublish(planId: string): Promise<OnlineResult>;
  /** While consent is off: open the consent panel behind the parent gate. */
  openConsent(): Promise<OnlineResult>;
}

// ---- Guestbook (B4, docs/29 §3.10) ----------------------------------------------------------------------------

/** Sender in the guestbook: emblem + closed-set nickname (free name for an adult viewer). If the friendship ended, there is no card. */
export interface GuestbookRow {
  id: string;
  sticker: number;
  /** Sender profile (report). */
  fromPlayerId: string | null;
  card: CardView | null;
  /** When it was left (ms); null if unknown. */
  at: number | null;
}

export interface GuestbookView {
  /** Whether receiving stickers is allowed (if off, the guestbook is empty and a hint appears). */
  enabled: boolean;
  loaded: boolean;
  items: readonly GuestbookRow[];
}

export interface GuestbookSource extends OnlineSourceBase<GuestbookView> {
  refresh(): Promise<OnlineResult>;
  /** Remove from the guestbook (a child needs no parent gate; cleaning your own guestbook is protection). */
  remove(id: string): Promise<OnlineResult>;
  /** Report: opens the report panel (no parent gate needed; docs/33 §3.5). */
  report(id: string): void;
}

// ---- Weekly theme showcase (B5; ADR 0010, docs/28 §3.7) --------------------------------------------------------------

/**
 * Status of a showcase item (pictured): `reviewing` = hidden after a complaint (a moderator is looking). NO RANKING, SCORE OR VOTE COUNT; a reaction is only
 * a preset sticker and is never shown as a number (the owner sees only the received sticker TYPES).
 */
export type ShowcaseStatusView = "pending" | "approved" | "rejected" | "reviewing";

export interface ShowcaseEntryView {
  entryId: string;
  kind: "plan" | "photo";
  status: ShowcaseStatusView;
  mine: boolean;
  /** Someone else's item: the owner's card; null for a curated/stranger item. */
  card: CardView | null;
  /** Part count for a blueprint item. */
  parts: number | null;
  reason: PublishReasonView | null;
  /** The preset sticker I left (0..n-1). */
  myReaction: number | null;
  /** ONLY for the owner: received sticker types (no counts). */
  received: readonly number[];
  /** Image for a photo item (object URL; the source loads and caches it); null if none (fallback icon). */
  photoUrl: string | null;
  /** Blueprint ID for a blueprint item (add to shelf / report). */
  planId: string | null;
  /** Whether the blueprint is already on the local shelf. */
  shelved: boolean;
}

export interface ShowcaseWeekView {
  week: number;
  /** Theme key (resolved by the game; same as the offline theme list); null if unknown. */
  themeKey: string | null;
  entries: readonly ShowcaseEntryView[];
}

/** A submittable blueprint: one of your own PUBLISHED blueprints (`approved` on the server) not yet submitted this week. */
export interface ShowcaseCandidate {
  planId: string;
  parts: number;
  thumbRef: string | null;
}

export interface ShowcaseView {
  /** Whether friends consent is on to see others' showcases (if off, only a hint). */
  enabled: boolean;
  /** Whether submission consent (publish scope `publishPlans`) is on. */
  canSubmit: boolean;
  loaded: boolean;
  /** Submission needs the parent gate (under 13). */
  needsGate: boolean;
  /** Number of preset stickers (if 0, reactions are off). */
  stickers: number;
  /** Whether the `public` audience can be selected (adult only + `online.publicDiscovery` + verification on the server). */
  canPublic: boolean;
  /** This week's showcase. */
  current: ShowcaseWeekView;
  /** Past weeks (archive, readable): newest to oldest. */
  archive: readonly ShowcaseWeekView[];
  /** Published blueprints that can be submitted this week. */
  candidates: readonly ShowcaseCandidate[];
  /** Whether a submission is still allowed this week (weekly limit). */
  canSendMore: boolean;
}

export interface ShowcaseSource extends OnlineSourceBase<ShowcaseView> {
  refresh(): Promise<OnlineResult>;
  /** Submit a published blueprint to this week's showcase (under 13: parent gate). */
  sendPlan(planId: string, opts: { audience: "friends" | "public" }): Promise<OnlineResult>;
  /** Take and submit a photo: photo mode opens, and it is submitted when the shot is done (the panel closes). The audience is always friends. */
  sendPhoto(): Promise<OnlineResult>;
  /** Leave a preset sticker (on someone else's item this week). */
  react(entryId: string, sticker: number): Promise<OnlineResult>;
  /** Withdraw your own item. */
  remove(entryId: string): Promise<OnlineResult>;
  /** Add the blueprint to the local shelf (with the source emblem; parent gate: blueprint import). */
  shelve(entryId: string): Promise<OnlineResult>;
  /** Report: opens the report panel (no parent gate needed). */
  report(entryId: string): void;
  /** While consent is off, open the consent panel behind the parent gate. */
  openConsent(): Promise<OnlineResult>;
}

// ---- Discover (B5; ADR 0010, docs/29 §3.11, docs/32 §3.7) ----------------------------------------------------------------

export interface DiscoverItemView {
  planId: string;
  parts: number;
  category: PlanCategoryView;
  /** Whether it is in the moderator's curated selection. */
  curated: boolean;
  /** Owner's card (friend/public adult); null for a curated/stranger item. */
  card: CardView | null;
  /** Free blueprint name: arrives only for an adult viewer. */
  name: string | null;
  shelved: boolean;
  /** My friend's blueprint (also listed on the friend's island). */
  friend: boolean;
}

export interface DiscoverView {
  /** Whether Discover is on (active consent). */
  enabled: boolean;
  loaded: boolean;
  /** Selected category (null = all). There is NO search and NO free text. */
  category: PlanCategoryView | null;
  items: readonly DiscoverItemView[];
}

export interface DiscoverSource extends OnlineSourceBase<DiscoverView> {
  refresh(): Promise<OnlineResult>;
  /** Browse by category (null = all). */
  pick(category: PlanCategoryView | null): Promise<OnlineResult>;
  /** Add the blueprint to the local shelf (with the source emblem; parent gate: blueprint import). */
  shelve(planId: string): Promise<OnlineResult>;
  /** Report: opens the report panel (no parent gate needed). */
  report(planId: string): void;
  openConsent(): Promise<OnlineResult>;
}

// ---- Friends' blueprints (B4 gap: add to shelf) ----------------------------------------------------------------------------

/** My friend's PUBLISHED blueprint (in the Visit panel, below friends' islands): add to shelf / report. */
export interface FriendPlanView {
  planId: string;
  parts: number;
  category: PlanCategoryView;
  card: CardView | null;
  /** Free blueprint name: arrives only for an adult viewer (the server does not send it under 13). */
  name: string | null;
  shelved: boolean;
}
