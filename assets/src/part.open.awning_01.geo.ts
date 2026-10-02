import { bounds, DEG, defineRecipe, um, withHullSockets, type Mesh, type PartSocket } from "../../packages/geo/src/index";

// Tente: duvara (-z) tutunan çıta ve öne doğru eğilen çizgili kumaş; uçta yuvarlak sarkan saçak.
// Uzunluk ve eğim tutamaçlı; çizgiler iki renk kanalında (desen kanalı).
export default defineRecipe({
  id: "part.open.awning_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["awning", "canopy", "opening", "fabric"],
  params: {
    len: { min: 16, max: 96, step: 4, default: 32 },
    pitch: { min: 15, max: 60, step: 15, default: 30 },
  },
  handles: { len: "length", pitch: "pitch" },
  build(g, p) {
    const L = um(p.len), D = um(12), t = um(1), s = p.pitch * DEG;
    const cols = [g.color("coral", 2), g.color("pebble", 1)];
    const n = Math.max(2, Math.min(8, Math.round(p.len / 8)));
    const sw = L / n;
    const rail = g.stand(g.paint(g.roundedBox([L, um(2), um(1)], g.P1), g.color("coral", 3)), [0, 0, 0]);
    const parts: Mesh[] = [rail];
    // kumaş: arka üst kenar çıtanın önünden başlar, öne ve aşağı eğilir
    const cz = um(0.5) + (D / 2) * Math.cos(s), cy = um(2) - (D / 2) * Math.sin(s);
    const fz = um(0.5) + D * Math.cos(s), fy = um(2) - D * Math.sin(s);
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + sw * (i + 0.5);
      const c = cols[i % 2]!;
      parts.push(g.at(g.paint(g.roundedBox([sw, t, D], g.P1), c), [x, cy, cz], [p.pitch, 0, 0]));
      parts.push(g.at(g.paint(g.roundedBox([sw, um(2.5), t], Math.min(sw / 2, um(1.2))), c), [x, fy - um(1), fz]));
    }
    const m = g.merge(...parts);
    const b = bounds(m);
    const socks: PartSocket[] = [{ id: "back", type: "rail", pos: [0, b.max[1] - um(1), b.min[2]], normal: "-z" }];
    return withHullSockets(m, socks);
  },
});
