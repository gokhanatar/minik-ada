import type { MeViewData } from "./view";

/**
 * Ben paneline verilen görünüm kaynağı (panel sözleşmesi `MeSource`, packages/ui/.../me-model.ts).
 * Depo her değiştiğinde görünüm yeniden hesaplanır, yalnızca gerçekten değiştiyse abonelere gider.
 * Saf: depo ve resim fırını dışarıdan verilir (testte taslak).
 */

export interface MeSourceDeps {
  compute(): MeViewData;
  subscribe(fn: () => void): () => void;
  thumb(key: string): string | null;
  onThumb(fn: () => void): () => void;
}

export interface MeSourceImpl {
  view(): MeViewData;
  subscribe(fn: (v: MeViewData) => void): () => void;
  thumb(key: string): string | null;
  onThumb(fn: () => void): () => void;
  dispose(): void;
}

export function createMeSource(d: MeSourceDeps): MeSourceImpl {
  let cur: MeViewData | null = null;
  let sig = "";
  const listeners = new Set<(v: MeViewData) => void>();
  const refresh = (): MeViewData => {
    const v = d.compute();
    const s = JSON.stringify(v);
    if (s !== sig || !cur) {
      sig = s;
      cur = v;
      if (listeners.size) for (const fn of [...listeners]) fn(v);
    }
    return cur;
  };
  // Depoya yalnızca abone varken bağlı kalınır (panel kapalıyken her işlemde hesaplanmaz).
  let off: (() => void) | null = null;
  return {
    view: () => (off && cur ? cur : refresh()),
    subscribe(fn) {
      const v = refresh();
      listeners.add(fn);
      if (!off) off = d.subscribe(() => void refresh());
      fn(v);
      return () => {
        listeners.delete(fn);
        if (listeners.size === 0 && off) {
          off();
          off = null;
          cur = null;
        }
      };
    },
    thumb: (key) => d.thumb(key),
    onThumb: (fn) => d.onThumb(fn),
    dispose() {
      listeners.clear();
      off?.();
      off = null;
    },
  };
}
