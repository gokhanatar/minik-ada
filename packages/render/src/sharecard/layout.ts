import type { PhotoRatio, Rect, Size } from "../photo/ratio";
import type { CardTemplate, NameSource, TitleSpec } from "./templates";

/**
 * Kart düzeni (docs/30 §3.3 şablon kuralları, docs/31 §3.8-3.9): saf geometri. Çizim `draw.ts`
 * içinde 2B tuvalde yapılır; bu dosya yalnızca katman dikdörtgenlerini ve yazı/amblem kararını üretir.
 */

export type NameStatus = "local_ok" | "local_blocked" | "pending" | "approved" | "rejected" | "hidden" | "picker_ok";

export interface NameInfo {
  text?: string;
  status: NameStatus;
  /** Üç piktogramın indeksleri (docs/14 amblem). */
  emblem: readonly [number, number, number];
}

export interface FrameDef {
  id: string;
  /** Kenar payları, kısa kenarın yüzdesi. */
  inset: { top: number; right: number; bottom: number; left: number };
  paletteIndex: number;
  /** Çerçeve deseni: düz kâğıt, pul dişi, kartpostal çizgisi. */
  style: "plain" | "stamp" | "postcard";
}

/** Başlangıç çerçeveleri (docs/31 §3.8: 3 adet). */
export const PHOTO_FRAMES: readonly FrameDef[] = [
  { id: "photo.frame.instant_01", inset: { top: 6, right: 6, bottom: 20, left: 6 }, paletteIndex: 0, style: "plain" },
  { id: "photo.frame.stamp_01", inset: { top: 7, right: 7, bottom: 7, left: 7 }, paletteIndex: 0, style: "stamp" },
  { id: "photo.frame.postcard_01", inset: { top: 5, right: 5, bottom: 5, left: 5 }, paletteIndex: 2, style: "postcard" },
];

export function frameDef(id: string | null): FrameDef | null {
  return id ? PHOTO_FRAMES.find((f) => f.id === id) ?? null : null;
}

export type TextStyle = "title" | "subtitle";

export type CardLayer =
  | { type: "photo"; rect: Rect }
  | { type: "frame"; rect: Rect; inner: Rect; paletteIndex: number; style: FrameDef["style"] }
  | { type: "band"; rect: Rect; radius: number; paletteIndex: number }
  | { type: "text"; key: string; vars?: Record<string, string>; rect: Rect; maxLines: number; style: TextStyle; fontPx: number; minPx: number; fallbackEmblem?: NameInfo["emblem"] }
  | { type: "emblem"; rect: Rect; emblem: NameInfo["emblem"] }
  | { type: "watermark"; rect: Rect; opacity: number };

export interface CardLayout {
  size: Size;
  safe: Rect;
  layers: CardLayer[];
}

export interface CardInput {
  /** null = yalın foto çıktısı (albüm): fotoğraf + çerçeve + filigran. */
  template: CardTemplate | null;
  ratio: PhotoRatio;
  size: Size;
  names: Partial<Record<NameSource, NameInfo>>;
  /** Çocuk Modu: ad yazısı yerine amblem (docs/30 §3.3 kural 3). */
  childMode: boolean;
  watermark: boolean;
  frame: FrameDef | null;
  /** Ada amblemi (yazısız kart ve ad yedeği). */
  emblem: NameInfo["emblem"];
}

/** Ad yazısı basılabilir mi: uygun durum, Çocuk Modu değil, 24 grafemi aşmıyor. */
export function nameVisible(info: NameInfo | undefined, childMode: boolean): info is NameInfo & { text: string } {
  if (!info?.text || childMode) return false;
  if (info.status !== "local_ok" && info.status !== "approved") return false;
  return graphemes(info.text) <= 24;
}

function graphemes(s: string): number {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<unknown> } }).Segmenter;
  if (Seg) return [...new Seg(undefined, { granularity: "grapheme" }).segment(s)].length;
  return [...s].length;
}

/** Güvenli alan (docs/30 §3.3 kural 4): kenarlardan %6; 9:16'da üst %12, alt %18. */
export function safeArea(size: Size, ratio: PhotoRatio): Rect {
  const m = Math.round(0.06 * Math.min(size.w, size.h));
  const top = ratio === "9:16" ? Math.max(m, Math.round(0.12 * size.h)) : m;
  const bottom = ratio === "9:16" ? Math.max(m, Math.round(0.18 * size.h)) : m;
  return { x: m, y: top, w: size.w - 2 * m, h: size.h - top - bottom };
}

/** Filigran: kısa kenarın %9'u genişliğinde, sağ alt, %85 opaklık (docs/31 §3.9). */
export function watermarkRect(size: Size, safe: Rect): Rect {
  const w = Math.round(0.09 * Math.min(size.w, size.h));
  const h = Math.round(w * 0.62);
  return { x: safe.x + safe.w - w, y: safe.y + safe.h - h, w, h };
}

