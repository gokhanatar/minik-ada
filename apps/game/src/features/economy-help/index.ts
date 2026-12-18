import { registerEconomyHelp } from "@minik/ui";
import { registerFeature, type GameContext } from "../../app/context";
import { coinCount, flightAt, makeFlights, type Flight } from "./fly";
import { waysFor } from "./ways";

/**
 * Economy help (docs/24): (1) when a missing resource/currency is tapped, provides the list of ways from content
 * for the "where to find it" bubble (`registerEconomyHelp` in the UI package); (2) on `economy.granted`
 * (Coins/Inspiration), a money animation flying to the HUD indicator plus a landing sound. Uses the frame hook;
 * no timers.
 */

const MAX_LIVE = 24;
const SVG_NS = "http://www.w3.org/2000/svg";
/** If the transaction's event group contains these, it counts as a refund/placement, not a "gain". */
const NOT_EARNING = new Set(["island.objectPlaced", "island.objectsMoved", "island.objectsRemoved"]);

interface Sprite {
  el: SVGSVGElement;
  flight: Flight;
  age: number;
  cur: string;
}

function shape(tag: string, attrs: Record<string, string>): SVGElement {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

function makeSprite(kind: "soft" | "unlock"): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "26");
  svg.setAttribute("height", "26");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;will-change:transform;z-index:60;opacity:0";
  if (kind === "soft") {
    svg.append(
      shape("circle", { cx: "12", cy: "12", r: "10", fill: "#f2b84b", stroke: "#c98b1e", "stroke-width": "2" }),
      shape("circle", { cx: "12", cy: "12", r: "5.5", fill: "none", stroke: "#c98b1e", "stroke-width": "2" }),
    );
  } else {
    svg.append(shape("path", { d: "M12 1 L15 9 L23 12 L15 15 L12 23 L9 15 L1 12 L9 9 Z", fill: "#b79af0", stroke: "#7f5fd0", "stroke-width": "1.5", "stroke-linejoin": "round" }));
  }
  return svg;
}

let off: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const { store, content } = ctx;
  const has = (defId: string): boolean => {
    const root = store.getRoot();
    const ix = root.idTable.indexOf(defId);
    return ix >= 0 && root.islands.some((i) => i.objects.some((o) => o[1] === ix));
  };
  registerEconomyHelp({ ways: (id) => waysFor({ content, has }, id) });

  const sprites: Sprite[] = [];
  const chipOf = (cur: string): HTMLElement | null => ctx.uiHost.querySelector<HTMLElement>(`[data-currency="${cur}"]`);
  const calm = (): boolean => {
    const s = store.getRoot().player.settings;
    return s.reducedMotion || s.reducedEffects;
  };

  const land = (cur: string) => {
    ctx.audio.engine.play("ui.tap");
    if (calm()) return;
    chipOf(cur)?.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], { duration: 220, easing: "ease-out" });
  };

  const launch = (cur: string, n: number) => {
    const role = content.get<{ role?: string }>(cur)?.role;
    if (role !== "soft" && role !== "unlock") return;
    const chip = chipOf(cur);
    if (!chip) return;
    const count = coinCount(n);
    if (calm() || count === 0) {
      land(cur);
      return;
    }
    const r = chip.getBoundingClientRect();
    const to = { x: r.left + r.width / 2 - 13, y: r.top + r.height / 2 - 13 };
    const from = { x: window.innerWidth / 2 - 13, y: window.innerHeight * 0.55 };
    for (const flight of makeFlights(count, from, to)) {
      if (sprites.length >= MAX_LIVE) break;
      const el = makeSprite(role);
      ctx.uiHost.appendChild(el);
      sprites.push({ el, flight, age: 0, cur });
    }
  };

  // Events are collected per transaction (same pattern as the audio binding): undo/redo, placement and
  // removal refunds do not count as gains; replay is silent.
  let history = false;
  let pending: { origin: string; grants: Array<[string, number]>; skip: boolean } | null = null;
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    const p = pending;
    pending = null;
    if (!p || p.skip) return;
    const sum = new Map<string, number>();
    for (const [id, n] of p.grants) sum.set(id, (sum.get(id) ?? 0) + n);
    for (const [id, n] of sum) launch(id, n);
  };
  off = [
    store.onCommit((rec) => {
      flush();
      history = rec.kind === 4;
    }),
    store.events.subscribe((e, origin) => {
      if (origin === "replay" || origin === "import") return;
      if (pending && pending.origin !== origin) flush();
      if (!pending) pending = { origin, grants: [], skip: history };
      if (NOT_EARNING.has(e.type)) pending.skip = true;
      if (e.type === "economy.granted") {
        const d = e.data as { id?: unknown; n?: unknown };
        if (typeof d.id === "string" && d.id.startsWith("cur.") && typeof d.n === "number" && d.n > 0) pending.grants.push([d.id, d.n]);
      }
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(flush);
      }
    }),
    ctx.loop.onFrame((dt) => {
      for (let i = sprites.length - 1; i >= 0; i--) {
        const s = sprites[i]!;
        s.age += dt;
        const st = flightAt(s.flight, s.age);
        if (st.done) {
          s.el.remove();
          sprites.splice(i, 1);
          land(s.cur);
          continue;
        }
        s.el.style.opacity = st.started ? String(st.alpha) : "0";
        s.el.style.transform = `translate3d(${st.pos.x}px,${st.pos.y}px,0) scale(${st.scale})`;
      }
    }),
    () => {
      for (const s of sprites) s.el.remove();
      sprites.length = 0;
      registerEconomyHelp(null);
    },
  ];
}

registerFeature({
  id: "economy-help",
  mount,
  dispose() {
    for (const f of off) f();
    off = [];
  },
});
