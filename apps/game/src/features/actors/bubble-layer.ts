import { classifyPress, HOLD_MS } from "./logic";

/**
 * Touch layer for world-space bubbles: the bubble is drawn in the 3D scene; here a transparent, textless button
 * sits on each bubble's screen projection (tap -> give, long press -> "not now").
 * Long-press progress fills as a ring. No timers: duration is measured in the frame hook.
 * The reward flight (Coins, recipe card) is also animated here via the frame hook.
 */

export interface BubbleSpot {
  key: string;
  x: number;
  y: number;
  r: number;
}

export interface BubbleLayerDeps {
  label(key: string): string;
  /** Secondary text if "Show labels" is on; otherwise null. */
  caption(key: string): string | null;
  press(key: string, kind: "tap" | "hold"): void;
  hold(key: string, k: number): void;
}

interface Btn {
  el: HTMLButtonElement;
  cap: HTMLSpanElement;
}

interface Fly {
  el: HTMLDivElement;
  from: { x: number; y: number };
  to: { x: number; y: number };
  t: number;
  delay: number;
}

const FLY_MS = 800;

export class BubbleLayer {
  private readonly root: HTMLDivElement;
  /** Reward flight: above the HUD, not touchable. */
  private readonly fx: HTMLDivElement;
  private readonly btns = new Map<string, Btn>();
  private press: { key: string; t: number; x: number; y: number; done: boolean; id: number } | null = null;
  private readonly flies: Fly[] = [];
  private lastNow = 0;

