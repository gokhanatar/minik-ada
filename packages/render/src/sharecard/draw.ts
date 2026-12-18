import { TONE_HEX, TONES } from "@minik/geo";
import { coverCrop } from "../photo/ratio";
import type { Rect } from "../photo/ratio";
import { fitText, type CardLayout, type CardLayer, type NameInfo } from "./layout";

/**
 * Card drawing (docs/31 §3.12 step 9): photo + frame + band + text + emblem + watermark on a 2D canvas
 * at the target resolution. Text comes only through `t(key)`; a missing key is not drawn.
 * Overlays are drawn as vectors (not an upscaled bitmap). Colors come from the palette (docs/35).
 */

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface DrawDeps {
  photo: CanvasImageSource;
  photoW: number;
  photoH: number;
  t(key: string, vars?: Record<string, string>): string | null;
  /** Game mark pictogram (assets/icons); a procedural mark if missing. */
  mark?: CanvasImageSource | null;
  fontFamily?: string;
}

/** Band/frame colors: cream + the light value of four hues. */
export const CARD_PALETTE: readonly string[] = [TONE_HEX.pebble[0], TONE_HEX.honey[0], TONE_HEX.sky[0], TONE_HEX.coral[0], TONE_HEX.lavender[0]];
const INK = TONE_HEX.pebble[3];
const INK_SOFT = TONE_HEX.clay[3];
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function roundRect(ctx: Ctx2D, r: Rect, rad: number): void {
  const k = Math.min(rad, r.w / 2, r.h / 2);
  ctx.beginPath();
  ctx.moveTo(r.x + k, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, k);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, k);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, k);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, k);
  ctx.closePath();
}

