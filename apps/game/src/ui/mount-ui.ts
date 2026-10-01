/// <reference types="svelte" />
import type { ContentDb } from "@minik/content";
import type { Log, Store } from "@minik/core";
import type { I18n } from "@minik/i18n";
import { mountUi, type UiHandle } from "@minik/ui";
import { createAppController, type PlacementPort } from "./app-controller";
import { buildCatalog } from "./catalog";
import { loadIconSprite } from "./icons";
import { createI18n } from "./locales";
import { PlacementStub } from "./placement-stub";

export interface GameUi {
  ui: UiHandle;
  i18n: I18n;
  placement: PlacementPort;
}

export interface GameUiDeps {
  target: HTMLElement;
  store: Store;
  content: ContentDb;
  log: Log;
  dev: boolean;
  params: URLSearchParams;
  /** Gerçek yerleştirme denetleyicisi; verilmezse geçici taslak (tanılamaya yazar). */
  placement?: PlacementPort;
}

/** Önyükleme adımı 7 (docs/46 §3.8): dil paketi, katalog, denetleyici, Svelte kabuğu. */
export async function mountGameUi(d: GameUiDeps): Promise<GameUi> {
  const i18n = await createI18n({ saved: d.store.getRoot().player.settings.locale, dev: d.dev, override: d.params.get("lang"), log: d.log });
  const syncRoot = () => {
    document.documentElement.lang = i18n.lang;
  };
  syncRoot();
  i18n.onChange(syncRoot);
  const placement = d.placement ?? new PlacementStub(d.log);
  const controller = createAppController({ store: d.store, placement, log: d.log });
  const ui = mountUi(d.target, {
    store: d.store,
    i18n,
    controller,
    catalog: buildCatalog(d.content),
    icons: loadIconSprite(),
    thumbnails: null,
    log: (sys, ev, data) => d.log.event(sys, ev, data),
  });
  return { ui, i18n, placement };
}
