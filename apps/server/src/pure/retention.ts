import { MS, RETENTION } from "../config";

/**
 * Saklama sureleri icin Firestore TTL alani (uyum U-03, docs/33 s3.11). Birincil temizlik `runCleanup` (zamanlanmis is, zaman alanlarina
 * bakar); `expireAt` (Timestamp) Firestore TTL ilkesiyle isin aksamasina karsi YEDEK aglardir: sure + `ttlGraceMs` sonra platform siler.
 * `FirestoreDb` baglayicisi yazarken `withTtl` uygular ve sayisal `expireAt` degerini Timestamp'e cevirir (okurken geri ms yapar).
 * Yapilandirma dosyasi `firestore.indexes.json` `fieldOverrides[].ttl` ile ESLESIR (`retention.test.ts` denetler). DEPLOY EDILMEZ.
 */

export interface TtlRule {
  /** Koleksiyon KIMLIGI (belge yolunun sondan ikinci parcasi): `visits`, alt koleksiyon icin `inbox`/`stickers`. */
  collection: string;
  /** Saklama suresi (ms); `ttlGraceMs` eklenir. */
  ms: number;
  /** Taban zamani tasiyan sayisal alan (ms); yoksa yazma ani. */
  from?: string;
}

export const TTL_RULES: readonly TtlRule[] = [
  { collection: "visits", ms: RETENTION.visitsMs, from: "createdAtMs" },
  { collection: "reactions", ms: RETENTION.reactionsMs, from: "createdAtMs" },
  { collection: "inbox", ms: RETENTION.reactionsMs, from: "at" },
  { collection: "stickers", ms: RETENTION.showcaseReactionMs, from: "at" },
  { collection: "reports", ms: RETENTION.reportsMs, from: "createdAtMs" },
  { collection: "idempotency", ms: RETENTION.idempotencyMs, from: "at" },
  { collection: "rateLimits", ms: MS.day, from: "windowStart" },
  { collection: "moderationDecisions", ms: RETENTION.moderationRecordsMs, from: "at" },
  { collection: "appeals", ms: RETENTION.moderationRecordsMs, from: "createdAt" },
  { collection: "auditLog", ms: RETENTION.moderationRecordsMs, from: "at" },
  { collection: "pairings", ms: RETENTION.pairingMs, from: "expiresAt" },
  { collection: "parentCodes", ms: RETENTION.pairingMs, from: "expiresAt" },
];

/**
 * `expireAt` ISTEMEYEN ama TTL ilkesi olan koleksiyonlar: bu belgelerde alani acik yazan kod vardir (olusturmada sure bilinmez ya da belge
 * acik kalemdir): `showcaseEntries` (hafta sonu + arsiv), `moderationQueue` (yalniz karara baglaninca), `deletionRequests` (tamamlaninca).
 */
export const TTL_EXPLICIT: readonly string[] = ["showcaseEntries", "moderationQueue", "deletionRequests"];

/** Tum TTL ilkesi olan koleksiyon kimlikleri (yapilandirma dosyasi bununla eslesir). */
export const TTL_COLLECTIONS: readonly string[] = [...TTL_RULES.map((r) => r.collection), ...TTL_EXPLICIT];

/** Belge yolunun koleksiyon kimligi (`a/b` -> `a`; `a/b/c/d` -> `c`). */
export const collectionIdOf = (path: string): string => {
  const parts = path.split("/");
  return parts[parts.length - 2] ?? "";
};

/** Belge `expireAt` tasimiyorsa kurala gore doldurur (sayisal ms); kurali olmayan koleksiyona dokunmaz. Girdiyi degistirmez. */
export function withTtl<T extends object>(path: string, data: T, nowMs: number): T & { expireAt?: number } {
  const d = data as Record<string, unknown>;
  if (typeof d["expireAt"] === "number") return data;
  const rule = TTL_RULES.find((r) => r.collection === collectionIdOf(path));
  if (!rule) return data;
  const base = rule.from && typeof d[rule.from] === "number" ? (d[rule.from] as number) : nowMs;
  return { ...data, expireAt: base + rule.ms + RETENTION.ttlGraceMs };
}
