import { derivePrivate, exportFullBackup, importIsland, readMinikHeader, restoreFromImport, type ImportContent } from "@minik/core";
import { BackupListResponse, BackupRestoreResponse, SyncBeginResponse, type SaveRoot, type SyncBeginRequest, type SyncResolveRequest, type UploadTicket } from "@minik/schema";
import {
  Listeners,
  mergeVectors,
  saveMetaOf,
  sErr,
  sOk,
  UNAVAILABLE,
  type CloudBackup,
  type ConflictInfo,
  type IslandSnapshotHandle,
  type SaveMeta,
  type ServiceResult,
  type SyncService,
  type SyncState,
  type SyncStatus,
  type Unsubscribe,
  type VersionVector,
} from "@minik/services";
import type { ConsentGate } from "./consent";
import { guarded, num, str } from "./errors";
import type { DocData, Runtime } from "./ports";
import { paths, SAVE_CONTENT_TYPE, SAVE_MAX_BYTES } from "./wire";

/**
 * Bulut senkron (docs/40 §3.3–3.5): cihaz başına `deviceId`/`seq`; tam `.minik` anlık görüntüsü Cloud
 * Storage'a, üst veri + sürüm vektörü Firestore'a (sunucu yazar). Otomatik birleştirme YOKTUR:
 * ayrışmada iki kart; seçilmeyen sunucuda 30 gün ve yerelde yedekte kalır. Protokol mantığı
 * `FakeSyncService` ile birebir aynıdır (aynı sözleşme testleri); yalnızca taşıma Firebase'tir.
 */

export interface SyncDevice {
  getRoot(): SaveRoot;
  setRoot(root: SaveRoot): void;
}

export interface FirebaseSyncDeps {
  runtime: Runtime;
  consent: ConsentGate;
  device: SyncDevice;
  content: ImportContent;
  contentVersion: string;
  /** Yükleme sonucunu (terfi/çatışma) bekleme sınırı. */
  ackTimeoutMs?: number;
  /** Dışa aktarma üst verisi (yalnızca damga). */
  appVersion?: string;
  platform?: "ios" | "android" | "web";
}

function withSync(root: SaveRoot, vector: Record<string, number>, lastUploadedSeq: number | null): SaveRoot {
  return { ...root, meta: { ...root.meta, sync: { ...root.meta.sync, vector, lastUploadedSeq } } };
}

/** Sunucu yaniti ortak tel sozlesmesine (`@minik/schema` sync-wire) gore ayristirilir; uymayan yanit hatadir. */
function parseBegin(x: unknown): SyncBeginResponse | null {
  const r = SyncBeginResponse.safeParse(x);
  return r.success ? r.data : null;
}

type UploadOutcome = "promoted" | "equal" | "conflict";

export class FirebaseSyncService implements SyncService {
  private state: SyncState = "idle";
  private conflict: (ConflictInfo & { remoteBytes: Uint8Array | null }) | null = null;
  private readonly listeners = new Listeners<SyncState>();
  private requestN = 0;
  private inflight: Promise<ServiceResult<{ status: SyncStatus }>> | null = null;
  /** Yerel "çatışma yedeği" ve çekme öncesi otomatik yedekler (yedek yuvası sayılmaz). */
  readonly backups: Uint8Array[] = [];
  lastRequestId = "";

  constructor(private readonly o: FirebaseSyncDeps) {}

  capabilities() {
    return { cloudSave: true };
  }
  getState(): SyncState {
    return this.state;
  }
  private set(s: SyncState): void {
    if (s !== this.state) {
      this.state = s;
      this.listeners.emit(s);
    }
  }

  notifyLocalSnapshot(_meta: SaveMeta): void {
    if (this.state === "idle") this.set("pending");
  }

  exportLocal(): { bytes: Uint8Array; meta: SaveMeta; vv: VersionVector } {
    const root = this.o.device.getRoot();
    const bytes = exportFullBackup(root, { exportedAt: this.o.runtime.nowMs(), appVersion: this.o.appVersion ?? "0", platform: this.o.platform ?? "web" });
    const vv = (derivePrivate(root)["meta"] as { sync: { vector: Record<string, number> } }).sync.vector;
    return { bytes, meta: saveMetaOf(root, bytes, vv, this.o.runtime.nowMs()), vv };
  }

  /** Aynı anda tek senkron: koşarken gelen çağrılar mevcut koşuya katılır (en yeni anlık görüntü zaten itilir). */
  syncNow(reason: Parameters<SyncService["syncNow"]>[0], requestId?: string): Promise<ServiceResult<{ status: SyncStatus }>> {
    if (this.inflight) return this.inflight;
    const p = this.run(reason, requestId).finally(() => {
      this.inflight = null;
    });
    this.inflight = p;
    return p;
  }

