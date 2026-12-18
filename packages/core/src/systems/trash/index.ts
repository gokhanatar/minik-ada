import { WallMs, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler } from "../../commands/types";
import { TRASH_AGE_MS } from "../../shared/trash";

/**
 * Recycle Bin maintenance (docs/14 §3.21, plan §4.10). The pure core knows no `Date`; the device
 * clock arrives as a command payload (`nowMs`), so replay gives the same result.
 *
 * - `trash.stamp`: stamps items that have no device-clock stamp (deletion time).
 * - `trash.sweep`: cold-start cleanup. If the device clock is behind the last seen value (the clock was set
 *   back), NO item is dropped on this launch; otherwise items aged >= 7 days are dropped. No duration is shown.
 * - `trash.empty`: permanent emptying; called only from the parent area.
 */

const Stamp = z.object({ nowMs: WallMs });
type Stamp = z.infer<typeof Stamp>;
const Empty = z.object({});

function stamped(root: SaveRoot, nowMs: number): SaveRoot {
  if (root.trash.every((e) => e.wall !== undefined)) return root;
  return { ...root, trash: root.trash.map((e) => (e.wall === undefined ? { ...e, wall: nowMs } : e)) };
}

export const trashStamp: CommandHandler<Stamp> = {
  type: "trash.stamp",
  schema: Stamp,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    return { root: stamped(root, p.nowMs), events: [], inverse: [] };
  },
};

export const trashSweep: CommandHandler<Stamp> = {
  type: "trash.sweep",
  schema: Stamp,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root, p) {
    const last = root.meta.lastSeenAt ?? 0;
    const rolledBack = p.nowMs < last;
    let r = stamped(root, p.nowMs);
    let dropped = 0;
    if (!rolledBack) {
      const keep = r.trash.filter((e) => e.wall === undefined || p.nowMs - e.wall < TRASH_AGE_MS);
      dropped = r.trash.length - keep.length;
      if (dropped > 0) r = { ...r, trash: keep };
    }
    const seen = Math.max(last, p.nowMs);
    if (seen !== last) r = { ...r, meta: { ...r.meta, lastSeenAt: seen } };
    return { root: r, events: dropped > 0 ? [{ type: "trash.swept", data: { dropped } }] : [], inverse: [] };
  },
};

export const trashEmpty: CommandHandler<z.infer<typeof Empty>> = {
  type: "trash.empty",
  schema: Empty,
  undoable: false,
  important: false,
  validate: () => null,
  apply(root) {
    return { root: root.trash.length === 0 ? root : { ...root, trash: [] }, events: [], inverse: [] };
  },
};

export const trashHandlers = [trashStamp, trashSweep, trashEmpty] as unknown as readonly CommandHandler[];
export { capTrash, TRASH_AGE_MS, TRASH_MAX, TRASH_WARN } from "../../shared/trash";
