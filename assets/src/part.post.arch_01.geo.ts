import { archLegMin, defineRecipe, um, withHullSockets, type ArchKind, type PartSocket } from "../../packages/geo/src/index";

// Arch: single-piece arch with its piers (ring thickness 4 U). Span, total
// height and depth have handles; shape semicircular / pointed / segmental.
// If the rise does not fit in the total height, it is flattened.
export default defineRecipe({
  id: "part.post.arch_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["arch", "architecture"],
  params: {
    span: { min: 16, max: 96, step: 8, default: 32 },
    hgt: { min: 16, max: 96, step: 4, default: 40 },
    thick: { min: 2, max: 8, step: 2, default: 4 },
    kind: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { span: "span", hgt: "height", thick: "width" },
  build(g, p) {
    const S = um(p.span), H = um(p.hgt), T = um(p.thick), ring = um(4);
    const kind: ArchKind = (["round", "pointed", "flat"] as const)[p.kind] ?? "round";
    const legMin = archLegMin({ bevel: g.P1 }, T);
    let rise = kind === "pointed" ? 0.65 * S : kind === "flat" ? 0.25 * S : 0.5 * S;
    rise = Math.max(um(2), Math.min(rise, H - ring - legMin));
    const legs = H - ring - rise;
    const m = g.paint(g.arch(S, rise, ring, T, { kind, legs, bevel: g.P1 }), g.color("pebble", 2));
    const fx = S / 2 + ring / 2;
    const socks: PartSocket[] = [
      { id: "foot_e", type: "flat", pos: [fx, 0, 0], normal: "-y" },
      { id: "foot_w", type: "flat", pos: [-fx, 0, 0], normal: "-y" },
      { id: "top", type: "flat", pos: [0, H, 0], normal: "+y" },
      { id: "end_e", type: "rail", pos: [S / 2 + ring, legs / 2, 0], normal: "+x" },
      { id: "end_w", type: "rail", pos: [-S / 2 - ring, legs / 2, 0], normal: "-x" },
      { id: "s_e", type: "flat", pos: [fx, legs / 2, T / 2], normal: "+z" },
      { id: "s_w", type: "flat", pos: [-fx, legs / 2, T / 2], normal: "+z" },
      { id: "n_e", type: "flat", pos: [fx, legs / 2, -T / 2], normal: "-z" },
      { id: "n_w", type: "flat", pos: [-fx, legs / 2, -T / 2], normal: "-z" },
    ];
    return withHullSockets(m, socks);
  },
});
