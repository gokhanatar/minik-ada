/**
 * İP-16 dekor dalgası: kategori dosyalarının ortak biçimi. Her girdi bir `assets/src/<id>.geo.ts`
 * reçetesine karşılık gelir; uzay tanımı geometriden türetilir (gen-decor.ts). CP ve boyut sınıfı
 * docs/24 §3.1 kuralıyla ayak izinden hesaplanır; kopya yalnızca malzeme harcar (Sikke yok, plan §3.8).
 */
export type Overlap = "solid" | "linear" | "deco" | "small" | "plant" | "flat" | "hanging";
export type DecoMaterial = "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper";

export interface DecorSpec {
  /** docs/16 §3.1 kategori (kimliğin ikinci parçasıyla aynı). */
  category: string;
  overlap: Overlap;
  material: DecoMaterial;
  step: 90 | 45 | 15;
  /** Kopya başına malzeme (docs/16 §3.9: küçük 2-4, orta 6-12, büyük 16-30; doğrusal birim 1). */
  inputs: Array<[string, number]>;
  colors?: number[];
  theme?: Array<"forest" | "tropical">;
  /** Çizgi-sürükle ailesi (docs/16 §3.5-3.6). fence/wall kenar, path/hedge hücre çizimidir. */
  linear?: "fence" | "wall" | "path" | "hedge";
  /** Birleşim grubu (`joinGroup`): aynı aile komşuları birleşir. Kapı ve köprü de aile taşır. */
  family?: string;
  /** Dizi kipi aralığı (U): doğrusal olmayan dizilebilir dekor (lamba, çiçek, saksı; docs/16 §3.5). */
  line?: number;
  placement?: "ground" | "surface" | "water" | "ceiling";
  layer?: 0 | 1 | 2 | 3;
  scale?: "LIMITED" | "FIXED";
  /** Türkçe ad (en çok 20 grafem). */
  tr: string;
  /** Türkçe tarif adı (en çok 20 grafem). */
  trRecipe: string;
}
