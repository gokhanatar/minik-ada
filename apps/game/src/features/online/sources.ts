import type { GateScope } from "@minik/platform";
import type { AudienceMode } from "@minik/schema";
import type { onlinePanel as O } from "@minik/ui";
import type { CloudBackup, ConflictInfo, ConsentFeatures, ConsentRecord, Friend, FriendRequest, PlayerCard, PublishedPlan, Reaction, ServiceResult, Services, ShowcaseEntry, ShowcaseSnapshot, SnapshotRef } from "../../../../../packages/services/src/index";
import { AGE_WHEEL, decideGate, resultFromAge, type AgeGateStore, type KeyValueStore } from "./age-gate";

/**
 * Online panel sources (docs/40 §3.5, docs/29 §3.3/§3.8). Depends only on the `Services` interfaces:
 * it knows nothing about Firebase (with the build-time flag off this file is also dropped from the bundle,
 * because only `compose.ts` imports it). Every action that needs the parent gate goes through here.
 */

export interface OnlineEnv {
  /** Live service registry (Firebase implementations after composition). */
  services(): Services;
  gate(scope: GateScope): Promise<boolean>;
  /** Pairing payload -> QR code modules. */
  qr(payload: string): Promise<{ size: number; modules: boolean[] }>;
  /** Opens raw `.minik` bytes in read-only visit mode. */
  enterVisit(bytes: Uint8Array): boolean;
  flag(name: string): boolean;
  canScan: boolean;
  /** Reads a QR code with the camera (offered only when `canScan`); null on cancel. */
  scan?(): Promise<string | null>;
  /** Audience mode (`VITE_AUDIENCE_MODE`): when `kids`, there is no age screen, under-13 rules for everyone. */
  audienceMode: AudienceMode;
  /** Age band on the device (band + coarse country only). */
  ageGate: AgeGateStore;
  /** Active locale (if it has a region, as in `tr-TR`, a coarse country is extracted for the country threshold). */
  locale(): string;
  /** Open an online panel (including the age screen, parental consent and report panels). */
  openPanel(panel: "agegate" | "consent" | "report", source: unknown): void;
  /**
   * Fresh parent gate (the parent area token above is ignored): for hard-to-reverse actions such as restore and account
   * deletion. `gate`, by contrast, accepts the valid token from the parent area for light actions.
   */
  gateFresh(scope: GateScope): Promise<boolean>;
  /** A restored root would normally be applied at the next natural pause; apply it now (the current island is FIRST saved to a local backup, the page reloads). */
  applyRestored(): Promise<void>;
  /** Save / share the data package (zip). */
  saveExport(bytes: Uint8Array, fileName: string): Promise<"shared" | "saved" | "cancelled" | "failed">;
  /** Online stopped (consent withdrawn): listeners shut down; the local game continues. */
  afterStop(): void;
  /** Consent given (or given again): friend / inbox listeners restart. */
  afterGrant?(): void;
  /** A remote (friend) island was visited: report/block buttons appear in the HUD. */
  onRemoteVisit(ref: { ownerId: string; snapshotVer: number }): void;
  /** Go home from the visit. */
  leaveVisit(): void;
  /** Local blueprint shelf (publishing candidates; the thumbnail ref is local and never goes to the server). */
  planShelf(): readonly O.PublishCandidate[];
  /** Blueprint file (`MNKP` envelope). If `withName` is false, the name is stripped (emblem only). Draft/unknown blueprint: null. */
  planFile(id: number, withName: boolean): Uint8Array | null;
  /** Device storage (cache and preferences only: blueprints saved to shelf, publishing thumbnails); null if disabled. */
  store: KeyValueStore | null;
  /** Week (server showcase week) -> theme key (same as the offline theme list); null if unknown. */
  themeOfWeek(week: number): string | null;
  /**
   * Save to shelf: puts the blueprint file (`MNKP`) on the local blueprint shelf (`blueprint.import`, with its source emblem). As with an import, the blueprint
   * goes through the LOCAL validator (name filter, budget, unknown parts). `duplicate`: the same content is already on the shelf; `slots_full`: the shelf is full.
   */
  shelve(bytes: Uint8Array, from: readonly [number, number, number] | null): { ok: true } | { ok: false; code: string };
  /** Switch to photo mode (panels close); after the capture, submission is done via the `showcasePhoto` sender. */
  beginShowcasePhoto(): void;
  /** Converts the local thumbnail (ref) into a small data URL (~96 px); waits briefly until ready, null otherwise. Used for the cross-session cache. */
  thumbData(ref: string): Promise<string | null>;
}

const STICKERS = 8;
const QR_TTL_MS = 120_000;

class Signal {
  private readonly fns = new Set<() => void>();
  subscribe(fn: () => void): () => void {
    this.fns.add(fn);
    return () => this.fns.delete(fn);
  }
  notify(): void {
    for (const fn of [...this.fns]) fn();
  }
  get size(): number {
    return this.fns.size;
  }
}

/** A showcase photo was uploaded: a server trigger creates the entry shortly after; the showcase source polls at short intervals within this window. */
let showcasePhotoSentAt = 0;
const SHOWCASE_POLL_WINDOW_MS = 40_000;
const SHOWCASE_POLL_EVERY_MS = 2_000;
export function noteShowcasePhotoSent(): void {
  showcasePhotoSentAt = Date.now();
}

/** JSON entry: stays in memory if storage is disabled/corrupt; no read/write ever throws. */
function persisted<T>(store: KeyValueStore | null, key: string, fallback: T, valid: (v: unknown) => v is T): { get(): T; set(v: T): void } {
  let mem: T = fallback;
  let loaded = false;
  return {
    get() {
      if (!loaded) {
        loaded = true;
        try {
          const raw = store?.getItem(key);
          if (raw) {
            const v: unknown = JSON.parse(raw);
            if (valid(v)) mem = v;
          }
        } catch {
          // Storage disabled/corrupt: the in-memory value.
        }
      }
      return mem;
    },
    set(v) {
      mem = v;
      loaded = true;
      try {
        store?.setItem(key, JSON.stringify(v));
      } catch {
        // Quota/disabled storage: in memory for the session only.
      }
    },
  };
}
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const SHELVED_KEY = "minik.online.shelved";
const SHELVED_MAX = 200;
const THUMBS_KEY = "minik.online.pubthumbs";
const THUMBS_MAX = 40;
interface ThumbRec {
  ref: string | null;
  data: string | null;
}
const isThumbMap = (v: unknown): v is Record<string, ThumbRec> => typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "object" && x !== null && ((x as ThumbRec).ref === null || typeof (x as ThumbRec).ref === "string") && ((x as ThumbRec).data === null || typeof (x as ThumbRec).data === "string"));

