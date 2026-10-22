/** Geri Dönüşüm Kutusu sınırları (docs/14 §3.21, plan §4.10). */
export const TRASH_MAX = 200;
/** Sarı rozet eşiği: kutu bu kadar dolunca en eski öğeler düşmeden önce uyarı verilir. */
export const TRASH_WARN = 180;
/** Öğenin kutuda kalma ömrü (cihaz saati, ms). */
export const TRASH_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** Kutu dolunca en eski öğeler düşer; silme hiçbir zaman reddedilmez. */
export function capTrash<T>(trash: readonly T[]): T[] {
  return trash.length > TRASH_MAX ? trash.slice(trash.length - TRASH_MAX) : [...trash];
}
