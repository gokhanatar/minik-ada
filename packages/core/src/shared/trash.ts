/** Recycle Bin limits (docs/14 §3.21, plan §4.10). */
export const TRASH_MAX = 200;
/** Yellow badge threshold: once the bin is this full, a warning is shown before the oldest items drop. */
export const TRASH_WARN = 180;
/** How long an item stays in the bin (device clock, ms). */
export const TRASH_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** When the bin is full the oldest items drop; deletion is never refused. */
export function capTrash<T>(trash: readonly T[]): T[] {
  return trash.length > TRASH_MAX ? trash.slice(trash.length - TRASH_MAX) : [...trash];
}
