import type { buildingPanel as P } from "@minik/ui";

/**
 * The source handed to the building panel (panel contract `BuildingSource`, packages/ui/.../building/model.ts).
 * The view is recomputed whenever the store changes; it is sent to subscribers only if it actually changed.
 * Pure: the store and world actions are injected (a stub in tests).
 */

export interface BuildingSourceDeps {
  compute(): P.BuildingView | null;
  subscribe(fn: () => void): () => void;
  world: Pick<P.BuildingSource, "previewUpgrade" | "endPreview" | "focusSource" | "place" | "openBuilding" | "openEditor" | "runAction">;
}

export interface BuildingSourceImpl extends P.BuildingSource {
  dispose(): void;
}

export function createBuildingSource(d: BuildingSourceDeps): BuildingSourceImpl {
  let cur: P.BuildingView | null = null;
  let sig = "";
  let primed = false;
  const listeners = new Set<(v: P.BuildingView | null) => void>();
  const refresh = (): P.BuildingView | null => {
    const v = d.compute();
    const s = JSON.stringify(v);
    if (s !== sig || !primed) {
      sig = s;
      cur = v;
      primed = true;
      for (const fn of [...listeners]) fn(v);
    }
    return cur;
  };
  // Stays connected to the store only while there are subscribers (no recomputation on every transaction while the panel is closed).
  let off: (() => void) | null = null;
  const detach = () => {
    off?.();
    off = null;
  };
  return {
    view: () => (off && primed ? cur : refresh()),
    subscribe(fn) {
      const v = refresh();
      listeners.add(fn);
      if (!off) off = d.subscribe(() => void refresh());
      fn(v);
      return () => {
        listeners.delete(fn);
        if (listeners.size === 0) detach();
      };
    },
    ...d.world,
    dispose() {
      listeners.clear();
      detach();
    },
  };
}
