import { createBakeHandler, type BakeRequest } from "@minik/render/creation-bake";
import { recipeSource } from "../../scene/recipes";

// Yaratım pişirme worker'ı (docs/14 §3.17.2): reçeteler burada da derleme zamanında toplanır.
const handle = createBakeHandler(recipeSource);
const scope = self as unknown as { onmessage: ((e: MessageEvent<BakeRequest>) => void) | null; postMessage(msg: unknown, transfer: Transferable[]): void };
scope.onmessage = (e) => {
  const { reply, transfer } = handle(e.data);
  scope.postMessage(reply, transfer);
};
