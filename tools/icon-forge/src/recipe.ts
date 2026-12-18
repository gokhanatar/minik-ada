// Icon recipe types (the code counterpart of docs/35 §4.3).
import type { Pt } from "./grammar/geom.ts";
import type { ColorRef, RampRef } from "./grammar/palette.ts";
import type { Shape } from "./grammar/shapes.ts";

export type Paint =
  | { style: "clay"; ramp: RampRef }
  | { style: "flat"; color: ColorRef }
  /** Outline / dashed outline: the shape's perimeter is drawn with a single stroke width (dashed = repeated capsules). */
  | { style: "line"; color: ColorRef; dash?: readonly [number, number] };

export interface Part {
  id: string;
  shapes: Shape[];
  paint: Paint;
  /** Cream gap (units) cut around this part in the layers below. */
  gap?: number;
  /** The part is clipped inside these shapes (mask clipping). */
  clip?: Shape[];
  /** The clip shape follows this part's animation (like the intersection of two nested shapes). */
  clipFollows?: string;
  /** Not drawn below this pixel size (24 px detail hiding). */
  minSize?: number;
  /** Holes cut out of this part (gaps; e.g. a gear hub). */
  cut?: Shape[];
  /** Repeat group key: parts with the same key count as a single repeat sequence in the Q6 count. */
  rep?: string;
  /** Button background (confirm circle, cancel square): not counted in the Q2/Q3 silhouette, the inner shape is (docs/35 §3.10). */
  plate?: boolean;
  /** Invisible in the static frame; appears only in the animation. */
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
  /** act: once on tap; loop: status pictogram loop. */
  kind: "act" | "loop";
  durMs: number;
  parts: PartAnim[];
}

export type IconFamily = 1 | 2 | 3;

export interface Recipe {
  id: string;
  concept: string;
  /** For the preview and the report; not written to the SVG. */
  label: string;
  family: IconFamily;
  core: boolean;
  coOccurs: string[];
  /** docs/35 source: "§3.14 #18" or "yeni" (new). */
  source: string;
  /** Note on deviating from the docs/35 recipe. */
  deviation?: string;
  /** Whether this is a status pictogram (for the color-blindness gate). */
  state?: "valid" | "warn" | "block" | "float";
  /** Mirror pair (undo / redo): exempt from the Q3 mirrored comparison, the direction is the meaning itself. */
  mirrorOf?: string;
  /** Tone family limit exception (default 2; 3 for object icon placeholders). The rationale is in the deviation field. */
  maxFamilies?: number;
  parts: Part[];
  anim: Anim;
}

export function slugOf(id: string): string {
  return id.replace(/^icon\./, "").replace(/[._]/g, "-");
}
