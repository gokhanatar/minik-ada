import type { SaveRoot } from "@minik/schema";

/**
 * Çocuk Modu (K14, docs/33 §3.2): ayrı bir anahtar değil, varsayılan koruma profilidir. Ebeveyn
 * kapısından geçen yetişkin `player.settings.relaxations` içine tek tek gevşetme ekler; boş dizi
 * = tam koruma. Okuyucular saftır ve her sistem (yaratım adı, paylaşım, içe aktarma) aynısını
 * kullanır; yazma yalnızca `settings.set` ile olur.
 */

export type Relaxation = "freeTextNames" | "shareSheet" | "importExport";
export const RELAXATIONS: readonly Relaxation[] = ["freeTextNames", "shareSheet", "importExport"];

export function hasRelaxation(root: SaveRoot, r: Relaxation): boolean {
  return root.player.settings.relaxations.includes(r);
}

/** Hiçbir gevşetme yoksa tam Çocuk Modu. */
export function isChildMode(root: SaveRoot): boolean {
  return root.player.settings.relaxations.length === 0;
}

/** Serbest metin (klavye) ad girişi yalnızca `freeTextNames` gevşetmesiyle açılır (docs/32 §3.2). */
export function freeTextAllowed(root: SaveRoot): boolean {
  return hasRelaxation(root, "freeTextNames");
}

/** Aylık harcama sınırı (docs/25 §3.9): ana para birimi (TL) tamsayısı; yoksa 250; 0 = kapalı. */
export const SPEND_LIMIT_DEFAULT = 250;
export const SPEND_LIMIT_OPTIONS = [0, 100, 250, 500] as const;
/** "Özel" seçeneğin üst sınırı (kayıt bozulmasına karşı makul tavan). */
export const SPEND_LIMIT_MAX = 100_000;

/** Etkin sınır; `null` = sınır yok. Platformdaki mağaza denetimiyle aynı anlam (`parent-gate-spend`). */
export function effectiveSpendLimit(setting: number | undefined): number | null {
  const v = setting ?? SPEND_LIMIT_DEFAULT;
  return v <= 0 ? null : v;
}

/** Yeni sınır korumayı gevşetiyor mu (yükseltmek ya da kapatmak). Düşürmek kapı istemez. */
export function loosensSpendLimit(from: number | undefined, to: number | undefined): boolean {
  const a = effectiveSpendLimit(from);
  const b = effectiveSpendLimit(to);
  if (b === null) return a !== null;
  return a !== null && b > a;
}
