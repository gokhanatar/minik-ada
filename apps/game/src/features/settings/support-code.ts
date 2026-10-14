/**
 * Destek kodu (docs/43 §3.8): 12 karakter Crockford base32 = 60 bit. Kişisel veri yok; yalnızca
 * sürüm, platform, cihaz katmanı, sistem durumları (2 bit), en sık 2 hata kodunun katalog indeksi
 * ve kayıt sağlığı. Telefonda okunur; `decodeSupportCode` destek tarafında aynı özeti geri verir.
 *
 * Bit düzeni (yüksekten alçağa): derleme 10 | içerik özeti 10 | platform 2 | cihaz katmanı 2 |
 * 8 sistem x 2 | hata1 7 | hata2 7 | kayıt sağlığı 4 | denetim 2.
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
 * Hata kodu kataloğu: indeks kodun parçasıdır, yalnızca SONA eklenir. 0 = yok, 127 = katalog dışı.
 * 1.0'da kaynak: reddedilen komut kodları (core `reject`) ve kayıt/ses/mağaza hata kodları.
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
  /** 0 bilinmiyor, 1 düşük, 2 orta, 3 amiral (docs/46 `DeviceInfo.tier`). */
  deviceTier: number;
  status: Partial<Record<DiagSystem, DiagStatus>>;
  /** Sıklık sırasıyla hata kodları (ilk ikisi koda girer). */
  topErrors: readonly string[];
  /** 0 = sağlıklı; karantinadaki nesne sayısı (15'te doyar). */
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

/** İçerik sürümünün 10 bitlik özeti (FNV-1a). */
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

/** Destek tarafı: kodu çözer; Crockford gevşekliği (I/L -> 1, O -> 0, boşluk/tire yok sayılır). Bozuksa null. */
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

/** Sayaçtan en sık hata kodları (eşitlikte koda göre; belirleyici). */
export function topErrorCodes(counts: ReadonlyMap<string, number>, n = 2): string[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, n)
    .map(([k]) => k);
}
