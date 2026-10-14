/**
 * Ada/dünya araç panellerinin uygulama kapısı (docs/66 İP-13). UI içerik kimliği bilmez:
 * oyun özelliği paneli `open(id, { port })` ile açar; port yalnızca veri (görünüm) yayar ve
 * eylemleri alır. Aynı şekil `apps/game/src/features/*` tarafında yapısal olarak kurulur.
 */

export interface Subscribable<S> {
  /** Abone hemen güncel görünümü alır; dönen fonksiyon aboneliği kaldırır. */
  subscribe(fn: (s: S) => void): () => void;
}

// --- Arazi fırçaları (docs/17 §3.6) ---

export type TerrainToolId = "paint" | "path" | "erase" | "raise" | "lower" | "flatten" | "water" | "land";

export interface TerrainToolView {
  id: TerrainToolId;
  icon: string;
  /** Kilitliyse açan Ada Seviyesi. */
  locked: boolean;
  need: number;
}

export interface TerrainPaintView {
  ix: number;
  /** CSS rengi (palet). */
  color: string;
  labelKey: string;
}

export interface TerrainView {
  tool: TerrainToolId;
  size: number;
  sizes: readonly number[];
  paint: number;
  tools: readonly TerrainToolView[];
  paints: readonly TerrainPaintView[];
  /** Son darbede atlanan hücrelerin baskın nedeni (piktogram), yoksa null. */
  skipped: string | null;
  /** Darbe sürüyor mu (gösterge). */
  stroking: boolean;
}

export interface TerrainPort extends Subscribable<TerrainView> {
  setTool(id: TerrainToolId): void;
  setSize(n: number): void;
  setPaint(ix: number): void;
  exit(): void;
}

// --- Parsel açma kartı (docs/09 §3.5) ---

export interface ParcelCostLine {
  id: string;
  need: number;
  have: number;
}

export interface ParcelCardView {
  px: number;
  pz: number;
  cost: readonly ParcelCostLine[];
  /** Gereken Ada Seviyesi ve oyuncunun seviyesi. */
  as: number;
  level: number;
  /** Bekleyen kilometre taşı (varsa). */
  milestone: string | null;
  discovery: string | null;
  /** Tüm şartlar tamam mı. */
  ready: boolean;
  /** Açılış sonucu: hata kodu (piktogram) ya da null. */
  error: string | null;
}

export interface ParcelPort extends Subscribable<ParcelCardView> {
  confirm(): void;
  cancel(): void;
}

// --- Keşif ödülü (docs/09 §3.8) ---

export interface RewardView {
  kind: string;
  items: readonly ParcelCostLine[];
}

// --- Gök Kadranı (docs/08 §3.12) ---

export type SkyPhaseChoice = "auto" | "sunrise" | "day" | "sunset" | "night";
export type SkyWeatherChoice = "auto" | "clear" | "rain" | "fog" | "snow";

export interface SkyDialView {
  phase: SkyPhaseChoice;
  weather: SkyWeatherChoice;
  /** Şu anki (doğal ya da seçili) evre ve hava. */
  nowPhase: string;
  nowWeather: string;
  phaseOpen: boolean;
  weathers: readonly string[];
}

export interface SkyPort extends Subscribable<SkyDialView> {
  setPhase(p: SkyPhaseChoice): void;
  setWeather(w: SkyWeatherChoice): void;
}

/** Panel argümanından port (savunmacı: yanlış argümanla panel boş çizilir). */
export function portOf<P>(args: Readonly<Record<string, unknown>>): P | null {
  const p = args["port"];
  return typeof p === "object" && p !== null && typeof (p as { subscribe?: unknown }).subscribe === "function" ? (p as P) : null;
}
