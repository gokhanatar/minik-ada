import { IslandObjectTuple, SaveRoot, type QuarantineEntry } from "@minik/schema";
import { levelForCp } from "../shared/progression";

/**
 * Post-load item-level schema + plausibility check (docs/39 §3.6 h–k, §3.6.3, §3.8).
 * What can be repaired is repaired, an item that cannot is quarantined; no silent deletion.
 */

export const OBJECTS_HARD_MAX = 20_000;
export const QUARANTINE_BULK_THRESHOLD = 200;
export const UNDO_PERSIST = 20;
export const LEDGER_MAX = 200;
export const TRASH_MAX = 200;

export interface SanityNote {
  code: string;
  detail: string;
}

export type SanityResult =
  | { ok: true; root: SaveRoot; notes: SanityNote[]; quarantined: number }
  | { ok: false; reason: "schema" | "too_many_objects" | "bulk_quarantine"; detail: string };

type Raw = Record<string, unknown>;

export function sanitize(raw: Raw, gameMs: number, asCap = 40): SanityResult {
  const notes: SanityNote[] = [];
  const quarantine: QuarantineEntry[] = Array.isArray(raw["quarantine"]) ? [...(raw["quarantine"] as QuarantineEntry[])] : [];
  const before = quarantine.length;

  // i) Item level: invalid island objects go to quarantine; the island still loads.
  const islands = Array.isArray(raw["islands"]) ? (raw["islands"] as Raw[]) : null;
  let totalObjects = 0;
  const cleanIslands = islands?.map((isl) => {
    if (!isl || typeof isl !== "object" || !Array.isArray(isl["objects"])) return isl;
    const kept: unknown[] = [];
    for (const o of isl["objects"] as unknown[]) {
      if (IslandObjectTuple.safeParse(o).success) kept.push(o);
      else quarantine.push({ kind: "islandObject", reason: "schema", at: gameMs, raw: o });
    }
    totalObjects += kept.length;
    return { ...isl, objects: kept };
  });

  if (totalObjects > OBJECTS_HARD_MAX) return { ok: false, reason: "too_many_objects", detail: String(totalObjects) };
  if (quarantine.length - before > QUARANTINE_BULK_THRESHOLD) return { ok: false, reason: "bulk_quarantine", detail: String(quarantine.length - before) };

  const candidate = { ...raw, ...(cleanIslands ? { islands: cleanIslands } : {}), quarantine };

  // h) Root envelope schema.
  const parsed = SaveRoot.safeParse(candidate);
  if (!parsed.success) return { ok: false, reason: "schema", detail: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  let root = parsed.data;

  // P01: uid benzersiz, nextUid > max(uid).
  let maxUid = 0;
  for (const isl of root.islands) {
    const seen = new Set<number>();
    const objs = isl.objects.filter((o) => {
      if (seen.has(o[0])) {
        quarantine.push({ kind: "islandObject", reason: "P01_duplicate_uid", at: gameMs, raw: o });
        return false;
      }
      seen.add(o[0]);
      if (o[0] > maxUid) maxUid = o[0];
      return true;
    });
    if (objs.length !== isl.objects.length) root = { ...root, islands: root.islands.map((i) => (i === isl ? { ...i, objects: objs } : i)) };
  }
  if (root.meta.nextUid <= maxUid) {
    notes.push({ code: "P01", detail: `nextUid ${root.meta.nextUid} -> ${maxUid + 1}` });
    root = { ...root, meta: { ...root.meta, nextUid: maxUid + 1 } };
  }

  // P09: level is recomputed from cp.
  root = {
    ...root,
    islands: root.islands.map((i) => {
      const lvl = levelForCp(i.cp, asCap);
      if (lvl !== i.level) notes.push({ code: "P09", detail: `level ${i.level} -> ${lvl}` });
      return lvl === i.level ? i : { ...i, level: lvl };
    }),
  };

  // P14: tavanlar.
  if (root.trash.length > TRASH_MAX) root = { ...root, trash: root.trash.slice(-TRASH_MAX) };
  if (root.undo.length > UNDO_PERSIST) root = { ...root, undo: root.undo.slice(-UNDO_PERSIST) };
  if (root.wallet.ledger.length > LEDGER_MAX) root = { ...root, wallet: { ...root.wallet, ledger: root.wallet.ledger.slice(-LEDGER_MAX) } };

  root = { ...root, quarantine };
  return { ok: true, root, notes, quarantined: quarantine.length - before };
}

/** Before writing to the save: only the last UNDO_PERSIST undo steps are kept (docs/39 §3.11). */
export function toPersisted(root: SaveRoot): SaveRoot {
  return root.undo.length > UNDO_PERSIST ? { ...root, undo: root.undo.slice(-UNDO_PERSIST) } : root;
}
