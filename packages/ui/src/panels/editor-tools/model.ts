/**
 * Serbest ve Usta araçları sözleşmesi (docs/66 İP-11, docs/14 §3.3-3.10). UI içerik kimliği ve
 * çekirdek kuralı bilmez: oyun özelliği (`apps/game/src/features/editor-tools`) `EditorPort.tools`
 * alanına `ToolsPort` takar; panel yalnızca düğme, sayfa ve küçük resim çizer. Hiçbir araç yazı
 * gerektirmez: her düğmenin etiketi `aria-label`dır, anlam piktogramdadır.
 */

export type Tier = "easy" | "free" | "master";
export type Axis = "x" | "y" | "z";
export type ScaleAxis = "all" | Axis;
export type MotionKind = "spin" | "sway" | "bounce" | "blink" | "toggle";

/** Araç çubuğu düğmeleri; `advanced` Usta çekmecesindedir (yalnızca Usta kademesinde görünür). */
export type ToolId = "move" | "rotate" | "scale" | "copy" | "mirror" | "group" | "color" | "pattern" | "shape" | "animate" | "image" | "plans" | "mine" | "sym" | "cut" | "modules";

export const FREE_TOOLS: readonly ToolId[] = ["move", "rotate", "scale", "copy", "mirror", "group", "color", "pattern", "shape", "animate", "image", "plans", "mine"];
export const MASTER_TOOLS: readonly ToolId[] = ["sym", "cut", "modules"];

/** Kademede görünen araçlar: Kolay hiçbirini göstermez (6 düğmelik çubuk korunur). */
export function toolsOfTier(tier: Tier): readonly ToolId[] {
  return tier === "easy" ? [] : tier === "free" ? FREE_TOOLS : [...FREE_TOOLS, ...MASTER_TOOLS];
}

/** Açık kalan araçlar bir sayfa açar; bu araçlar anında eylemdir (sayfa açmaz). */
export const INSTANT_TOOLS: readonly ToolId[] = ["copy"];

/** Konum adımları (U): Serbest 4 ve 16, Usta hassas 1 de. */
export const STEPS: Readonly<Record<Tier, readonly number[]>> = { easy: [16], free: [4, 16], master: [1, 4, 16] };
/** Döndürme adımları (derece): Serbest 90/45/15, Usta 1 derece de. */
export const YAW_STEPS: Readonly<Record<Tier, readonly number[]>> = { easy: [90], free: [90, 45, 15], master: [90, 45, 15, 1] };

export interface HandleView {
  id: string;
  /** Piktogram: length, width, height, round, taper, pitch, span, steps, bend, bulge, radius, arc, thick, count. */
  kind: string;
  /** 0..1 aralıktaki doluluk. */
  fill: number;
  canDown: boolean;
  canUp: boolean;
}

export interface ListItem {
  id: number;
  /** Küçük resim için yaratım ref'i (`-<id>`); yoksa piktogram. */
  thumbRef: string;
  /** Amblem piktogramları (en çok 3). */
  emblem: readonly string[];
}

/** Parça deseni (docs/14 §3.7): kind 1 çizgi, 2 puan, 3 kareli, 4 dalga; size 1..4; angle x 45 derece. */
export interface PatternView {
  kind: number;
  ch: number;
  color: number;
  size: number;
  angle: number;
}

export const PATTERN_KINDS: readonly number[] = [1, 2, 3, 4];

export interface ToolsView {
  tier: Tier;
  /** Etkin hedefteki parça sayısı (çoklu seçim, grup ya da tek parça). */
  targets: number;
  single: boolean;
  multiMode: boolean;
  multiCount: number;
  canGroup: boolean;
  canUngroup: boolean;
  step: number;
  yawStep: number;
  scaleAxis: ScaleAxis;
  /** Ölçek sınıfı: FREE eksen eksen, LIMITED tekdüze, FIXED kapalı (hazır boy). */
  scaleClass: "FREE" | "LIMITED" | "FIXED" | null;
  channels: number;
  channel: number;
  /** Seçili parçanın rengi (kanal başına). */
  colors: readonly number[];
  dropper: boolean;
  /** Çalışma paleti (en çok 8 renk) ve kayıtlı paletler. */
  mine: readonly number[];
  saved: readonly (readonly number[])[];
  handles: readonly HandleView[];
  /** Hangi hareketler takılı. */
  motions: readonly MotionKind[];
  /** Takılı hareketin hızı ve genliği (1..3); hareket yoksa 0. */
  motionSpeed: number;
  motionAmp: number;
  movingCount: number;
  movingMax: number;
  /** Seçili parçaya desen verilebilir mi ve mevcut deseni. */
  canPattern: boolean;
  pattern: PatternView | null;
  canPrint: boolean;
  /** Seçili parçada baskı var mı (küçük resim UI'da `print` piksel dizisiyle çizilir). */
  print: Int16Array | null;
  sym: "off" | "x" | "z";
  /** Kat kesiti 0..100; 100 = kesit yok. */
  cut: number;
  plans: readonly ListItem[];
  creations: readonly ListItem[];
  /** Plan rafı doluluğu. */
  planSlots: number;
  planMax: number;
  canSavePlan: boolean;
}