/** IDs of blueprints saved to shelf (cross-session, at most 200): for the "on shelf" marker; can be saved again even if deleted locally (the server ID is not the local ID). */
export function shelvedSet(store: KeyValueStore | null): { has(planId: string): boolean; add(planId: string): void } {
  const p = persisted<string[]>(store, SHELVED_KEY, [], isStringArray);
  return {
    has: (id) => p.get().includes(id),
    add(id) {
      const cur = p.get();
      if (!cur.includes(id)) p.set([...cur, id].slice(-SHELVED_MAX));
    },
  };
}

/**
 * Save-to-shelf flow (Discover, friend blueprint, showcase): parent gate (blueprint import, docs/30) -> download the file (read access per the Storage rule)
 * -> local import pipeline (with the source emblem). If the same content is on the shelf, `duplicate` (still counted as "on shelf").
 */
async function shelveFlow(env: OnlineEnv, shelved: ReturnType<typeof shelvedSet>, planId: string, from: readonly [number, number, number] | null): Promise<O.OnlineResult> {
  if (!(await env.gate("import_export"))) return denied;
  const file = await env.services().social.fetchPlanFile(planId);
  if (!file.ok) return out(file);
  const r = env.shelve(file.value, from);
  if (r.ok || r.code === "duplicate") shelved.add(planId);
  return r.ok ? { ok: true } : { ok: false, code: r.code };
}

const categoryOf = (c: PublishedPlan["category"]): O.PlanCategoryView => (c ?? "decor");

const out = (r: ServiceResult<unknown>): O.OnlineResult => (r.ok ? { ok: true } : { ok: false, code: r.error.code });
const denied: O.OnlineResult = { ok: false, code: "denied" };

export function accountSource(env: OnlineEnv): O.AccountSource {
  const sig = new Signal();
  let consent: O.ConsentStateView = "none";
  const refresh = async () => {
    const r = await env.services().account.getConsent();
    if (r.ok) consent = r.value.state;
    sig.notify();
  };
  void refresh();
  return {
    view: () => {
      const g = decideGate(env.audienceMode, env.ageGate.read());
      return {
        account: env.services().account.getState(),
        consent,
        sync: env.services().sync.getState(),
        available: env.flag("online.account"),
        ageBand: g.need ? null : g.band,
        kidsMode: env.audienceMode === "kids",
        consentMode: g.need ? "parent" : g.rules.consent,
      };
    },
    subscribe(fn) {
      const s = env.services();
      const offs = [sig.subscribe(fn), s.account.onChange(fn), s.sync.onStateChange(fn)];
      return () => offs.forEach((off) => off());
    },
    async requestConsent() {
      if (!(await env.gate("settings"))) return denied;
      const social = env.flag("online.friends");
      const r = await env.services().account.requestConsent({ cloudSave: env.flag("online.sync"), friends: social, stickers: social, publish: false });
      if (r.ok) consent = r.value.state;
      sig.notify();
      return out(r);
    },
    async openConsent() {
      if (!(await env.gate("settings"))) return denied;
      env.openPanel("consent", consentSource(env));
      return { ok: true };
    },
    async changeAge() {
      if (env.audienceMode === "kids") return { ok: false, code: "unavailable" };
      if (!(await env.gate("settings"))) return denied;
      // Once the server profile (age band) has been created, the band cannot be changed locally: the server is authoritative (delete/recreate the profile).
      if (env.services().account.getState() !== "local_only") return { ok: false, code: "band_locked" };
      env.ageGate.clear();
      env.openPanel("agegate", ageGateSource(env, () => env.openPanel("consent", consentSource(env))));
      return { ok: true };
    },
    async link(provider) {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().account.linkWithParent(provider);
      sig.notify();
      // If there is a save in the cloud, an immediate sync decision (in most cases the conflict screen, docs/40 §3.2 step 5).
      if (r.ok && r.value.hadCloudSave && env.flag("online.sync")) void env.services().sync.syncNow("manual");
      return out(r);
    },
    async syncNow() {
      return out(await env.services().sync.syncNow("manual"));
    },
    async signOut() {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().account.signOut();
      sig.notify();
      return out(r);
    },
  };
}

export function conflictView(c: ConflictInfo | null): O.ConflictView | null {
  if (!c) return null;
  const card = (x: ConflictInfo["local"], newer: boolean): O.ConflictCardView => ({
    device: x.device,
    as: x.meta.as,
    playTimeSec: x.meta.playTimeSec,
    objectCount: x.meta.objectCount,
    lastChangeAt: x.meta.lastChangeAt,
    newer,
  });
  const l = c.local.meta.lastChangeAt;
  const r = c.remote.meta.lastChangeAt;
  return { local: card(c.local, l > r), remote: card(c.remote, r > l) };
}

export function conflictSource(env: OnlineEnv, onDefer: () => void): O.ConflictSource {
  const sig = new Signal();
  return {
    view: () => conflictView(env.services().sync.getConflict()),
    subscribe(fn) {
      const offs = [sig.subscribe(fn), env.services().sync.onStateChange(fn)];
      return () => offs.forEach((off) => off());
    },
    async preview(which) {
      if (which === "local") return { ok: true }; // local island already open
      const r = await env.services().sync.previewRemote();
      if (!r.ok) return out(r);
      return r.value.bytes && env.enterVisit(r.value.bytes) ? { ok: true } : { ok: false, code: "invalid" };
    },
    async choose(which) {
      const r = await env.services().sync.resolveConflict(which);
      sig.notify();
      return out(r);
    },
    defer() {
      env.services().sync.deferConflict();
      onDefer();
    },
  };
}

