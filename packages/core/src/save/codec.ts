import { decode as mpDecode, encode as mpEncode } from "@msgpack/msgpack";
import { deflateSync, inflateSync } from "fflate";
import { findNonInteger } from "../shared/invariants";

/**
 * Payload encoding (docs/39 §3.2.1): MessagePack, map keys in object order
 * (schema declaration order), shortest integer, floats banned, text NFC.
 */

export const DEFLATE_LEVEL = 6;

export class FloatInPayloadError extends Error {
  constructor(readonly path: string) {
    super(`kayıt yükünde tamsayı olmayan sayı: ${path}`);
  }
}

function nfc(value: unknown): unknown {
  if (typeof value === "string") return /[^ -~]/.test(value) ? value.normalize("NFC") : value;
  if (Array.isArray(value)) return value.map(nfc);
  if (value !== null && typeof value === "object" && !(value instanceof Uint8Array)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = nfc(v);
    return out;
  }
  return value;
}

export function encodePayload(value: unknown): Uint8Array {
  const bad = findNonInteger(value);
  if (bad) throw new FloatInPayloadError(bad.path);
  return mpEncode(nfc(value), { ignoreUndefined: true });
}

export function decodePayload(bytes: Uint8Array): unknown {
  return mpDecode(bytes, { useBigInt64: false });
}

export function deflate(raw: Uint8Array): Uint8Array {
  return deflateSync(raw, { level: DEFLATE_LEVEL });
}

/** The inflated size is known in advance; the output buffer is allocated at that size (deflate bomb protection). */
export function inflate(stored: Uint8Array, rawLen: number): Uint8Array {
  const out = new Uint8Array(rawLen);
  const res = inflateSync(stored, { out });
  if (res.length !== rawLen) throw new Error(`açılmış boyut uyuşmuyor: ${res.length} != ${rawLen}`);
  return res;
}

export function uuidToBytes(uuid: string): Uint8Array {
  const hex = uuid.replace(/-/g, "");
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToUuid(b: Uint8Array): string {
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function encodeContentVersion(v: string): number {
  const [maj = 0, min = 0, pat = 0] = v.split(".").map((x) => Number(x) | 0);
  return ((maj & 0xfff) << 20) | ((min & 0x3ff) << 10) | (pat & 0x3ff);
}

/** UTF-8 encoder; core does not depend on environment APIs (TextEncoder). */
export const utf8 = {
  encode(s: string): Uint8Array {
    const out: number[] = [];
    for (const ch of s) {
      const c = ch.codePointAt(0)!;
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return Uint8Array.from(out);
  },
};
