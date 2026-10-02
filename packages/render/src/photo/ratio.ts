/**
 * Çıktı oranları, çözünürlük kademeleri, önizleme maskesi ve karo planı (docs/31 §3.10, §3.12).
 * Saf matematik; Babylon bilmez.
 */

export type PhotoRatio = "9:16" | "1:1" | "4:5" | "16:9";
export const PHOTO_RATIO_LIST: readonly PhotoRatio[] = ["9:16", "1:1", "4:5", "16:9"];

export type PhotoTier = "standard" | "high";
/** Cihaz katmanı (docs/37): Yüksek kademenin kısa kenarı buna bağlıdır. */
export type DeviceTier = "min" | "mid" | "flagship";

export interface Size {
  w: number;
  h: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Oranın genişlik/yükseklik çifti. */
export function ratioParts(r: PhotoRatio): [number, number] {
  const [a, b] = r.split(":").map(Number) as [number, number];
  return [a, b];
}

export function ratioValue(r: PhotoRatio): number {
  const [a, b] = ratioParts(r);
  return a / b;
}

/** Kısa kenar: Standart 1080; Yüksek min cihazda 1440, diğerlerinde 2160 (docs/31 §3.10 tablo). */
export function shortEdge(tier: PhotoTier, device: DeviceTier = "mid"): number {
  if (tier === "standard") return 1080;
  return device === "min" ? 1440 : 2160;
}

/** Çıktı piksel boyutu: tablodaki değerlerle birebir (PHO-C03). */
export function outputSize(r: PhotoRatio, tier: PhotoTier = "standard", device: DeviceTier = "mid"): Size {
  const [a, b] = ratioParts(r);
  const s = shortEdge(tier, device);
  return a <= b ? { w: s, h: Math.round((s * b) / a) } : { w: Math.round((s * a) / b), h: s };
}

/** Ekrana sığan en büyük oranlı kadraj (ortalanmış); dışı %60 karartılır. */
export function frameRect(viewW: number, viewH: number, r: PhotoRatio, margin = 0): Rect {
  const aw = Math.max(1, viewW - 2 * margin);
  const ah = Math.max(1, viewH - 2 * margin);
  const k = ratioValue(r);
  let w = aw;
  let h = w / k;
  if (h > ah) {
    h = ah;
    w = h * k;
  }
  return { x: (viewW - w) / 2, y: (viewH - h) / 2, w, h };
}

/** "Kapla" kırpması: kaynaktan hedef oranında, ortalanmış en büyük dikdörtgen. */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): Rect {
  const k = dstW / dstH;
  let w = srcW;
  let h = w / k;
  if (h > srcH) {
    h = srcH;
    w = h * k;
  }
  return { x: (srcW - w) / 2, y: (srcH - h) / 2, w, h };
}

/**
 * Önizleme kadrajını çıktıyla aynı görüş hacmine getirmek için dikey FOV: kadraj ekran yüksekliğinden
 * kısaysa kamera FOV'u kadrajın kapsadığı açıya daraltılır (önizleme = çıktı, docs/31 §1.2).
 */
export function frameFov(fovDeg: number, viewH: number, frameH: number): number {
  const t = Math.tan((fovDeg * Math.PI) / 360) * (frameH / Math.max(1, viewH));
  return (Math.atan(t) * 360) / Math.PI;
}

export interface Tile extends Rect {
  /** Dolgulu render dikdörtgeni (hedefin dışına taşabilir). */
  pad: number;
}

/**
 * Karo planı (docs/31 §3.12 adım 4): `ceil(W/T) x ceil(H/T)` karo; karolar hedefi tam kaplar,
 * örtüşmez. Her karo `pad` kadar dolguyla çizilir (bulanıklık çekirdeği dikiş bırakmasın).
 */
export function tilePlan(W: number, H: number, T: number, P = 32): Tile[] {
  const out: Tile[] = [];
  const nx = Math.ceil(W / T);
  const ny = Math.ceil(H / T);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = i * T;
      const y = j * T;
      out.push({ x, y, w: Math.min(T, W - x), h: Math.min(T, H - y), pad: P });
    }
  }
  return out;
}

/** Cihaz katmanına göre karo kenarı (min 1024, diğer 2048). */
export function tileEdge(device: DeviceTier): number {
  return device === "min" ? 1024 : 2048;
}

/**
 * Düşüş merdiveni (docs/31 §3.12): sığmayan kademe sessizce düşer. `maxTex` render hedefinin
 * azami kenarıdır; tek karoda sığmazsa bir alt kademe denenir. Sonuç null ise çekim yapılamaz.
 */
export function pickCaptureSize(r: PhotoRatio, tier: PhotoTier, device: DeviceTier, maxTex: number): Size | null {
  const order: PhotoTier[] = tier === "high" ? ["high", "standard"] : ["standard"];
  for (const t of order) {
    const s = outputSize(r, t, device);
    if (s.w <= maxTex && s.h <= maxTex) return s;
  }
  // Son basamak: ekran tamponu ölçeğinde, oranı koruyarak küçült.
  const s = outputSize(r, "standard", device);
  const k = maxTex / Math.max(s.w, s.h);
  return k > 0 ? { w: Math.max(1, Math.floor(s.w * k)), h: Math.max(1, Math.floor(s.h * k)) } : null;
}
