import {
  encodeSnapshot,
  exportFullBackup,
  importIsland,
  readSnapshot,
  replaceProfile,
  restoreFromImport,
  savePaths,
  settings,
  toPersisted,
  type ExportOptions,
  type ImportContent,
  type ImportReason,
  type Log,
  type Storage,
} from "@minik/core";
import { SAVE_VERSION, type SaveRoot } from "@minik/schema";

/**
 * Pure/storage work of the save lifecycle (docs/66 İP-01; docs/39 §3.6, docs/41 §3.4-3.6):
 * no DOM, Babylon or Svelte; tests run with an in-memory `Storage`. Screens and file picking
 * live in `index.ts` / `file-io.ts` / `boot-screens.ts`.
 */

export type SaveProblem = "broken" | "old" | "newer" | "notBackup" | "failed";

/** Import rejection -> illustrated error kind (textless card). */
export function problemOf(reason: ImportReason | null): SaveProblem {
  switch (reason) {
    case "newer_container":
    case "newer_save":
    case "newer_content":
    case "newer_format":
      return "newer";
    case "migration_failed":
      return "old";
    case "wrong_kind":
      return "notBackup";
    default:
      return "broken";
  }
}

export interface CardData {
  level: number;
  objects: number;
  playMin: number;
}

export function cardOf(root: SaveRoot, islandIx = 0): CardData {
  const isl = root.islands[islandIx];
  return { level: isl?.level ?? 1, objects: isl?.objects.length ?? 0, playMin: Math.floor(root.meta.playTimeMs / 60_000) };
}

export interface ImportCheck {
  content: ImportContent;
  contentVersion: string;
  nameFilter?: (text: string) => boolean;
  gameMs?: number;
}

export type Inspected = { ok: true; profile: SaveRoot; unverified: boolean; card: CardData; thumb: Uint8Array | null } | { ok: false; problem: SaveProblem; reason: string };

/** File validation pipeline (core `importIsland`); only a full backup (`island_full`) is restored. */
export function inspectImport(bytes: Uint8Array, c: ImportCheck): Inspected {
  let res: ReturnType<typeof importIsland>;
  try {
    res = importIsland(bytes, { content: c.content, contentVersion: c.contentVersion, ...(c.nameFilter ? { nameFilter: c.nameFilter } : {}), ...(c.gameMs !== undefined ? { gameMs: c.gameMs } : {}) });
  } catch (e) {
    // The pipeline should not throw; still, a "corrupt file" card rather than a crash.
    return { ok: false, problem: "broken", reason: `throw:${String(e).slice(0, 60)}` };
  }
  if (!res.ok) return { ok: false, problem: problemOf(res.report.reason), reason: res.report.reason ?? "unknown" };
  if (!res.profile) return { ok: false, problem: "notBackup", reason: "no_profile" };
  return { ok: true, profile: res.profile, unverified: res.report.unverified, card: cardOf(res.profile), thumb: res.report.header?.thumb ?? null };
}

export function buildExport(root: SaveRoot, o: ExportOptions): Uint8Array {
  return exportFullBackup(toPersisted(root), o);
}

/**
 * In-game restore: identity rules (`restoreFromImport`) + automatic backup of the current island
 * and an atomic new snapshot (`replaceProfile`). The caller stops the save manager first.
 */
export async function applyImport(o: { storage: Storage; current: SaveRoot; profile: SaveRoot; unverified: boolean; appBuild: number; nowMs: number; log?: Log }) {
  const current = toPersisted(o.current);
  const next = restoreFromImport(current, o.profile, { unverified: o.unverified });
  return replaceProfile({ storage: o.storage, current, next, appBuild: o.appBuild, nowMs: o.nowMs, ...(o.log ? { log: o.log } : {}) });
}

function encode(root: SaveRoot, appBuild: number, nowMs: number): Uint8Array {
  return encodeSnapshot({
    root,
    saveVersion: SAVE_VERSION,
    contentVersion: root.meta.contentVersion,
    appBuild,
    createdAtMs: root.meta.createdAt,
    writtenAtMs: nowMs,
    deviceId: root.meta.deviceId,
    playerId: root.meta.playerId,
    seq: root.meta.seq,
  });
}

/** Write to a temp file -> read back -> validate -> rename (docs/39 §3.4). */
export async function writeVerified(storage: Storage, path: string, bytes: Uint8Array): Promise<boolean> {
  const tmp = `${path}.tmp`;
  if (!(await storage.write(tmp, bytes, true)).ok) {
    await storage.remove(tmp);
    return false;
  }
  const back = await storage.read(tmp);
  if (!back.ok || back.value.length !== bytes.length || readSnapshot(back.value, SAVE_VERSION).kind === "corrupt") {
    await storage.remove(tmp);
    return false;
  }
  if (!(await storage.rename(tmp, path)).ok) return false;
  const dir = path.slice(0, path.lastIndexOf("/"));
  if (dir) await storage.syncDir(dir);
  return true;
}

