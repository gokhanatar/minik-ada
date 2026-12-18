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
 * Game context (docs/66 İP-00): the singletons that bootstrap sets up, handed to features as a single
 * object. A feature may keep the context; it never creates or reassigns the singletons itself.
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
  /** UI layer over the canvas (`#ui`). */
  readonly uiHost: HTMLElement;
  readonly rig: CameraRig;
  readonly island: TerrainView;
  readonly objects: ObjectsView;
  readonly placement: PlacementController;
  readonly audio: AudioBinding;
  readonly i18n: I18n;
  /** UI controller: `open(panelId, args)`, `close`, `dispatch(cmd)`, `onEvent`, `hudSlots`, `emit`. */
  readonly ui: GameController;
  readonly uiHandle: UiHandle;
  readonly services: GameServices;
  /** `onFrame` (per frame) and `onSimTick` (4 Hz) hooks. */
  readonly loop: GameLoop;
  /** `registerTapHandler(predicate, handler)`: taps on unselected objects. */
  readonly interactions: Interactions;
  /** Adaptive quality state (the tier rises when FPS drops); limits such as character count follow it. */
  readonly quality: QualityState;
}

export interface QualityState {
  readonly level: number;
  /** Multiplier for the number of animated characters and animals (0..1). */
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
 * Game feature: `apps/game/src/features/<name>/index.ts` registers itself with `registerFeature`,
 * and a single `import` line is added to the `app/features.ts` list. `mount` is called in registration order, after the UI and
 * services are set up; `dispose` in reverse order (HMR / tests).
 */
export interface Feature {
  readonly id: string;
  mount(ctx: GameContext): void | Promise<void>;
  dispose?(): void;
}

const registered: Feature[] = [];

export function registerFeature(f: Feature): void {
  // If Vite HMR re-runs the module, the same ID is replaced.
  const i = registered.findIndex((x) => x.id === f.id);
  if (i >= 0) registered[i] = f;
  else registered.push(f);
}

export function registeredFeatures(): readonly Feature[] {
  return registered;
}
