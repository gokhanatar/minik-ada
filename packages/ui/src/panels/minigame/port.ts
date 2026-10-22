import type { Subscribable } from "../terrain/port";

/**
 * Mini oyun paneli kapısı (docs/66 İP-19). UI içerik kimliği bilmez: oyun özelliği paneli
 * `open("minigame", { port })` ile açar; port yalnız görünüm yayar ve dokunuşları alır.
 * Hiçbir görünümde süre, geri sayım, puan ya da ceza yoktur (K15): her dokunuş ilerletir.
 */

export type GamePhase = "sunrise" | "day" | "sunset" | "night";
export type GameWeather = "clear" | "rain" | "snow" | "fog";

/** Bulunan girdi: ikon kimliği ve yerelleştirilmiş ad (ikincil etiket). */
export interface FoundView {
  icon: string;
  name: string;
  isNew: boolean;
}

export interface FishingView {
  kind: "fish" | "shell";
  /** Dokunuş basamağı: 0 olta at, 1 çek, 2 kaldır. Sonuç gelince `result` dolar. */
  stage: 0 | 1 | 2;
  steps: number;
  phase: GamePhase;
  weather: GameWeather;
  found: number;
  total: number;
  result: FoundView | null;
}

export interface RhythmView {
  kind: "rhythm" | "pads";
  /** Hedef ped dizisi (pads kipinde boş). */
  pattern: readonly number[];
  /** Sıradaki hedefin dizini; kalıp bitince pattern.length. */
  step: number;
  /** Son dokunulan ped (-1 yok): ped kısa süre parlar (animasyon sınıfı, zamanlayıcı değil). */
  lastPad: number;
  tapCount: number;
  record: FoundView | null;
  recordsFound: number;
  recordsTotal: number;
}

export interface StudioChoice {
  ix: number;
  icon: string;
  open: boolean;
  labelKey: string;
}

export interface StudioView {
  kind: "studio";
  base: number;
  zone: number;
  phase: boolean;
  event: boolean;
  bases: readonly StudioChoice[];
  zones: readonly StudioChoice[];
  recordsFound: number;
  recordsTotal: number;
}

export type MinigameView = FishingView | RhythmView | StudioView;

export interface MinigamePort extends Subscribable<MinigameView> {
  /** Balık/kabuk: sıradaki sakin dokunuş. */
  tap(): void;
  /** Ritim: ped (0..4) çalınır. */
  pad(i: number): void;
  drum(): void;
  /** Sonuçtan sonra yeni tur. */
  again(): void;
  pickBase(ix: number): void;
  pickZone(ix: number): void;
  setLayer(which: "phase" | "event", on: boolean): void;
  /** Defter koleksiyon sekmesini açar. */
  openCollection(): void;
}

export function isMinigamePort(p: unknown): p is MinigamePort {
  return typeof p === "object" && p !== null && typeof (p as { subscribe?: unknown }).subscribe === "function" && typeof (p as { again?: unknown }).again === "function";
}
