import type { Component } from "svelte";

/**
 * Panel registry (docs/66 İP-00): panel ID -> Svelte component. A new panel =
 * `panels/<ad>/<Ad>Panel.svelte` + a single `registerPanel` line in `panels/index.ts`.
 * `AppController.open(id, args)` opens the panel; `PanelHost` draws the top of the stack.
 */

export type PanelArgs = Readonly<Record<string, unknown>>;

/** Props given to every panel component. */
export interface PanelProps {
  id: string;
  args: PanelArgs;
  close: () => void;
}

/**
 * `panel`: a framed page (close button, backdrop; only the top panel of the stack is visible).
 * `overlay`: a frameless full-screen layer (celebration, tutorial finger); all open ones are drawn.
 */
export type PanelLayer = "panel" | "overlay";

export interface PanelDef {
  id: string;
  component: Component<PanelProps>;
  layer?: PanelLayer;
}

const panels = new Map<string, PanelDef>();

/** If the same ID is registered again, the last one wins (Vite HMR reruns the module). */
export function registerPanel(def: PanelDef): void {
  panels.set(def.id, def);
}

export function getPanel(id: string): PanelDef | undefined {
  return panels.get(id);
}

export function hasPanel(id: string): boolean {
  return panels.has(id);
}

export function panelLayer(id: string): PanelLayer {
  return panels.get(id)?.layer ?? "panel";
}
