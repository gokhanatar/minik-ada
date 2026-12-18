import { decode as mpDecode } from "@msgpack/msgpack";
import { Emblem, int, NameStatus } from "@minik/schema";
import { z } from "zod";
import { deflate, encodePayload, inflate, utf8 } from "./codec";
import { bytesEqual, hkdf32, hmacSha256, sha256 } from "./hash";

/**
 * `.minik` container (docs/41 §4.1): export file, embedded sample island and visit payload.
 *
 *   0  "MNKA" | 4 containerVer u8 | 5 kind u8 | 6 flags u16 | 8 headerLen u32 | 12 header (MessagePack, uncompressed)
 *   12+H sectionCount u8 | section: tag(4) compLen u32 rawLen u32 sha256(32, over the compressed data) data
 *   last 32: HMAC-SHA256(K_kap, from the start up to here)
 *
 * Numbers are little-endian. The MAC is bound to the app (not the device): what is written on iOS verifies on Android.
 * It is a tamper indicator, not a guarantee (docs/42 §3.6).
 */

export const MINIK_MAGIC = 0x414b4e4d; // "MNKA" little-endian
export const MINIK_CONTAINER_VER = 1;
export const MINIK_MIME = "application/x-minik-island";
export const MINIK_EXT = ".minik";

export const MINIK_KIND = { island_full: 1, island_snapshot: 2 } as const;
export type MinikKind = keyof typeof MINIK_KIND;

export const MINIK_FLAG_PRIV = 1;
export const MINIK_FLAG_JRNL = 2;
export const MINIK_FLAG_DRAWINGS = 4;

/** Constants from docs/41 §3.6 and §8. */
export const MINIK_LIMITS = {
  fileMax: 24 * 1024 * 1024,
  headerMax: 64 * 1024,
  snapRawMax: 24 * 1024 * 1024,
  privRawMax: 8 * 1024 * 1024,
  depth: 16,
  collection: 65_536,
  nodes: 2_000_000,
  strMax: 1024 * 1024,
} as const;

const SECTION_HEAD = 4 + 4 + 4 + 32;
const MAC_LEN = 32;

/** K_kap = HKDF(K_gömülü, "container-v1") (docs/42 §3.6). Constant; identical on every install. */
const K_KAP = hkdf32(utf8.encode("minik-ada/app-key/v1"), utf8.encode("minik"), utf8.encode("container-v1"));

/** Uncompressed header: so a preview card can be drawn without unpacking the file (docs/41 §4.2). */
export const MinikHeader = z.looseObject({
  kind: z.enum(["island_full", "island_snapshot"]),
  saveVersion: int().min(1),
  contentVersion: z.string().max(16),
  appVersion: z.string().max(32),
  platform: z.enum(["ios", "android", "web", "build"]),
  exportedAt: int().min(0),
  island: z.looseObject({ name: z.looseObject({ text: z.string().max(64).optional(), emblem: Emblem, status: NameStatus }) }),
  as: int().min(1).max(40),
  playTimeSec: int().min(0),
  objectCount: int().min(0),
  thumb: z.custom<Uint8Array>((v) => v instanceof Uint8Array && v.length <= 24 * 1024).optional(),
});
export type MinikHeader = z.infer<typeof MinikHeader>;

export interface MinikParts {
  kind: MinikKind;
  header: MinikHeader;
  snap: unknown;
  priv?: unknown;
  flags?: number;
}

const TAGS = ["SNAP", "PRIV", "JRNL"] as const;
type Tag = (typeof TAGS)[number];

function tagBytes(tag: Tag): Uint8Array {
  return utf8.encode(tag);
}

