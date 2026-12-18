// Animation definition -> CSS @keyframes (docs/35 §3.11). First frame = static icon.
import { fmt } from "../grammar/geom.ts";
import type { Ease, Key, Recipe } from "../recipe.ts";

export const HOLD_CYCLE_MS = 1200;

export const EASE: Record<Ease, string> = {
  lin: "linear",
  out: "cubic-bezier(0.33,1,0.68,1)",
  in: "cubic-bezier(0.32,0,0.67,0)",
  inout: "cubic-bezier(0.65,0,0.35,1)",
  // springy ending: roughly 8% overshoot
  back: "cubic-bezier(0.34,1.4,0.64,1)",
};

export function keyTransform(k: Key): string {
  const sx = k.sx ?? k.s ?? 1;
  const sy = k.sy ?? k.s ?? 1;
  return `translate(${fmt(k.x ?? 0)}px,${fmt(k.y ?? 0)}px) rotate(${fmt(k.r ?? 0)}deg) scale(${fmt(sx)},${fmt(sy)})`;
}

function frames(keys: readonly Key[], scale: number): string {
  const out: string[] = [];
  for (const k of keys) {
    const pct = fmt(k.t * scale * 100);
    const ease = k.e ? `animation-timing-function:${EASE[k.e]};` : "";
    out.push(`${pct}%{transform:${keyTransform(k)};opacity:${fmt(k.o ?? 1)};${ease}}`);
  }
  if (scale < 1) out.push(`100%{transform:${keyTransform({ t: 1 })};opacity:1}`);
  return out.join("");
}

export function animCss(r: Recipe, pre: string): string {
  const a = r.anim;
  const css: string[] = [];
  const root = `.mi-${pre}`;
  for (const pa of a.parts) {
    const cls = `.a-${pre}-${pa.part}`;
    const [ox, oy] = pa.origin ?? [24, 24];
    css.push(`${cls}{transform-box:view-box;transform-origin:${fmt(ox)}px ${fmt(oy)}px}`);
    const k = `k-${pre}-${pa.part}`;
    css.push(`@keyframes ${k}{${frames(pa.keys, 1)}}`);
    if (a.kind === "loop") {
      css.push(`${root} ${cls}{animation:${k} ${a.durMs}ms linear infinite both}`);
      css.push(`${root}.is-still ${cls}{animation:none}`);
    } else {
      const h = `h-${pre}-${pa.part}`;
      css.push(`@keyframes ${h}{${frames(pa.keys, a.durMs / HOLD_CYCLE_MS)}}`);
      css.push(`${root}.is-act ${cls}{animation:${k} ${a.durMs}ms linear both}`);
      css.push(`${root}.is-hold ${cls}{animation:${h} ${HOLD_CYCLE_MS}ms linear infinite both}`);
    }
  }
  // Reduced motion: a still frame (first frame = static icon)
  css.push(`@media (prefers-reduced-motion:reduce){${root} *{animation:none!important}}`);
  return css.join("");
}
