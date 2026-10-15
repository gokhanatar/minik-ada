import { defineRecipe } from "../../packages/geo/src/index";

// Taş bank: iki tombul taş blok üstünde kalın taş levha, isteğe bağlı yosun lekesi.
export default defineRecipe({
  id: "deco.seat.stone_bench_01",
  kitVer: 1,
  sizeClass: "medium",
  interactive: true,
  proportions: ["seat"],
  tags: ["bench", "seat", "stone"],
  params: {
    lengthU: { min: 20, max: 28, step: 2, default: 24 },
    moss: { min: 0, max: 1, step: 1, default: 0 },
  },
  build(g, p) {
    const L = p.lengthU / 16;
    const top = g.color("pebble", 2);
    const side = g.color("pebble", 3);
    const slab = g.stand(g.paint(g.roundedBox([L, 0.13, 0.44], g.P2), top), [0, 0.25, 0]);
    const block = g.paint(g.roundedBox([0.3, 0.26, 0.36], g.P2), side);
    const bx = L / 2 - 0.24;
    const blocks = g.merge(g.stand(block, [-bx, 0, 0]), g.stand(block, [bx, 0, 0]));
    const moss = !!p.moss && g.lod(1) && g.stand(g.paint(g.scale(g.sphere(0.08), [1.6, 0.4, 1.2]), g.color("grass", 3)), [L / 2 - 0.16, 0.34, -0.12]);
    let m = g.merge(slab, blocks, moss);
    m = g.markInteraction(m, "seat_l", "sit", [-L / 4, 0.38, 0.02], 0);
    m = g.markInteraction(m, "seat_r", "sit", [L / 4, 0.38, 0.02], 0);
    return m;
  },
});