export function friendsSource(env: OnlineEnv): O.FriendsSource {
  const sig = new Signal();
  let friends: Friend[] = [];
  let pending: FriendRequest[] = [];
  let qr: O.FriendsView["qr"] = null;
  let parentCode: string | null = null;
  let qrTimer: ReturnType<typeof setTimeout> | null = null;

  const refresh = async () => {
    const s = env.services().social;
    const [f, p] = await Promise.all([s.listFriends(), s.listPendingRequests()]);
    if (f.ok) friends = f.value;
    if (p.ok) pending = p.value;
    sig.notify();
  };
  void refresh();

  const clearQr = () => {
    qr = null;
    if (qrTimer) clearTimeout(qrTimer);
    qrTimer = null;
    sig.notify();
  };

  return {
    view: () => ({
      friends: friends.map((f) => ({ playerId: f.playerId, glyphs: [], status: f.status })),
      // On the child's side only those AWAITING parental consent (whose own parent has not approved) appear, as an indicator.
      pending: pending.filter((p) => p.mineApproved !== true).map((p) => ({ id: p.id, fromPlayerId: p.fromPlayerId })),
      qr,
      parentCode,
      canScan: env.canScan,
    }),
    subscribe(fn) {
      const offs = [
        sig.subscribe(fn),
        env.services().social.onChange(() => {
          void refresh();
        }),
      ];
      return () => offs.forEach((off) => off());
    },
    async showQr() {
      const r = await env.services().social.createPairingToken();
      if (!r.ok) return out(r);
      const m = await env.qr(r.value.payload);
      qr = { size: m.size, modules: m.modules, payload: r.value.payload };
      if (qrTimer) clearTimeout(qrTimer);
      // The QR code is valid for 120 s only (security window); removed when it expires.
      qrTimer = setTimeout(clearQr, QR_TTL_MS);
      sig.notify();
      return { ok: true };
    },
    async showParentCode() {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().social.createParentCode();
      if (r.ok) parentCode = r.value.code;
      sig.notify();
      return out(r);
    },
    async redeem(payload) {
      const r = await env.services().social.redeemPairingToken(payload);
      return out(r);
    },
    async scan() {
      if (!env.canScan || !env.scan) return { ok: false, code: "unavailable" };
      if (!(await env.gate("camera_permission"))) return denied;
      const payload = await env.scan();
      if (!payload) return { ok: false, code: "cancelled" };
      const r = await env.services().social.redeemPairingToken(payload);
      void refresh();
      return out(r);
    },
    async redeemParentCode(code) {
      const r = await env.services().social.redeemParentCode(code);
      void refresh();
      return out(r);
    },
  };
}

export function visitsSource(env: OnlineEnv): O.VisitsSource {
  const sig = new Signal();
  const refs = new Map<string, Extract<SnapshotRef, { source: "remote" }>>();
  let islands: O.VisitRow[] = [];
  let received = 0;
  let inbox: Reaction[] = [];
  let friendPlans: PublishedPlan[] = [];
  const shelved = shelvedSet(env.store);

  const refresh = async () => {
    const s = env.services().social;
    // Friends' LIVE blueprints (B4 gap: save to shelf); `listFriendPlans` returns only approved ones.
    const fp = await s.listFriendPlans();
    if (fp.ok) friendPlans = fp.value;
    const f = await s.listFriends();
    if (f.ok) {
      const rows: O.VisitRow[] = [];
      for (const fr of f.value.filter((x) => x.status === "active")) {
        const card = await s.getFriendIsland(fr.playerId);
        if (!card.ok || card.value.ref.source !== "remote") continue;
        refs.set(fr.playerId, card.value.ref);
        rows.push({ ownerId: fr.playerId, as: card.value.header?.as ?? 0, objectCount: card.value.header?.objectCount ?? 0, glyphs: [] });
      }
      islands = rows;
    }
    const st = await s.listReceivedStickers();
    if (st.ok) {
      received = st.value.items.filter((x) => !x.seen).length;
      inbox = st.value.items;
    }
    sig.notify();
  };
  void refresh();

  return {
    view: () => ({
      islands,
      stickers: env.services().social.capabilities().stickers ? STICKERS : 0,
      received,
      inbox: inbox.map((r) => ({ id: r.id, sticker: r.sticker, fromPlayerId: r.fromPlayerId ?? null })),
      plans: friendPlans.map((p) => ({ planId: p.planId, parts: p.parts, category: categoryOf(p.category), card: cardView(p.owner), name: p.name ?? null, shelved: shelved.has(p.planId) })),
    }),
    subscribe(fn) {
      const offs = [sig.subscribe(fn), env.services().social.onChange(() => void refresh())];
      return () => offs.forEach((off) => off());
    },
    async visit(ownerId) {
      const ref = refs.get(ownerId);
      if (!ref) return { ok: false, code: "not_found" };
      const s = env.services().social;
      const opened = await s.openSnapshot(ref);
      if (!opened.ok) return out(opened);
      if (!opened.value.bytes || !env.enterVisit(opened.value.bytes)) return { ok: false, code: "invalid" };
      void s.recordVisit(ref);
      env.onRemoteVisit({ ownerId: ref.ownerId, snapshotVer: ref.snapshotVer });
      return { ok: true };
    },
    reportSticker(reactionId) {
      const r = inbox.find((x) => x.id === reactionId);
      if (!r?.fromPlayerId) return;
      env.openPanel("report", reportSource(env, { kind: "sticker", reactionId, fromPlayerId: r.fromPlayerId, after: () => void refresh() }));
    },
    async dismissSticker(reactionId) {
      const r = await env.services().social.dismissSticker(reactionId);
      await refresh();
      return out(r);
    },
    async leaveSticker(ownerId, sticker) {
      const ref = refs.get(ownerId);
      if (!ref) return { ok: false, code: "not_found" };
      return out(await env.services().social.leaveSticker({ target: ref, sticker }));
    },
    async shelvePlan(planId) {
      const p = friendPlans.find((x) => x.planId === planId);
      if (!p) return { ok: false, code: "not_found" };
      const r = await shelveFlow(env, shelved, planId, p.owner ? [p.owner.emblem[0], p.owner.emblem[1], p.owner.emblem[2]] : null);
      sig.notify();
      return r;
    },
    reportPlan(planId) {
      const p = friendPlans.find((x) => x.planId === planId);
      if (p) env.openPanel("report", reportSource(env, { kind: "plan", planId, ownerId: p.ownerId }));
    },
  };
}

/**
 * Neutral age screen source (ADR 0010 item 3). Only the BAND of the chosen age number is written to the device (`resultFromAge`);
 * the age number is not stored. `onDone` is called after the band is written (opens the online feature that was actually requested).
 */
export function ageGateSource(env: OnlineEnv, onDone: () => void): O.AgeGateSource {
  return {
    view: () => ({ min: AGE_WHEEL.min, max: AGE_WHEEL.max, changing: false }),
    subscribe: () => () => {},
    async confirm(age) {
      const r = resultFromAge(age, env.locale());
      if (!r) return { ok: false, code: "invalid" };
      env.ageGate.write(r);
      // Open the next panel after this panel closes (opening in the same frame would scramble the stack).
      setTimeout(onDone, 0);
      return { ok: true };
    },
    cancel() {},
  };
}

