import type { buildingPanel as P } from "@minik/ui";

/**
 * Bina paneline verilen kaynak (panel sözleşmesi `BuildingSource`, packages/ui/.../building/model.ts).
 * Depo her değiştiğinde görünüm yeniden hesaplanır; yalnızca gerçekten değiştiyse abonelere gider.
 * Saf: depo ve dünya eylemleri dışarıdan verilir (testte taslak).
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
  // Depoya yalnızca abone varken bağlı kalınır (panel kapalıyken her işlemde hesaplanmaz).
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
