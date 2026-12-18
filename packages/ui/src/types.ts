import type { PlacementStatus, State } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { I18n } from "@minik/i18n";
import type { HudSlots } from "./hud-slots";
import type { PanelArgs } from "./panels/registry";

/**
 * UI contracts (docs/46 §3.1–3.2): the UI only reads selectors and passes actions to `AppController`.
 * It writes no state, knows no content IDs (the catalog comes from the app as data), carries no raw text.
 */

/** Store read face (core `Store` fits structurally). */
export interface StoreLike {
  getState(): State;
  subscribe(fn: (s: State) => void): () => void;
}

export type FixKind = "nudgeToValid" | "dropToGround" | "rotate90";
export type PlacementMode = "none" | "ghost" | "selected";

/** The placement controller's state as reflected in the UI (summary of the ghost in render). */
export interface PlacementView {
  mode: PlacementMode;
  status: PlacementStatus | null;
  fixes: readonly FixKind[];
  ref: string | null;
  uid: number | null;
  /** Screen projection of the selected object (CSS px); if missing, the ring aligns to the bottom strip. */
  anchor: { x: number; y: number } | null;
  /** Quick build tools (docs/16 §3.5–3.7); treated as off if missing. */
  tools?: PlaceTools;
}

export interface PlaceTools {
  /** A new object in hand that can be arrayed (the array mode button is visible). */
  lineable: boolean;
  lineMode: boolean;
  repeat: boolean;
  faceDir: boolean;
  /** The drawn array: parts to place and total parts (total cost = unit cost x count). */
  line: { count: number; total: number } | null;
}

export const NO_TOOLS: PlaceTools = { lineable: false, lineMode: false, repeat: false, faceDir: false, line: null };

export const NO_PLACEMENT: PlacementView = { mode: "none", status: null, fixes: [], ref: null, uid: null, anchor: null };

/** Anchor of the rotation ring: the object's screen projection and the ring radius (CSS px). */
export interface RotateAnchor {
  x: number;
  y: number;
  r: number;
}

/** Camera button equivalents (fallback for gestures): rotate, zoom, tilt, focus on selection. */
export type CameraOp = "orbit_l" | "orbit_r" | "zoom_in" | "zoom_out" | "tilt" | "focus";

export type NavTarget = "me" | "book" | "world";

/** Generic game command (core `Command` fits structurally); panel actions go through this. */
export interface UiCommand {
  type: string;
  payload: unknown;
}

export type DispatchResult = { ok: true } | { ok: false; code: string };

/**
 * Controller events (`onEvent`). Panel events drive the shell's stack mirror; `command`
 * is the result of every `dispatch`; `custom` is a free-form notification from game features.
 */
export type AppEvent =
  | { type: "panel.opened"; id: string; args: PanelArgs }
  | { type: "panel.closed"; id: string }
  | { type: "command"; cmd: string; ok: boolean; code: string | null }
  | { type: "custom"; name: string; data: Readonly<Record<string, unknown>> };

/** The UI's single action gate; the app (apps/game) builds it on top of the placement controller and the store. */
export interface AppController {
  /** Generic command gate: sends to the store and emits the result as a `command` event. */
  dispatch(cmd: UiCommand): DispatchResult;
  /** Opens a registered panel (`panels/registry`); an unregistered ID is written to diagnostics. */
  open(panelId: string, args?: PanelArgs): void;
  /** Without an ID: the top panel. */
  close(panelId?: string): void;
  onEvent(fn: (e: AppEvent) => void): () => void;
  /** HUD buttons added by features. */
  readonly hudSlots: HudSlots;
  beginPlace(ref: string): void;
  confirm(): void;
  cancel(): void;
  applyFix(index: number): void;
  rotate(dir: 1 | -1): void;
  duplicate(): void;
  /** `dy`: height step (+1 up, -1 down); the controller decides the step size. */
  raise(dy: number): void;
  /** Palette hue (0..11) for the selected object. */
  recolor(tone: number): void;
  remove(mode: "store" | "trash"): void;
  select(uid: number | null): void;
  undo(): void;
  redo(): void;
  onPlacement(cb: (v: PlacementView) => void): () => void;
  /** Rotation ring: start a session, angle since the start (degrees, clockwise +), end (a single undo). */
  rotateBegin?(): void;
  rotateBy?(deltaDeg: number): void;
  rotateEnd?(): void;
  /** Rotate button held / released: rotates continuously, a single command on release. */
  rotateHold?(dir: 1 | -1, active: boolean): void;
  setLineMode?(on: boolean): void;
  setRepeat?(on: boolean): void;
  setFaceDir?(on: boolean): void;
  onAnchor?(cb: (a: RotateAnchor | null) => void): () => void;
  /** Camera buttons (fallback for one/two-finger gestures). */
  camera?(op: CameraOp): void;
  /** UI sound (`ui.tap` etc.); plays once the sound engine is connected, otherwise silent. */
  sfx?(cue: string): void;
  /** Turns a saved blueprint into a creation and brings it to the island as a ghost (Build blueprints shelf). */
  placePlan?(blueprintId: number): void;
  /** Opens the source blueprint of a catalog object in the editor as a creation draft (open and modify). */
  editDef?(ref: string): void;
}