const flagsOf = (f: ConsentFeatures): O.ConsentScopeFlags => ({ cloudSave: f.cloudSave, friends: f.friends, stickers: f.stickers, publish: f.publish });
const NO_SCOPES: O.ConsentScopeFlags = { cloudSave: false, friends: false, stickers: false, publish: false };

/**
 * Parent area: request permission -> parent verifies (VPC for under-13s; self-consent for adults, single screen) -> toggle permission scopes
 * -> withdraw. Every action is behind the parent gate. The server is authoritative: the client only asks, the server decides.
 */
export function consentSource(env: OnlineEnv): O.ConsentSource {
  const sig = new Signal();
  let state: O.ConsentStateView = "none";
  let scopes: O.ConsentScopeFlags = NO_SCOPES;
  let pendingUntil: number | null = null;
  const apply = (r: ConsentRecord): void => {
    state = r.state;
    scopes = r.state === "granted" ? flagsOf(r.features) : NO_SCOPES;
    if (r.state === "granted") env.afterGrant?.();
    pendingUntil = r.vpc ? r.vpc.expiresAt : r.state === "pending" ? pendingUntil : null;
    sig.notify();
  };
  const refresh = async (): Promise<O.OnlineResult> => {
    const r = await env.services().account.getConsent();
    if (r.ok) apply(r.value);
    return out(r);
  };
  void refresh();
  const guard = async <T>(fn: () => Promise<ServiceResult<T>>): Promise<O.OnlineResult> => {
    if (!(await env.gate("settings"))) return denied;
    return out(await fn());
  };
  return {
    view: () => {
      const g = decideGate(env.audienceMode, env.ageGate.read());
      const social = env.flag("online.friends");
      return {
        mode: g.need ? "parent" : g.rules.consent,
        state,
        scopes,
        offered: { cloudSave: env.flag("online.sync"), friends: social, stickers: social, publish: env.flag("online.publish") },
        pendingUntil,
        band: g.need ? null : g.band,
      };
    },
    subscribe: (fn) => sig.subscribe(fn),
    async request(want, parentContact) {
      const contact = parentContact?.trim();
      const r = await guard(async () => {
        const res = await env.services().account.requestConsent(want, contact ? { parentContact: contact } : {});
        if (res.ok) apply(res.value);
        return res;
      });
      return r;
    },
    async setScopes(want) {
      return guard(async () => {
        const res = await env.services().account.updateConsentScopes(want);
        if (res.ok) apply(res.value);
        return res;
      });
    },
    refresh,
    async revoke() {
      return guard(async () => {
        const res = await env.services().account.revokeConsent();
        if (res.ok) {
          state = "revoked";
          scopes = NO_SCOPES;
          pendingUntil = null;
          env.afterStop();
          sig.notify();
        }
        return res;
      });
    },
  };
}

// ---- Parent area (B3) ---------------------------------------------------------------------------------------------

const cardView = (c: PlayerCard | null | undefined): O.CardView | null => (c ? { adjId: c.nick.adjId, nounId: c.nick.nounId, emblem: [c.emblem[0], c.emblem[1], c.emblem[2]], ...(c.nickText ? { nickText: c.nickText } : {}) } : null);
const firstError = (rs: ReadonlyArray<ServiceResult<unknown>>): O.OnlineResult => {
  for (const r of rs) if (!r.ok) return { ok: false, code: r.error.code };
  return { ok: true };
};

/**
 * Parent area: friendships (docs/29 §3.8, ADR 0010). EACH friendship is accepted/rejected individually; remove/block an existing friend; blocked users
 * are listed and unblocked ONLY here. The server is authoritative (a side without consent / parent verification cannot approve); this source only
 * asks. Actions are behind the parent gate (not asked again while the parent area token is valid).
 */
export function parentFriendsSource(env: OnlineEnv): O.ParentFriendsSource {
  const sig = new Signal();
  let view: O.ParentFriendsView = { enabled: false, loaded: false, pending: [], friends: [], blocked: [] };

  const refresh = async (): Promise<O.OnlineResult> => {
    const s = env.services().social;
    const enabled = s.capabilities().friends;
    const [p, f, b] = await Promise.all([enabled ? s.listPendingRequests() : Promise.resolve({ ok: true as const, value: [] as FriendRequest[] }), enabled ? s.listFriends() : Promise.resolve({ ok: true as const, value: [] as Friend[] }), s.listBlocked()]);
    view = {
      enabled,
      loaded: true,
      pending: p.ok
        ? p.value.flatMap((r) => {
            const card = cardView(r.other);
            return card ? [{ id: r.id, card, via: "qr" as const, mineApproved: r.mineApproved === true, theirApproved: r.theirApproved === true, needsParent: r.needsParent === true }] : [];
          })
        : view.pending,
      friends: f.ok ? f.value.filter((x) => x.status === "active").map((x) => ({ playerId: x.playerId, card: cardView(x.card) })) : view.friends,
      blocked: b.ok ? b.value.map((x) => ({ playerId: x.playerId, card: cardView(x.card) })) : view.blocked,
    };
    sig.notify();
    return firstError([p, f, b]);
  };
  void refresh();
  const act = async (fn: () => Promise<ServiceResult<unknown>>): Promise<O.OnlineResult> => {
    if (!(await env.gate("settings"))) return denied;
    const r = await fn();
    await refresh();
    return out(r);
  };
  return {
    view: () => view,
    subscribe(fn) {
      const offs = [sig.subscribe(fn), env.services().social.onChange(() => void refresh())];
      return () => offs.forEach((off) => off());
    },
    refresh,
    resolve: (id, decision) => act(() => env.services().social.resolveRequest(id, decision)),
    remove: (playerId) => act(() => env.services().social.removeFriend(playerId)),
    block: (playerId) => act(() => env.services().social.blockPlayer(playerId)),
    unblock: (playerId) => act(() => env.services().social.unblockPlayer(playerId)),
  };
}

/**
 * Parent area: cloud backups. The list carries the same objective indicators as the Conflict screen. Restore requires a FRESH parent gate
 * (a child's tap is not enough); the service downloads the backup, verifies it and pushes it as the new head; `applyRestored` FIRST saves the current
 * island to a local backup and then applies it. The server never modifies files (docs/40 §6 invariants).
 */
