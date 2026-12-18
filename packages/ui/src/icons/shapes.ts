/**
 * Geometric icon fallback (docs/35 §3.9): 12 basic shapes on a 48-unit grid, two-tone fill (main D2 +
 * lower shadow D3), a single stroke width (4 units), round caps. No letters, digits or emoji.
 * Once the sprite (`assets/icons`) arrives, this fallback is used only for missing IDs.
 */

/** UI tokens (docs/35 §3.2): hue -> [D1, D2, D3, D4]. */
export const TONES = {
  coral: ["#FFD9D0", "#FF9E8A", "#E2705F", "#A84A42"],
  apricot: ["#FFE3C7", "#FFBE85", "#E8975A", "#A66A40"],
  honey: ["#FFF1C2", "#FFD978", "#E0B354", "#9A7A3A"],
  sprout: ["#EAF4C4", "#C7E07E", "#9BBF4F", "#688536"],
  grass: ["#D3F0CC", "#95D68F", "#5FB066", "#3B7A47"],
  mint: ["#CFF3E4", "#8CDDBF", "#55B797", "#337E69"],
  lagoon: ["#CDEFF2", "#84D5DE", "#4BAEBB", "#347985"],
  sky: ["#D3E6FB", "#93C2F2", "#5B95D6", "#3B659C"],
  lavender: ["#E1DCFA", "#B3A8EE", "#8678CF", "#574C96"],
  lilac: ["#F6D9EF", "#E6A3D6", "#C071AF", "#84477A"],
  clay: ["#F3E2D3", "#D9B79A", "#B0886A", "#755641"],
  pebble: ["#F1EDE6", "#CFC8BD", "#9A938A", "#5E5952"],
  paper: ["#FFFFFF", "#FFFDF8", "#E9DFCF", "#CFC8BD"],
  ink: ["#8C7F77", "#4A3F3A", "#3A312D", "#2B2320"],
  inkSoft: ["#CFC8BD", "#8C7F77", "#6F645D", "#4A3F3A"],
  line: ["#F3ECE0", "#E9DFCF", "#D7CBB8", "#B9AD9A"],
  valid: ["#BFE8C9", "#4FB86A", "#3E9A56", "#2D7341"],
  warn: ["#FBE3A6", "#F2B632", "#D39A1F", "#9A7012"],
  block: ["#F6C3BE", "#D9483F", "#B5372F", "#842720"],
  float: ["#DACBF4", "#8E63D9", "#7148B8", "#4F2F86"],
  accent: ["#FFD9D0", "#E2705F", "#A84A42", "#7A3530"],
} as const;

export type Tone = keyof typeof TONES;
export const PALETTE_TONES = ["coral", "apricot", "honey", "sprout", "grass", "mint", "lagoon", "sky", "lavender", "lilac", "clay", "pebble"] as const;

interface Common {
  tone: Tone;
  /** Value 1..4 (default 2 = main). */
  v?: 1 | 2 | 3 | 4;
  op?: number;
  /** Dashed outline (missing/faded state): no fill. */
  dash?: boolean;
  /** Animation part class (`p-a`, `p-b`, ...). */
  cls?: string;
  /** Excluded from the shadow pass (fine detail). */
  flat?: boolean;
}

export type Shape = Common &
  (
    | { k: "rbox"; x: number; y: number; w: number; h: number; r?: number; rot?: number }
    | { k: "disc"; x: number; y: number; d: number }
    | { k: "ring"; x: number; y: number; d: number; t?: number }
    | { k: "capsule"; x1: number; y1: number; x2: number; y2: number; t?: number }
    | { k: "arc"; x: number; y: number; r: number; a0: number; a1: number; t?: number }
    | { k: "wedge"; x: number; y: number; w: number; h: number; rot?: number }
    | { k: "drop"; x: number; y: number; w: number; h: number; rot?: number }
    | { k: "leaf"; x: number; y: number; w: number; h: number; rot?: number }
    | { k: "burst"; x: number; y: number; n: number; od: number; id: number; rot?: number }
    | { k: "wave"; x: number; y: number; len: number; amp: number; periods: number; t?: number }
    | { k: "dome"; x: number; y: number; d: number; cut: number; flip?: boolean }
    | { k: "arrow"; x1: number; y1: number; x2: number; y2: number; head?: number; t?: number }
  );

