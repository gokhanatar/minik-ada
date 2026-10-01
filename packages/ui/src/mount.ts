import { mount, unmount } from "svelte";
import App from "./App.svelte";
import { UiModel } from "./model.svelte";
import type { UiDeps } from "./types";

export interface UiHandle {
  model: UiModel;
  destroy(): void;
}

/** Arayüz kabuğunu kanvasın üstündeki katmana bağlar (önyükleme adımı 7, docs/46 §3.8). */
export function mountUi(target: HTMLElement, deps: UiDeps): UiHandle {
  const model = new UiModel(deps);
  const stop = model.start();
  const app = mount(App, { target, props: { model } });
  return {
    model,
    destroy() {
      stop();
      void unmount(app);
    },
  };
}
