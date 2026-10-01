/// <reference types="svelte" />
export { mountUi, type UiHandle } from "./mount";
export type { UiModel, SheetState } from "./model.svelte";
export {
  costView,
  dotCount,
  jarFill,
  selectBalances,
  selectHistory,
  selectHud,
  selectNav,
  selectSettings,
  selectShelves,
  WORLD_UNLOCK_LEVEL,
  type CostView,
  type HistoryView,
  type HudView,
  type NavView,
  type SettingsView,
} from "./selectors";
export { clampBox, RING, ringLayout, type RingLayout } from "./ring-layout";
export { ICONS, iconEntry, resolveIconId, statusIcon, statusLabelKey, type IconEntry } from "./icons/lexicon";
export { hasIcon, iconSvg, parseSprite, renderIcon, type IconRender } from "./icons/render";
export { PALETTE_TONES, TONES } from "./icons/shapes";
export {
  NO_PLACEMENT,
  type AppController,
  type CatalogCategory,
  type CatalogItem,
  type CostLine,
  type CurrencyEntry,
  type FixKind,
  type IconSprite,
  type MaterialEntry,
  type NavTarget,
  type PlacementMode,
  type PlacementView,
  type StoreLike,
  type ThumbnailProvider,
  type UiCatalog,
  type UiDeps,
  type UiLog,
} from "./types";
