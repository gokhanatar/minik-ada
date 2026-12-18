import { mount, unmount } from "svelte";
import App from "./App.svelte";
import { UiModel } from "./model.svelte";
// Registration of the built-in panels (side effect): before the shell is set up.
import "./panels/index";
import type { UiDeps } from "./types";

export interface UiHandle {
  model: UiModel;
  destroy(): void;
}

/** Attaches the UI shell to the layer above the canvas (boot step 7, docs/46 §3.8). */
export function mountUi(target: HTMLElement, deps: UiDeps): UiHandle {
  const model = new UiModel(deps);
  const stop = model.start();
  // The sprite icons' animation style is added to the document once (no per-frame JS).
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