function specLayer(spec: TitleSpec, input: CardInput, rect: Rect, style: TextStyle, short: number): CardLayer | null {
  const fontPx = Math.round((style === "title" ? 0.06 : 0.042) * short);
  const minPx = Math.round(fontPx * 0.6);
  if (spec.kind === "none") return null;
  if (spec.kind === "text") return { type: "text", key: spec.key, rect, maxLines: 2, style, fontPx, minPx };
  const info = input.names[spec.source];
  if (nameVisible(info, input.childMode)) {
    // Değişken kendi satırında yalın: ICU kalıbı "{name}" (cümleye eklenmez).
    return { type: "text", key: "share.card.name", vars: { name: info.text }, rect, maxLines: 1, style, fontPx, minPx, fallbackEmblem: info.emblem };
  }
  const side = Math.min(rect.h, Math.round(fontPx * 1.6));
  return { type: "emblem", rect: { x: rect.x, y: rect.y + (rect.h - side) / 2, w: side, h: side }, emblem: info?.emblem ?? input.emblem };
}

export function cardLayout(input: CardInput): CardLayout {
  const { size, ratio } = input;
  const W = size.w;
  const H = size.h;
  const short = Math.min(W, H);
  const safe = safeArea(size, ratio);
  const layers: CardLayer[] = [];
  const frame = input.frame;
  if (frame) {
    const k = short / 100;
    const inner = {
      x: Math.round(frame.inset.left * k),
      y: Math.round(frame.inset.top * k),
      w: Math.round(W - (frame.inset.left + frame.inset.right) * k),
      h: Math.round(H - (frame.inset.top + frame.inset.bottom) * k),
    };
    layers.push({ type: "frame", rect: { x: 0, y: 0, w: W, h: H }, inner, paletteIndex: frame.paletteIndex, style: frame.style });
    layers.push({ type: "photo", rect: inner });
  } else {
    layers.push({ type: "photo", rect: { x: 0, y: 0, w: W, h: H } });
  }
  const wm = input.watermark ? watermarkRect(size, safe) : null;
  const gap = Math.round(0.02 * short);
  const t = input.template;
  if (t?.band) {
    // Yükseklik kısa kenara oranlı: dikey kartta bant ince, yatayda okunur kalır.
    const bh = Math.min(Math.round((t.band.heightPct / 100) * short * 1.1), Math.round(safe.h * 0.45));
    const band: Rect = { x: safe.x, y: safe.y + safe.h - bh, w: safe.w - (wm ? wm.w + gap : 0), h: bh };
    layers.push({ type: "band", rect: band, radius: Math.round((t.band.cornerPct / 100) * short), paletteIndex: t.band.paletteIndex });
    const p = Math.round(0.14 * bh);
    const inner: Rect = { x: band.x + p, y: band.y + p, w: band.w - 2 * p, h: band.h - 2 * p };
    const two = t.subtitle.kind !== "none";
    const titleRect: Rect = two ? { ...inner, h: Math.round(inner.h * 0.56) } : inner;
    const subRect: Rect = { x: inner.x, y: inner.y + titleRect.h, w: inner.w, h: inner.h - titleRect.h };
    const a = specLayer(t.title, input, titleRect, "title", short);
    if (a) layers.push(a);
    if (two) {
      const b = specLayer(t.subtitle, input, subRect, "subtitle", short);
      if (b) layers.push(b);
    }
  } else if (t?.emblemOnly) {
    const side = Math.round(0.16 * short);
    layers.push({ type: "emblem", rect: { x: safe.x, y: safe.y + safe.h - side, w: side, h: side }, emblem: input.emblem });
  }
  if (wm) layers.push({ type: "watermark", rect: wm, opacity: 0.85 });
  return { size, safe, layers };
}

export interface TextFit {
  lines: string[];
  px: number;
  /** En küçük boyutta da sığmadı. */
  overflow: boolean;
}

/**
 * Yazı sığdırma (docs/30 §3.3 kural 5): sözcük kaydırma, en çok `maxLines` satır; sığmazsa
 * yazı %8 adımlarla `minPx`'e kadar küçültülür. `measure(text, px)` piksel genişliği döndürür.
 */
export function fitText(measure: (text: string, px: number) => number, text: string, maxW: number, maxH: number, maxLines: number, fontPx: number, minPx: number): TextFit {
  const words = text.split(/\s+/).filter(Boolean);
  let px = fontPx;
  for (;;) {
    const lines: string[] = [];
    let cur = "";
    let ok = true;
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (measure(next, px) <= maxW) {
        cur = next;
        continue;
      }
      if (cur) lines.push(cur);
      cur = w;
      if (measure(w, px) > maxW) ok = false;
    }
    if (cur) lines.push(cur);
    const fits = ok && lines.length <= maxLines && lines.length * px * 1.2 <= maxH + 0.5;
    if (fits) return { lines, px, overflow: false };
    if (px <= minPx) return { lines: lines.slice(0, maxLines), px, overflow: true };
    px = Math.max(minPx, Math.floor(px * 0.92));
  }
}

/** Dikdörtgen güvenli alanın içinde mi (yerleşim taraması). */
export function insideRect(inner: Rect, outer: Rect): boolean {
  return inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.w <= outer.x + outer.w + 0.5 && inner.y + inner.h <= outer.y + outer.h + 0.5;
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