export function backupsSource(env: OnlineEnv): O.BackupsSource {
  const sig = new Signal();
  let view: O.BackupsView = { enabled: false, loaded: false, items: [] };
  const rows = (items: CloudBackup[]): O.BackupRow[] => {
    const me = env.services().account.getLocalIdentity().deviceId;
    return items
      .map((b) => ({
        id: b.id,
        kind: b.id.startsWith("conflict/") ? ("conflict" as const) : ("history" as const),
        device: b.meta.deviceId === me ? ("this" as const) : ("other" as const),
        as: b.meta.as,
        playTimeSec: b.meta.playTimeSec,
        objectCount: b.meta.objectCount,
        at: b.meta.lastChangeAt,
      }))
      .sort((a, b) => b.at - a.at || (a.id < b.id ? -1 : 1));
  };
  const refresh = async (): Promise<O.OnlineResult> => {
    const c = await env.services().account.getConsent();
    const enabled = c.ok && c.value.state === "granted" && c.value.features.cloudSave;
    if (!enabled) {
      view = { enabled: false, loaded: true, items: [] };
      sig.notify();
      return { ok: true };
    }
    const l = await env.services().sync.listCloudBackups();
    view = { enabled: true, loaded: true, items: l.ok ? rows(l.value) : view.items };
    sig.notify();
    return out(l);
  };
  void refresh();
  return {
    view: () => view,
    subscribe: (fn) => sig.subscribe(fn),
    refresh,
    async restore(id) {
      if (!(await env.gateFresh("settings"))) return denied;
      const r = await env.services().sync.restoreCloudBackup(id);
      if (!r.ok) return out(r);
      await env.applyRestored();
      await refresh();
      return { ok: true };
    },
  };
}

const randomCode = (): string => String(1000 + Math.floor(Math.random() * 9000));

/**
 * Parent area: data rights (compliance C-04, C-05; docs/33 §3.12). Review data (server summary), export (download/share zip), stop online
 * (consent withdrawn, cloud sync stops, local game continues), delete account (4-digit on-screen number + FRESH parent gate; 30-day undo window).
 * The rights work independently of consent.
 */
export function dataRightsSource(env: OnlineEnv): O.DataRightsSource {
  const sig = new Signal();
  let view: O.DataRightsView = { loaded: false, error: null, consent: "none", ageBand: null, counts: null, hasCloudSave: false, deletion: { state: "none", executeAfter: null }, confirmCode: null };
  const set = (patch: Partial<O.DataRightsView>) => {
    view = { ...view, ...patch };
    sig.notify();
  };
  let deletionId: string | null = null;

  const refresh = async (): Promise<O.OnlineResult> => {
    const acc = env.services().account;
    const [sum, del, con] = await Promise.all([acc.reviewData(), acc.getDeletionStatus(), acc.getConsent()]);
    const g = decideGate(env.audienceMode, env.ageGate.read());
    deletionId = del.ok ? del.value.requestId : deletionId;
    set({
      loaded: true,
      error: sum.ok ? null : sum.error.code,
      consent: con.ok ? con.value.state : view.consent,
      ageBand: g.need ? null : g.band,
      counts: sum.ok ? sum.value.counts : null,
      hasCloudSave: sum.ok ? sum.value.hasCloudSave : false,
      deletion: del.ok ? { state: del.value.state, executeAfter: del.value.executeAfter } : view.deletion,
    });
    // While deletion is pending the profile is hidden: a rejected summary is not treated as an error.
    if (view.deletion.state === "requested") return { ok: true };
    return firstError([sum]);
  };
  void refresh();
  return {
    view: () => view,
    subscribe: (fn) => sig.subscribe(fn),
    refresh,
    async exportData() {
      if (!(await env.gate("import_export"))) return denied;
      const r = await env.services().account.exportRemoteData();
      if (!r.ok) return out(r);
      const saved = await env.saveExport(r.value.bytes, r.value.fileName);
      return saved === "failed" ? { ok: false, code: "failed" } : saved === "cancelled" ? { ok: false, code: "cancelled" } : { ok: true };
    },
    async stopOnline() {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().account.revokeConsent();
      if (r.ok) env.afterStop();
      await refresh();
      return out(r);
    },
    beginDelete() {
      set({ confirmCode: randomCode() });
    },
    cancelBeginDelete() {
      set({ confirmCode: null });
    },
    async deleteAccount(typed) {
      if (view.confirmCode === null || typed !== view.confirmCode) return { ok: false, code: "wrong_code" };
      if (!(await env.gateFresh("settings"))) return denied;
      const r = await env.services().account.requestDeletion("account", false);
      if (r.ok) {
        deletionId = r.value.id;
        set({ confirmCode: null, deletion: { state: "requested", executeAfter: r.value.executeAfter ?? null } });
      }
      return out(r);
    },
    async cancelDeletion() {
      if (!(await env.gate("settings"))) return denied;
      if (!deletionId) return { ok: false, code: "not_found" };
      const r = await env.services().account.cancelDeletion(deletionId);
      if (r.ok) set({ deletion: { state: "none", executeAfter: null } });
      await refresh();
      return out(r);
    },
  };
}

export type ReportTarget =
  | { kind: "island"; ownerId: string; snapshotVer: number; after?: () => void }
  | { kind: "sticker"; reactionId: string; fromPlayerId: string; after?: () => void }
  | { kind: "plan"; planId: string; ownerId: string; after?: () => void }
  | { kind: "showcase"; entryId: string; ownerId: string; after?: () => void };

/**
 * Report / block (docs/33 §3.5). No parent gate is REQUIRED for a child; preset categories only (no free text), an optional 200-character
 * note only on adult profiles. Reported content is hidden from the reporter immediately (a sticker is removed; an island is left
 * by blocking). A block is lifted only from the Parent area.
 */
export function reportSource(env: OnlineEnv, target: ReportTarget): O.ReportSource {
  const sig = new Signal();
  let sent = false;
  let blocked = false;
  const g = decideGate(env.audienceMode, env.ageGate.read());
  const allowNote = env.audienceMode !== "kids" && !g.need && g.band === "adult";
  const done = () => {
    sig.notify();
    target.after?.();
  };
  const targetPlayer = target.kind === "sticker" ? target.fromPlayerId : target.ownerId;
  return {
    view: () => ({ target: target.kind, allowNote, sent, blocked }),
    subscribe: (fn) => sig.subscribe(fn),
    async report(category, note) {
      const mod = env.services().moderation;
      const text = allowNote ? note?.trim() || undefined : undefined;
      const r =
        target.kind === "island"
          ? await mod.report({ kind: "island", id: `${target.ownerId}:${target.snapshotVer}` }, category, text)
          : target.kind === "plan"
            ? await mod.report({ kind: "creation", id: target.planId }, category, text)
            : target.kind === "showcase"
              ? await mod.report({ kind: "showcase", id: target.entryId }, category, text)
              : await mod.report({ kind: "profile", id: target.fromPlayerId }, category, text);
      if (!r.ok) return out(r);
      // A reported sticker disappears from the reporter's view immediately.
      if (target.kind === "sticker") await env.services().social.dismissSticker(target.reactionId);
      sent = true;
      done();
      return { ok: true };
    },
    async block() {
      const r = await env.services().social.blockPlayer(targetPlayer);
      if (!r.ok) return out(r);
      blocked = true;
      if (target.kind === "island") env.leaveVisit();
      done();
      return { ok: true };
    },
  };
}

