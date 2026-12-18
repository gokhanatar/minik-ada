/**
 * Support code (docs/43 §3.8): 12 characters Crockford base32 = 60 bits. No personal data; only
 * version, platform, device tier, system states (2 bits), the catalog index of the 2 most frequent error codes
 * and save health. Read out over the phone; `decodeSupportCode` returns the same summary on the support side.
 *
 * Bit layout (high to low): build 10 | content digest 10 | platform 2 | device tier 2 |
 * 8 systems x 2 | error1 7 | error2 7 | save health 4 | checksum 2.
 */

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const SUPPORT_CODE_LENGTH = 12;

export const DIAG_SYSTEMS = ["save", "store", "render", "audio", "i18n", "iap", "content", "input"] as const;
export type DiagSystem = (typeof DIAG_SYSTEMS)[number];
export type DiagStatus = "ok" | "degraded" | "failed" | "unknown";
const STATUSES: readonly DiagStatus[] = ["ok", "degraded", "failed", "unknown"];

export const PLATFORMS = ["web", "ios", "android", "other"] as const;
export type Platform = (typeof PLATFORMS)[number];

/**
 * Error code catalog: the index is part of the code, entries are only APPENDED. 0 = none, 127 = outside the catalog.
 * Sources in 1.0: rejected command codes (core `reject`) and save/audio/store error codes.
 */
export const ERROR_CATALOG: readonly string[] = [
  "bad_payload",
  "gate_required",
  "insufficient",
  "unknown_command",
  "save.write.io",
  "save.write.disk_full",
  "audio.unlock",
  "iap.unavailable",
  "render.context_lost",
  "feature_failed",
  "free_text_locked",
  "locked",
];
const OTHER_ERROR = 127;

export interface DiagSummary {
  appBuild: number;
  contentVersion: string;
  platform: Platform;
  /** 0 unknown, 1 low, 2 mid, 3 flagship (docs/46 `DeviceInfo.tier`). */
  deviceTier: number;
  status: Partial<Record<DiagSystem, DiagStatus>>;
  /** Error codes in frequency order (the first two go into the code). */
  topErrors: readonly string[];
  /** 0 = healthy; number of quarantined objects (saturates at 15). */
  saveHealth: number;
}

export interface DecodedSupport {
  appBuild: number;
  contentHash: number;
  platform: Platform;
  deviceTier: number;
  status: Record<DiagSystem, DiagStatus>;
  topErrors: string[];
  saveHealth: number;
}

/** 10-bit digest of the content version (FNV-1a). */
export function contentHash10(v: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 0x01000193) >>> 0;
  return (h ^ (h >>> 10) ^ (h >>> 20)) & 0x3ff;
}

const errIndex = (code: string | undefined): number => {
  if (!code) return 0;
  const i = ERROR_CATALOG.indexOf(code);
  return i >= 0 ? i + 1 : OTHER_ERROR;
};

const popcount = (x: bigint): number => {
  let n = 0;
  for (let v = x; v > 0n; v >>= 1n) n += Number(v & 1n);
  return n;
};

export function encodeSupportCode(d: DiagSummary): string {
  const fields: Array<[number, number]> = [
    [d.appBuild & 0x3ff, 10],
    [contentHash10(d.contentVersion), 10],
    [Math.max(0, PLATFORMS.indexOf(d.platform)), 2],
    [Math.min(3, Math.max(0, d.deviceTier | 0)), 2],
    ...DIAG_SYSTEMS.map((s): [number, number] => [STATUSES.indexOf(d.status[s] ?? "unknown"), 2]),
    [errIndex(d.topErrors[0]), 7],
    [errIndex(d.topErrors[1]), 7],
    [Math.min(15, Math.max(0, d.saveHealth | 0)), 4],
  ];
  let x = 0n;
  for (const [v, bits] of fields) x = (x << BigInt(bits)) | BigInt(v);
  x = (x << 2n) | BigInt(popcount(x) & 3);
  let out = "";
  for (let i = SUPPORT_CODE_LENGTH - 1; i >= 0; i--) out += ALPHABET[Number((x >> BigInt(i * 5)) & 31n)];
  return out;
}

/** Support side: decodes the code; Crockford leniency (I/L -> 1, O -> 0, spaces/hyphens ignored). null if corrupt. */
export function decodeSupportCode(text: string): DecodedSupport | null {
  const clean = text.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
  if (clean.length !== SUPPORT_CODE_LENGTH) return null;
  let x = 0n;
  for (const ch of clean) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    x = (x << 5n) | BigInt(v);
  }
  const check = Number(x & 3n);
  x >>= 2n;
  if ((popcount(x) & 3) !== check) return null;
  const take = (bits: number): number => {
    const v = Number(x & ((1n << BigInt(bits)) - 1n));
    x >>= BigInt(bits);
    return v;
  };
  const saveHealth = take(4);
  const e2 = take(7);
  const e1 = take(7);
  const st = DIAG_SYSTEMS.map(() => take(2)).reverse();
  const deviceTier = take(2);
  const platform = PLATFORMS[take(2)]!;
  const contentHash = take(10);
  const appBuild = take(10);
  const status = {} as Record<DiagSystem, DiagStatus>;
  DIAG_SYSTEMS.forEach((s, i) => (status[s] = STATUSES[st[i]!]!));
  const name = (i: number) => (i === OTHER_ERROR ? "other" : (ERROR_CATALOG[i - 1] ?? "other"));
  const topErrors = [e1, e2].filter((i) => i > 0).map(name);
  return { appBuild, contentHash, platform, deviceTier, status, topErrors, saveHealth };
}

/** Most frequent error codes from the counter (ties broken by code; deterministic). */
export function topErrorCodes(counts: ReadonlyMap<string, number>, n = 2): string[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, n)
    .map(([k]) => k);
}
