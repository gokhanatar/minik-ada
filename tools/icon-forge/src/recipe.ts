// İkon reçetesi tipleri (docs/35 §4.3'ün kod karşılığı).
import type { Pt } from "./grammar/geom.ts";
import type { ColorRef, RampRef } from "./grammar/palette.ts";
import type { Shape } from "./grammar/shapes.ts";

export type Paint =
  | { style: "clay"; ramp: RampRef }
  | { style: "flat"; color: ColorRef }
  /** Kontur / kesik kontur: şeklin çevresi tek çizgi kalınlığıyla çizilir (kesik = capsule tekrarı). */
  | { style: "line"; color: ColorRef; dash?: readonly [number, number] };

export interface Part {
  id: string;
  shapes: Shape[];
  paint: Paint;
  /** Alttaki katmanlarda bu parçanın çevresine açılan krem boşluk (birim). */
  gap?: number;
  /** Parça bu şekillerin içinde kırpılır (maskeyle kırpma). */
  clip?: Shape[];
  /** Kırpma şekli bu parçanın animasyonunu izler (iç içe iki şeklin kesişimi gibi). */
  clipFollows?: string;
  /** Bu pikselin altında çizilmez (24 px ayrıntı gizleme). */
  minSize?: number;
  /** Bu parçadan oyulan delikler (boşluk; örn. dişli göbeği). */
  cut?: Shape[];
  /** Tekrar grubu anahtarı: aynı anahtarlı parçalar Q6 sayımında tek tekrar dizisi sayılır. */
  rep?: string;
  /** Düğme zemini (onay dairesi, iptal karesi): Q2/Q3 siluetinde sayılmaz, iç şekil sayılır (docs/35 §3.10). */
  plate?: boolean;
  /** Statik karede görünmez; yalnız animasyonda belirir. */
  hidden?: boolean;
}

export type Ease = "lin" | "out" | "in" | "inout" | "back";

export interface Key {
  t: number;
  x?: number;
  y?: number;
  r?: number;
  s?: number;
  sx?: number;
  sy?: number;
  o?: number;
  e?: Ease;
}

export interface PartAnim {
  part: string;
  origin?: Pt;
  keys: Key[];
}

export interface Anim {
  /** act: dokununca bir kez; loop: durum piktogramı döngüsü. */
  kind: "act" | "loop";
  durMs: number;
  parts: PartAnim[];
}

export type IconFamily = 1 | 2 | 3;

export interface Recipe {
  id: string;
  concept: string;
  /** Önizleme ve rapor içindir; SVG'ye yazılmaz. */
  label: string;
  family: IconFamily;
  core: boolean;
  coOccurs: string[];
  /** docs/35 kaynağı: "§3.14 #18" ya da "yeni". */
  source: string;
  /** docs/35 reçetesinden ayrılma notu. */
  deviation?: string;
  /** Durum piktogramı mı (renk körü kapısı için). */
  state?: "valid" | "warn" | "block" | "float";
  /** Ayna çifti (geri al / yinele): Q3 aynalanmış karşılaştırmadan muaf, yön anlamın kendisidir. */
  mirrorOf?: string;
  /** Ton ailesi sınırı istisnası (varsayılan 2; nesne ikonu yer tutucularında 3). Gerekçe deviation alanında. */
  maxFamilies?: number;
  parts: Part[];
  anim: Anim;
}

export function slugOf(id: string): string {
  return id.replace(/^icon\./, "").replace(/[._]/g, "-");
}
