import { createMergeHandler, type MergeMessage } from "@minik/render/merge-core";

// Chunk merge worker (docs/00 §7.7 "re-merging in a worker"): meshes are registered once,
// jobs carry only (uid, mesh ID, transform). Does not touch Babylon.
const handle = createMergeHandler();
const scope = self as unknown as { onmessage: ((e: MessageEvent<MergeMessage>) => void) | null; postMessage(msg: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const out = handle(e.data);
  if (out) scope.postMessage(out.reply, out.transfer);
};