  private async run(_reason: Parameters<SyncService["syncNow"]>[0], requestId?: string): Promise<ServiceResult<{ status: SyncStatus }>> {
    if (!this.o.consent.allows("cloudSave") || this.o.runtime.auth.uid() === null) return sOk({ status: "disabled" });
    if (this.state === "conflict") return sOk({ status: "conflict" });
    this.set("syncing");
    const local = this.exportLocal();
    this.lastRequestId = requestId ?? `${local.meta.deviceId}-${local.meta.seq}-${++this.requestN}`;
    const rt = this.o.runtime;
    const platform = this.o.platform ?? "web";
    const request: SyncBeginRequest = { requestId: this.lastRequestId, meta: local.meta, appContentVersion: this.o.contentVersion, platform };
    const begun = await guarded(() => rt.calls.call("syncBegin", request));
    const b = begun.ok ? parseBegin(begun.value) : null;
    if (!begun.ok || !b) {
      this.set("error");
      return begun.ok ? sErr("internal", "syncBegin") : begun;
    }
    switch (b.decision) {
      case "equal":
        this.set("idle");
        return sOk({ status: "up_to_date" });
      case "deferred":
        this.set("idle");
        return sOk({ status: "deferred" });
      case "first":
      case "ahead":
      case "concurrent": {
        // `concurrent`'ta da yerel dal yuklenir: sunucu `conflict/` altina alir (docs/40 s3.4 adim 5'); secim sonra yapilir.
        if (!b.ticket) {
          this.set("error");
          return sErr("internal", "ticket");
        }
        const up = await this.upload(b.ticket, local);
        if (!up.ok) {
          this.set("error");
          return up;
        }
        if (up.value === "conflict") return this.enterConflict(local, b);
        this.o.device.setRoot(withSync(this.o.device.getRoot(), { ...local.vv }, local.meta.seq));
        this.set("idle");
        return sOk({ status: "pushed" });
      }
      case "behind": {
        const r = await this.pull(local, false, undefined, b.downloadPath);
        if (!r.ok) return r;
        this.set("idle");
        return sOk({ status: "pulled" });
      }
    }
  }

  /** Bilet ile `incoming/` yoluna yukle, sonra cihaz belgesinden sunucu kararini bekle (docs/40 s3.4 adim 3-6). */
  private async upload(ticket: UploadTicket, local: { bytes: Uint8Array; meta: SaveMeta }): Promise<ServiceResult<UploadOutcome>> {
    const rt = this.o.runtime;
    const { playerId, deviceId, seq } = local.meta;
    if (local.bytes.length > ticket.maxBytes) return sErr("invalid", "too_large");
    const docPath = paths.device(playerId, deviceId);
    const waitMs = this.o.ackTimeoutMs ?? 30_000;
    // Once dinleyiciyi kur: tetikleyici yuklemeden hemen sonra yazabilir.
    let off: Unsubscribe = () => {};
    const outcome = new Promise<UploadOutcome>((resolve) => {
      off = rt.docs.watch(docPath, (d) => {
        const o = readOutcome(d, seq, this.lastRequestId);
        if (o) resolve(o);
      });
    });
    try {
      const put = await guarded(() => rt.files.put(ticket.uploadPath, local.bytes, { contentType: SAVE_CONTENT_TYPE }), waitMs);
      if (!put.ok) return put;
      return await guarded(() => outcome, waitMs);
    } finally {
      off();
    }
  }

  private async enterConflict(local: { meta: SaveMeta }, begin: SyncBeginResponse): Promise<ServiceResult<{ status: SyncStatus }>> {
    const dl = await this.download(local.meta.playerId, begin.downloadPath);
    this.conflict = {
      local: { device: "this", meta: local.meta },
      remote: { device: "other", meta: begin.server ?? local.meta },
      remoteBytes: dl.ok ? dl.value : null,
    };
    this.set("conflict");
    return sOk({ status: "conflict" });
  }

  private download(playerId: string, path?: string | null): Promise<ServiceResult<Uint8Array>> {
    return guarded(() => this.o.runtime.files.get(path ?? paths.current(playerId), SAVE_MAX_BYTES), 30_000);
  }

  /**
   * Çekme (docs/40 §3.4): indir -> aynı doğrulayıcı -> yerel yedek -> atomik değiştirme;
   * `vv` eleman bazında en büyük. Doğrulama başarısızsa yerel kayıt değişmez.
   */
  private async pull(local: { bytes: Uint8Array; vv: VersionVector }, pushAfter: boolean, bytes?: Uint8Array, path?: string | null): Promise<ServiceResult<void>> {
    const root = this.o.device.getRoot();
    let data = bytes;
    if (!data) {
      const dl = await this.download(root.meta.playerId, path);
      if (!dl.ok) {
        this.set("error");
        return dl;
      }
      data = dl.value;
    }
    const res = importIsland(data, { content: this.o.content, contentVersion: this.o.contentVersion, expectKind: "island_full" });
    if (!res.ok || !res.profile) {
      this.set("error");
      return sErr("invalid", res.report.reason ?? "profile");
    }
    this.backups.push(local.bytes);
    const restored = restoreFromImport(root, res.profile, { unverified: res.report.unverified });
    const vector = mergeVectors(local.vv, res.profile.meta.sync.vector);
    this.o.device.setRoot(withSync(restored, vector, pushAfter ? null : restored.meta.seq));
    return sOk(undefined);
  }

