import type { GateScope } from "@minik/platform";
import type { AudienceMode } from "@minik/schema";
import type { onlinePanel as O } from "@minik/ui";
import type { ConflictInfo, ConsentFeatures, ConsentRecord, Friend, FriendRequest, ServiceResult, Services, SnapshotRef } from "../../../../../packages/services/src/index";
import { AGE_WHEEL, decideGate, resultFromAge, type AgeGateStore } from "./age-gate";

/**
 * Çevrim içi panel kaynakları (docs/40 §3.5, docs/29 §3.3/§3.8). Yalnızca `Services` arayüzlerine
 * bağlıdır: Firebase'i bilmez (derleme zamanı bayrağı kapalıyken bu dosya da paketten atılır,
 * çünkü yalnızca `compose.ts` içe aktarır). Ebeveyn kapısı gerektiren her eylem burada geçirilir.
 */

export interface OnlineEnv {
  /** Canlı servis kaydı (bileşim sonrası Firebase uygulamaları). */
  services(): Services;
  gate(scope: GateScope): Promise<boolean>;
  /** Eşleşme yükü -> karekod modülleri. */
  qr(payload: string): Promise<{ size: number; modules: boolean[] }>;
  /** Ham `.minik` baytlarını salt-okunur ziyaret modunda açar. */
  enterVisit(bytes: Uint8Array): boolean;
  flag(name: string): boolean;
  canScan: boolean;
  /** Kamerayla QR okur (yalnızca `canScan` iken sunulur); iptalde null. */
  scan?(): Promise<string | null>;
  /** Kitle kipi (`VITE_AUDIENCE_MODE`): `kids` iken yaş ekranı yok, herkese 13 altı kuralları. */
  audienceMode: AudienceMode;
  /** Cihazdaki yaş bandı (yalnızca bant + kaba ülke). */
  ageGate: AgeGateStore;
  /** Etkin dil (`tr-TR` gibi bölge varsa ülke eşiği için kaba ülke çıkarılır). */
  locale(): string;
  /** Çevrim içi paneli aç (yaş ekranı ve ebeveyn onayı panelleri dahil). */
  openPanel(panel: "agegate" | "consent", source: unknown): void;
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
}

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
      // Sunucu profili (yas bandi) olustuktan sonra bant yerelde degistirilemez: sunucu otoriterdir (profil silme/yeniden kurma).
      if (env.services().account.getState() !== "local_only") return { ok: false, code: "band_locked" };
      env.ageGate.clear();
      env.openPanel("agegate", ageGateSource(env, () => env.openPanel("consent", consentSource(env))));
      return { ok: true };
    },
    async link(provider) {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().account.linkWithParent(provider);
      sig.notify();
      // Bulutta kayıt varsa hemen senkron kararı (çoğu durumda çatışma ekranı, docs/40 §3.2 adım 5).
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
      if (which === "local") return { ok: true }; // yerel ada zaten açık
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
      pending: pending.map((p) => ({ id: p.id, fromPlayerId: p.fromPlayerId })),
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
      // QR yalnızca 120 sn geçerli (güvenlik süresi); süre bitince kaldırılır.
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
    async resolve(requestId, decision) {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().social.resolveRequest(requestId, decision);
      await refresh();
      return out(r);
    },
    async remove(playerId) {
      if (!(await env.gate("settings"))) return denied;
      const r = await env.services().social.removeFriend(playerId);
      await refresh();
      return out(r);
    },
  };
}

export function visitsSource(env: OnlineEnv): O.VisitsSource {
  const sig = new Signal();
  const refs = new Map<string, Extract<SnapshotRef, { source: "remote" }>>();
  let islands: O.VisitRow[] = [];
  let received = 0;

  const refresh = async () => {
    const s = env.services().social;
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
    if (st.ok) received = st.value.items.filter((x) => !x.seen).length;
    sig.notify();
  };
  void refresh();

  return {
    view: () => ({ islands, stickers: env.services().social.capabilities().stickers ? STICKERS : 0, received }),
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
      return { ok: true };
    },
    async leaveSticker(ownerId, sticker) {
      const ref = refs.get(ownerId);
      if (!ref) return { ok: false, code: "not_found" };
      return out(await env.services().social.leaveSticker({ target: ref, sticker }));
    },
  };
}

/**
 * Tarafsız yaş ekranı kaynağı (ADR 0010 madde 3). Yalnızca seçilen yaş sayısının BANDI cihaza yazılır (`resultFromAge`);
 * yaş sayısı saklanmaz. `onDone` bant yazıldıktan sonra çağrılır (asıl istenen çevrim içi özelliği açar).
 */
export function ageGateSource(env: OnlineEnv, onDone: () => void): O.AgeGateSource {
  return {
    view: () => ({ min: AGE_WHEEL.min, max: AGE_WHEEL.max, changing: false }),
    subscribe: () => () => {},
    async confirm(age) {
      const r = resultFromAge(age, env.locale());
      if (!r) return { ok: false, code: "invalid" };
      env.ageGate.write(r);
      // Panel kapandıktan sonra sıradaki panel açılsın (aynı karede açılırsa yığın karışır).
      setTimeout(onDone, 0);
      return { ok: true };
    },
    cancel() {},
  };
}

const flagsOf = (f: ConsentFeatures): O.ConsentScopeFlags => ({ cloudSave: f.cloudSave, friends: f.friends, stickers: f.stickers, publish: f.publish });
const NO_SCOPES: O.ConsentScopeFlags = { cloudSave: false, friends: false, stickers: false, publish: false };

/**
 * Ebeveyn alanı: izin iste -> ebeveyn doğrular (13 altında VPC; yetişkinde kendi onayı, tek ekran) -> izin kapsamlarını aç/kapa
 * -> geri çek. Her eylem ebeveyn kapısı arkasındadır. Sunucu otoriterdir: istemci yalnızca ister, kararı sunucu verir.
 */
export function consentSource(env: OnlineEnv): O.ConsentSource {
  const sig = new Signal();
  let state: O.ConsentStateView = "none";
  let scopes: O.ConsentScopeFlags = NO_SCOPES;
  let pendingUntil: number | null = null;
  const apply = (r: ConsentRecord): void => {
    state = r.state;
    scopes = r.state === "granted" ? flagsOf(r.features) : NO_SCOPES;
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
        offered: { cloudSave: env.flag("online.sync"), friends: social, stickers: social, publish: false },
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
          sig.notify();
        }
        return res;
      });
    },
  };
}
