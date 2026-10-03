import { mount, unmount } from "svelte";
import App from "./App.svelte";
import { UiModel } from "./model.svelte";
// Yerleşik panellerin kaydı (yan etki): kabuk kurulmadan önce.
import "./panels/index";
import type { UiDeps } from "./types";

export interface UiHandle {
  model: UiModel;
  destroy(): void;
}

/** Arayüz kabuğunu kanvasın üstündeki katmana bağlar (önyükleme adımı 7, docs/46 §3.8). */
export function mountUi(target: HTMLElement, deps: UiDeps): UiHandle {
  const model = new UiModel(deps);
  const stop = model.start();
  // Sprite ikonlarının animasyon stili belgeye bir kez eklenir (kare başına JS yok).
  let style: HTMLStyleElement | null = null;
  if (deps.icons?.css) {
    style = document.createElement("style");
    style.dataset["minikIcons"] = "";
    style.textContent = deps.icons.css;
    document.head.appendChild(style);
  }
  const app = mount(App, { target, props: { model } });
  return {
    model,
    destroy() {
      stop();
      void unmount(app);
      style?.remove();
    },
  };
}
