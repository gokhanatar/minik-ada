import { derivePrivate, exportFullBackup, importIsland, readMinikHeader, restoreFromImport, type ImportContent } from "@minik/core";
import type { SaveRoot, SyncBeginRequest, SyncBeginResponse, SyncResolveRequest, UploadTicket } from "@minik/schema";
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
 * Client sync connected to the fake server (docs/40 §3.12 `FakeSyncService`): one "device" =
 * one save root + this service. There is no automatic merge; on divergence two cards, the unchosen one in backup.
 * Root changes are written directly in the test; in the real app these are `sync.*` commands.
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

const currentPath = (playerId: string): string => `saves/${playerId}/current.minik`;

export class FakeSyncService implements SyncService {
  private state: SyncState = "idle";
  private conflict: (ConflictInfo & { remoteBytes: Uint8Array | null }) | null = null;
  private readonly listeners = new Listeners<SyncState>();
  private requestN = 0;
  /** Local "conflict backup" and automatic pre-pull backups (do not count as a backup slot). */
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

  /** Local full backup + metadata; `vv` matches the stamp in the export. */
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
    const request: SyncBeginRequest = { requestId: this.lastRequestId, meta: local.meta, appContentVersion: this.o.contentVersion, platform: "web" };
    const begin = await this.o.server.syncBegin(request);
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
      case "ahead":
      case "concurrent": {
        // With `concurrent` the local branch is uploaded too: the server keeps it under `conflict/` (docs/40 §3.4 step 5').
        const ticket: UploadTicket | null = b.ticket;
        if (!ticket) return sErr("internal", "ticket");
        const up = await this.o.server.upload(ticket.uploadPath, local.bytes);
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
        const r = await this.pull(local, false, b.downloadPath);
        if (!r.ok) return r;
        this.set("idle");
        return sOk({ status: "pulled" });
      }
    }
  }

  private async enterConflict(local: { meta: SaveMeta }, begin: SyncBeginResponse): Promise<ServiceResult<{ status: SyncStatus }>> {
    const dl = await this.o.server.download(begin.downloadPath ?? currentPath(local.meta.playerId));
    this.conflict = {
      local: { device: "this", meta: local.meta },
      remote: { device: "other", meta: begin.server ?? local.meta },
      remoteBytes: dl.ok ? dl.value : null,
    };
    this.set("conflict");
    return sOk({ status: "conflict" });
  }

  /**
   * Pull (docs/40 §3.4): download -> same validator -> local backup -> atomic replace;
   * `vv` is the element-wise maximum, the local `seq` continues from its own counter.
   * `pushAfter`: if the remote was chosen in a conflict, the result is pushed immediately (vv[self] is stamped).
   */
  private async pull(local: { bytes: Uint8Array; vv: VersionVector }, pushAfter: boolean, path?: string | null, bytes?: Uint8Array): Promise<ServiceResult<void>> {
    const root = this.o.device.getRoot();
    const dl = bytes ? sOk(bytes) : await this.o.server.download(path ?? currentPath(root.meta.playerId));
    if (!dl.ok) {
      this.set("error");
      return dl;
    }
    const res = importIsland(dl.value, { content: this.o.content, contentVersion: this.o.contentVersion, expectKind: "island_full" });
    if (!res.ok || !res.profile) {
      this.set("error");
      return sErr("invalid", res.report.reason ?? "profile"); // the local save does not change (SYN-C11)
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

  /** The choice needs no parent gate but can be undone: the unchosen one is kept both on the server and locally. */
  async resolveConflict(choice: "local" | "remote"): Promise<ServiceResult<void>> {
    if (!this.conflict) return sErr("invalid", "no_conflict");
    const local = this.exportLocal();
    const serverVv = this.conflict.remote.meta.vv;
    const request: SyncResolveRequest = { requestId: `${local.meta.deviceId}-r${local.meta.seq}-${++this.requestN}`, deviceId: this.conflict.local.meta.deviceId, seq: this.conflict.local.meta.seq, choice: choice === "remote" ? "server" : "local" };
    const chosen = await this.o.server.syncResolve(local.meta.playerId, request);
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
    const r = await this.o.server.backupList(this.o.device.getRoot().meta.playerId);
    return r.ok ? sOk(r.value.items) : r;
  }

  /** Downloads the backup, passes it through the same validator, takes a local backup and pushes the result immediately (same flow as the Firebase implementation). */
  async restoreCloudBackup(id: string): Promise<ServiceResult<void>> {
    const playerId = this.o.device.getRoot().meta.playerId;
    const ref = await this.o.server.backupRestore(playerId, { id });
    if (!ref.ok) return ref;
    const dl = await this.o.server.download(ref.value.path);
    if (!dl.ok) return dl;
    const r = await this.pull(this.exportLocal(), true, null, dl.value);
    if (!r.ok) return r;
    this.set("idle");
    const pushed = await this.syncNow("manual");
    return pushed.ok ? sOk(undefined) : pushed;
  }

  onStateChange(listener: (s: SyncState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
