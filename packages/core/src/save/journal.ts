import type { TxRecord } from "../commands/dispatch";
import { bytesToUuid, decodePayload, encodePayload, uuidToBytes } from "./codec";
import { crc32c } from "./hash";

/**
 * Command journal `.mkj` (docs/39 §3.3): 40-byte header + consecutive records.
 * A truncated tail is normal (the process died while writing): the valid prefix is used.
 *
 * Record bodies:
 *  kind=1: [gestureId, gameMs, [[type, payload], ...], check, flags]  (flags: bit0 important, bit1 written to the undo stack)
 *  kind=4: [dir, gestureId, gameMs, check, stack, entry?]  (redo entry for out-of-session replay; ADR 0004)
 */

export const MKJ_MAGIC = 0x4a4b4e4d; // "MNKJ" little-endian
export const MKJ_HEADER_LEN = 40;

export interface JournalHeader {
  saveVersion: number;
  baseSeq: number;
  deviceId: string;
}

export function encodeJournalHeader(h: JournalHeader): Uint8Array {
  const out = new Uint8Array(MKJ_HEADER_LEN);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MKJ_MAGIC, true);
  dv.setUint16(4, 1, true);
  dv.setUint16(6, 0, true);
  dv.setUint32(8, h.saveVersion, true);
  dv.setUint32(12, h.baseSeq >>> 0, true);
  dv.setUint32(16, Math.floor(h.baseSeq / 2 ** 32), true);
  out.set(uuidToBytes(h.deviceId), 20);
  dv.setUint32(36, crc32c(out, 0, 36), true);
  return out;
}

export function encodeRecord(r: TxRecord): Uint8Array {
  const body =
    r.kind === 1
      ? encodePayload([r.gestureId, r.gameMs, r.commands.map((c) => [c.type, c.payload]), r.check, (r.important ? 1 : 0) | (r.undo ? 2 : 0)])
      : encodePayload([r.dir ?? 0, r.gestureId, r.gameMs, r.check, r.stack ?? "island", ...(r.dir === 1 ? [(r.commands[0]?.payload as { entry?: unknown })?.entry ?? null] : [])]);
  const len = 1 + body.length;
  const out = new Uint8Array(4 + 8 + 1 + body.length + 4);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, len, true);
  dv.setUint32(4, r.seq >>> 0, true);
  dv.setUint32(8, Math.floor(r.seq / 2 ** 32), true);
  out[12] = r.kind;
  out.set(body, 13);
  dv.setUint32(13 + body.length, crc32c(out, 0, 13 + body.length), true);
  return out;
}

export interface JournalRead {
  header: JournalHeader | null;
  records: TxRecord[];
  /** There was a truncated/corrupt tail after the valid prefix. */
  truncated: boolean;
}

export function readJournal(bytes: Uint8Array): JournalRead {
  if (bytes.length < MKJ_HEADER_LEN) return { header: null, records: [], truncated: bytes.length > 0 };
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MKJ_MAGIC || dv.getUint32(36, true) !== crc32c(bytes, 0, 36)) {
    return { header: null, records: [], truncated: true };
  }
  const header: JournalHeader = {
    saveVersion: dv.getUint32(8, true),
    baseSeq: dv.getUint32(12, true) + dv.getUint32(16, true) * 2 ** 32,
    deviceId: bytesToUuid(bytes.subarray(20, 36)),
  };
  const records: TxRecord[] = [];
  let off = MKJ_HEADER_LEN;
  let truncated = false;
  while (off < bytes.length) {
    if (off + 4 > bytes.length) {
      truncated = true;
      break;
    }
    const len = dv.getUint32(off, true);
    const end = off + 4 + 8 + len + 4;
    if (len < 1 || end > bytes.length) {
      truncated = true;
      break;
    }
    if (dv.getUint32(end - 4, true) !== crc32c(bytes, off, end - 4)) {
      truncated = true;
      break;
    }
    const seq = dv.getUint32(off + 4, true) + dv.getUint32(off + 8, true) * 2 ** 32;
    const kind = bytes[off + 12]!;
    let rec: TxRecord | null;
    try {
      rec = decodeBody(seq, kind, decodePayload(bytes.subarray(off + 13, end - 4)));
    } catch {
      rec = null;
    }
    if (rec) records.push(rec);
    else if (kind === 1 || kind === 4) {
      truncated = true;
      break;
    }
    off = end;
  }
  return { header, records, truncated };
}

function decodeBody(seq: number, kind: number, body: unknown): TxRecord | null {
  if (!Array.isArray(body)) return null;
  if (kind === 1) {
    const [gestureId, gameMs, cmds, check, important] = body as [number, number, [string, unknown][], [number, number, number], number];
    return { seq, kind: 1, gestureId, gameMs, commands: cmds.map(([type, payload]) => ({ type, payload })), important: (important & 1) === 1, undo: (important & 2) === 2, check };
  }
  if (kind === 4) {
    const [dir, gestureId, gameMs, check, stack, entry] = body as [0 | 1, number, number, [number, number, number], "island" | "editor", unknown];
    const cmd = dir === 0 ? { type: "history.undo", payload: { stack } } : { type: "history.redo", payload: { stack, entry } };
    return { seq, kind: 4, dir, stack, gestureId, gameMs, commands: [cmd], important: false, undo: false, check };
  }
  return null; // 2 session start, 3 snapshot marker: not replayed
}
