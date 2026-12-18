/**
 * Tutorial visuals (docs/61 §3.4, §3.8): fog on the first frame ("foggy, faded island") and "Wow!" cards.
 * Shapes only: no text, emoji or arrow characters. No timers: time advances with the frame dt;
 * no layer captures taps (`pointer-events: none`), and none stays longer than 3 s.
 */

const NS = "http://www.w3.org/2000/svg";

const CARD_S = 2.4;
const HAZE_FADE_S = 2;

export class Wow {
  private readonly haze: HTMLElement;
  private hazeLevel = 0;
  private hazeTarget = 0;
  private card: { el: HTMLElement; t: number } | null = null;
  reducedMotion = false;

  constructor(private readonly host: HTMLElement) {
    this.haze = document.createElement("div");
    this.haze.setAttribute("aria-hidden", "true");
    this.haze.style.cssText = "position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 50%,rgba(236,243,250,.28) 0%,rgba(236,243,250,.62) 100%);transition:none";
    host.prepend(this.haze);
  }

  /** Fog: while "on", the island looks faded; dispersed with `clear`. */
  setHaze(on: boolean): void {
    this.hazeTarget = on ? 1 : 0;
    if (on) this.hazeLevel = 1;
    this.haze.style.opacity = String(this.hazeLevel);
  }

  /** Disperses the fog over 2 s (immediately with reduced motion). */
  clearHaze(): void {
    this.hazeTarget = 0;
    if (this.reducedMotion) this.hazeLevel = 0;
  }

  /** "Wow!" card: `letter` (letter from the bottle) or `sparkle` (general sparkle). A new one replaces the old. */
  show(kind: "letter" | "sparkle"): void {
    this.card?.el.remove();
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;left:50%;top:34%;width:150px;height:150px;margin:-75px 0 0 -75px;pointer-events:none;z-index:40;opacity:0";
    el.append(kind === "letter" ? letterSvg() : sparkleSvg());
    this.host.append(el);
    this.card = { el, t: 0 };
  }

  frame(dt: number): void {
    if (this.hazeLevel > this.hazeTarget) {
      this.hazeLevel = Math.max(this.hazeTarget, this.hazeLevel - dt / HAZE_FADE_S);
      this.haze.style.opacity = String(this.hazeLevel);
    }
    const c = this.card;
    if (!c) return;
    c.t += dt;
    const k = c.t / CARD_S;
    if (k >= 1) {
      c.el.remove();
      this.card = null;
      return;
    }
    // Entry grows softly, exit fades out.
    const inK = Math.min(1, c.t / 0.35);
    const scale = this.reducedMotion ? 1 : 0.6 + 0.4 * (1 - Math.pow(1 - inK, 3)) + Math.sin(k * Math.PI) * 0.06;
    c.el.style.opacity = String(Math.min(1, inK) * (k > 0.75 ? (1 - k) / 0.25 : 1));
    c.el.style.transform = `scale(${scale}) translateY(${this.reducedMotion ? 0 : -k * 24}px)`;
  }

  dispose(): void {
    this.haze.remove();
    this.card?.el.remove();
    this.card = null;
  }
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/** Textless letter: paper, sun, island, waving figure. */
function letterSvg(): SVGElement {
  const s = el("svg", { viewBox: "0 0 150 150", width: 150, height: 150 });
  s.append(
    el("rect", { x: 14, y: 20, width: 122, height: 110, rx: 12, fill: "#fffdf8", stroke: "#e9dfcf", "stroke-width": 3 }),
    el("circle", { cx: 106, cy: 48, r: 14, fill: "#ffd978" }),
    el("ellipse", { cx: 75, cy: 104, rx: 46, ry: 11, fill: "#5b95d6", opacity: 0.55 }),
    el("ellipse", { cx: 66, cy: 98, rx: 32, ry: 11, fill: "#95d68f" }),
    el("rect", { x: 56, y: 70, width: 20, height: 22, rx: 6, fill: "#e2705f" }),
    el("circle", { cx: 66, cy: 62, r: 9, fill: "#f2c9a8" }),
    el("rect", { x: 78, y: 62, width: 6, height: 20, rx: 3, fill: "#f2c9a8", transform: "rotate(-30 81 72)" }),
  );
  return s;
}

function sparkleSvg(): SVGElement {
  const s = el("svg", { viewBox: "0 0 150 150", width: 150, height: 150 });
  const pts = [
    [75, 40, 22],
    [38, 78, 14],
    [112, 80, 16],
    [60, 112, 12],
    [96, 116, 12],
  ] as const;
  for (const [x, y, r] of pts) {
    s.append(el("polygon", { points: `${x},${y - r} ${x + r * 0.3},${y - r * 0.3} ${x + r},${y} ${x + r * 0.3},${y + r * 0.3} ${x},${y + r} ${x - r * 0.3},${y + r * 0.3} ${x - r},${y} ${x - r * 0.3},${y - r * 0.3}`, fill: "#ffd978", stroke: "#e0b354", "stroke-width": 2 }));
  }
  return s;
}
