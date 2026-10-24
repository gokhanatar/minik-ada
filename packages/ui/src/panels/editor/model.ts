/**
 * Yaratım editörü (Kolay Yapı) sözleşmesi (docs/66 İP-10, docs/14 §3.3, §3.13–3.15). UI içerik
 * kimliği ve çekirdek kuralı bilmez: oyun özelliği (`apps/game/src/features/editor`) paneli
 * `open("editor", { port })` ile açar; port yalnızca görünüm yayar ve eylem alır. Sahne ve komutlar
 * oyun tarafındadır; panel yalnızca düğmeleri, rafı, kavanozu ve amblem seçiciyi çizer.
 */

import type { CameraOp } from "../../types";

export const EDITOR_PANEL_ID = "editor";

export interface Subscribable<S> {
  /** Abone hemen güncel görünümü alır; dönen fonksiyon aboneliği kaldırır. */
  subscribe(fn: (s: S) => void): () => void;
}

/** Parça rafı karosu (Kolay Yapı: büyük hazır boylar). `ref` yalnızca küçük resim içindir. */
export interface ShelfItem {
  key: string;
  ref: string;
  nameKey: string;
}

/** İlham kartı: renk x parça x konu (docs/14 §3.13); puansız, doğrulamasız. */
export interface IdeaCard {
  /** Palet tonu 0..11. */
  tone: number;
  /** Raf anahtarı. */
  part: string;
  /** Konu piktogramı (`PICTOGRAMS` adı). */
  topic: string;
}

export type FinishBlock = "empty" | "orphan";
export type DragKind = "none" | "new" | "move";
export type SnapHint = "none" | "socket" | "grid";

export interface EditorView {
  shelf: readonly ShelfItem[];
  parts: number;
  max: number;
  selected: boolean;
  /** Seçili parçanın renk indeksi (palet tonu * 4 + değer - 1). */
  color: number | null;
  canUndo: boolean;
  canRedo: boolean;
  /** Desteksiz (mor) parça adedi. */
  orphans: number;
  canFinish: boolean;
  /** Serbest Atölye oturumu (docs/24 §3.2 kural 7): panel görsel işaret çizer; Bitir ödülsüzdür. */
  free?: boolean;
  blocked: FinishBlock | null;
  drag: DragKind;
  snap: SnapHint;
  /** Her ret/"sığmaz" olayında artar (panel kısa sallanma oynatır). */
  nudge: number;
  idea: IdeaCard | null;
  /** Amblem önerisi (3 piktogram kimliği). */
  suggest: readonly [string, string, string];
}

export type DragPhase = "start" | "move" | "end" | "cancel";

export interface EditorPort extends Subscribable<EditorView> {
  /** Raf karosuna dokunma: parça uygun soketine takılır. */
  tapShelf(key: string): void;
  /** Raf karosunu sürükleme (ekran noktası, CSS px). */
  dragShelf(key: string, phase: DragPhase, x: number, y: number): void;
  rotate(): void;
  remove(): void;
  paint(color: number): void;
  undo(): void;
  redo(): void;
  idea(): void;
  /** Desteksiz parçaları kendi dikeyinde yere indirir. */
  dropToGround(): void;
  /** En alttaki desteksiz parçanın altına destek ekler. */
  addSupport(): void;
  /** Bitir: amblem (null = otomatik öneri) -> adlandırma -> pişirme -> adaya hayalet. */
  finish(emblem: readonly [string, string, string] | null): void;
  /** Geri dön: hiçbir şey sormaz, hiçbir şeyi silmez (taslak saklanır). */
  leave(): void;
  /** Serbest/Usta araç köprüsü (`panels/editor-tools`, `ToolsPort`); oyun özelliği takar, UI düz taşır. */
  tools?: unknown;
  /** Kamera düğmeleri (çevir, yakınlaş, eğ, parçaya odaklan); jestlerin yedeği. */
  camera?(op: CameraOp): void;
}

export function editorPortOf(args: Readonly<Record<string, unknown>>): EditorPort | null {
  const p = args["port"];
  const f = p as { subscribe?: unknown; tapShelf?: unknown } | null;
  return typeof p === "object" && p !== null && typeof f?.subscribe === "function" && typeof f?.tapShelf === "function" ? (p as EditorPort) : null;
}

// --- Palet -------------------------------------------------------------------------

/** Kolay Yapı palet şeridi: 12 ton, ana değer (ColorIx = ton * 4 + değer - 1, değer 2). */
export const TONE_COUNT = 12;
export const toneColorIx = (tone: number): number => tone * 4 + 1;
export const toneOfColorIx = (ix: number): number => Math.floor(ix / 4);

// --- Bütçe kavanozu ----------------------------------------------------------------

export type JarState = "calm" | "warn" | "full";

/** Kavanoz doluluğu 0..1 ve durumu: %90'da sarı, %100'de dolu (docs/14 §3.15). */
export function jarOf(parts: number, max: number): { fill: number; state: JarState } {
  const m = Math.max(1, max);
  const fill = Math.max(0, Math.min(1, parts / m));
  return { fill, state: parts >= m ? "full" : parts * 10 >= m * 9 ? "warn" : "calm" };
}

// --- Amblem piktogramları (3 yuva + kategori şeridi, docs/14 §3.14) ------------------

export interface PictCategory {
  id: string;
  items: readonly string[];
}

/** 1.0 çekirdek sözlüğü: 8 kategori x 3 piktogram (96'ya içerik dalgasında genişler). */
export const PICT_CATEGORIES: readonly PictCategory[] = [
  { id: "nature", items: ["sun", "tree", "flower"] },
  { id: "water", items: ["wave", "fish", "boat"] },
  { id: "sky", items: ["cloud", "star", "moon"] },
  { id: "build", items: ["house", "tower", "bridge"] },
  { id: "animal", items: ["bird", "cat", "butterfly"] },
  { id: "food", items: ["apple", "cake", "carrot"] },
  { id: "play", items: ["ball", "kite", "drum"] },
  { id: "feel", items: ["heart", "smile", "spark"] },
];

export const PICTOGRAMS: readonly string[] = PICT_CATEGORIES.flatMap((c) => c.items);

/** Amblem kimliği (çekirdek yalnızca `emb.` önekini bekler; kimlikler içerik değil UI verisidir). */
export const emblemId = (name: string): string => {
  const cat = PICT_CATEGORIES.find((c) => c.items.includes(name));
  return `emb.${cat?.id ?? "nature"}.${name}_01`;
};

export const pictOfEmblem = (id: string): string | null => {
  const m = /^emb\.[a-z]+\.([a-z]+)_01$/.exec(id);
  return m && PICTOGRAMS.includes(m[1]!) ? m[1]! : null;
};

export const NO_EMBLEM: readonly [string, string, string] = ["sun", "tree", "flower"];
