import { importIsland, readMinikHeader, sha256, toHex, type ImportContent } from "@minik/core";
import {
  Listeners,
  sErr,
  sOk,
  type Friend,
  type FriendRequest,
  type IslandCard,
  type IslandVisibility,
  type LocalSocialService,
  type OpenedSnapshot,
  type Page,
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
import { guarded, isObj, num, str } from "./errors";
import type { Runtime } from "./ports";
import { paths, SNAPSHOT_MAX_BYTES, STICKER_COUNT } from "./wire";

/**
 * Sosyal (docs/29 §3.5): QR/kod ile arkadaşlık, salt-okunur ziyaret anlık görüntüsü indirme, hazır
 * çıkartma tepkileri. Örnek adalar ve içe aktarılan dosyalar yerel uygulamaya (`LocalSocialService`)
 * bırakılır. Her indirilen dosya oyuncu dosyalarıyla AYNI doğrulayıcıdan (`importIsland`) geçer.
 * Arkadaşlık, çıkartma ve görünürlük değişiklikleri yalnızca Functions ile yapılır (sunucu-otoriter).
 */

export interface FirebaseSocialDeps {
  runtime: Runtime;
  consent: ConsentGate;
  local: LocalSocialService;
  playerId: () => string;
  content: ImportContent;
  contentVersion: string;
  /** Ziyaret kaydı komutla yazılır (servis durumu doğrudan yazmaz, docs/46 §3.8). */
  onVisit?: (visit: Visit) => void;
}

const consentErr = <T>(): ServiceResult<T> => sErr("consent_required");

function parseRequest(x: unknown): FriendRequest | null {
  if (!isObj(x)) return null;
  const id = str(x["id"]);
  const from = str(x["fromPlayerId"]);
  return id && from ? { id, fromPlayerId: from } : null;
}

export class FirebaseSocialService implements SocialService {
  private readonly listeners = new Listeners<SocialEvent>();
  private visitSeq = 0;
  private reqN = 0;
  private offs: Unsubscribe[] = [];

  constructor(private readonly d: FirebaseSocialDeps) {}

  /** Arkadaş/gelen kutusu değişimlerini dinler (yalnızca onay varken, oturum açıkken). */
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
      challenge: false,
      discovery: false,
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
    // Ziyaret yükü yalnızca `island_snapshot`: özel ilerleme (PRIV) ziyaretçiye hiç çıkmaz.
    const res = importIsland(dl.value, { content: this.d.content, contentVersion: this.d.contentVersion, expectKind: "island_snapshot" });
    if (!res.ok) return sErr("invalid", res.report.reason ?? "rejected");
    return sOk({ ref, snapshot: res.snapshot, report: res.report, snapshotHash: toHex(sha256(dl.value)).slice(0, 16), bytes: dl.value });
  }

  async listFriends(): Promise<ServiceResult<Friend[]>> {
    if (!this.friendsOk()) return sOk([]);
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

  private callFriends(name: Parameters<Runtime["calls"]["call"]>[0], data: Record<string, unknown>): Promise<ServiceResult<unknown>> {
    if (!this.friendsOk()) return Promise.resolve(consentErr());
    return guarded(() => this.d.runtime.calls.call(name, { playerId: this.d.playerId(), requestId: `${this.d.playerId()}-s${++this.reqN}`, ...data }));
  }

  async createPairingToken(): Promise<ServiceResult<{ payload: string }>> {
    const r = await this.callFriends("pairingCreate", {});
    if (!r.ok) return r;
    const payload = isObj(r.value) ? str(r.value["payload"]) : undefined;
    return payload ? sOk({ payload }) : sErr("internal", "payload");
  }
  async redeemPairingToken(payload: string): Promise<ServiceResult<{ pairingId: string }>> {
    const r = await this.callFriends("pairingRedeem", { payload });
    if (!r.ok) return r;
    const pairingId = isObj(r.value) ? str(r.value["pairingId"]) : undefined;
    return pairingId ? sOk({ pairingId }) : sErr("internal", "pairingId");
  }
  async confirmPairing(pairingId: string, confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>> {
    const r = await this.callFriends("pairingConfirm", { pairingId, confirmGlyphs });
    if (!r.ok) return r;
    const q = parseRequest(r.value);
    return q ? sOk(q) : sErr("internal", "request");
  }
  async createParentCode(): Promise<ServiceResult<{ code: string }>> {
    const r = await this.callFriends("parentCodeCreate", {});
    if (!r.ok) return r;
    const code = isObj(r.value) ? str(r.value["code"]) : undefined;
    return code ? sOk({ code }) : sErr("internal", "code");
  }
  async redeemParentCode(code: string): Promise<ServiceResult<FriendRequest>> {
    const r = await this.callFriends("parentCodeRedeem", { code });
    if (!r.ok) return r;
    const q = parseRequest(r.value);
    return q ? sOk(q) : sErr("internal", "request");
  }

  async listPendingRequests(): Promise<ServiceResult<FriendRequest[]>> {
    if (!this.friendsOk()) return sOk([]);
    const r = await guarded(() => this.d.runtime.docs.list(paths.friends(this.d.playerId())));
    if (!r.ok) return r;
    return sOk(r.value.filter((x) => x.data["status"] === "pending_parent").flatMap((x) => (str(x.data["requestId"]) ? [{ id: x.data["requestId"] as string, fromPlayerId: x.id }] : [])));
  }
  async resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<ServiceResult<void>> {
    const r = await this.callFriends("friendResolve", { id: requestId, decision });
    return r.ok ? sOk(undefined) : r;
  }
  async removeFriend(friendId: string): Promise<ServiceResult<void>> {
    const r = await this.callFriends("friendRemove", { friendId });
    return r.ok ? sOk(undefined) : r;
  }
  async blockPlayer(playerId: string): Promise<ServiceResult<void>> {
    const r = await this.callFriends("friendBlock", { otherId: playerId });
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
    const r = await this.callFriends("visitRecord", { hostId: target.ownerId, snapshotVer: target.snapshotVer });
    if (!r.ok) return r;
    const hash = isObj(r.value) ? (str(r.value["snapshotHash"]) ?? "") : "";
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

  async leaveSticker(input: { target: SnapshotRef; sticker: number }): Promise<ServiceResult<Reaction>> {
    if (input.target.source !== "remote") return sErr("unavailable");
    if (!Number.isInteger(input.sticker) || input.sticker < 0 || input.sticker >= STICKER_COUNT) return sErr("invalid", "sticker");
    if (!this.d.consent.allows("stickers")) return consentErr();
    const r = await this.callFriends("stickerLeave", { hostId: input.target.ownerId, sticker: input.sticker });
    if (!r.ok) return r;
    const id = isObj(r.value) ? str(r.value["id"]) : undefined;
    return id ? sOk({ id, sticker: input.sticker, seen: false }) : sErr("internal", "reaction");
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
        return sticker === undefined ? [] : [{ id: x.id, sticker, seen: x.data["state"] === "seen" }];
      });
    return sOk({ items, cursor: items.length > 0 ? items[items.length - 1]!.id : (sinceCursor ?? null) });
  }
  async dismissSticker(reactionId: string): Promise<ServiceResult<void>> {
    const r = await this.callFriends("stickerDismiss", { id: reactionId });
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
    // Yayın onayı (docs/33 §3.9): `publish` onayı yoksa "private" dışına çıkılamaz.
    if (v !== "private" && !this.d.consent.allows("publish")) return consentErr();
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable");
    const r = await guarded(() => this.d.runtime.calls.call("visibilitySet", { playerId: this.d.playerId(), visibility: v }));
    return r.ok ? sOk(undefined) : r;
  }

  onChange(listener: (e: SocialEvent) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
