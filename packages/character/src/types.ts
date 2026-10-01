import type { LayerCode, Slot } from "./regions";

/** docs/47 §4.1.4 `fit` alanının karakter paketindeki karşılığı. */
export type FitDef =
  | { readonly kind: "shell"; readonly cut: Readonly<Record<string, number>> }
  | { readonly kind: "anchor"; readonly frames: readonly string[]; readonly contact: string; readonly params?: Readonly<Record<string, number>> }
  | { readonly kind: "volume"; readonly recipe: string; readonly params?: Readonly<Record<string, number>> };

/**
 * Derleyicinin gördüğü parça tanımı (içerikteki `CharacterPart` ile yapısal olarak uyumlu;
 * karakter paketi şema paketine bağımlı değildir).
 */
export interface PartDef {
  readonly id: string;
  readonly slot: Slot;
  readonly layer: LayerCode;
  readonly covers: number;
  readonly needs: number;
  readonly occupies?: number;
  readonly hidesSlots: readonly Slot[];
  readonly compressSlots?: readonly Slot[];
  readonly fit: FitDef;
  readonly rigid?: boolean;
  readonly colorChannels: 1 | 2 | 3;
  readonly defaultColors: readonly number[];
}

export type Cut = Readonly<Record<string, number>>;

export function num(rec: Readonly<Record<string, number>> | undefined, key: string, def: number): number {
  const v = rec?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : def;
}

export function paramsOf(fit: FitDef): Readonly<Record<string, number>> {
  if (fit.kind === "shell") return fit.cut;
  return fit.params ?? {};
}

/** Kanal renkleri: A zorunlu; B yoksa A'nın bir koyu değeri, C yoksa B. */
export interface Channels {
  readonly A: number;
  readonly B: number;
  readonly C: number;
}

export function darker(ix: number): number {
  const cy = ix >> 4, cx = ix & 15;
  if (cx < 12 && cy < 3) return ix + 16;
  return ix;
}

export function channelsOf(part: PartDef, colors: readonly number[] | undefined): Channels {
  const c = colors && colors.length ? colors : part.defaultColors;
  const A = c[0] ?? part.defaultColors[0] ?? 0;
  const B = part.colorChannels >= 2 ? (c[1] ?? part.defaultColors[1] ?? darker(A)) : darker(A);
  const C = part.colorChannels >= 3 ? (c[2] ?? part.defaultColors[2] ?? B) : B;
  return { A, B, C };
}
