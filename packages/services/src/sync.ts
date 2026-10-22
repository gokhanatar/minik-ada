import { sha256, toHex, type IslandSnapshot, type MinikHeader } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { Listeners, now, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Bulut senkron sözleşmesi (docs/40 §3.3–3.5). 1.0: `NullSyncService` (K0, tek satır ağ kodu yok).
 * Protokol testleri `packages/testkit/src/fake-server` sahte sunucusuyla koşar.
 */

export type SyncState = "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error";
export type SyncReason = "launch" | "background" | "interval" | "milestone" | "manual";
export type SyncStatus = "disabled" | "up_to_date" | "pushed" | "pulled" | "conflict" | "deferred";

export type VersionVector = Readonly<Record<string, number>>;

export interface SaveMeta {
  playerId: string;
  deviceId: string;
  seq: number;
  vv: VersionVector;
  checksum: string;
  size: number;
  saveVersion: number;
  contentVersion: string;
  as: number;
  playTimeSec: number;
  objectCount: number;
  lastChangeAt: number;
}

/** Çatışma kartı (docs/40 §3.5): yalnızca nesnel göstergeler; önerilen kart yok. */
export interface ConflictCard {
  device: "this" | "other";
  meta: SaveMeta;
  thumb?: Uint8Array;
}

export interface ConflictInfo {
  local: ConflictCard;
  remote: ConflictCard;
}

export interface CloudBackup {
  id: string;
  meta: SaveMeta;
}

export interface IslandSnapshotHandle {
  snapshot: IslandSnapshot;
  header: MinikHeader | null;
  /** Ziyaret moduna verilecek ham `.minik` baytları (çevrim içi uygulamalar doldurur). */
  bytes?: Uint8Array;
}

export interface SyncService {
  capabilities(): { cloudSave: boolean };
  getState(): SyncState;
  /** Kayıt sistemi her anlık görüntüden sonra çağırır; asla fırlatmaz, asla beklemez (SYN-C01). */
  notifyLocalSnapshot(meta: SaveMeta): void;
  syncNow(reason: SyncReason): Promise<ServiceResult<{ status: SyncStatus }>>;
  getConflict(): ConflictInfo | null;
  previewRemote(): Promise<ServiceResult<IslandSnapshotHandle>>;
  resolveConflict(choice: "local" | "remote"): Promise<ServiceResult<void>>;
  deferConflict(): void;
  listCloudBackups(): Promise<ServiceResult<CloudBackup[]>>;
  restoreCloudBackup(id: string): Promise<ServiceResult<void>>;
  onStateChange(listener: (s: SyncState) => void): Unsubscribe;
}

export type VectorOrder = "equal" | "ahead" | "behind" | "concurrent";

/** Sürüm vektörü karşılaştırması `cmp(a, b)` (docs/40 §3.4); eksik giriş 0 sayılır. */
export function compareVectors(a: VersionVector, b: VersionVector): VectorOrder {
  let aGreater = false;
  let bGreater = false;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k] ?? 0;
    const y = b[k] ?? 0;
    if (x > y) aGreater = true;
    if (y > x) bGreater = true;
  }
  if (aGreater && bGreater) return "concurrent";
  if (aGreater) return "ahead";
  if (bGreater) return "behind";
  return "equal";
}

/** Eleman bazında en büyük (çekme ve çatışma çözümü sonrası, docs/40 §3.4–3.5). */
export function mergeVectors(a: VersionVector, b: VersionVector): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

/** Tam yedek dosyası + kökünden senkron üst verisi. `vv` dışa aktarmadaki damgayla aynıdır. */
export function saveMetaOf(root: SaveRoot, bytes: Uint8Array, vv: VersionVector, lastChangeAt: number): SaveMeta {
  const isl = root.islands[0]!;
  return {
    playerId: root.meta.playerId,
    deviceId: root.meta.deviceId,
    seq: root.meta.seq,
    vv,
    checksum: toHex(sha256(bytes)),
    size: bytes.length,
    saveVersion: root.meta.saveVersion,
    contentVersion: root.meta.contentVersion,
    as: isl.level,
    playTimeSec: Math.floor(root.meta.playTimeMs / 1000),
    objectCount: isl.objects.length,
    lastChangeAt,
  };
}

/** 1.0 uygulaması: senkron kapalı; her yöntem hemen çözülür (docs/40 §3.3 tablo). */
export class NullSyncService implements SyncService {
  private readonly listeners = new Listeners<SyncState>();

  capabilities() {
    return { cloudSave: false };
  }
  getState(): SyncState {
    return "disabled";
  }
  notifyLocalSnapshot(_meta: SaveMeta): void {}
  syncNow(_reason: SyncReason): Promise<ServiceResult<{ status: SyncStatus }>> {
    return now(sOk({ status: "disabled" as const }));
  }
  getConflict(): ConflictInfo | null {
    return null;
  }
  previewRemote(): Promise<ServiceResult<IslandSnapshotHandle>> {
    return now(UNAVAILABLE);
  }
  resolveConflict(_choice: "local" | "remote"): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  deferConflict(): void {}
  listCloudBackups(): Promise<ServiceResult<CloudBackup[]>> {
    return now(sOk([]));
  }
  restoreCloudBackup(_id: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  onStateChange(listener: (s: SyncState) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
