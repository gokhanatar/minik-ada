import { bytesToUuid, decodePayload, deflate, encodeContentVersion, encodePayload, inflate, utf8, uuidToBytes } from "./codec";
import { bytesEqual, crc32c, hkdf32, hmacSha256, sha256 } from "./hash";

/**
 * Snapshot container `.mks` (docs/39 §3.2). 96-byte header + payload + 72-byte tail.
 * The header is enough to decide version and integrity without unpacking the payload.
 */

export const MKS_MAGIC = 0x534b4e4d; // "MNKS" little-endian
export const MKS_END = 0x4d4e4b53; // "SKNM"
export const CONTAINER_VER = 1;
export const HEADER_LEN = 96;
export const TRAILER_LEN = 72;
export const MIN_LEN = HEADER_LEN + TRAILER_LEN;
export const RAW_MAX = 64 * 1024 * 1024;

export const FLAG_DEFLATE = 1;
export const FLAG_HMAC = 2;
export const FLAG_EXPORT = 4;
export const FLAG_SAFETY = 8;

/** Constant embedded in the app; a deterrent, not a guarantee (docs/39 §3.2.2, plan §7.5). */
const APP_SECRET = utf8.encode("minik-ada/save-hmac/v1");

export interface SnapshotHeader {
  containerVer: number;
  flags: number;
  saveVersion: number;
  contentVersion: number;
  appBuild: number;
  createdAtMs: number;
  writtenAtMs: number;
  deviceId: string;
  seq: number;
  payloadLenStored: number;
  payloadLenRaw: number;
  playerId: string;
}

export interface EncodeSnapshotInput {
  root: unknown;
  saveVersion: number;
  contentVersion: string;
  appBuild: number;
  createdAtMs: number;
  writtenAtMs: number;
  deviceId: string;
  playerId: string;
  seq: number;
  extraFlags?: number;
}

export function hmacKeyFor(playerId: string): Uint8Array {
  return hkdf32(APP_SECRET, uuidToBytes(playerId), utf8.encode("save"));
}

function writeU64(dv: DataView, off: number, v: number): void {
  dv.setUint32(off, v >>> 0, true);
  dv.setUint32(off + 4, Math.floor(v / 2 ** 32), true);
}
function readU64(dv: DataView, off: number): number {
  return dv.getUint32(off, true) + dv.getUint32(off + 4, true) * 2 ** 32;
}

export function encodeSnapshot(input: EncodeSnapshotInput): Uint8Array {
  const raw = encodePayload(input.root);
  const stored = deflate(raw);
  const total = HEADER_LEN + stored.length + TRAILER_LEN;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MKS_MAGIC, true);
  dv.setUint16(4, CONTAINER_VER, true);
  dv.setUint16(6, FLAG_DEFLATE | FLAG_HMAC | (input.extraFlags ?? 0), true);
  dv.setUint32(8, input.saveVersion, true);
  dv.setUint32(12, encodeContentVersion(input.contentVersion), true);
  dv.setUint32(16, input.appBuild, true);
  writeU64(dv, 20, input.createdAtMs);
  writeU64(dv, 28, input.writtenAtMs);
  out.set(uuidToBytes(input.deviceId), 36);
  writeU64(dv, 52, input.seq);
  dv.setUint32(60, stored.length, true);
  dv.setUint32(64, raw.length, true);
  dv.setUint32(68, crc32c(stored), true);
  out.set(uuidToBytes(input.playerId), 72);
  dv.setUint32(88, 0, true);
  dv.setUint32(92, crc32c(out, 0, 92), true);
  out.set(stored, HEADER_LEN);
  const p = HEADER_LEN + stored.length;
  const digest = sha256(out.subarray(0, p));
  out.set(digest, p);
  out.set(hmacSha256(hmacKeyFor(input.playerId), digest), p + 32);
  dv.setUint32(p + 64, MKS_END, true);
  dv.setUint32(p + 68, total, true);
  return out;
}

export type SnapshotRead =
  | { kind: "ok"; header: SnapshotHeader; payload: unknown; sha256: Uint8Array; tampered: boolean }
  | { kind: "corrupt"; reason: string }
  | { kind: "newer"; header: SnapshotHeader };

export function readHeader(bytes: Uint8Array): SnapshotHeader | null {
  if (bytes.length < HEADER_LEN) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MKS_MAGIC) return null;
  if (dv.getUint32(92, true) !== crc32c(bytes, 0, 92)) return null;
  return {
    containerVer: dv.getUint16(4, true),
    flags: dv.getUint16(6, true),
    saveVersion: dv.getUint32(8, true),
    contentVersion: dv.getUint32(12, true),
    appBuild: dv.getUint32(16, true),
    createdAtMs: readU64(dv, 20),
    writtenAtMs: readU64(dv, 28),
    deviceId: bytesToUuid(bytes.subarray(36, 52)),
    seq: readU64(dv, 52),
    payloadLenStored: dv.getUint32(60, true),
    payloadLenRaw: dv.getUint32(64, true),
    playerId: bytesToUuid(bytes.subarray(72, 88)),
  };
}

/** Steps a)–f) of the recovery decision tree (docs/39 §3.6). Migration and schema are the caller's job. */
export function readSnapshot(bytes: Uint8Array, knownSaveVersion: number): SnapshotRead {
  if (bytes.length < MIN_LEN) return { kind: "corrupt", reason: "short" };
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(bytes.length - 8, true) !== MKS_END || dv.getUint32(bytes.length - 4, true) !== bytes.length) {
    return { kind: "corrupt", reason: "truncated" };
  }
  const header = readHeader(bytes);
  if (!header) return { kind: "corrupt", reason: "header" };
  if (header.containerVer > CONTAINER_VER || header.saveVersion > knownSaveVersion) return { kind: "newer", header };
  if (HEADER_LEN + header.payloadLenStored + TRAILER_LEN !== bytes.length) return { kind: "corrupt", reason: "length" };
  if (header.payloadLenRaw > RAW_MAX) return { kind: "corrupt", reason: "raw_max" };
  const stored = bytes.subarray(HEADER_LEN, HEADER_LEN + header.payloadLenStored);
  if (crc32c(stored) !== dv.getUint32(68, true)) return { kind: "corrupt", reason: "payload_crc" };
  const p = HEADER_LEN + header.payloadLenStored;
  const digest = sha256(bytes.subarray(0, p));
  if (!bytesEqual(digest, bytes.subarray(p, p + 32))) return { kind: "corrupt", reason: "sha256" };
  let tampered = false;
  if (header.flags & FLAG_HMAC) {
    tampered = !bytesEqual(hmacSha256(hmacKeyFor(header.playerId), digest), bytes.subarray(p + 32, p + 64));
  }
  let raw: Uint8Array;
  try {
    raw = header.flags & FLAG_DEFLATE ? inflate(stored, header.payloadLenRaw) : stored;
  } catch {
    return { kind: "corrupt", reason: "inflate" };
  }
  let payload: unknown;
  try {
    payload = decodePayload(raw);
  } catch {
    return { kind: "corrupt", reason: "msgpack" };
  }
  return { kind: "ok", header, payload, sha256: digest, tampered };
}