// ---- Blueprint publishing (B4) ------------------------------------------------------------------------------------

/** Polling the server document after upload: frequency and total duration (the trigger finishes within seconds). */
const PUBLISH_POLL_MS = 1500;
const PUBLISH_POLL_MAX = 20;

/**
 * Blueprint publishing (docs/30 §3.9, docs/32, docs/33 §3.4/§3.6). The source only asks; the SERVER decides:
 *  - Under 13: publishing permission (verified parental consent scope `publishPlans`) + parent gate (`share`); no name (emblem only).
 *  - 13-17: closed set, no name; adult: free-text name, first `moderationCheck` (server filter), then human review.
 *  - The thumbnail is local (preview); it never goes to the server. Status: pending / live / rejected (no notification, status shown in World).
 */
export function publishSource(env: OnlineEnv): O.PublishSource {
  const sig = new Signal();
  let published: PublishedPlan[] = [];
  let loaded = false;
  /** Blueprints uploaded but whose server document is not visible yet (shown as pending) + local thumbnail. */
  const local = new Map<string, { thumbRef: string | null; name: string | null; parts: number; polls: number }>();
  // The local thumbnail of a published blueprint persists ACROSS SESSIONS (device only; never sent to the server, SHR-C05): what is saved is the creation ref + a ~96 px data URL
  // (the row keeps its image even if the creation is later deleted). Entries for blueprints that dropped off the server are pruned.
  const thumbStore = persisted<Record<string, ThumbRec>>(env.store, THUMBS_KEY, {}, isThumbMap);
  const rememberThumb = (planId: string, rec: ThumbRec): void => {
    const cur = { ...thumbStore.get(), [planId]: rec };
    const keys = Object.keys(cur);
    for (const k of keys.slice(0, Math.max(0, keys.length - THUMBS_MAX))) delete cur[k];
    thumbStore.set(cur);
  };
  let timer: ReturnType<typeof setTimeout> | null = null;

  const mode = (): { closed: boolean; gate: boolean } => {
    const g = decideGate(env.audienceMode, env.ageGate.read());
    const band = g.need ? "under_13" : g.band;
    return { closed: band !== "adult", gate: band === "under_13" };
  };
  const refresh = async (): Promise<O.OnlineResult> => {
    const r = await env.services().social.listPublishedPlans();
    if (r.ok) {
      published = r.value;
      for (const p of r.value) local.delete(p.planId);
      loaded = true;
      // Blueprint entries no longer on the server are pruned (if the list loaded).
      const known = new Set(r.value.map((p) => p.planId));
      const cur = thumbStore.get();
      const kept = Object.fromEntries(Object.entries(cur).filter(([id]) => known.has(id) || local.has(id)));
      if (Object.keys(kept).length !== Object.keys(cur).length) thumbStore.set(kept);
    }
    sig.notify();
    return out(r);
  };
  const poll = (): void => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      void refresh().then(() => {
        for (const [id, l] of [...local]) {
          if (++l.polls > PUBLISH_POLL_MAX) local.delete(id);
        }
        if (local.size > 0) poll();
        else sig.notify();
      });
    }, PUBLISH_POLL_MS);
  };
  void refresh();

  // `hidden` (hidden due to reports) appears to the owner as "under review"; not to be confused with "pending" (human queue / upload).
  const status = (s: PublishedPlan["status"]): O.PublishStatusView => (s === "approved" ? "approved" : s === "rejected" ? "rejected" : s === "hidden" ? "reviewing" : "pending");
  return {
    view: () => {
      const md = mode();
      const rows: O.PublishedRow[] = [
        ...[...local].map(([planId, l]) => ({ planId, status: "pending" as const, name: l.name, parts: l.parts, reason: null, thumbRef: l.thumbRef, thumbData: thumbStore.get()[planId]?.data ?? null, uploading: true, category: null })),
        ...published.map((p) => ({ planId: p.planId, status: status(p.status), name: p.name ?? null, parts: p.parts, reason: p.status === "rejected" ? (p.reason ?? "review") : null, thumbRef: thumbStore.get()[p.planId]?.ref ?? null, thumbData: thumbStore.get()[p.planId]?.data ?? null, uploading: false, category: p.category ?? null })),
      ];
      return { enabled: env.services().social.capabilities().publishPlans, loaded, nameMode: md.closed ? "closed" : "free", needsGate: md.gate, candidates: env.planShelf(), published: rows };
    },
    subscribe(fn) {
      return sig.subscribe(fn);
    },
    refresh,
    async publish(id, opts) {
      const social = env.services().social;
      if (!social.capabilities().publishPlans) return { ok: false, code: "consent_required" };
      const cand = env.planShelf().find((c) => c.id === id);
      if (!cand || cand.draft) return { ok: false, code: "invalid" };
      const md = mode();
      const useName = !md.closed && opts.withName && cand.name !== null;
      // Under 13: parent gate (content leaving the device; docs/30 §3.2, ADR 0010).
      if (md.gate && !(await env.gate("share"))) return denied;
      // Adult free-text name: the server name filter is asked first (a rejected name is never uploaded; the category is not shown).
      if (useName) {
        const c = await env.services().moderation.checkName(cand.name!, env.locale());
        if (!c.ok) return out(c);
        if (c.value === "local_blocked" || c.value === "rejected") return { ok: false, code: "name_blocked" };
      }
      const file = env.planFile(id, useName);
      if (!file) return { ok: false, code: "invalid" };
      const r = await social.publishPlan({ file, ...(opts.category ? { category: opts.category } : {}) });
      if (!r.ok) return out(r);
      local.set(r.value.planId, { thumbRef: cand.thumbRef, name: useName ? cand.name : null, parts: cand.parts, polls: 0 });
      rememberThumb(r.value.planId, { ref: cand.thumbRef, data: null });
      // Once the thumbnail is ready, the persistent data URL is written too (the row keeps its image after the session ends).
      if (cand.thumbRef) {
        const planId = r.value.planId;
        const ref = cand.thumbRef;
        void env.thumbData(ref).then((data) => {
          if (data) {
            rememberThumb(planId, { ref, data });
            sig.notify();
          }
        });
      }
      sig.notify();
      poll();
      return { ok: true };
    },
    async unpublish(planId) {
      const r = await env.services().social.unpublishPlan(planId);
      if (r.ok) {
        local.delete(planId);
        const cur = { ...thumbStore.get() };
        delete cur[planId];
        thumbStore.set(cur);
      }
      await refresh();
      return out(r);
    },
    async openConsent() {
      if (!(await env.gate("settings"))) return denied;
      env.openPanel("consent", consentSource(env));
      return { ok: true };
    },
  };
}

