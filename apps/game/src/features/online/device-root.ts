import type { SaveRoot } from "@minik/schema";

/**
 * The sync service's `device.setRoot(root)` call has two distinct meanings (`packages/services-firebase/src/sync.ts`):
 *  1. PUSH ACKNOWLEDGEMENT: after a successful upstream push only sync metadata (`meta.sync`: version vector, last pushed `seq`) is written;
 *     content and `seq` are unchanged. The page is not reloaded and content is untouched (the player may have kept playing during the push).
 *  2. PULL / RESTORE / CONFLICT CHOICE: a new root arrives (`seq` advances or content changes); it is applied at the next natural pause
 *     (`commitStaged`: the current island is first saved to a local backup, then the page reloads).
 * Not separating the two would reload the page after every successful push and undo local changes made during the push.
 */
export type RootUpdate = { kind: "sync_meta"; sync: SaveRoot["meta"]["sync"] } | { kind: "stage"; root: SaveRoot };

export function classifyRootUpdate(current: SaveRoot, next: SaveRoot, stagePending: boolean): RootUpdate {
  // While a pull is pending, every incoming update stacks on top of it (the staged root is updated).
  if (stagePending) return { kind: "stage", root: next };
  if (next.meta.playerId === current.meta.playerId && next.meta.seq === current.meta.seq) {
    return { kind: "sync_meta", sync: next.meta.sync };
  }
  return { kind: "stage", root: next };
}
