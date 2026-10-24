import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ContentDb } from "@minik/content";
import type { Log, SaveManager, Storage, Store } from "@minik/core";
import type { I18n } from "@minik/i18n";
import type { StoreEntitlements } from "@minik/platform";
import type { CameraRig, ObjectsView, TerrainView } from "@minik/render";
import type { UiHandle } from "@minik/ui";
import type { AudioBinding } from "../audio/audio-binding";
import type { PhotoMode } from "../photo/photo-mode";
import type { PlacementController } from "../scene/placement-controller";
import type { GameController } from "../ui/app-controller";
import type { VisitMode } from "../visit/visit-mode";
import type { Interactions } from "./interactions";
import type { GameLoop } from "./loop";

/**
 * Oyun bağlamı (docs/66 İP-00): bootstrap'in kurduğu tekiller, özelliklere tek nesne olarak
 * verilir. Özellik bağlamı saklayabilir; tekilleri kendisi kurmaz, yeniden atamaz.
 */
export interface GameContext {
  readonly dev: boolean;
  readonly params: URLSearchParams;
  readonly log: Log;
  readonly store: Store;
  readonly content: ContentDb;
  readonly engine: AbstractEngine;
  readonly scene: Scene;
  readonly canvas: HTMLCanvasElement;
  /** Kanvas üstü arayüz katmanı (`#ui`). */
  readonly uiHost: HTMLElement;
  readonly rig: CameraRig;
  readonly island: TerrainView;
  readonly objects: ObjectsView;
  readonly placement: PlacementController;
  readonly audio: AudioBinding;
  readonly i18n: I18n;
  /** UI denetleyicisi: `open(panelId, args)`, `close`, `dispatch(cmd)`, `onEvent`, `hudSlots`, `emit`. */
  readonly ui: GameController;
  readonly uiHandle: UiHandle;
  readonly services: GameServices;
  /** `onFrame` (kare başı) ve `onSimTick` (4 Hz) kancaları. */
  readonly loop: GameLoop;
  /** `registerTapHandler(predicate, handler)`: seçili olmayan nesne dokunuşları. */
  readonly interactions: Interactions;
  /** Uyarlamalı kalite durumu (FPS düşünce kademe artar); karakter sayısı gibi sınırlar buna uyar. */
  readonly quality: QualityState;
}

export interface QualityState {
  readonly level: number;
  /** Animasyonlu karakter ve hayvan sayısı çarpanı (0..1). */
  readonly actorScale: number;
  onChange(fn: (level: number, actorScale: number) => void): () => void;
}

export interface GameServices {
  save: SaveManager;
  storage: Storage;
  entitlements: StoreEntitlements;
  visit: VisitMode;
  photo: PhotoMode;
}

/**
 * Oyun özelliği: `apps/game/src/features/<ad>/index.ts` kendini `registerFeature` ile kaydeder,
 * `app/features.ts` listesine tek `import` satırı eklenir. `mount` kayıt sırasıyla, UI ve
 * servisler kurulduktan sonra çağrılır; `dispose` ters sırayla (HMR / test).
 */
export interface Feature {
  readonly id: string;
  mount(ctx: GameContext): void | Promise<void>;
  dispose?(): void;
}

const registered: Feature[] = [];

export function registerFeature(f: Feature): void {
  // Vite HMR modülü yeniden çalıştırırsa aynı kimlik yerine geçer.
  const i = registered.findIndex((x) => x.id === f.id);
  if (i >= 0) registered[i] = f;
  else registered.push(f);
}

export function registeredFeatures(): readonly Feature[] {
  return registered;
}
