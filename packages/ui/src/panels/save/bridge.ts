/**
 * Save panels bridge (docs/66 İP-01): the `parent.backup` and `parent.wipe` panels know nothing about files,
 * storage or the gate; the game feature (`apps/game/src/features/save`) implements this
 * interface. This way the İP-02 parent area opens the panels by ID only (no arguments).
 */

/** Island summary card: thumbnail (if any) + numbers; no text. */
export interface SaveCard {
  /** Island Level (AS). */
  level: number;
  objects: number;
  /** Playtime (minutes). */
  playMin: number;
  /** Thumbnail (data/blob URL); if missing, a drawing is shown. */
  thumb: string | null;
}

/** Pictured error types: corrupt file, old (not migratable), newer version, a file that is not a backup (view only). */
export type SaveProblem = "broken" | "old" | "newer" | "notBackup" | "failed";

export type ImportPick = { ok: true; incoming: SaveCard; current: SaveCard } | { ok: false; problem: SaveProblem };

export type ExportOutcome = "shared" | "saved" | "cancelled" | "failed";

export type WipeConfirm = "wrong" | "cancelled" | "failed" | "done";

export interface SaveBridge {
  /** Card of the current island. */
  current(): Promise<SaveCard>;
  /** Parent gate; true if passed. */
  gate(scope: "import_export" | "delete_data"): Promise<boolean>;
  /** Full backup (`island_full`) export: share sheet or file download. */
  exportFile(): Promise<ExportOutcome>;
  /** Exports the diagnostics log as a plain text file (manual only; never sent on its own). If missing, the button is not drawn. */
  exportDiag?(): Promise<ExportOutcome>;
  /** Pick file + validate (writes no save). null on cancel. Must be called from inside the tap (file picker). */
  pickImport(): Promise<ImportPick | null>;
  /** Replace with the chosen file: the current island is first backed up automatically, then the game reopens. */
  confirmImport(): Promise<{ ok: true } | { ok: false; problem: SaveProblem }>;
  /** Forget the pending selection. */
  dropImport(): void;
  /** Wipe flow: after the gate is passed, summary confirmation -> 4-digit code. */
  wipeBegin(): Promise<{ code: string } | null>;
  /** Code entry; if correct, automatic backup + delete + new profile (the game reopens). */
  wipeConfirm(input: string): Promise<WipeConfirm>;
  wipeCancel(): void;
}

let bridge: SaveBridge | null = null;

export function setSaveBridge(b: SaveBridge | null): void {
  bridge = b;
}

export function getSaveBridge(): SaveBridge | null {
  return bridge;
}