// ---- Guestbook (B4) ----------------------------------------------------------------------------------------------

/**
 * Guestbook (docs/29 §3.10): stickers left on your island. The sender card comes from the friend list (the server filters the card by the BAND
 * rule: an adult's free-text name never reaches an under-13 viewer); a sender whose friendship ended has no card (silhouette). Remove and report
 * do not require the parent gate (docs/33 §3.5); a reported sticker disappears from the guestbook immediately.
 */
export function guestbookSource(env: OnlineEnv): O.GuestbookSource {
  const sig = new Signal();
  let items: Reaction[] = [];
  const cards = new Map<string, PlayerCard | null>();
  let loaded = false;

  const refresh = async (): Promise<O.OnlineResult> => {
    const s = env.services().social;
    const [f, st] = await Promise.all([s.listFriends(), s.listReceivedStickers()]);
    if (f.ok) for (const x of f.value) cards.set(x.playerId, x.card ?? null);
    if (st.ok) items = st.value.items;
    loaded = true;
    sig.notify();
    return firstError([st]);
  };
  void refresh();

  return {
    view: () => ({
      enabled: env.services().social.capabilities().stickers,
      loaded,
      items: [...items]
        .sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || (a.id < b.id ? -1 : 1))
        .map((r) => ({ id: r.id, sticker: r.sticker, fromPlayerId: r.fromPlayerId ?? null, card: cardView(r.fromPlayerId ? cards.get(r.fromPlayerId) : null), at: r.at ?? null })),
    }),
    subscribe(fn) {
      const offs = [sig.subscribe(fn), env.services().social.onChange(() => void refresh())];
      return () => offs.forEach((off) => off());
    },
    refresh,
    async remove(id) {
      const r = await env.services().social.dismissSticker(id);
      await refresh();
      return out(r);
    },
    report(id) {
      const r = items.find((x) => x.id === id);
      if (!r?.fromPlayerId) return;
      env.openPanel("report", reportSource(env, { kind: "sticker", reactionId: id, fromPlayerId: r.fromPlayerId, after: () => void refresh() }));
    },
  };
}

// ---- Weekly theme showcase (B5; ADR 0010, docs/28 §3.7) --------------------------------------------------------------

/** Maximum submissions per player this week (same as the server's `SHOWCASE_PER_WEEK`; the server decides, here it only drives the button warning). */
const SHOWCASE_WEEK_MAX = 3;
const PHOTO_MAX = 24;

/**
 * Weekly showcase: submit your LIVE blueprint or an in-game photo for that week's theme; only items that passed moderation are visible
 * to others. NO SCORES, RANKINGS OR VOTE COUNTS; the only reaction is preset stickers. When the week changes, the old showcase goes to the archive (read-only). Under 13: publishing permission
 * (verified parental consent scope) + parent gate. The audience/approval decision is made ON THE SERVER; this source only asks.
 */
