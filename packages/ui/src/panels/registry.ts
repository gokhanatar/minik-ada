import type { Component } from "svelte";

/**
 * Panel kaydı (docs/66 İP-00): panel kimliği -> Svelte bileşeni. Yeni panel =
 * `panels/<ad>/<Ad>Panel.svelte` + `panels/index.ts`'e tek `registerPanel` satırı.
 * Paneli `AppController.open(id, args)` açar; `PanelHost` yığının üstünü çizer.
 */

export type PanelArgs = Readonly<Record<string, unknown>>;

/** Her panel bileşenine verilen özellikler. */
export interface PanelProps {
  id: string;
  args: PanelArgs;
  close: () => void;
}

/**
 * `panel`: çerçeveli sayfa (kapat düğmesi, perde; yalnızca yığının en üstteki paneli görünür).
 * `overlay`: çerçevesiz tam ekran kaplama (kutlama, öğretici parmağı); açık olanların hepsi çizilir.
 */
export type PanelLayer = "panel" | "overlay";

export interface PanelDef {
  id: string;
  component: Component<PanelProps>;
  layer?: PanelLayer;
}

const panels = new Map<string, PanelDef>();

/** Aynı kimlik yeniden kaydedilirse sonuncusu geçerlidir (Vite HMR modülü yeniden çalıştırır). */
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
