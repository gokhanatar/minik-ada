/// <reference types="svelte" />
import type { ContentDb } from "@minik/content";
import type { Log, Store } from "@minik/core";
import type { I18n } from "@minik/i18n";
import { mountUi, soonVisible, type CameraOp, type UiHandle } from "@minik/ui";
import { createAppController, type GameController, type PlacementPort } from "./app-controller";
import { buildCatalog } from "./catalog";
import { loadIconSprite } from "./icons";
import { createI18n } from "./locales";

export interface GameUi {
  ui: UiHandle;
  i18n: I18n;
  placement: PlacementPort;
  controller: GameController;
}

export interface GameUiDeps {
  target: HTMLElement;
  store: Store;
  content: ContentDb;
  log: Log;
  dev: boolean;
  params: URLSearchParams;
  /** Placement controller (scene/placement-controller). */
  placement: PlacementPort;
  /** Camera buttons (bound to the rig). */
  camera?: (op: CameraOp, selectedUid: number | null) => void;
}

/** Boot step 7 (docs/46 §3.8): locale pack, catalog, controller, Svelte shell. */
export async function mountGameUi(d: GameUiDeps): Promise<GameUi> {
  const i18n = await createI18n({ saved: d.store.getRoot().player.settings.locale, dev: d.dev, override: d.params.get("lang"), log: d.log });
  const syncRoot = () => {
    document.documentElement.lang = i18n.lang;
    // Layers outside the shell (photo mode entry button) take their logical position from the root.
    document.documentElement.dir = i18n.dir;
  };
  syncRoot();
  i18n.onChange(syncRoot);
  const placement = d.placement;
  const controller = createAppController({ store: d.store, placement, log: d.log, ...(d.camera ? { camera: d.camera } : {}) });
  const ui = mountUi(d.target, {
    store: d.store,
    i18n,
    controller,
    catalog: buildCatalog(d.content),
    icons: loadIconSprite(),
    thumbnails: null,
    // "Yakında" (coming soon) placeholders: VITE_SOON_FEATURES=0 hides them, VITE_ONLINE=1 replaces them with the real layer.
    soon: () => soonVisible(import.meta.env),
    log: (sys, ev, data) => d.log.event(sys, ev, data),
  });
  return { ui, i18n, placement, controller };
}
