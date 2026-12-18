import type { SaveMetaWire, SaveRoot } from "@minik/schema";
import { sha256, toHex } from "./hash";

/**
 * Sync metadata from the full backup file + its root (docs/40 §3.3 `SaveMeta`). The client produces it from the local root and the server
 * from a verified upload with the SAME function; `vv` matches the stamp in the export.
 */
export function saveMetaOf(root: SaveRoot, bytes: Uint8Array, vv: Readonly<Record<string, number>>, lastChangeAt: number): SaveMetaWire {
  const isl = root.islands[0]!;
  return {
    playerId: root.meta.playerId,
    deviceId: root.meta.deviceId,
    seq: root.meta.seq,
    vv: { ...vv },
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
