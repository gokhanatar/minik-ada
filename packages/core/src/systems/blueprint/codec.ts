import { decode as mpDecode } from "@msgpack/msgpack";
import { PlanBody } from "@minik/schema";
import { deflateSync, inflateSync } from "fflate";
import { encodePayload } from "../../save/codec";
import { crc32c } from "../../save/hash";

/**
 * Offline blueprint code (docs/14 §3.18.3, docs/30 §3.4). Envelope:
 *   envVer (1) | flags (1) | inflated size (LEB128) | raw deflate(MessagePack(body)) | CRC-32C (4, LE)
 * Text code: `MNK1-` + Crockford base32(envelope). The Crockford alphabet (0-9, A-Z; no I, L, O, U)
 * fits the QR alphanumeric mode, resists letter confusion and is case-insensitive.
 * File (`.minikplan`): `MNKP` + envelope. The decode pipeline stops at the first error; no partial loads;
 * since the inflated size is written in the envelope, the output buffer is bounded in advance (compression bomb).
 */

export const ENVELOPE_VERSION = 1;
export const PLAN_TEXT_PREFIX = `MNK${ENVELOPE_VERSION}-`;
export const PLAN_FILE_MAGIC = "MNKP";
export const PLAN_TEXT_MAX = 24_000;
export const PLAN_FILE_MAX = 64 * 1024;
export const PLAN_RAW_MAX = 512 * 1024;
/** QR version 40, error correction M, alphanumeric mode capacity (characters). */
export const PLAN_QR_TEXT_MAX = 3391;
/** Blueprint compression level (docs/14 §3.18.2); fixed: same body -> same bytes. */
export const PLAN_DEFLATE_LEVEL = 9;

export type PlanDecodeCode = "too_large" | "not_a_plan" | "newer_envelope" | "corrupt" | "schema";
export type PlanDecode = { ok: true; body: PlanBody } | { ok: false; code: PlanDecodeCode; detail?: string };

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const DECODE: Readonly<Record<string, number>> = (() => {
  const m: Record<string, number> = {};
  for (let i = 0; i < ALPHABET.length; i++) m[ALPHABET[i]!] = i;
  m["I"] = 1;
  m["L"] = 1;
  m["O"] = 0;
  return m;
})();

export function base32Encode(bytes: Uint8Array): string {
  const out: string[] = [];
  let buf = 0;
  let bits = 0;
  for (const b of bytes) {
    buf = ((buf << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out.push(ALPHABET[(buf >>> bits) & 31]!);
    }
  }
  if (bits > 0) out.push(ALPHABET[(buf << (5 - bits)) & 31]!);
  return out.join("");
}

/** null on an invalid character or nonzero padding bits. Hyphens are ignored. */
export function base32Decode(s: string): Uint8Array | null {
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s.toUpperCase()) {
    if (ch === "-") continue;
    const v = DECODE[ch];
    if (v === undefined) return null;
    buf = ((buf << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >>> bits) & 0xff);
    }
  }
  if (bits >= 5 || (buf & ((1 << bits) - 1)) !== 0) return null;
  return Uint8Array.from(out);
}

function varint(n: number): number[] {
  const out: number[] = [];
  let v = n;
  do {
    let b = v & 0x7f;
    v = Math.floor(v / 128);
    if (v > 0) b |= 0x80;
    out.push(b);
  } while (v > 0);
  return out;
}

export interface EnvelopeFlags {
  drawings: boolean;
  moving: boolean;
  modules: boolean;
}

function flagsOf(body: PlanBody): number {
  const rows = [...body[5], ...body[6].flatMap((m) => m[0])];
  const moving = rows.some((r) => (r[14]?.[1].length ?? 0) > 0);
  return (body[8].length > 0 ? 1 : 0) | (moving ? 2 : 0) | (body[6].length > 0 ? 4 : 0);
}

export function encodeEnvelope(body: PlanBody): Uint8Array {
  const raw = encodePayload(body);
  const packed = deflateSync(raw, { level: PLAN_DEFLATE_LEVEL });
  const head = [ENVELOPE_VERSION, flagsOf(body), ...varint(raw.length)];
  const out = new Uint8Array(head.length + packed.length + 4);
  out.set(head, 0);
  out.set(packed, head.length);
  const crc = crc32c(out, 0, out.length - 4);
  const at = out.length - 4;
  out[at] = crc & 0xff;
  out[at + 1] = (crc >>> 8) & 0xff;
  out[at + 2] = (crc >>> 16) & 0xff;
  out[at + 3] = (crc >>> 24) & 0xff;
  return out;
}

export function encodePlanCode(body: PlanBody): string {
  return PLAN_TEXT_PREFIX + base32Encode(encodeEnvelope(body));
}

