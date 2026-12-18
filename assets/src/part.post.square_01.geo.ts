import { boxGridSockets, defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Square column: chamfered square shaft; capital none / base + capital / wide square capital.
// Height and section have handles.
export default defineRecipe({
  id: "part.post.square_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["peg", "column", "square", "architecture"],
  params: {
    hgt: { min: 8, max: 96, step: 4, default: 32 },
    thick: { min: 4, max: 12, step: 2, default: 6 },
    cap: { min: 0, max: 2, step: 1, default: 1 },
  },
  handles: { hgt: "height", thick: "width" },
  build(g, p) {
    const H = um(p.hgt), t = um(p.thick);
    const stone = g.color("pebble", 1), dark = g.color("pebble", 3);
    const parts: Mesh[] = [];
    let y0 = 0, y1 = H;
    if (p.cap === 1) {
      const b = um(2);
      parts.push(g.stand(g.paint(g.roundedBox([t + um(2), b, t + um(2)], g.P1), dark), [0, 0, 0]));
      parts.push(g.stand(g.paint(g.roundedBox([t + um(2), b, t + um(2)], g.P1), dark), [0, H - b, 0]));
      y0 = b;
      y1 = H - b;
    } else if (p.cap === 2) {
      const b = um(3);
      parts.push(g.stand(g.paint(g.roundedBox([t + um(4), b, t + um(4)], g.P1), dark), [0, H - b, 0]));
      y1 = H - b;
    }
    parts.push(g.stand(g.paint(g.roundedBox([t, y1 - y0, t], g.P1), stone), [0, y0, 0]));
    const socks: PartSocket[] = [
      { id: "bottom", type: "peg", pos: [0, 0, 0], normal: "-y" },
      { id: "top", type: "flat", pos: [0, H, 0], normal: "+y" },
      ...boxGridSockets(t, H, t, { "+y": null, "-y": null }),
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