  constructor(
    host: HTMLElement,
    private readonly d: BubbleLayerDeps,
  ) {
    this.root = document.createElement("div");
    this.root.className = "minik-actors-layer";
    Object.assign(this.root.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
    // Bubble buttons are BELOW the HUD: a character walking in the world cannot cover an on-screen button (Tools, quest, bottom bar)
    // and steal the tap; panels/scrims are above the bubble too. Only the reward flight is drawn on top.
    host.insertBefore(this.root, host.firstChild);
    this.fx = document.createElement("div");
    this.fx.className = "minik-actors-fx";
    Object.assign(this.fx.style, { position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden" });
    host.appendChild(this.fx);
  }

  private make(key: string): Btn {
    const el = document.createElement("button");
    el.type = "button";
    el.dataset["npc"] = key;
    Object.assign(el.style, {
      position: "absolute",
      left: "0",
      top: "0",
      border: "none",
      padding: "0",
      borderRadius: "50%",
      background: "transparent",
      pointerEvents: "auto",
      touchAction: "none",
      cursor: "pointer",
      WebkitTapHighlightColor: "transparent",
    });
    const cap = document.createElement("span");
    Object.assign(cap.style, {
      position: "absolute",
      left: "50%",
      top: "100%",
      transform: "translate(-50%, 4px)",
      whiteSpace: "nowrap",
      font: "600 13px/1.2 system-ui, sans-serif",
      color: "#4A3F3A",
      background: "#FFFDF8",
      borderRadius: "8px",
      padding: "2px 8px",
      display: "none",
    });
    el.appendChild(cap);
    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // If capture is not supported, the press is still tracked.
      }
      this.press = { key, t: performance.now(), x: e.clientX, y: e.clientY, done: false, id: e.pointerId };
    });
    const end = (e: PointerEvent, cancel: boolean) => {
      const p = this.press;
      if (!p || p.key !== key || p.id !== e.pointerId) return;
      this.press = null;
      this.d.hold(key, 0);
      el.style.background = "transparent";
      if (cancel || p.done) return;
      const kind = classifyPress(performance.now() - p.t, Math.hypot(e.clientX - p.x, e.clientY - p.y));
      if (kind === "tap") this.d.press(key, "tap");
    };
    el.addEventListener("pointerup", (e) => end(e, false));
    el.addEventListener("pointercancel", (e) => end(e, true));
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        this.d.press(key, "tap");
      }
    });
    this.root.appendChild(el);
    return { el, cap };
  }

  /** Per frame: moves the buttons to the bubbles' screen positions, measures long presses, flies the rewards. */
  layout(spots: readonly BubbleSpot[], nowMs: number, hidden: boolean): void {
    const dt = this.lastNow ? Math.min(100, nowMs - this.lastNow) : 16;
    this.lastNow = nowMs;
    const keep = new Set<string>();
    if (!hidden) {
      for (const s of spots) {
        keep.add(s.key);
        let b = this.btns.get(s.key);
        if (!b) {
          b = this.make(s.key);
          this.btns.set(s.key, b);
        }
        const size = Math.round(s.r * 2);
        b.el.style.width = `${size}px`;
        b.el.style.height = `${size}px`;
        b.el.style.transform = `translate(${Math.round(s.x - size / 2)}px, ${Math.round(s.y - size / 2)}px)`;
        const label = this.d.label(s.key);
        if (b.el.getAttribute("aria-label") !== label) b.el.setAttribute("aria-label", label);
        const cap = this.d.caption(s.key);
        b.cap.style.display = cap ? "block" : "none";
        if (cap && b.cap.textContent !== cap) b.cap.textContent = cap;
        // The text subtitle never goes off screen: when the bubble nears or passes the edge the subtitle is hidden (the bubble itself stays tappable).
        if (cap) {
          const half = b.cap.offsetWidth / 2;
          const inside = s.x - half >= 0 && s.x + half <= this.root.clientWidth && s.y + size / 2 + 4 + b.cap.offsetHeight <= this.root.clientHeight && s.y - size / 2 >= 0;
          if (!inside) b.cap.style.display = "none";
        }
      }
    }
    for (const [k, b] of this.btns) {
      if (keep.has(k)) continue;
      b.el.remove();
      this.btns.delete(k);
      if (this.press?.key === k) this.press = null;
    }
    const p = this.press;
    if (p && !p.done) {
      const k = Math.min(1, (performance.now() - p.t) / HOLD_MS);
      this.d.hold(p.key, k);
      const b = this.btns.get(p.key);
      if (b) b.el.style.background = `conic-gradient(rgba(140,127,119,0.55) ${Math.round(k * 360)}deg, rgba(255,253,248,0.25) 0deg)`;
      if (k >= 1) {
        p.done = true;
        this.d.hold(p.key, 0);
        if (b) b.el.style.background = "transparent";
        this.d.press(p.key, "hold");
      }
    }
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i]!;
      f.t += dt;
      const u = Math.max(0, Math.min(1, (f.t - f.delay) / FLY_MS));
      const e = u * u * (3 - 2 * u);
      const x = f.from.x + (f.to.x - f.from.x) * e;
      const y = f.from.y + (f.to.y - f.from.y) * e - Math.sin(e * Math.PI) * 60;
      f.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${1 - 0.4 * e})`;
      f.el.style.opacity = f.t < f.delay ? "0" : "1";
      if (u >= 1) {
        f.el.remove();
        this.flies.splice(i, 1);
      }
    }
  }

  /** The reward flies from the bubble to the player: Coins (+ recipe card). No text, shapes only. */
  reward(from: { x: number; y: number } | null, recipe: boolean): void {
    if (!from) return;
    const w = this.root.clientWidth || 360;
    const add = (style: Partial<CSSStyleDeclaration>, to: { x: number; y: number }, delay: number) => {
      const el = document.createElement("div");
      Object.assign(el.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none", opacity: "0" }, style);
      this.fx.appendChild(el);
      this.flies.push({ el, from, to, t: 0, delay });
    };
    for (let i = 0; i < 3; i++) {
      add({ width: "22px", height: "22px", borderRadius: "50%", background: "radial-gradient(circle at 40% 35%, #FFF1C2 0 25%, #FFD978 26% 60%, #E0B354 61%)", boxShadow: "0 1px 0 #9A7A3A" }, { x: w - 70, y: 18 }, i * 90);
    }
    if (recipe) add({ width: "24px", height: "30px", borderRadius: "4px", background: "repeating-linear-gradient(#F1EDE6 0 6px, #B3A8EE 6px 8px)", boxShadow: "0 1px 2px rgba(74,63,58,0.4)" }, { x: w / 2, y: 18 }, 200);
  }

  dispose(): void {
    for (const f of this.flies) f.el.remove();
    this.flies.length = 0;
    this.root.remove();
    this.fx.remove();
    this.btns.clear();
  }
}
