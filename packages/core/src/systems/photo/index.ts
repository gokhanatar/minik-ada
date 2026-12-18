import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";

/**
 * Photo mode and share card records (docs/31 §3.13, docs/30 §3.3). The image file itself never enters
 * the save (album directory, docs/31 §3.11); these commands only emit "a shot was taken / a card was
 * produced" as an event. Quest progress (OBJECTIVE_EVENT_MAP `photo.taken`,
 * `sharecard.created`) and Island Notebook counters feed on these events; since the counter belongs to another
 * system's branch, it increments through a derived `collection.count`.
 *
 * Sharing is never tied to a reward (docs/30 §1.6): `sharecard.record` counts that the card was produced, not
 * whether it was sent out. Photo mode does not change game rules (docs/31 §1.4): no branch other than the
 * counter is written. Not undoable (the shot is in the album; undo does not delete it).
 */

export const PHOTO_RATIOS = ["9:16", "1:1", "4:5", "16:9"] as const;
export type PhotoRatioKey = (typeof PHOTO_RATIOS)[number];
export const PHOTO_SOURCES = ["island", "visit", "atelier"] as const;

/** Subject tags counted in the shot (e.g. "bench", "character"); the validator bounds the format. */
const Tag = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/);

const PhotoRecord = z.object({
  kind: z.enum(PHOTO_SOURCES),
  ratio: z.enum(PHOTO_RATIOS),
  subjects: z.array(Tag).max(32).default([]),
  /** Content index of the weekly theme / quest ID (docs/24 §3.2 rule 8); if absent, the dominant subject tag becomes the key. */
  taskKey: z.number().int().min(0).optional(),
});
type PhotoRecord = z.infer<typeof PhotoRecord>;

const CardRecord = z.object({
  template: z.string().regex(/^share\.card\.[a-z][a-z0-9_]*_\d{2}$/),
  ratio: z.enum(PHOTO_RATIOS),
});
type CardRecord = z.infer<typeof CardRecord>;

/** `cp.photo` (docs/24 §3.1, §3.2 rule 5): the first 3 shots saved at each AS give 30 CP. */
export const PHOTO_CP = 30;
export const PHOTO_QUOTA = 3;
/** Quota slot key per AS (`uniqueSeen`, progression.markUnique): when AS changes there are new keys, so the counter is effectively reset. */
const KEY_PHOTO = 3_000_000;

/** Novelty multiplier (docs/24 §3.2 rule 8): AS 21 and above; a key that already earned CP gives 15% of the base CP. */
export const PHOTO_NOVELTY_FROM_AS = 21;
const NOVELTY_REPEAT_PCT = 15;
/** Novelty key range: [2^28, 2^28 + 2^21); does not collide with the other `uniqueSeen` ranges (1e6..3e6, 2^29, 2^30). */
const KEY_NOVELTY = 2 ** 28;

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Dominant subject tag: the most frequent; on ties the first in lexicographic order (deterministic). null if there is no subject. */
export function dominantSubject(subjects: readonly string[]): string | null {
  const n = new Map<string, number>();
  for (const s of subjects) n.set(s, (n.get(s) ?? 0) + 1);
  let best: string | null = null;
  let bc = 0;
  for (const [s, k] of [...n.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    if (k > bc) {
      best = s;
      bc = k;
    }
  }
  return best;
}

/** Novelty key: `taskKey` if present, otherwise the dominant subject; null if neither (every shot counts as new). */
export function photoNoveltyKey(p: Pick<PhotoRecord, "subjects" | "taskKey">): number | null {
  if (p.taskKey !== undefined) return KEY_NOVELTY + (p.taskKey % 0x100000) * 2;
  const d = dominantSubject(p.subjects);
  return d === null ? null : KEY_NOVELTY + (fnv(d) & 0xfffff) * 2 + 1;
}

/** CP commands for this AS's first empty photo slot; empty if the quota is full or the shot does not count toward CP. */
function photoCp(root: Parameters<CommandHandler<PhotoRecord>["apply"]>[0], p: PhotoRecord): Command[] {
  // A Free Workshop shot produces nothing (docs/24 §3.2 rule 7).
  if (p.kind === "atelier") return [];
  const isl = root.islands[0];
  if (!isl) return [];
  const seen = new Set(isl.uniqueSeen);
  for (let slot = 0; slot < PHOTO_QUOTA; slot++) {
    const key = KEY_PHOTO + isl.level * 4 + slot;
    if (seen.has(key)) continue;
    const nk = isl.level >= PHOTO_NOVELTY_FROM_AS ? photoNoveltyKey(p) : null;
    const repeat = nk !== null && seen.has(nk);
    const cp = repeat ? Math.max(1, Math.floor((PHOTO_CP * NOVELTY_REPEAT_PCT) / 100)) : PHOTO_CP;
    const out: Command[] = [{ type: "progression.markUnique", payload: { defIx: key, cp, island: 0 } }];
    // A key becomes "seen" when it earns CP (a shot that earns no CP while the quota is full does not burn the key).
    if (nk !== null && !repeat) out.push({ type: "progression.markUnique", payload: { defIx: nk, cp: 0, island: 0 } });
    return out;
  }
  return [];
}

export const photoRecord: CommandHandler<PhotoRecord> = {
  type: "photo.record",
  schema: PhotoRecord as unknown as z.ZodType<PhotoRecord>,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    const subjects = [...new Set(p.subjects)].sort();
    const cp = photoCp(root, p);
    return {
      root,
      events: [{ type: "photo.taken", data: { kind: p.kind, ratio: p.ratio, subjects } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "photo_take", n: 1 } }, ...cp],
    };
  },
};

export const sharecardRecord: CommandHandler<CardRecord> = {
  type: "sharecard.record",
  schema: CardRecord,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    return {
      root,
      events: [{ type: "sharecard.created", data: { template: p.template, ratio: p.ratio } }],
      inverse: [],
      derived: [{ type: "collection.count", payload: { key: "share_card", n: 1 } }],
    };
  },
};

export const photoHandlers = [photoRecord, sharecardRecord];