/** Emblem: background hue, shape and inner dot hue from three indices (text-free identity, K18). */
export function drawEmblem(ctx: Ctx2D, r: Rect, e: NameInfo["emblem"]): void {
  const tone = (i: number) => TONE_HEX[TONES[((i % TONES.length) + TONES.length) % TONES.length]!];
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const R = Math.min(r.w, r.h) / 2;
  ctx.save();
  ctx.fillStyle = tone(e[0])[1];
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1, R * 0.08);
  ctx.strokeStyle = tone(e[0])[3];
  ctx.stroke();
  ctx.fillStyle = tone(e[1])[2];
  const s = R * 0.55;
  ctx.beginPath();
  switch (((e[1] % 4) + 4) % 4) {
    case 0:
      ctx.arc(cx, cy, s, 0, Math.PI * 2);
      break;
    case 1:
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.95, cy + s * 0.7);
      ctx.lineTo(cx - s * 0.95, cy + s * 0.7);
      break;
    case 2:
      ctx.rect(cx - s * 0.8, cy - s * 0.8, s * 1.6, s * 1.6);
      break;
    default:
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s, cy);
      ctx.lineTo(cx, cy + s);
      ctx.lineTo(cx - s, cy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tone(e[2])[0];
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Procedural game mark (if the icon fails to load): a green island dome over a sky circle. */
function drawFallbackMark(ctx: Ctx2D, r: Rect): void {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const R = Math.min(r.w, r.h) / 2;
  ctx.fillStyle = TONE_HEX.sky[1];
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TONE_HEX.grass[2];
  ctx.beginPath();
  ctx.ellipse(cx, cy + R * 0.35, R * 0.75, R * 0.45, 0, Math.PI, 0);
  ctx.fill();
}

function drawFrame(ctx: Ctx2D, layer: Extract<CardLayer, { type: "frame" }>): void {
  const { rect, inner } = layer;
  ctx.fillStyle = CARD_PALETTE[layer.paletteIndex % CARD_PALETTE.length]!;
  if (layer.style === "stamp") {
    // Stamp perforation: semicircular notches along the edge.
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const step = Math.max(8, Math.round(Math.min(rect.w, rect.h) / 28));
    const rad = step * 0.32;
    ctx.beginPath();
    for (let x = step / 2; x < rect.w; x += step) {
      ctx.moveTo(rect.x + x + rad, rect.y);
      ctx.arc(rect.x + x, rect.y, rad, 0, Math.PI * 2);
      ctx.moveTo(rect.x + x + rad, rect.y + rect.h);
      ctx.arc(rect.x + x, rect.y + rect.h, rad, 0, Math.PI * 2);
    }
    for (let y = step / 2; y < rect.h; y += step) {
      ctx.moveTo(rect.x + rad, rect.y + y);
      ctx.arc(rect.x, rect.y + y, rad, 0, Math.PI * 2);
      ctx.moveTo(rect.x + rect.w + rad, rect.y + y);
      ctx.arc(rect.x + rect.w, rect.y + y, rad, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  }
  if (layer.style === "postcard") {
    ctx.strokeStyle = TONE_HEX.coral[2];
    ctx.lineWidth = Math.max(2, Math.round((inner.x - rect.x) * 0.12));
    ctx.setLineDash([ctx.lineWidth * 4, ctx.lineWidth * 3]);
    const p = (inner.x - rect.x) / 2;
    ctx.strokeRect(rect.x + p, rect.y + p, rect.w - 2 * p, rect.h - 2 * p);
    ctx.setLineDash([]);
  }
}

/** Draws the card; returns the text keys that overflowed (layout sweep). */
export function drawCard(ctx: Ctx2D, layout: CardLayout, deps: DrawDeps): { overflow: string[]; drawnKeys: string[] } {
  const overflow: string[] = [];
  const drawnKeys: string[] = [];
  const family = deps.fontFamily ?? FONT;
  ctx.save();
  ctx.fillStyle = TONE_HEX.pebble[0];
  ctx.fillRect(0, 0, layout.size.w, layout.size.h);
  for (const layer of layout.layers) {
    switch (layer.type) {
      case "frame":
        drawFrame(ctx, layer);
        break;
      case "photo": {
        const c = coverCrop(deps.photoW, deps.photoH, layer.rect.w, layer.rect.h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(deps.photo, c.x, c.y, c.w, c.h, layer.rect.x, layer.rect.y, layer.rect.w, layer.rect.h);
        break;
      }
      case "band":
        ctx.save();
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = CARD_PALETTE[layer.paletteIndex % CARD_PALETTE.length]!;
        roundRect(ctx, layer.rect, layer.radius);
        ctx.fill();
        ctx.restore();
        break;
      case "text": {
        const text = deps.t(layer.key, layer.vars);
        if (!text) break;
        const weight = layer.style === "title" ? 700 : 500;
        const measure = (s: string, px: number) => {
          ctx.font = `${weight} ${px}px ${family}`;
          return ctx.measureText(s).width;
        };
        const fit = fitText(measure, text, layer.rect.w, layer.rect.h, layer.maxLines, layer.fontPx, layer.minPx);
        if (fit.overflow && layer.fallbackEmblem) {
          // The name did not fit: emblem layout instead of truncation (docs/30 §5).
          const side = Math.min(layer.rect.h, Math.round(layer.fontPx * 1.6));
          drawEmblem(ctx, { x: layer.rect.x, y: layer.rect.y + (layer.rect.h - side) / 2, w: side, h: side }, layer.fallbackEmblem);
          break;
        }
        if (fit.overflow) overflow.push(layer.key);
        drawnKeys.push(layer.key);
        ctx.font = `${weight} ${fit.px}px ${family}`;
        ctx.fillStyle = layer.style === "title" ? INK : INK_SOFT;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        const lh = fit.px * 1.2;
        const y0 = layer.rect.y + (layer.rect.h - lh * fit.lines.length) / 2 + lh / 2;
        fit.lines.forEach((ln, i) => ctx.fillText(ln, layer.rect.x, y0 + i * lh, layer.rect.w));
        break;
      }
      case "emblem":
        drawEmblem(ctx, layer.rect, layer.emblem);
        break;
      case "watermark": {
        const r = layer.rect;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        const side = Math.round(r.h * 0.62);
        const mr = { x: r.x + (r.w - side) / 2, y: r.y, w: side, h: side };
        if (deps.mark) ctx.drawImage(deps.mark, mr.x, mr.y, mr.w, mr.h);
        else drawFallbackMark(ctx, mr);
        const name = deps.t("share.watermark.name");
        if (name) {
          drawnKeys.push("share.watermark.name");
          const px = Math.max(8, Math.round(r.h * 0.3));
          ctx.font = `700 ${px}px ${family}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.lineWidth = Math.max(1, px * 0.18);
          ctx.strokeStyle = INK;
          ctx.strokeText(name, r.x + r.w / 2, r.y + r.h, r.w * 1.6);
          ctx.fillStyle = TONE_HEX.pebble[0];
          ctx.fillText(name, r.x + r.w / 2, r.y + r.h, r.w * 1.6);
        }
        ctx.restore();
        break;
      }
    }
  }
  ctx.restore();
  return { overflow, drawnKeys };
}