export function showcaseSource(env: OnlineEnv): O.ShowcaseSource {
  const sig = new Signal();
  let week: ShowcaseSnapshot = { week: 0, items: [] };
  let archive: ShowcaseSnapshot = { week: 0, items: [] };
  let plans: PublishedPlan[] = [];
  let loaded = false;
  const shelved = shelvedSet(env.store);
  const photos = new Map<string, string | null>();
  const thumbStore = persisted<Record<string, ThumbRec>>(env.store, THUMBS_KEY, {}, isThumbMap);
  const fetching = new Set<string>();

  const mode = (): { gate: boolean; adult: boolean } => {
    const g = decideGate(env.audienceMode, env.ageGate.read());
    const band = g.need ? "under_13" : g.band;
    return { gate: band === "under_13", adult: band === "adult" };
  };
  const loadPhotos = (entries: readonly ShowcaseEntry[]): void => {
    for (const e of entries) {
      if (e.kind !== "photo" || photos.has(e.entryId) || fetching.has(e.entryId) || fetching.size >= PHOTO_MAX) continue;
      // Rejected/pending items never reach others anyway; the owner's own pending photo is also readable (rule: owner).
      if (e.status === "rejected") continue;
      fetching.add(e.entryId);
      void env
        .services()
        .social.fetchShowcasePhoto(e.entryId)
        .then((r) => {
          // Raw bytes -> object URL (this session only; the photo is not stored separately on the device).
          photos.set(e.entryId, r.ok && typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(new Blob([r.value as BlobPart], { type: "image/jpeg" })) : null);
        })
        .finally(() => {
          fetching.delete(e.entryId);
          sig.notify();
        });
    }
  };
  const refresh = async (): Promise<O.OnlineResult> => {
    const s = env.services().social;
    const [w, a, p] = await Promise.all([s.listShowcase("week"), s.listShowcase("archive"), s.listPublishedPlans()]);
    if (w.ok) week = w.value;
    if (a.ok) archive = a.value;
    if (p.ok) plans = p.value;
    loaded = true;
    loadPhotos([...week.items, ...archive.items]);
    sig.notify();
    return firstError([w, a, p]);
  };
  void refresh();
  // After a photo upload the entry appears with a delay: poll within the window while the panel is open.
  const pollNew = (): void => {
    if (Date.now() - showcasePhotoSentAt > SHOWCASE_POLL_WINDOW_MS) return;
    setTimeout(() => {
      if (sig.size === 0) return;
      void refresh().finally(pollNew);
    }, SHOWCASE_POLL_EVERY_MS);
  };
  pollNew();

  const statusOf = (s: ShowcaseEntry["status"]): O.ShowcaseStatusView => (s === "approved" ? "approved" : s === "rejected" ? "rejected" : s === "hidden" ? "reviewing" : "pending");
  const entryView = (e: ShowcaseEntry): O.ShowcaseEntryView => ({
    entryId: e.entryId,
    kind: e.kind,
    status: statusOf(e.status),
    mine: e.mine === true,
    card: cardView(e.owner),
    parts: e.parts ?? null,
    reason: e.status === "rejected" ? (e.reason ?? "review") : null,
    myReaction: e.myReaction ?? null,
    received: e.received ?? [],
    photoUrl: photos.get(e.entryId) ?? null,
    planId: e.planId ?? null,
    shelved: e.planId ? shelved.has(e.planId) : false,
  });
  const findEntry = (id: string): ShowcaseEntry | undefined => [...week.items, ...archive.items].find((e) => e.entryId === id);

  return {
    view: () => {
      const caps = env.services().social.capabilities();
      const md = mode();
      const mineThisWeek = week.items.filter((e) => e.mine === true && e.status !== "rejected");
      const sent = new Set(mineThisWeek.map((e) => e.planId).filter((x): x is string => !!x));
      const byWeek = new Map<number, ShowcaseEntry[]>();
      for (const e of archive.items) byWeek.set(e.week, [...(byWeek.get(e.week) ?? []), e]);
      return {
        enabled: caps.challenge,
        canSubmit: caps.publishPlans,
        loaded,
        needsGate: md.gate,
        stickers: caps.stickers || caps.friends ? STICKERS : 0,
        canPublic: md.adult && env.audienceMode !== "kids" && env.flag("online.publicDiscovery"),
        current: { week: week.week, themeKey: env.themeOfWeek(week.week), entries: week.items.map(entryView) },
        archive: [...byWeek].sort((x, y) => y[0] - x[0]).map(([w, items]) => ({ week: w, themeKey: env.themeOfWeek(w), entries: items.map(entryView) })),
        candidates: plans.filter((p) => p.status === "approved" && !sent.has(p.planId)).map((p) => ({ planId: p.planId, parts: p.parts, thumbRef: thumbStore.get()[p.planId]?.ref ?? null })),
        canSendMore: mineThisWeek.length < SHOWCASE_WEEK_MAX,
      };
    },
    subscribe(fn) {
      return sig.subscribe(fn);
    },
    refresh,
    async sendPlan(planId, o) {
      const social = env.services().social;
      if (!social.capabilities().publishPlans) return { ok: false, code: "consent_required" };
      if (mode().gate && !(await env.gate("share"))) return denied;
      const r = await social.submitShowcasePlan(planId, o.audience);
      if (!r.ok) return out(r);
      await refresh();
      return { ok: true };
    },
    async sendPhoto() {
      if (!env.services().social.capabilities().publishPlans) return { ok: false, code: "consent_required" };
      // Switches to photo mode; after the capture, the "send to showcase" button in the review runs the sender (parent gate included).
      env.beginShowcasePhoto();
      return { ok: true };
    },
    async react(entryId, sticker) {
      const r = await env.services().social.reactShowcase(entryId, sticker);
      await refresh();
      return out(r);
    },
    async remove(entryId) {
      const r = await env.services().social.removeShowcase(entryId);
      const url = photos.get(entryId);
      if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url);
      photos.delete(entryId);
      await refresh();
      return out(r);
    },
    async shelve(entryId) {
      const e = findEntry(entryId);
      if (!e?.planId) return { ok: false, code: "not_found" };
      const r = await shelveFlow(env, shelved, e.planId, e.owner ? [e.owner.emblem[0], e.owner.emblem[1], e.owner.emblem[2]] : null);
      sig.notify();
      return r;
    },
    report(entryId) {
      const e = findEntry(entryId);
      if (e) env.openPanel("report", reportSource(env, { kind: "showcase", entryId, ownerId: e.ownerId, after: () => void refresh() }));
    },
    async openConsent() {
      if (!(await env.gate("settings"))) return denied;
      env.openPanel("consent", consentSource(env));
      return { ok: true };
    },
  };
}

// ---- Discover (B5; ADR 0010, docs/29 §3.11, docs/32 §3.7) ---------------------------------------------------------------

/**
 * Discover: only moderation-APPROVED, live blueprints; NO SEARCH and no free text, browsed by illustrated categories. The server decides the audience
 * (under 13: curated "suitable for children" + friend blueprints; adult: curated + approved `public` + friend blueprints). "Save to shelf" puts a copy on the local
 * shelf (with the source emblem; parent gate); report (B3).
 */
export function discoverSource(env: OnlineEnv): O.DiscoverSource {
  const sig = new Signal();
  let items: PublishedPlan[] = [];
  let friendIds = new Set<string>();
  let category: O.PlanCategoryView | null = null;
  let loaded = false;
  const shelved = shelvedSet(env.store);

  const refresh = async (): Promise<O.OnlineResult> => {
    const s = env.services().social;
    const [d, f] = await Promise.all([s.listDiscover(category ?? undefined), s.listFriends()]);
    if (d.ok) items = d.value;
    if (f.ok) friendIds = new Set(f.value.filter((x) => x.status === "active").map((x) => x.playerId));
    loaded = true;
    sig.notify();
    return firstError([d]);
  };
  void refresh();

  return {
    view: () => ({
      enabled: env.services().social.capabilities().discovery,
      loaded,
      category,
      items: items.map((p) => ({ planId: p.planId, parts: p.parts, category: categoryOf(p.category), curated: p.curated === true, card: cardView(p.owner), name: p.name ?? null, shelved: shelved.has(p.planId), friend: friendIds.has(p.ownerId) })),
    }),
    subscribe(fn) {
      return sig.subscribe(fn);
    },
    refresh,
    async pick(c) {
      category = c;
      return refresh();
    },
    async shelve(planId) {
      const p = items.find((x) => x.planId === planId);
      if (!p) return { ok: false, code: "not_found" };
      const r = await shelveFlow(env, shelved, planId, p.owner ? [p.owner.emblem[0], p.owner.emblem[1], p.owner.emblem[2]] : null);
      sig.notify();
      return r;
    },
    report(planId) {
      const p = items.find((x) => x.planId === planId);
      if (p) env.openPanel("report", reportSource(env, { kind: "plan", planId, ownerId: p.ownerId }));
    },
    async openConsent() {
      if (!(await env.gate("settings"))) return denied;
      env.openPanel("consent", consentSource(env));
      return { ok: true };
    },
  };
}