export interface ToolsPort {
  subscribe(fn: (v: ToolsView) => void): () => void;
  setTier(t: Tier): void;
  // Konum, döndürme, ölçek
  setStep(n: number): void;
  nudge(axis: Axis, dir: 1 | -1): void;
  setYawStep(n: number): void;
  rotate(dir: 1 | -1): void;
  setScaleAxis(a: ScaleAxis): void;
  scale(dir: 1 | -1): void;
  // Çoğalt, aynala, grupla
  duplicate(): void;
  mirror(axis: "x" | "z", copy: boolean): void;
  setMulti(on: boolean): void;
  clearMulti(): void;
  group(): void;
  ungroup(): void;
  // Renk
  paint(color: number): void;
  setChannel(ch: number): void;
  setDropper(on: boolean): void;
  mineAdd(color: number): void;
  mineRemove(i: number): void;
  savePalette(): void;
  loadPalette(i: number): void;
  deletePalette(i: number): void;
  // Şekil
  handle(id: string, dir: 1 | -1): void;
  // Canlandır
  toggleMotion(kind: MotionKind): void;
  setMotionParam(which: "speed" | "amp", dir: 1 | -1): void;
  // Desen
  setPattern(patch: Partial<PatternView> | null): void;
  patternStep(which: "size" | "angle" | "ch", dir: 1 | -1): void;
  // Resim
  openBoard(): void;
  removePrint(): void;
  // Usta
  setSym(m: "off" | "x" | "z"): void;
  setCut(pct: number): void;
  // Raflar
  savePlan(): void;
  buildPlan(id: number): void;
  deletePlan(id: number): void;
  openCreation(id: number): void;
  addModule(id: number): void;
}

export function toolsPortOf(x: unknown): ToolsPort | null {
  const p = x as { subscribe?: unknown; setTier?: unknown } | null | undefined;
  return typeof p === "object" && p !== null && typeof p.subscribe === "function" && typeof p.setTier === "function" ? (x as ToolsPort) : null;
}

// --- Resim Tahtası -------------------------------------------------------------------

export const BOARD_PANEL_ID = "editor.board";
export const BOARD_SIZE = 64;
export type BoardTool = "brush" | "eraser" | "fill" | "stamp";

export interface BoardView {
  /** 64x64, -1 saydam, aksi palet rengi (ColorIx). */
  pixels: Int16Array;
  color: number;
  tool: BoardTool;
  /** Fırça/silgi/damga boyu 0..2. */
  size: number;
  stamp: number;
  stampCount: number;
  sym: 0 | 1 | 2 | 3;
  canUndo: boolean;
  usedColors: number;
  maxColors: number;
  /** Pikseller değişti sayacı (tuval yeniden çizilir). */
  rev: number;
}

export interface BoardPort {
  subscribe(fn: (v: BoardView) => void): () => void;
  setTool(t: BoardTool): void;
  setColor(c: number): void;
  setSize(n: number): void;
  setStamp(n: number): void;
  setSym(s: 0 | 1 | 2 | 3): void;
  /** Vuruş: tuval noktaları (0..63); `end` vuruşu bitirir. */
  stroke(points: ReadonlyArray<readonly [number, number]>, end: boolean): void;
  undo(): void;
  clear(): void;
  /** Tamam: çizim kaydedilir ve parçaya basılır. */
  confirm(): void;
  /** Vazgeç: hiçbir şey kaydedilmez. */
  cancel(): void;
}

export function boardPortOf(args: Readonly<Record<string, unknown>>): BoardPort | null {
  const p = args["port"] as { subscribe?: unknown; confirm?: unknown } | null | undefined;
  return typeof p === "object" && p !== null && typeof p.subscribe === "function" && typeof p.confirm === "function" ? (p as unknown as BoardPort) : null;
}

/** Palet rengi (ColorIx = ton * 4 + değer - 1) için ton sırası/değer; CSS rengi UI tarafında `TONES`tan gelir. */
export const toneOf = (ix: number): number => Math.floor(ix / 4) % 12;
export const valueOf = (ix: number): number => ix % 4;

/** Dolgu oranı (tutamaç çubuğu). */
export const fillOf = (value: number, min: number, max: number): number => (max <= min ? 1 : Math.max(0, Math.min(1, (value - min) / (max - min))));

/** Tutamaç türünden piktogram adı (bilinmeyen tür "length"e düşer). */
export const HANDLE_KINDS: readonly string[] = ["length", "width", "height", "round", "taper", "pitch", "span", "steps", "bend", "bulge", "radius", "arc", "thick", "count"];
export const handleGlyph = (kind: string): string => (HANDLE_KINDS.includes(kind) ? kind : "length");

/** Canlandır karoları (sıra). */
export const MOTIONS_ALL: readonly MotionKind[] = ["spin", "sway", "bounce", "blink", "toggle"];