const f = (n: number) => Math.round(n * 100) / 100;

function color(s: Common, shade: boolean): string {
  const v = s.v ?? 2;
  const ix = Math.min(4, shade ? v + 1 : v) - 1;
  return TONES[s.tone][ix]!;
}

function rotAttr(rot: number | undefined, x: number, y: number): string {
  return rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : "";
}

function polar(x: number, y: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [x + r * Math.cos(a), y + r * Math.sin(a)];
}

/** SVG markup of a single shape. `shade`: shadow pass color. */
function element(s: Shape, shade: boolean): string {
  const c = color(s, shade);
  const dashed = s.dash === true;
  const fillAttr = dashed ? `fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="4 3" stroke-linecap="round"` : `fill="${c}"`;
  const strokeAttr = (t: number) => `fill="none" stroke="${c}" stroke-width="${f(t)}" stroke-linecap="round" stroke-linejoin="round"${dashed ? ' stroke-dasharray="4 4"' : ""}`;
  switch (s.k) {
    case "rbox":
      return `<rect x="${f(s.x)}" y="${f(s.y)}" width="${f(s.w)}" height="${f(s.h)}" rx="${f(s.r ?? 4)}" ${fillAttr}${rotAttr(s.rot, s.x + s.w / 2, s.y + s.h / 2)}/>`;
    case "disc":
      return `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(s.d / 2)}" ${fillAttr}/>`;
    case "ring":
      return `<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(s.d / 2 - (s.t ?? 4) / 2)}" ${strokeAttr(s.t ?? 4)}/>`;
    case "capsule":
      return `<line x1="${f(s.x1)}" y1="${f(s.y1)}" x2="${f(s.x2)}" y2="${f(s.y2)}" ${strokeAttr(s.t ?? 4)}/>`;
    case "arc": {
      const [x0, y0] = polar(s.x, s.y, s.r, s.a0);
      const [x1, y1] = polar(s.x, s.y, s.r, s.a1);
      const sweep = s.a1 > s.a0 ? 1 : 0;
      const large = Math.abs(s.a1 - s.a0) > 180 ? 1 : 0;
      return `<path d="M${f(x0)} ${f(y0)}A${f(s.r)} ${f(s.r)} 0 ${large} ${sweep} ${f(x1)} ${f(y1)}" ${strokeAttr(s.t ?? 4)}/>`;
    }
    case "wedge": {
      const p = `M${f(s.x - s.w / 2)} ${f(s.y + s.h / 2)}L${f(s.x + s.w / 2)} ${f(s.y + s.h / 2)}L${f(s.x)} ${f(s.y - s.h / 2)}Z`;
      return dashed
        ? `<path d="${p}" ${fillAttr}${rotAttr(s.rot, s.x, s.y)}/>`
        : `<path d="${p}" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"${rotAttr(s.rot, s.x, s.y)}/>`;
    }
    case "drop": {
      const top = s.y - s.h / 2;
      const r = s.w / 2;
      const cy = s.y + s.h / 2 - r;
      const p = `M${f(s.x)} ${f(top)}C${f(s.x + r * 0.35)} ${f(top + s.h * 0.3)} ${f(s.x + r)} ${f(cy - r * 0.4)} ${f(s.x + r)} ${f(cy)}A${f(r)} ${f(r)} 0 0 1 ${f(s.x - r)} ${f(cy)}C${f(s.x - r)} ${f(cy - r * 0.4)} ${f(s.x - r * 0.35)} ${f(top + s.h * 0.3)} ${f(s.x)} ${f(top)}Z`;
      return `<path d="${p}" ${fillAttr}${rotAttr(s.rot, s.x, s.y)}/>`;
    }
    case "leaf": {
      const hw = s.w / 2;
      const r = (hw * hw + (s.h / 2) * (s.h / 2)) / s.h;
      const p = `M${f(s.x - hw)} ${f(s.y)}A${f(r)} ${f(r)} 0 0 1 ${f(s.x + hw)} ${f(s.y)}A${f(r)} ${f(r)} 0 0 1 ${f(s.x - hw)} ${f(s.y)}Z`;
      return `<path d="${p}" ${fillAttr}${rotAttr(s.rot, s.x, s.y)}/>`;
    }
    case "burst": {
      const pts: string[] = [];
      for (let i = 0; i < s.n * 2; i++) {
        const [px, py] = polar(s.x, s.y, i % 2 === 0 ? s.od / 2 : s.id / 2, (s.rot ?? -90) + (i * 180) / s.n);
        pts.push(`${f(px)},${f(py)}`);
      }
      return dashed ? `<polygon points="${pts.join(" ")}" ${fillAttr}/>` : `<polygon points="${pts.join(" ")}" fill="${c}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>`;
    }
    case "wave": {
      const seg = s.len / (s.periods * 2);
      let d = `M${f(s.x)} ${f(s.y)}`;
      for (let i = 0; i < s.periods * 2; i++) {
        const x0 = s.x + i * seg;
        d += `Q${f(x0 + seg / 2)} ${f(s.y + (i % 2 === 0 ? -s.amp : s.amp))} ${f(x0 + seg)} ${f(s.y)}`;
      }
      return `<path d="${d}" ${strokeAttr(s.t ?? 4)}/>`;
    }
    case "dome": {
      // Cut circle: a dome of the `cut` ratio from the top; flip: a bowl from the bottom.
      const r = s.d / 2;
      const h = s.d * s.cut;
      const yl = s.flip ? s.y + r - h : s.y - r + h;
      const half = Math.sqrt(Math.max(0, r * r - (yl - s.y) * (yl - s.y)));
      const large = s.cut > 0.5 ? 1 : 0;
      const p = `M${f(s.x - half)} ${f(yl)}A${f(r)} ${f(r)} 0 ${large} ${s.flip ? 0 : 1} ${f(s.x + half)} ${f(yl)}Z`;
      return `<path d="${p}" ${fillAttr}/>`;
    }
    case "arrow": {
      const t = s.t ?? 4;
      const head = s.head ?? 10;
      const ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
      const bx = s.x2 - Math.cos(ang) * head * 0.6;
      const by = s.y2 - Math.sin(ang) * head * 0.6;
      const [lx, ly] = [s.x2 - Math.cos(ang) * head + Math.cos(ang + Math.PI / 2) * head * 0.6, s.y2 - Math.sin(ang) * head + Math.sin(ang + Math.PI / 2) * head * 0.6];
      const [rx, ry] = [s.x2 - Math.cos(ang) * head - Math.cos(ang + Math.PI / 2) * head * 0.6, s.y2 - Math.sin(ang) * head - Math.sin(ang + Math.PI / 2) * head * 0.6];
      return `<line x1="${f(s.x1)}" y1="${f(s.y1)}" x2="${f(bx)}" y2="${f(by)}" ${strokeAttr(t)}/><path d="M${f(s.x2)} ${f(s.y2)}L${f(lx)} ${f(ly)}L${f(rx)} ${f(ry)}Z" fill="${c}" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
  }
}

function wrap(s: Shape, inner: string): string {
  const op = s.op !== undefined ? ` opacity="${f(s.op)}"` : "";
  return s.cls || op ? `<g${s.cls ? ` class="${s.cls}"` : ""}${op}>${inner}</g>` : inner;
}

let clipSeq = 0;

/** Full icon SVG: main pass + 35% shadow pass at the bottom (light from the top left, split tilted 12 degrees). */
export function renderShapes(shapes: readonly Shape[], extraClass = ""): string {
  const id = `mi-sh-${++clipSeq}`;
  const base = shapes.map((s) => wrap(s, element(s, false))).join("");
  const shade = shapes
    .filter((s) => !s.dash && !s.flat)
    .map((s) => wrap(s, element(s, true)))
    .join("");
  return (
    `<svg class="mi-svg${extraClass ? ` ${extraClass}` : ""}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">` +
    `<defs><clipPath id="${id}"><polygon points="0,36 48,26 48,48 0,48"/></clipPath></defs>` +
    `<g class="mi-base">${base}</g><g class="mi-shade" clip-path="url(#${id})">${shade}</g></svg>`
  );
}
