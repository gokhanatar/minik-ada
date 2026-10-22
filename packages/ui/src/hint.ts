/**
 * Öğretici ipucu sözleşmesi (docs/61 §3.1-3.2, docs/66 İP-14). Katman yalnızca bu görünümü
 * çizer: hedefin ekran noktası ve hangi basamağın gösterildiği oyun özelliğinden gelir.
 * Hiçbir yazı yoktur (K18): parmak hayaleti, halka ve piktogramlar şekildir.
 */

export interface HintPoint {
  /** CSS pikseli, görünüm penceresine göre. */
  x: number;
  y: number;
}

export type HintFinger = "tap" | "drag" | "pinch";

export interface HintView {
  /** Hedefin ekran noktası; yoksa parmak ve halka çizilmez. */
  at: HintPoint | null;
  /** Sürükleme hedefi (`finger: "drag"`). */
  to: HintPoint | null;
  /** Basamak 1: parmak hayaleti jesti döngüyle gösterir. */
  finger: HintFinger | null;
  /** Basamak 0: hedefin tabanında yumuşak halka. */
  ring: boolean;
  /** Basamak 4: "benim yerime yap" piktogramı (karakterin eli + nesne). */
  doIt: boolean;
  /** Basamak 3: atla ikonu bir kez zıplar. */
  skipBounce: boolean;
  /** Atla düğmesi görünür mü (etkin adım var). */
  skip: boolean;
  /** Adım ya da basamak değişince artar; animasyonlar baştan başlar. */
  key: number;
}

export const NO_HINT: HintView = { at: null, to: null, finger: null, ring: false, doIt: false, skipBounce: false, skip: false, key: 0 };

/** Panel argümanı `source` (world/book özelliklerindeki kaynak deseni). */
export interface HintSource {
  view(): HintView;
  subscribe(fn: () => void): () => void;
  /** `all: false` etkin adımı atlar; `true` 1 sn basılı tutma: tüm öğretici ipuçları susar. */
  skip(all: boolean): void;
  /** "Benim yerime yap" dokunuldu. */
  doIt(): void;
}

/** "Hepsini atla" basılı tutma süresi (`tut.skip_all.hold_ms`, docs/61 §8). */
export const SKIP_ALL_HOLD_MS = 1000;
