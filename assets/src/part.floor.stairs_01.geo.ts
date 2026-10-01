import { defineRecipe, um, withHullSockets, type PartSocket } from "../../packages/geo/src/index";

// Merdiven: tek pahlı basamak profili ekstrüzyonu; -z yönünde yükselir (arka yüz dik). Genişlik,
// toplam yükseklik ve basamak sayısı tutamaçlı; basamak rıhtı 2..6 U dışına çıkarsa basamak
// sayısı en yakın geçerliye çekilir. Basamak derinliği 4 U.
export default defineRecipe({
  id: "part.floor.stairs_01",
  kitVer: 1,
  sizeClass: "large",
  tags: ["stairs", "steps", "floor", "architecture"],
  params: {
    wid: { min: 8, max: 64, step: 4, default: 16 },
    hgt: { min: 8, max: 64, step: 4, default: 16 },
    steps: { min: 2, max: 12, step: 1, default: 4 },
  },
  handles: { wid: "width", hgt: "height", steps: "steps" },
  build(g, p) {
    const W = um(p.wid), H = um(p.hgt);
    const n = Math.min(Math.max(p.steps, Math.ceil(p.hgt / 6)), Math.floor(p.hgt / 2));
    const rise = H / n, tread = um(4), run = n * tread;
    const outline: [number, number][] = [[-run / 2, 0], [run / 2, 0]];
    for (let k = 1; k <= n; k++) {
      const x = run / 2 - (k - 1) * tread;
      outline.push([x, k * rise]);
      if (k < n) outline.push([x - tread, k * rise]);
    }
    outline.push([-run / 2, H]);
    // çevre x'i -90 derece yaw ile -z olur: arka (x = -run/2) z = -run/2'ye gelir
    const m = g.paint(g.rotate(g.extrude(outline, W, { bevel: g.P1 }), [0, -90, 0]), g.color("clay", 2));
    const socks: PartSocket[] = [
      { id: "bottom", type: "flat", pos: [0, 0, 0], normal: "-y" },
      { id: "back", type: "flat", pos: [0, H / 2, -run / 2], normal: "-z" },
      { id: "top", type: "flat", pos: [0, H, -run / 2 + tread / 2], normal: "+y" },
      { id: "front", type: "edge", pos: [0, rise / 2, run / 2], normal: "+z" },
      { id: "e", type: "flat", pos: [W / 2, H / 3, -run / 6], normal: "+x" },
      { id: "w", type: "flat", pos: [-W / 2, H / 3, -run / 6], normal: "-x" },
    ];
    return withHullSockets(m, socks);
  },
});