export function encodeMinik(p: MinikParts): Uint8Array {
  const header = encodePayload(p.header);
  const sections: [Tag, Uint8Array][] = [["SNAP", encodePayload(p.snap)]];
  if (p.priv !== undefined) sections.push(["PRIV", encodePayload(p.priv)]);
  const packed = sections.map(([tag, raw]) => ({ tag, raw, comp: deflate(raw) }));
  const total = 12 + header.length + 1 + packed.reduce((n, s) => n + SECTION_HEAD + s.comp.length, 0) + MAC_LEN;
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, MINIK_MAGIC, true);
  dv.setUint8(4, MINIK_CONTAINER_VER);
  dv.setUint8(5, MINIK_KIND[p.kind]);
  dv.setUint16(6, (p.flags ?? 0) | (p.priv !== undefined ? MINIK_FLAG_PRIV : 0), true);
  dv.setUint32(8, header.length, true);
  out.set(header, 12);
  let o = 12 + header.length;
  dv.setUint8(o++, packed.length);
  for (const s of packed) {
    out.set(tagBytes(s.tag), o);
    dv.setUint32(o + 4, s.comp.length, true);
    dv.setUint32(o + 8, s.raw.length, true);
    out.set(sha256(s.comp), o + 12);
    out.set(s.comp, o + SECTION_HEAD);
    o += SECTION_HEAD + s.comp.length;
  }
  out.set(hmacSha256(K_KAP, out.subarray(0, o)), o);
  return out;
}

export type MinikFailure = "too_large" | "not_a_minik" | "newer_container" | "corrupt";

export type MinikRead =
  | { ok: true; kind: MinikKind; flags: number; header: unknown; sections: Partial<Record<Tag, unknown>>; unverified: boolean }
  | { ok: false; reason: MinikFailure; detail: string };

const fail = (reason: MinikFailure, detail: string): MinikRead => ({ ok: false, reason, detail });

/**
 * Bounded MessagePack decoding (step 6): the collection cap is enforced in the decoder, depth and total node count
 * in an iterative walk (no stack overflow). Corrupt input returns null instead of throwing.
 */
export function decodeBounded(bytes: Uint8Array): { ok: true; value: unknown } | { ok: false; detail: string } {
  let value: unknown;
  try {
    value = mpDecode(bytes, {
      useBigInt64: false,
      maxArrayLength: MINIK_LIMITS.collection,
      maxMapLength: MINIK_LIMITS.collection,
      maxStrLength: MINIK_LIMITS.strMax,
      maxBinLength: MINIK_LIMITS.snapRawMax,
      maxExtLength: 0,
    });
  } catch (e) {
    return { ok: false, detail: `msgpack: ${String(e).slice(0, 80)}` };
  }
  const stack: [unknown, number][] = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const [v, d] = stack.pop()!;
    if (++nodes > MINIK_LIMITS.nodes) return { ok: false, detail: "nodes" };
    if (v === null || typeof v !== "object" || v instanceof Uint8Array) continue;
    if (d >= MINIK_LIMITS.depth) return { ok: false, detail: "depth" };
    const children = Array.isArray(v) ? v : Object.values(v);
    for (const c of children) stack.push([c, d + 1]);
  }
  return { ok: true, value };
}