  getConflict(): ConflictInfo | null {
    return this.conflict ? { local: this.conflict.local, remote: this.conflict.remote } : null;
  }

  async previewRemote(): Promise<ServiceResult<IslandSnapshotHandle>> {
    const bytes = this.conflict?.remoteBytes;
    if (!bytes) return UNAVAILABLE;
    const res = importIsland(bytes, { content: this.o.content, contentVersion: this.o.contentVersion });
    return res.ok ? sOk({ snapshot: res.snapshot, header: readMinikHeader(bytes), bytes }) : sErr("invalid", res.report.reason ?? "rejected");
  }

  /** Seçim ebeveyn kapısı gerektirmez ama geri alınabilir: seçilmeyen hem sunucuda hem yerelde saklanır. */
  async resolveConflict(choice: "local" | "remote"): Promise<ServiceResult<void>> {
    if (!this.conflict) return sErr("invalid", "no_conflict");
    const local = this.exportLocal();
    const serverVv = this.conflict.remote.meta.vv;
    // Yuk bicimi ortak tel sozlesmesi: arayuzdeki "remote" sunucu dilinde "server"; yuklenmis yerel dalin seq'i gonderilir.
    const request: SyncResolveRequest = { requestId: `${local.meta.deviceId}-r${local.meta.seq}-${++this.requestN}`, deviceId: this.conflict.local.meta.deviceId, seq: this.conflict.local.meta.seq, choice: choice === "remote" ? "server" : "local" };
    const chosen = await guarded(() => this.o.runtime.calls.call("syncResolve", request));
    if (!chosen.ok) return chosen;
    if (choice === "local") {
      const root = this.o.device.getRoot();
      const seq = root.meta.seq + 1;
      const vector = { ...mergeVectors(local.vv, serverVv), [root.meta.deviceId]: seq };
      this.o.device.setRoot(withSync({ ...root, meta: { ...root.meta, seq } }, vector, null));
    } else {
      const r = await this.pull(local, true);
      if (!r.ok) return r;
    }
    this.conflict = null;
    this.set("idle");
    const pushed = await this.syncNow("manual");
    return pushed.ok ? sOk(undefined) : pushed;
  }

  deferConflict(): void {}

  async listCloudBackups(): Promise<ServiceResult<CloudBackup[]>> {
    if (!this.o.consent.allows("cloudSave") || this.o.runtime.auth.uid() === null) return sOk([]);
    const r = await guarded(() => this.o.runtime.calls.call("backupList", {}));
    if (!r.ok) return r;
    const parsed = BackupListResponse.safeParse(r.value);
    return parsed.success ? sOk(parsed.data.items) : sErr("internal", "backupList");
  }

  /** Yedeği indirir, aynı doğrulayıcıdan geçirir, yerel yedek alır ve sonucu hemen iter. */
  async restoreCloudBackup(id: string): Promise<ServiceResult<void>> {
    const ref = await guarded(() => this.o.runtime.calls.call("backupRestore", { id }));
    if (!ref.ok) return ref;
    const parsed = BackupRestoreResponse.safeParse(ref.value);
    if (!parsed.success) return sErr("internal", "backupRestore");
    const path = parsed.data.path;
    const dl = await guarded(() => this.o.runtime.files.get(path, SAVE_MAX_BYTES), 30_000);
    if (!dl.ok) return dl;
    const local = this.exportLocal();
    const r = await this.pull(local, true, dl.value);
    if (!r.ok) return r;
    this.set("idle");
    const pushed = await this.syncNow("manual");
    return pushed.ok ? sOk(undefined) : pushed;
  }

  onStateChange(listener: (s: SyncState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}

/**
 * Cihaz belgesinden bu yükleme için sunucu kararı (docs/40 §3.4 adım 6); henüz yoksa null.
 * `lastRequestId` eşleşmesi eski (bayat) sonucu yenisiyle karıştırmayı önler (aynı `seq` yeniden itilebilir).
 */
export function readOutcome(d: DocData | null, seq: number, requestId: string): UploadOutcome | null {
  if (!d) return null;
  const result = str(d["lastResult"]);
  if (str(d["lastRequestId"]) === requestId && (result === "promoted" || result === "equal" || result === "conflict")) return result;
  if (d["lastRequestId"] === undefined) {
    const ack = num(d["lastAckSeq"]);
    if (ack !== undefined && ack >= seq) return "promoted";
  }
  return null;
}
