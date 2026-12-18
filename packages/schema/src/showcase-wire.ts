import { z } from "zod";
import { PLAN_ID_RE, PlanAudienceWire, PlanCategoryWire, PlanItemWire, PlanRejectKindWire, PlanStatusWire } from "./plan-wire";
import { ProfileCardWire } from "./social-wire";
import { RequestId } from "./sync-wire";

/**
 * Weekly theme showcase, Explore and curation WIRE contract (B5; ADR 0010, docs/28 §3.7, docs/29 §3.11, docs/32 §3.7, docs/33).
 * The client (`services-firebase`), the server (`apps/server`) and the fake server use the SAME schemas.
 *
 * DECISION (ADR 0010): there is NO ranking, score, vote count or "most"; a reaction is only a ready-made sticker (`stickerLeave` pattern) and is never
 * shown as a number anywhere. No schema in this file carries a field like `rank`, `score`, `votes`, `likes`, `count` (`.strict()` + test).
 * Showcase = a plan or (in-game) photo submitted to that week's theme; only an item that passed moderation is visible to others.
 */

const Id = z.string().min(1).max(128);

// ---- Week and theme ------------------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;
/** Day number of 1970-01-05 (Monday): same as core `EPOCH_MONDAY` (docs/28 §8). */
const EPOCH_MONDAY_DAY = 4;
/** Number of embedded weekly themes (evt.weekly.themes_01, docs/28 §3.7). */
export const WEEKLY_THEME_COUNT = 52;

/** Continuous week index starting on Monday (UTC day; server time). Same as core `weekOfMs`. */
export const weekOfMs = (ms: number): number => Math.floor((Math.floor(ms / DAY_MS) - EPOCH_MONDAY_DAY) / 7);
/** Week -> theme slot (`mod 52`); same as core `themeSlot`. */
export const themeSlotOfWeek = (week: number, len: number = WEEKLY_THEME_COUNT): number => (len <= 0 ? 0 : ((week % len) + len) % len);
/** End of the week (ms; week boundary): moment of moving to the archive. */
export const weekEndMs = (week: number): number => (week * 7 + 7 + EPOCH_MONDAY_DAY) * DAY_MS;

// ---- Photo upload (Storage) -----------------------------------------------------------------------------------

export const SHOWCASE_PHOTO_CONTENT_TYPE = "image/jpeg";
/** Showcase photo cap: the client produces a ~640 px JPEG; above 192 KB is rejected. */
export const SHOWCASE_PHOTO_MAX_BYTES = 192 * 1024;
export const SHOWCASE_ENTRY_ID_RE = PLAN_ID_RE;
/** Upload path; the rules (storage.rules), server and client use the SAME path. */
export const showcaseIncomingPath = (playerId: string, entryId: string): string => `showcase-incoming/${playerId}/${entryId}.jpg`;
/** Path of the published (approved) showcase photo; only the server writes it. */
export const showcasePhotoPath = (entryId: string): string => `showcase/${entryId}/photo.jpg`;

// ---- Item ------------------------------------------------------------------------------------------------------------

export const ShowcaseKindWire = z.enum(["plan", "photo"]);
export type ShowcaseKindWire = z.infer<typeof ShowcaseKindWire>;

/** Number of ready-made stickers (docs/29 §3.10): same pattern as `STICKER_COUNT`; there is a test matching the server constant. */
export const SHOWCASE_STICKER_MAX = 8;

export const ShowcaseItemWire = z
  .object({
    entryId: Id,
    ownerId: Id,
    /** Continuous week index; the theme is resolved on the client with `weeklyThemeOfWeek` (the server does not know theme keys). */
    week: z.number().int(),
    kind: ShowcaseKindWire,
    /** For the `plan` kind: the plan referred to (take-to-shelf depends on it). */
    planId: z.string().regex(PLAN_ID_RE).optional(),
    status: PlanStatusWire,
    audience: PlanAudienceWire,
    /** For the `plan` kind: part count. */
    parts: z.number().int().nonnegative().optional(),
    publishedAt: z.number().nonnegative(),
    /** Only `rejected` and only to the owner (category; no free explanation). */
    reason: PlanRejectKindWire.optional(),
    /** Someone else's item: the owner's card (emblem + closed-set nickname; free nickname to an adult viewer). Curated/stranger: null. */
    owner: ProfileCardWire.nullable().optional(),
    /** This item is mine. */
    mine: z.boolean().optional(),
    /** The sticker I left (0..7); absent if none. */
    myReaction: z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1).optional(),
    /** ONLY to the owner: received sticker TYPES (unique, sorted IDs). There is NO count, ratio or who left it. */
    received: z.array(z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1)).max(SHOWCASE_STICKER_MAX).optional(),
  })
  .strict();
export type ShowcaseItemWire = z.infer<typeof ShowcaseItemWire>;

// ---- Calls ---------------------------------------------------------------------------------------------------------

/**
 * `showcaseSubmit({requestId, planId, audience?})`: submits your own PUBLISHED (`approved`) plan to this week's showcase. Photo submission
 * is a Storage upload (`showcaseIncomingPath`, `planPublish` pattern); the decision is on the server. `audience` defaults to `friends`; `public`
 * only for a verified adult and always with human review. At most `SHOWCASE_PER_WEEK` items per week.
 */
export const SHOWCASE_PER_WEEK = 3;
export const ShowcaseSubmitRequest = z.object({ requestId: RequestId, planId: z.string().regex(PLAN_ID_RE), audience: PlanAudienceWire.optional() }).strict();
export type ShowcaseSubmitRequest = z.infer<typeof ShowcaseSubmitRequest>;
export const ShowcaseSubmitResponse = z.object({ entryId: Id, week: z.number().int(), status: PlanStatusWire }).strict();
export type ShowcaseSubmitResponse = z.infer<typeof ShowcaseSubmitResponse>;

