import { defineRecipe, openingPath, um, wallSockets, withHullSockets } from "../../packages/geo/src/index";

// Wall with a door opening: the opening rises 24 U (1.5 m) from the floor; shape square / segmental
// arch / semicircle. Single chamfered extrusion (the opening is part of the outline). Position and
// width are clamped by a dependent constraint; at least 8 U of wall remains above the opening.
export default defineRecipe({
  id: "part.wall.door_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["wall", "door", "architecture"],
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
    const top = Math.min(um(24), H - um(8));
    const outline = [[-L / 2, 0] as [number, number], ...openingPath(p.kind, x0, x1, 0, top, g.detail), [L / 2, 0] as [number, number], [L / 2, H] as [number, number], [-L / 2, H] as [number, number]];
    const body = g.extrude(outline, T, { bevel: g.P1 });
    return withHullSockets(g.paint(body, g.color("pebble", 1)), wallSockets(L, H, T, { x0, x1, y0: 0, y1: top }));
  },
});