/**
 * Recovery screen (docs/39 §3.6.4): when no valid candidate is left, the snapshot and logs in the `slot0` root
 * are moved under `corrupt/` (not deleted), so the new root does not mix with the old log.
 */
export async function archiveSlot(storage: Storage, nowMs: number): Promise<number> {
  const list = await storage.list(savePaths.SLOT);
  if (!list.ok) return 0;
  let moved = 0;
  for (const name of list.value) {
    if (!savePaths.SNAP_RE.test(name) && !savePaths.JOURNAL_RE.test(name) && !name.endsWith(".tmp")) continue;
    const from = `${savePaths.SLOT}/${name}`;
    const bytes = await storage.read(from);
    if (bytes.ok && !(await storage.write(`${savePaths.CORRUPT}/archived-${nowMs}-${name}`, bytes.value, true)).ok) continue;
    await storage.remove(from);
    moved++;
  }
  return moved;
}

/** New root from recovery: old files are archived and the root is written as the newest snapshot. */
export async function writeRecoveredRoot(storage: Storage, root: SaveRoot, appBuild: number, nowMs: number): Promise<boolean> {
  await archiveSlot(storage, nowMs);
  return writeVerified(storage, `${savePaths.SLOT}/${savePaths.snapName(root.meta.seq)}`, encode(toPersisted(root), appBuild, nowMs));
}

/** `.minik` restore from the recovery screen: onto a new profile base with this device's identity. */
export async function restoreOnRecovery(o: { storage: Storage; base: SaveRoot; profile: SaveRoot; unverified: boolean; appBuild: number; nowMs: number }): Promise<boolean> {
  const next = restoreFromImport(o.base, o.profile, { unverified: o.unverified });
  return writeRecoveredRoot(o.storage, next, o.appBuild, o.nowMs);
}

// --- "Verilerimi sil" (delete my data) (settings.dataWipe) ---

export type WipeFlow = ReturnType<typeof settings.dataWipe.start>;
export type WipeOp = ReturnType<typeof settings.dataWipe.ops>[number];

/** `remove_dir`: Storage cannot delete directories; known subdirectories are emptied too. */
const SUBDIRS: Record<string, readonly string[]> = {
  [savePaths.SLOT]: [savePaths.DAILY, savePaths.NAMED, savePaths.SAFETY, savePaths.CORRUPT],
};

async function removeDir(storage: Storage, dir: string): Promise<void> {
  for (const d of [...(SUBDIRS[dir] ?? []), dir]) {
    const list = await storage.list(d);
    if (list.ok) for (const n of list.value) await storage.remove(`${d}/${n}`);
  }
}

/**
 * File work of the wipe step (core `dataWipe.ops`). `new_profile` is not done here: with empty directories
 * startup falls into the `fresh` branch and sets up a profile with a new identity (nothing carries over from the old save).
 */
export async function runWipeOps(storage: Storage, ops: readonly WipeOp[], backup: () => Uint8Array): Promise<boolean> {
  for (const op of ops) {
    switch (op.op) {
      case "write_backup":
        if (!(await writeVerified(storage, op.path, backup()))) return false;
        break;
      case "write_marker":
        if (!(await storage.write(op.path, new Uint8Array([1]), true)).ok) return false;
        break;
      case "remove_dir":
        await removeDir(storage, op.path);
        break;
      case "remove":
        await storage.remove(op.path);
        break;
      case "new_profile":
        break;
    }
  }
  return true;
}

export function wipeBackupBytes(root: SaveRoot, appBuild: number, nowMs: number): Uint8Array {
  return encode(toPersisted(root), appBuild, nowMs);
}

const ERASE_OPS = settings.dataWipe.ops({ step: "erase", code: null, wrong: 0, backupPath: null, failed: false });
const MARKER = ERASE_OPS.find((o) => o.op === "write_marker")!.path;

/** Startup: if a wipe was interrupted (marker file exists), the wipe work is completed from the start, idempotently. */
export async function finishPendingWipe(storage: Storage, log?: Log): Promise<boolean> {
  const marker = await storage.stat(MARKER);
  if (!marker.ok) return false;
  await runWipeOps(storage, ERASE_OPS, () => new Uint8Array());
  log?.event("save", "wipe_resumed");
  return true;
}

/** Support code (docs/39 §3.6.4): 8 characters = build + error class + short digest; no personal data. */
export function supportCode(appBuild: number, kind: "newer" | "recovery", detail: readonly string[]): string {
  let h = 0x811c9dc5;
  for (const s of detail) for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  const A = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
  let out = A[appBuild % A.length]! + (kind === "newer" ? "N" : "R");
  for (let i = 0; i < 6; i++) {
    out += A[h % A.length]!;
    h = Math.floor(h / A.length);
  }
  return out;
}
