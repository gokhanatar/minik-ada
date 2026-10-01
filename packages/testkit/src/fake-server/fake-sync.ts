import { derivePrivate, exportFullBackup, importIsland, readMinikHeader, restoreFromImport, type ImportContent } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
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
import type { FakeServer } from "./server";

/**
 * Sahte sunucuya bağlı istemci senkronu (docs/40 §3.12 `FakeSyncService`): bir "cihaz" =
 * bir kayıt kökü + bu servis. Otomatik birleştirme yoktur; ayrışmada iki kart, seçilmeyen yedekte.
 * Kök değişiklikleri testte doğrudan yazılır; gerçek uygulamada bunlar `sync.*` komutlarıdır.
 */

export interface FakeDevice {
  getRoot(): SaveRoot;
  setRoot(root: SaveRoot): void;
}

export interface FakeSyncOptions {
  server: FakeServer;
  device: FakeDevice;
  content: ImportContent;
  contentVersion: string;
}

const EXPORT = { exportedAt: 0, appVersion: "test", platform: "web" as const };

function withSync(root: SaveRoot, vector: Record<string, number>, lastUploadedSeq: number | null): SaveRoot {
  return { ...root, meta: { ...root.meta, sync: { ...root.meta.sync, vector, lastUploadedSeq } } };
}

export class FakeSyncService implements SyncService {
  private state: SyncState = "idle";
  private conflict: (ConflictInfo & { remoteBytes: Uint8Array | null }) | null = null;
  private readonly listeners = new Listeners<SyncState>();
  private requestN = 0;
  /** Yerel "çatışma yedeği" ve çekme öncesi otomatik yedekler (yedek yuvası sayılmaz). */
  readonly backups: Uint8Array[] = [];
  lastRequestId = "";

  constructor(private readonly o: FakeSyncOptions) {}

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

  /** Yerel tam yedek + üst veri; `vv` dışa aktarmadaki damgayla aynı. */
  exportLocal(): { bytes: Uint8Array; meta: SaveMeta; vv: VersionVector } {
    const root = this.o.device.getRoot();
    const bytes = exportFullBackup(root, EXPORT);
    const vv = (derivePrivate(root)["meta"] as { sync: { vector: Record<string, number> } }).sync.vector;
    return { bytes, meta: saveMetaOf(root, bytes, vv, 0), vv };
  }

  async syncNow(_reason: Parameters<SyncService["syncNow"]>[0], requestId?: string): Promise<ServiceResult<{ status: SyncStatus }>> {
    if (this.state === "conflict") return sOk({ status: "conflict" });
    this.set("syncing");
    const local = this.exportLocal();
    this.lastRequestId = requestId ?? `${local.meta.deviceId}-${++this.requestN}`;
    const begin = await this.o.server.syncBegin({ requestId: this.lastRequestId, meta: local.meta, appContentVersion: this.o.contentVersion });
    if (!begin.ok) {
      this.set("error");
      return begin;
    }
    const b = begin.value;
    switch (b.decision) {
      case "equal":
        this.set("idle");
        return sOk({ status: "up_to_date" });
      case "deferred":
        this.set("idle");
        return sOk({ status: "deferred" });
      case "first":
      case "ahead": {
        const up = await this.o.server.upload(b.ticket!, local.bytes);
        if (!up.ok) {
          this.set("error");
          return up;
        }
        if (up.value === "conflict") return this.enterConflict(local, b.server);
        this.o.device.setRoot(withSync(this.o.device.getRoot(), { ...local.vv }, local.meta.seq));
        this.set("idle");
        return sOk({ status: "pushed" });
      }
      case "behind": {
        const r = await this.pull(local, false);
        if (!r.ok) return r;
        this.set("idle");
        return sOk({ status: "pulled" });
      }
      case "concurrent":
        return this.enterConflict(local, b.server);
    }
  }

  private async enterConflict(local: { meta: SaveMeta }, server: SaveMeta | null): Promise<ServiceResult<{ status: SyncStatus }>> {
    const dl = await this.o.server.download(local.meta.playerId);
    this.conflict = {
      local: { device: "this", meta: local.meta },
      remote: { device: "other", meta: server ?? local.meta },
      remoteBytes: dl.ok ? dl.value : null,
    };
    this.set("conflict");
    return sOk({ status: "conflict" });
  }

  /**
   * Çekme (docs/40 §3.4): indir -> aynı doğrulayıcı -> yerel yedek -> atomik değiştirme;
   * `vv` eleman bazında en büyük, yerel `seq` kendi sayacından devam eder.
   * `pushAfter`: çatışmada uzak seçildiyse sonuç hemen itilecek (vv[self] damgalanır).
   */
  private async pull(local: { bytes: Uint8Array; vv: VersionVector }, pushAfter: boolean): Promise<ServiceResult<void>> {
    const root = this.o.device.getRoot();
    const dl = await this.o.server.download(root.meta.playerId);
    if (!dl.ok) {
      this.set("error");
      return dl;
    }
    const res = importIsland(dl.value, { content: this.o.content, contentVersion: this.o.contentVersion, expectKind: "island_full" });
    if (!res.ok || !res.profile) {
      this.set("error");
      return sErr("invalid", res.report.reason ?? "profile"); // yerel kayıt değişmez (SYN-C11)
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
    return res.ok ? sOk({ snapshot: res.snapshot, header: readMinikHeader(bytes) }) : sErr("invalid", res.report.reason ?? "rejected");
  }

  /** Seçim ebeveyn kapısı gerektirmez ama geri alınabilir: seçilmeyen hem sunucuda hem yerelde saklanır. */
  async resolveConflict(choice: "local" | "remote"): Promise<ServiceResult<void>> {
    if (!this.conflict) return sErr("invalid", "no_conflict");
    const local = this.exportLocal();
    const serverVv = this.conflict.remote.meta.vv;
    const chosen = await this.o.server.chooseConflict(local.meta.playerId, local.meta.deviceId, choice);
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

  listCloudBackups(): Promise<ServiceResult<CloudBackup[]>> {
    const ins = this.o.server.inspect(this.o.device.getRoot().meta.playerId);
    return Promise.resolve(sOk([...ins.history, ...ins.conflict].map((s, i) => ({ id: `b-${i}`, meta: s.meta }))));
  }

  restoreCloudBackup(): Promise<ServiceResult<void>> {
    return Promise.resolve(UNAVAILABLE);
  }

  onStateChange(listener: (s: SyncState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
