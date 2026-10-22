import { createMergeHandler, type MergeMessage } from "@minik/render/merge-core";

// Chunk birleştirme worker'ı (docs/00 §7.7 "yeniden birleştirme worker'da"): mesh'ler bir kez
// kaydedilir, işler yalnızca (uid, mesh kimliği, dönüşüm) taşır. Babylon'a dokunmaz.
const handle = createMergeHandler();
const scope = self as unknown as { onmessage: ((e: MessageEvent<MergeMessage>) => void) | null; postMessage(msg: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const out = handle(e.data);
  if (out) scope.postMessage(out.reply, out.transfer);
};