/**
 * `showcaseList({scope})`: `week` = this week's visible showcase (your own items in any status + approved items of others), `archive` = APPROVED
 * items of past weeks (read-only, no reactions), `mine` = only your own items (every week, every status).
 */
export const ShowcaseListRequest = z.object({ scope: z.enum(["week", "archive", "mine"]) }).strict();
export type ShowcaseListRequest = z.infer<typeof ShowcaseListRequest>;
export const ShowcaseListResponse = z.object({ week: z.number().int(), items: z.array(ShowcaseItemWire) }).strict();
export type ShowcaseListResponse = z.infer<typeof ShowcaseListResponse>;

/** `showcaseReact({requestId, entryId, sticker})`: ready-made sticker (docs/29 §3.10). On someone else's visible item of this week; one per item (it changes). */
export const ShowcaseReactRequest = z.object({ requestId: RequestId, entryId: Id, sticker: z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1) }).strict();
export type ShowcaseReactRequest = z.infer<typeof ShowcaseReactRequest>;

/** `showcaseRemove({entryId})`: the owner withdraws the item at once (document, file and open review record are deleted). */
export const ShowcaseRemoveRequest = z.object({ entryId: Id }).strict();
export type ShowcaseRemoveRequest = z.infer<typeof ShowcaseRemoveRequest>;

/**
 * `discoverList({category?})`: Explore. NO search and no free text; browsing by category only. The server decides the audience (the client
 * is not trusted): under 13 (and 13-17) see only curated + kid-safe-marked items and APPROVED friend plans; an adult
 * sees curated + `public` approved + friend plans. Items are `PlanItemWire` (no score/ranking/vote field).
 */
export const DiscoverListRequest = z.object({ category: PlanCategoryWire.optional() }).strict();
export type DiscoverListRequest = z.infer<typeof DiscoverListRequest>;
/** At most this many items are returned (no paging; order is meaningless). */
export const DISCOVER_MAX_ITEMS = 60;
export const DiscoverListResponse = z.object({ items: z.array(PlanItemWire).max(DISCOVER_MAX_ITEMS) }).strict();
export type DiscoverListResponse = z.infer<typeof DiscoverListResponse>;

/**
 * `moderationCurate`: moderator only. Adds/removes an approved plan (or showcase item) to/from the curated selection; `kidSafe` = "suitable for kids"
 * (only these in Explore for under 13). `category` optional (closed set).
 */
export const ModerationCurateRequest = z
  .object({ targetType: z.enum(["plan", "showcase"]), targetId: Id, curated: z.boolean(), kidSafe: z.boolean().optional(), category: PlanCategoryWire.optional() })
  .strict();
export type ModerationCurateRequest = z.infer<typeof ModerationCurateRequest>;
export const ModerationCurateResponse = z.object({ curated: z.boolean(), kidSafe: z.boolean() }).strict();
export type ModerationCurateResponse = z.infer<typeof ModerationCurateResponse>;

/** Ban on ranking/score/vote fields (single list for tests): no wire shape may carry one of these keys. */
export const FORBIDDEN_RANK_KEYS = ["rank", "score", "votes", "vote", "likes", "like", "points", "count", "popularity", "trending", "top", "winner", "place"] as const;

// ---- Photo validation (the server and the fake server use the SAME function) ---------------------------------------------------

export const SHOWCASE_PHOTO_MIN_SIDE = 64;
export const SHOWCASE_PHOTO_MAX_SIDE = 1024;

export type PhotoCheck = { ok: true; width: number; height: number } | { ok: false; code: "not_a_photo" | "too_large" | "photo_metadata" | "photo_dimensions" };

/**
 * Showcase photo (JPEG) check: magic byte (SOI), end (EOI), size cap, edge limit and METADATA ban. A file with EXIF (APP1: location, device,
 * time), IPTC (APP13) or comment (COM) segments is rejected: the client produces it from a canvas (no metadata), the server still validates.
 * Pixel content is not interpreted here; content review is human (every showcase photo is `pending` -> moderator).
 */
export function inspectShowcasePhoto(bytes: Uint8Array): PhotoCheck {
  if (bytes.length > SHOWCASE_PHOTO_MAX_BYTES) return { ok: false, code: "too_large" };
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { ok: false, code: "not_a_photo" };
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return { ok: false, code: "not_a_photo" };
  let i = 2;
  let size: { w: number; h: number } | null = null;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return { ok: false, code: "not_a_photo" };
    const marker = bytes[i + 1]!;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (bytes[i + 2]! << 8) | bytes[i + 3]!;
    if (len < 2 || i + 2 + len > bytes.length) return { ok: false, code: "not_a_photo" };
    if (marker === 0xe1 || marker === 0xed || marker === 0xfe) return { ok: false, code: "photo_metadata" };
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof && len >= 8) size = { h: (bytes[i + 5]! << 8) | bytes[i + 6]!, w: (bytes[i + 7]! << 8) | bytes[i + 8]! };
    if (marker === 0xda) break;
    i += 2 + len;
  }
  if (!size) return { ok: false, code: "not_a_photo" };
  const side = (n: number): boolean => n >= SHOWCASE_PHOTO_MIN_SIDE && n <= SHOWCASE_PHOTO_MAX_SIDE;
  if (!side(size.w) || !side(size.h)) return { ok: false, code: "photo_dimensions" };
  return { ok: true, width: size.w, height: size.h };
}
