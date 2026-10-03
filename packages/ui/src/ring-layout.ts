/**
 * Bağlamsal halka yerleşimi (docs/19 §3.9, docs/35 §3.15): düğmeler bir yay üzerinde; komşu
 * düğmeler arası en az 8 dp. Sol el düzeni fiziksel aynalamadır (dil yönünden bağımsız, docs/44).
 */

export interface RingSlot {
  /** Kutu sol üst köşesine göre düğme merkezi (CSS px). */
  x: number;
  y: number;
}

export interface RingLayout {
  slots: RingSlot[];
  width: number;
  height: number;
  /** Yay merkezinin kutu içindeki konumu. */
  cx: number;
  cy: number;
}

export const RING = {
  easy: { radius: 104, button: 64 },
  free: { radius: 88, button: 56 },
  gap: 8,
  /** Az düğmede yay bu açıdan dar olmaz (derece). */
  minSpan: 100,
} as const;

/**
 * `n` düğme, yarıçap `r`, düğme çapı `size`. Yay tepede ortalanır; ilk düğme başparmak
 * tarafındadır (sağ elde sağ uç). Sonuç kutusu düğmelerin tamamını kapsar.
 */
export function ringLayout(n: number, r: number, size: number, handed: "left" | "right", gap: number = RING.gap): RingLayout {
  if (n <= 0) return { slots: [], width: 0, height: 0, cx: 0, cy: 0 };
  const stepDeg = n > 1 ? (2 * Math.asin(Math.min(1, (size + gap) / (2 * r))) * 180) / Math.PI : 0;
  const span = n > 1 ? Math.max(RING.minSpan, stepDeg * (n - 1)) : 0;
  const step = n > 1 ? span / (n - 1) : 0;
  const raw: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    // Ekran koordinatı (y aşağı): -90 derece tepe. Sağ elde sağ uçtan başlayıp sola ilerler.
    const deg = -90 + span / 2 - i * step;
    const rad = (deg * Math.PI) / 180;
    const x = r * Math.cos(rad);
    raw.push({ x: handed === "left" ? -x : x, y: r * Math.sin(rad) });
  }
  const half = size / 2;
  const minX = Math.min(...raw.map((p) => p.x)) - half;
  const maxX = Math.max(...raw.map((p) => p.x)) + half;
  const minY = Math.min(...raw.map((p) => p.y)) - half;
  const maxY = Math.max(...raw.map((p) => p.y)) + half;
  return {
    slots: raw.map((p) => ({ x: Math.round(p.x - minX), y: Math.round(p.y - minY) })),
    width: Math.round(maxX - minX),
    height: Math.round(maxY - minY),
    cx: Math.round(-minX),
    cy: Math.round(-minY),
  };
}

/** Halka kutusunu görünür alan içine kıstırır; sığmazsa kenara yaslar (docs/14 §3.5). */
export function clampBox(x: number, y: number, w: number, h: number, vw: number, vh: number, margin: number): { x: number; y: number } {
  const cx = Math.min(Math.max(x, margin), Math.max(margin, vw - margin - w));
  const cy = Math.min(Math.max(y, margin), Math.max(margin, vh - margin - h));
  return { x: cx, y: cy };
}

/** Döndürme halkası (plan §4.5): ekran açısı (derece; y aşağı, saat yönü pozitif = yaw yönü). */
export function dialAngle(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}

/** İki ekran açısı arası en kısa fark (-180..180]: halkayı tam tur çevirmek sarmaz, birikir. */
export function dialStep(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

/** Halka tutamacının durgun açısı: el düzenine göre üst köşe (sağ elde sağ üst). */
export const dialRest = (handed: "left" | "right"): number => (handed === "left" ? -135 : -45);