export function encodePlanFile(body: PlanBody): Uint8Array {
  const env = encodeEnvelope(body);
  const out = new Uint8Array(4 + env.length);
  for (let i = 0; i < 4; i++) out[i] = PLAN_FILE_MAGIC.charCodeAt(i);
  out.set(env, 4);
  return out;
}

export function planFlags(bytes: Uint8Array): EnvelopeFlags {
  const f = bytes[1] ?? 0;
  return { drawings: (f & 1) !== 0, moving: (f & 2) !== 0, modules: (f & 4) !== 0 };
}

function depthOk(v: unknown, d: number): boolean {
  if (d > 8) return false;
  if (Array.isArray(v)) return v.every((x) => depthOk(x, d + 1));
  if (v !== null && typeof v === "object") return Object.values(v).every((x) => depthOk(x, d + 1));
  return true;
}

export function decodeEnvelope(bytes: Uint8Array): PlanDecode {
  if (bytes.length > PLAN_FILE_MAX) return { ok: false, code: "too_large" };
  if (bytes.length < 8) return { ok: false, code: "corrupt", detail: "short" };
  const env = bytes[0]!;
  if (env === 0) return { ok: false, code: "corrupt", detail: "version" };
  if (env > ENVELOPE_VERSION) return { ok: false, code: "newer_envelope" };
  const n = bytes.length;
  const stored = (bytes[n - 4]! | (bytes[n - 3]! << 8) | (bytes[n - 2]! << 16) | (bytes[n - 1]! << 24)) >>> 0;
  if (crc32c(bytes, 0, n - 4) !== stored) return { ok: false, code: "corrupt", detail: "crc" };
  let rawLen = 0;
  let pos = 2;
  for (let shift = 1; ; shift *= 128) {
    if (pos >= n - 4 || shift > 128 * 128 * 128) return { ok: false, code: "corrupt", detail: "length" };
    const b = bytes[pos++]!;
    rawLen += (b & 0x7f) * shift;
    if ((b & 0x80) === 0) break;
  }
  if (rawLen > PLAN_RAW_MAX) return { ok: false, code: "too_large", detail: "raw" };
  if (rawLen === 0) return { ok: false, code: "corrupt", detail: "empty" };
  let raw: Uint8Array;
  try {
    raw = inflateSync(bytes.subarray(pos, n - 4), { out: new Uint8Array(rawLen) });
  } catch {
    return { ok: false, code: "corrupt", detail: "inflate" };
  }
  if (raw.length !== rawLen) return { ok: false, code: "corrupt", detail: "inflate_len" };
  let value: unknown;
  try {
    value = mpDecode(raw, { maxStrLength: 256, maxBinLength: 0, maxArrayLength: 4096, maxMapLength: 64, maxExtLength: 0, useBigInt64: false });
  } catch {
    return { ok: false, code: "corrupt", detail: "msgpack" };
  }
  if (!depthOk(value, 0)) return { ok: false, code: "corrupt", detail: "depth" };
  const parsed = PlanBody.safeParse(value);
  if (!parsed.success) return { ok: false, code: "schema", detail: parsed.error.issues[0]?.path.join(".") ?? "" };
  return { ok: true, body: parsed.data };
}

export function decodePlanCode(text: string): PlanDecode {
  if (text.length > PLAN_TEXT_MAX) return { ok: false, code: "too_large" };
  const s = text.replace(/\s+/g, "").toUpperCase();
  const m = /^MNK(\d{1,3})-/.exec(s);
  if (!m) return { ok: false, code: "not_a_plan" };
  if (Number(m[1]) > ENVELOPE_VERSION) return { ok: false, code: "newer_envelope" };
  if (Number(m[1]) < 1) return { ok: false, code: "not_a_plan" };
  const bytes = base32Decode(s.slice(m[0].length));
  if (!bytes) return { ok: false, code: "corrupt", detail: "base32" };
  return decodeEnvelope(bytes);
}

export function decodePlanFile(bytes: Uint8Array): PlanDecode {
  if (bytes.length > PLAN_FILE_MAX + 4) return { ok: false, code: "too_large" };
  for (let i = 0; i < 4; i++) if (bytes[i] !== PLAN_FILE_MAGIC.charCodeAt(i)) return { ok: false, code: "not_a_plan" };
  return decodeEnvelope(bytes.subarray(4));
}

/** File -> text code (the import command takes a text code). */
export function planFileToCode(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;
  for (let i = 0; i < 4; i++) if (bytes[i] !== PLAN_FILE_MAGIC.charCodeAt(i)) return null;
  return PLAN_TEXT_PREFIX + base32Encode(bytes.subarray(4));
}
