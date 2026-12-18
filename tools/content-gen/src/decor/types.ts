/**
 * İP-16 decor wave: the shared format of the category files. Each entry corresponds to an `assets/src/<id>.geo.ts`
 * recipe; the space definition is derived from geometry (gen-decor.ts). CP and size class are computed from the footprint
 * by the docs/24 §3.1 rule; a copy spends only materials (no Coins, plan §3.8).
 */
export type Overlap = "solid" | "linear" | "deco" | "small" | "plant" | "flat" | "hanging";
export type DecoMaterial = "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper";

export interface DecorSpec {
  /** docs/16 §3.1 category (same as the second part of the ID). */
  category: string;
  overlap: Overlap;
  material: DecoMaterial;
  step: 90 | 45 | 15;
  /** Materials per copy (docs/16 §3.9: small 2-4, medium 6-12, large 16-30; linear unit 1). */
  inputs: Array<[string, number]>;
  colors?: number[];
  theme?: Array<"forest" | "tropical">;
  /** Line-drag family (docs/16 §3.5-3.6). fence/wall are edge drawing, path/hedge are cell drawing. */
  linear?: "fence" | "wall" | "path" | "hedge";
  /** Join group (`joinGroup`): neighbors of the same family join up. Gates and bridges carry a family too. */
  family?: string;
  /** Line mode spacing (U): non-linear decor that can be laid in a row (lamp, flower, pot; docs/16 §3.5). */
  line?: number;
  placement?: "ground" | "surface" | "water" | "ceiling";
  layer?: 0 | 1 | 2 | 3;
  scale?: "LIMITED" | "FIXED";
  /** Turkish name (at most 20 graphemes). */
  tr: string;
  /** Turkish recipe name (at most 20 graphemes). */
  trRecipe: string;
}