/** Container steps 1–6 of the import validation pipeline (docs/41 §3.6). Pure; never throws. */
export function readMinik(bytes: Uint8Array): MinikRead {
  if (bytes.length > MINIK_LIMITS.fileMax) return fail("too_large", String(bytes.length));
  if (bytes.length < 12 + 1 + MAC_LEN) return fail("not_a_minik", "short");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MINIK_MAGIC) return fail("not_a_minik", "magic");
  if (dv.getUint8(4) > MINIK_CONTAINER_VER) return fail("newer_container", String(dv.getUint8(4)));
  if (dv.getUint8(4) < 1) return fail("not_a_minik", "containerVer");
  const kindByte = dv.getUint8(5);
  const kind = (Object.keys(MINIK_KIND) as MinikKind[]).find((k) => MINIK_KIND[k] === kindByte);
  if (!kind) return fail("not_a_minik", "kind");
  const flags = dv.getUint16(6, true);
  const headerLen = dv.getUint32(8, true);
  if (headerLen > MINIK_LIMITS.headerMax || 12 + headerLen + 1 + MAC_LEN > bytes.length) return fail("corrupt", "header_len");

  // Whether the section table is within bounds; whether the hashes match (step 3).
  let o = 12 + headerLen;
  const count = dv.getUint8(o++);
  const end = bytes.length - MAC_LEN;
  const raw: { tag: Tag; comp: Uint8Array; rawLen: number }[] = [];
  for (let i = 0; i < count; i++) {
    if (o + SECTION_HEAD > end) return fail("corrupt", "section_head");
    const tag = String.fromCharCode(bytes[o]!, bytes[o + 1]!, bytes[o + 2]!, bytes[o + 3]!) as Tag;
    const compLen = dv.getUint32(o + 4, true);
    const rawLen = dv.getUint32(o + 8, true);
    if (!TAGS.includes(tag)) return fail("corrupt", "tag");
    if (o + SECTION_HEAD + compLen > end) return fail("corrupt", "section_len");
    const comp = bytes.subarray(o + SECTION_HEAD, o + SECTION_HEAD + compLen);
    if (!bytesEqual(sha256(comp), bytes.subarray(o + 12, o + 44))) return fail("corrupt", `sha256_${tag}`);
    if (raw.some((s) => s.tag === tag)) return fail("corrupt", "dup_section");
    raw.push({ tag, comp, rawLen });
    o += SECTION_HEAD + compLen;
  }
  if (o !== end) return fail("corrupt", "trailing");
  if (!raw.some((s) => s.tag === "SNAP")) return fail("corrupt", "no_snap");
  const hasPriv = raw.some((s) => s.tag === "PRIV");
  if (hasPriv !== (kind === "island_full") || hasPriv !== ((flags & MINIK_FLAG_PRIV) !== 0)) return fail("corrupt", "priv_kind");

  // Step 4: a MAC mismatch is not a rejection, it is a flag.
  const unverified = !bytesEqual(hmacSha256(K_KAP, bytes.subarray(0, end)), bytes.subarray(end));

  const head = decodeBounded(bytes.subarray(12, 12 + headerLen));
  if (!head.ok) return fail("corrupt", `header_${head.detail}`);

  // Steps 5–6: capped inflation, bounded decoding.
  const sections: Partial<Record<Tag, unknown>> = {};
  for (const s of raw) {
    if (s.tag === "JRNL") continue; // Island Diary images are 1.1 (docs/63); 1.0 does not read them.
    const cap = s.tag === "PRIV" ? MINIK_LIMITS.privRawMax : MINIK_LIMITS.snapRawMax;
    if (s.rawLen > cap) return fail("too_large", `${s.tag}_raw`);
    let data: Uint8Array;
    try {
      data = inflate(s.comp, s.rawLen);
    } catch {
      return fail("corrupt", `inflate_${s.tag}`);
    }
    const dec = decodeBounded(data);
    if (!dec.ok) return fail("corrupt", `${s.tag}_${dec.detail}`);
    sections[s.tag] = dec.value;
  }
  return { ok: true, kind, flags, header: head.value, sections, unverified };
}

/** Header only, for the preview card (without unpacking sections). null if corrupt. */
export function readMinikHeader(bytes: Uint8Array): MinikHeader | null {
  if (bytes.length < 12 + 1 + MAC_LEN || bytes.length > MINIK_LIMITS.fileMax) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== MINIK_MAGIC) return null;
  const headerLen = dv.getUint32(8, true);
  if (headerLen > MINIK_LIMITS.headerMax || 12 + headerLen > bytes.length) return null;
  const head = decodeBounded(bytes.subarray(12, 12 + headerLen));
  if (!head.ok) return null;
  const parsed = MinikHeader.safeParse(head.value);
  return parsed.success ? parsed.data : null;
}
