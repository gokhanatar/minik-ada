import { iconSvg } from "@minik/ui";

/**
 * Gain flight (docs/23 §3.4, docs/12 §3.5): the material / Inspiration icon flies in an arc from the world point
 * to the HUD. Advances with the frame hook (no timers); does not block taps.
 */

interface Flight {
  el: HTMLElement;
  t: number;
  dur: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const SIZE = 40;

export class FlyLayer {
  private readonly root: HTMLElement;
  private readonly flights: Flight[] = [];
  reducedMotion = false;

  constructor(private readonly host: HTMLElement) {
    this.root = document.createElement("div");
    this.root.setAttribute("aria-hidden", "true");
    this.root.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:30";
    host.append(this.root);
  }

  /** HUD target: the start of the top strip (otherwise the top-left corner). */
  private target(): { x: number; y: number } {
    const hostRect = this.host.getBoundingClientRect();
    const hud = this.host.querySelector(".hud-top");
    const r = hud?.getBoundingClientRect();
    if (r && r.width > 0) return { x: r.left - hostRect.left + Math.min(r.width, 140) / 2, y: r.top - hostRect.top + r.height / 2 };
    return { x: 44, y: 44 };
  }

  /** `from`: canvas pixels. */
  launch(iconId: string, from: { x: number; y: number }, count = 1): void {
    const to = this.target();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const el = document.createElement("div");
      el.innerHTML = iconSvg(iconId, null);
      el.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;will-change:transform;filter:drop-shadow(0 2px 2px rgba(0,0,0,.2))`;
      const svg = el.querySelector("svg");
      if (svg) {
        svg.setAttribute("width", String(SIZE));
        svg.setAttribute("height", String(SIZE));
      }
      this.root.append(el);
      this.flights.push({ el, t: -i * 90, dur: this.reducedMotion ? 200 : 700, x0: from.x, y0: from.y, x1: to.x, y1: to.y });
    }
  }

  frame(dtMs: number): void {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]!;
      f.t += dtMs;
      if (f.t >= f.dur) {
        f.el.remove();
        this.flights.splice(i, 1);
        continue;
      }
      const k = Math.max(0, f.t / f.dur);
      const e = k * k * (3 - 2 * k);
      // Quadratic arc: the control point is above the middle of the path.
      const cx = (f.x0 + f.x1) / 2;
      const cy = Math.min(f.y0, f.y1) - 120;
      const x = (1 - e) * (1 - e) * f.x0 + 2 * (1 - e) * e * cx + e * e * f.x1;
      const y = (1 - e) * (1 - e) * f.y0 + 2 * (1 - e) * e * cy + e * e * f.y1;
      const s = f.t < 0 ? 0 : k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.8) * 2;
      f.el.style.transform = `translate(${x - SIZE / 2}px,${y - SIZE / 2}px) scale(${s.toFixed(3)})`;
    }
  }

  dispose(): void {
    this.root.remove();
    this.flights.length = 0;
  }
}