export interface CatalogCategory {
  id: string;
  /** Icon concept ID (e.g. `cat.plants`). */
  icon: string;
  labelKey: string;
}

export interface CostLine {
  id: string;
  n: number;
}

export type ItemSize = "small" | "medium" | "large";

/** Hint for a locked building box: Island Level (number) or another condition (pictured, text-free). */
export type ItemGate = { kind: "as"; n: number } | { kind: "progress"; have: number; need: number } | { kind: "other" };

/**
 * Stage of a building box: locked silhouette -> open box (`ready`) -> on the island (`built`) / stored (`stored`).
 * A stored building is placed again for free; a building on the island cannot be built again.
 */
export interface ItemStatus {
  phase: "ready" | "locked" | "built" | "stored";
  gate: ItemGate | null;
  /** A newly unlocked variant: the player has not seen it yet ("new" dot). */
  isNew?: boolean;
}

export interface CatalogItem {
  ref: string;
  nameKey: string;
  category: string;
  /** Palette color of the round tile when there is no thumbnail (CSS color). */
  tint: string;
  cost: readonly CostLine[];
  /** Whether it is a building box (default decor). */
  kind?: "deco" | "building";
  /** Silhouette class for the size filter. */
  size?: ItemSize;
  /** Main palette hue for the color filter (0..11). */
  tone?: number;
  /** Ref of the family root: this item is an option of that root (in the catalog under the root's tile; tapping opens the strip). */
  variantOf?: string;
  /** Building box stage; the app computes it from content and the save (the UI does not know the condition language). */
  status?: (root: SaveRoot) => ItemStatus;
  /** A ready-made object built from building parts: the tile shows an "open in editor" button (docs/14 §3.11). */
  editable?: boolean;
}

export interface CurrencyEntry {
  id: string;
  role: "soft" | "unlock" | "premium";
  icon: string;
  labelKey: string;
  /** Screen reader label in the form `a11y.hud.<x>`, taking `{amount}`. */
  a11yKey: string;
}

export interface MaterialEntry {
  id: string;
  icon: string;
  nameKey: string;
  tint: string;
}

/** The catalog the app compiles from content (the UI knows no content IDs, it only carries them). */
export interface UiCatalog {
  categories: readonly CatalogCategory[];
  items: readonly CatalogItem[];
  currencies: readonly CurrencyEntry[];
  materials: readonly MaterialEntry[];
}

/** Object thumbnails (docs/35 §3.8 family 1; thumb-baker). If missing, a round tile in the palette color. */
export interface ThumbnailProvider {
  url(ref: string, sizePx: number): string | null;
  onChange?(cb: () => void): () => void;
}

/**
 * Procedural icon sprite (`assets/icons/sprite.svg` + `lexicon.json`, icon-forge output).
 * The icon is drawn in place (so the animation classes `is-act` / `is-hold` / `is-still` can change on the root);
 * a geometric fallback is drawn for an ID not in the sprite.
 */
export interface IconSprite {
  /** Full `<svg>` markup; inner IDs are made unique with `instance`. null if missing. */
  svg(iconId: string, instance: number): string | null;
  /** RTL mirroring flag in the lexicon; null if the ID is missing. */
  mirrorInRtl(iconId: string): boolean | null;
  /** Sprite animation style; added to the document once. */
  css: string;
}

export type UiLog = (sys: string, ev: string, data?: Record<string, string | number | boolean>) => void;

export interface UiDeps {
  store: StoreLike;
  i18n: I18n;
  controller: AppController;
  catalog: UiCatalog;
  thumbnails?: ThumbnailProvider | null;
  icons?: IconSprite | null;
  log?: UiLog;
  /** Whether the "Yakında" ("Coming soon") placeholders are shown (build setting; visible if missing). Read on every open. */
  soon?: () => boolean;
}
