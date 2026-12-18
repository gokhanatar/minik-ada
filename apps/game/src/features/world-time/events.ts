import { CONFIRMABLE, event, groundYU, terrainOf, validatePlacement, type Command, type ContentLookup } from "@minik/core";
import { PARCEL_CELLS, type EventDef, type SaveRoot } from "@minik/schema";

/**
 * Calendar events (docs/28 §3.3): at startup and on return to foreground, by the device's local date,
 * `event.pendingCommands` (closing first, then opening). Token points and temporary
 * decoration spots (`place`) for the open command are chosen here: free cells near the island center
 * that the validator accepts (deterministic scan; no randomness).
 */

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

/** Device date; in development it can be changed with `?date=YYYY-MM-DD`. */
export function deviceDate(now: Date, override: string | null): DateParts {
  const m = override ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(override) : null;
  if (m) return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

type Place = { ref: string; pos: [number, number, number]; yaw: number };

/** Sorts the island's open cells outward from the center. */
function cellsByDistance(root: SaveRoot): Array<[number, number]> {
  const island = root.islands[0];
  if (!island) return [];
  const cells: Array<[number, number]> = [];
  for (const p of island.parcels) {
    for (let z = 1; z < PARCEL_CELLS - 1; z++) for (let x = 1; x < PARCEL_CELLS - 1; x++) cells.push([p.px * PARCEL_CELLS + x, p.pz * PARCEL_CELLS + z]);
  }
  const cx = island.parcels.reduce((a, p) => a + (p.px + 0.5) * PARCEL_CELLS, 0) / Math.max(1, island.parcels.length);
  const cz = island.parcels.reduce((a, p) => a + (p.pz + 0.5) * PARCEL_CELLS, 0) / Math.max(1, island.parcels.length);
  // Ring starting 3 cells from the center: so nothing lands right next to the house/starter objects.
  const d = (c: [number, number]) => Math.abs(Math.hypot(c[0] + 0.5 - cx, c[1] + 0.5 - cz) - 4);
  return cells.sort((a, b) => d(a) - d(b) || a[1] - b[1] || a[0] - b[0]);
}

/**
 * Spots for the definition's token points + temporary decorations. Each spot is validated together with
 * the previously chosen ones (no two objects on the same cell); an item with no spot found is skipped.
 */
export function choosePlaces(root: SaveRoot, content: ContentLookup, def: EventDef): Place[] {
  const wants: string[] = [];
  for (const n of [...(def.tokenNodes ?? []), ...(def.tempDecor ?? [])]) for (let i = 0; i < n.count; i++) wants.push(n.id);
  if (wants.length === 0) return [];
  const island = root.islands[0];
  if (!island) return [];
  const t = terrainOf(island);
  const used = new Set<string>();
  const out: Place[] = [];
  const cells = cellsByDistance(root);
  for (const ref of wants) {
    for (const [x, z] of cells) {
      // Keep the surroundings of chosen spots free (two cells apart).
      if ([...used].some((k) => {
        const [ux, uz] = k.split(",").map(Number) as [number, number];
        return Math.abs(ux - x) < 3 && Math.abs(uz - z) < 3;
      })) continue;
      const level = t.level(x, z);
      if (level < 0) continue;
      const pos: [number, number, number] = [x * 16 + 8, groundYU(level), z * 16 + 8];
      const v = validatePlacement(root, content, { ref, transform: { pos, yaw: 0, scale: [4, 4, 4] } }, { fast: true });
      if (!CONFIRMABLE.has(v.status)) continue;
      used.add(`${x},${z}`);
      out.push({ ref, pos, yaw: 0 });
      break;
    }
  }
  return out;
}

/**
 * Applies the pending event commands. If spot selection is rejected on open, it is retried without changing the island
 * (`place: []`). Returns: the kinds of commands applied.
 */
export function runPendingEvents(
  store: { getRoot(): SaveRoot; dispatch(c: Command, origin: "system"): { ok: boolean; code?: string } },
  content: ContentLookup,
  date: DateParts,
  log?: (ev: string, data: Record<string, string | number | boolean>) => void,
): string[] {
  const done: string[] = [];
  for (const cmd of event.pendingCommands(store.getRoot(), content, date)) {
    let c = cmd;
    if (cmd.type === "event.open") {
      const p = cmd.payload as { event: string };
      const def = content.get<EventDef>(p.event);
      const place = def ? choosePlaces(store.getRoot(), content, def) : [];
      c = { type: cmd.type, payload: { ...(cmd.payload as object), place } };
    }
    let r = store.dispatch(c, "system");
    if (!r.ok && cmd.type === "event.open") r = store.dispatch(cmd, "system");
    log?.(r.ok ? "event_applied" : "event_rejected", { type: cmd.type, event: (cmd.payload as { event?: string }).event ?? "", code: r.ok ? "" : (r.code ?? "") });
    if (r.ok) done.push(cmd.type);
  }
  return done;
}
