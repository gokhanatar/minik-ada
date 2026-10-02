import { defineRecipe, openingPath, um, wallSockets, withHullSockets, type PNode } from "../../packages/geo/src/index";

// Pencereli duvar: tek parça delikli ekstrüzyon (açıklık kenarları da pahlı). Pencere alt kotu
// 12 U (0.75 m), açıklık 12 U yüksek. Biçim: kare / kemerli / yuvarlak. Açıklık konumu ve genişliği
// bağımlı kısıtla en yakın geçerliye çekilir (OP + OW <= L - 4 U).
export default defineRecipe({
  id: "part.wall.window_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["wall", "window", "architecture"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    hgt: { min: 32, max: 96, step: 4, default: 32 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    pos: { min: 4, max: 88, step: 2, default: 8 },
    span: { min: 8, max: 32, step: 4, default: 16 },
    kind: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { len: "length", hgt: "height", thick: "width", span: "span" },
  build(g, p) {
    const L = um(p.len), H = um(p.hgt), T = um(p.thick);
    const ow = Math.min(p.span, p.len - 8);
    const op = Math.min(Math.max(p.pos, 4), p.len - ow - 4);
    const x0 = -L / 2 + um(op), x1 = x0 + um(ow);
    let y0 = um(12), y1 = um(24);
    let hole: PNode[];
    if (p.kind === 2) {
      // yuvarlak pencere: çap açıklık genişliği (yüksekliğe sığacak kadar), duvar içinde ortalı
      const dia = Math.min(um(ow), H - um(12));
      const cy = Math.min(Math.max(um(12) + dia / 2, um(4) + dia / 2), H - um(8) - dia / 2);
      const cx = (x0 + x1) / 2;
      const n = Math.max(8, 4 * Math.ceil(16 / (g.detail + 1) / 4));
      hole = Array.from({ length: n }, (_, k) => ({ p: [cx + (dia / 2) * Math.cos((2 * Math.PI * k) / n), cy + (dia / 2) * Math.sin((2 * Math.PI * k) / n)] as [number, number], smooth: true }));
      y0 = cy - dia / 2;
      y1 = cy + dia / 2;
    } else {
      hole = openingPath(p.kind, x0, x1, y0, y1, g.detail);
    }
    const body = g.extrude([[-L / 2, 0], [L / 2, 0], [L / 2, H], [-L / 2, H]], T, { bevel: g.P1, holes: [hole] });
    const ox0 = p.kind === 2 ? (x0 + x1) / 2 - (y1 - y0) / 2 : x0, ox1 = p.kind === 2 ? (x0 + x1) / 2 + (y1 - y0) / 2 : x1;
    return withHullSockets(g.paint(body, g.color("pebble", 1)), wallSockets(L, H, T, { x0: ox0, x1: ox1, y0, y1 }));
  },
});
