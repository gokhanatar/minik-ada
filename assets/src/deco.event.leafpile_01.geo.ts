import { defineRecipe } from "../../packages/geo/src/index";

// Yaprak yığını: üst üste yığılmış turuncu-kızıl yaprak tümsekleri; dokununca yapraklar uçuşur
// (Hasat Şenliği jeton noktası).
export default defineRecipe({
  id: "deco.event.leafpile_01",
  kitVer: 1,
  sizeClass: "medium",
  tags: ["leafpile", "harvest", "autumn", "leaf"],
  params: {
    sizeU: { min: 8, max: 10, step: 1, default: 9 },
  },
  build(g, p) {
    const R = p.sizeU / 32;
    const orange = g.color("apricot", 2);
    const red = g.color("coral", 3);
    const gold = g.color("honey", 2);
    const mound = g.paint(g.lumpy(g.scale(g.sphere(R), [1, 0.5, 1]), 0.03, 3), orange);
    const top = g.lod(1) ? g.at(g.paint(g.scale(g.sphere(R * 0.55), [1, 0.6, 1]), red), [R * 0.25, R * 0.3, -R * 0.15]) : null;
    const side = g.lod(1) ? g.at(g.paint(g.scale(g.sphere(R * 0.45), [1, 0.5, 1]), gold), [-R * 0.45, R * 0.12, R * 0.35]) : null;
    return g.flattenBase(g.merge(mound, top, side));
  },
});
