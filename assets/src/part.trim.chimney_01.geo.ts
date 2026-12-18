import { boxGridSockets, defineRecipe, faceCenterSockets, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Chimney: square brick chimney / round pipe / square chimney with a cap. Height and section have
// handles. Smoke hole on top (Animate "emit particles"), flat socket at the bottom.
export default defineRecipe({
  id: "part.trim.chimney_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["chimney", "roof", "trim"],
  params: {
    hgt: { min: 8, max: 48, step: 4, default: 20 },
    thick: { min: 6, max: 16, step: 2, default: 8 },
    kind: { min: 0, max: 2, step: 1, default: 0 },
  },
  handles: { hgt: "height", thick: "width" },
  build(g, p) {
    const H = um(p.hgt), t = um(p.thick), band = um(2);
    const parts: Mesh[] = [];
    let socks: PartSocket[];
    if (p.kind === 1) {
      const r = t / 2;
      parts.push(g.stand(g.paint(g.cylinder(r * 0.8, r * 0.8, H - band, g.P1), g.color("pebble", 3)), [0, 0, 0]));
      parts.push(g.stand(g.paint(g.cylinder(r, r, band, g.P1), g.color("pebble", 4)), [0, H - band, 0]));
      const m = g.merge(...parts);
      socks = [{ id: "smoke", type: "hole", pos: [0, H, 0], normal: "+y" }, ...faceCenterSockets(m, { "-y": "flat" })];
      return withHullSockets(m, socks);
    }
    const brick = g.color("apricot", 3), dark = g.color("apricot", 4);
    const bodyH = p.kind === 2 ? H - um(4) : H - band;
    parts.push(g.stand(g.paint(g.roundedBox([t, bodyH, t], g.P1), brick), [0, 0, 0]));
    if (p.kind === 2) {
      const post = g.paint(g.roundedBox([um(1), um(2), um(1)], g.P1), dark);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(g.stand(post, [sx * (t / 2 - um(1)), bodyH, sz * (t / 2 - um(1))]));
      parts.push(g.taper(g.stand(g.paint(g.roundedBox([t + um(2), um(2), t + um(2)], g.P1), g.color("coral", 3)), [0, bodyH + um(2), 0]), 0.5, "y", bodyH + um(2) + g.P1));
    } else {
      parts.push(g.stand(g.paint(g.roundedBox([t + um(1), band, t + um(1)], g.P1), dark), [0, H - band, 0]));
    }
    socks = [
      { id: "smoke", type: p.kind === 2 ? "flat" : "hole", pos: [0, H, 0], normal: "+y" },
      ...boxGridSockets(t, H, t, { "+y": null, "+x": null, "-x": null, "+z": null, "-z": null }),
    ];
    return withHullSockets(g.merge(...parts), socks);
  },
});
