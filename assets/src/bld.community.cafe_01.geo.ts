import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  bench,
  box,
  bush,
  cyl,
  dome,
  finish,
  gableRoof,
  lampPost,
  lv,
  pathStones,
  pt,
  roundTable,
  stool,
  stringLights,
  stripedAwning,
  umbrella,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.community.cafe_01";

/** Tabaklı dev fincan (kafenin imzası); taban pos.y'de. */
function cupSign(g: BuildCtx, cup: C, coffee: C, pos: Vec3, s = 1): Mesh {
  const [x, y, z] = pos;
  const body = g.lathe([
    { p: [0, 0], c: cup },
    { p: [0.15 * s, 0], r: g.P1 },
    { p: [0.21 * s, 0.3 * s], r: g.P1 },
    { p: [0.18 * s, 0.3 * s], c: coffee },
    [0, 0.27 * s],
  ]);
  return g.merge(
    cyl(g, 0.27 * s, 0.24 * s, 0.05, cup, pos, undefined, g.P1),
    g.stand(body, [x, y + 0.04, z]),
    g.lod(1) && g.at(g.paint(g.torus(0.09 * s, 0.035), cup), [x + 0.21 * s, y + 0.2 * s, z], [90, 0, 0]),
    g.lod(0) && ball(g, 0.06 * s, cup, [x - 0.04, y + 0.45 * s, z], [1, 1.4, 1]),
    g.lod(0) && ball(g, 0.05 * s, cup, [x + 0.05, y + 0.6 * s, z], [1, 1.4, 1]),
  );
}

/** Üç katlı pasta (pastane imzası), tepede kiraz. */
function cakeSign(g: BuildCtx, sponge: C, icing: C, cherry: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const cake = g.lathe([
    { p: [0, 0], c: sponge },
    { p: [0.34, 0], r: g.P1 },
    { p: [0.34, 0.2], r: g.P1, c: icing },
    { p: [0.25, 0.22], r: g.P1, c: sponge },
    { p: [0.25, 0.4], r: g.P1, c: icing },
    { p: [0.16, 0.42], r: g.P1, c: sponge },
    { p: [0.16, 0.58], r: g.P1, c: icing },
    [0, 0.6],
  ]);
  return g.merge(g.stand(cake, pos), ball(g, 0.07, cherry, [x, y + 0.66, z]));
}

/** Semaver (çay bahçesi imzası): göbekli gövde, demlik, ayaklı taban. */
function samovar(g: BuildCtx, brass: C, dark: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const body = g.lathe([
    { p: [0, 0], c: dark },
    { p: [0.16, 0], r: g.P1 },
    { p: [0.1, 0.12], smooth: true, c: brass },
    { p: [0.21, 0.32], smooth: true },
    { p: [0.2, 0.55], smooth: true },
    { p: [0.12, 0.66], r: g.P1, c: dark },
    { p: [0.07, 0.7], r: g.P1 },
    { p: [0.07, 0.76], r: g.P1, c: brass },
    { p: [0.12, 0.8], r: g.P1 },
    { p: [0.1, 0.94], r: g.P1 },
    [0, 0.97],
  ]);
  return g.merge(g.stand(body, pos), g.lod(1) && box(g, [0.16, 0.05, 0.05], dark, [x, y + 0.24, z + 0.21], g.P1 / 2 + 0.02), ball(g, 0.05, dark, [x, y + 1.0, z]));
}

// Kafe (docs/11 §3.7): L1 şemsiyeli tezgâh -> L2 tenteli büfe, iki masa -> L3 çatılı dükkân, vitrin,
// çatıda dev fincan -> L4 A pastane (taş fırın, baca, dev pasta) / B çay bahçesi (çardak, semaver)
// -> L5 iki katlı, bahçeli, ışık zincirli kafe.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "community", "cafe"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const red = g.color("coral", 2);
    const redDk = g.color("coral", 3);
    const cream = g.color("honey", 1);
    const gold = g.color("honey", 3);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const tile = g.color("clay", 1);
    const dark = g.color("clay", 4);
    const mint = g.color("mint", 2);
    const mintDk = g.color("mint", 3);
    const leaf = g.color("mint", 4);
    const pane = L >= 5 ? g.emit("warm") : g.color("mint", 4);
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part = null;
    // masa + iki tabure; oturma noktaları taburelerde, masaya bakar
    const table = (id: string, x: number, z: number, along: "x" | "z" = "x") => {
      const a: Vec3 = along === "x" ? [x - 0.4, Y0, z] : [x, Y0, z - 0.4];
      const b: Vec3 = along === "x" ? [x + 0.4, Y0, z] : [x, Y0, z + 0.4];
      parts.push(roundTable(g, 0.24, cream, wood, [x, Y0, z]), stool(g, mintDk, a), stool(g, mintDk, b));
      pts.push(
        pt(`${id}a`, "sit", [a[0], Y0 + 0.34, a[2]], along === "x" ? 90 : 0),
        pt(`${id}b`, "sit", [b[0], Y0 + 0.34, b[2]], along === "x" ? 270 : 180),
      );
    };

    if (L === 1) {
      // tekerlekli tezgâh arabası, çizgili şemsiye, önde tek masa
      const cx = 0.35, cz = -0.35;
      parts.push(
        box(g, [1.3, 0.6, 0.6], mint, [cx, Y0 + 0.04, cz], g.P2),
        box(g, [1.42, 0.07, 0.72], cream, [cx, Y0 + 0.62, cz], g.P1),
        box(g, [1.34, 0.1, 0.06], red, [cx, Y0 + 0.4, cz + 0.31], g.P1 / 2 + 0.02),
        cyl(g, 0.17, 0.17, 0.06, dark, [cx - 0.42, Y0 + 0.08, cz + 0.32], [90, 0, 0], g.P1 / 2 + 0.02),
        cyl(g, 0.17, 0.17, 0.06, dark, [cx + 0.42, Y0 + 0.08, cz + 0.32], [90, 0, 0], g.P1 / 2 + 0.02),
        umbrella(g, 0.98, 2.3, red, cream, wood, [cx, Y0 + 0.69, cz - 0.05]),
        box(g, [0.3, 0.34, 0.26], dark, [cx + 0.35, Y0 + 0.69, cz - 0.12], g.P1),
        fine && cyl(g, 0.06, 0.05, 0.1, cream, [cx - 0.1, Y0 + 0.69, cz + 0.12], undefined, g.P1 / 2 + 0.02),
        fine && cyl(g, 0.06, 0.05, 0.1, cream, [cx - 0.3, Y0 + 0.69, cz + 0.05], undefined, g.P1 / 2 + 0.02),
      );
      table("sit_1", -1.15, 0.55);
      pts.unshift(pt("queue_1", "queue", [cx, Y0, cz + 0.85], 180));
      path = pathStones(g, cream, DX, 1.25, 0.7, 2);
    } else if (L === 2) {
      // büfe kulübesi: servis penceresi, çizgili tente, çatıda tabela ve fincan
      const cx = 0.55, cz = -0.8, w = 1.9, d = 1.2, h = 2.2;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], cream, [cx, Y0, cz], g.P3),
        box(g, [w + 0.2, 0.18, d + 0.2], redDk, [cx, Y0 + h - 0.02, cz], g.P2),
        box(g, [1.2, 0.7, 0.1], dark, [cx, Y0 + 0.95, fz], g.P1),
        box(g, [1.4, 0.07, 0.3], gold, [cx, Y0 + 0.9, fz + 0.08], g.P1),
        box(g, [1.2, 0.85, 0.08], mint, [cx, Y0 + 0.05, fz + 0.02], g.P1),
        stripedAwning(g, 2.0, 0.6, 0.25, red, cream, 6, [cx, Y0 + 1.98, fz]),
        box(g, [1.0, 0.42, 0.12], mint, [cx - 0.15, Y0 + h + 0.16, cz + 0.1], g.P1),
        cupSign(g, cream, dark, [cx + 0.55, Y0 + h + 0.16, cz + 0.05], 0.85),
      );
      table("sit_1", -1.35, -0.4);
      table("sit_3", 1.35, 0.95);
      pts.unshift(pt("queue_1", "queue", [cx, Y0, fz + 0.75], 180), pt("queue_2", "queue", [0.15, Y0, fz + 1.3], 160));
      path = pathStones(g, cream, DX, 1.3, 0.6, 2);
    } else {
      // L3+: çatılı dükkân (L5'te iki kat), vitrin, kapı, boydan çizgili tente
      const cx = -0.35, cz = -0.65, w = 2.6, d = 1.4;
      const h = L >= 5 ? 3.8 : 2.2;
      const fz = cz + d / 2;
      const roofY = Y0 + h - 0.06;
      parts.push(
        box(g, [w, h, d], cream, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.12, d + 0.06], mint, [cx, Y0, cz], g.P1),
        gableRoof(g, w + 0.3, d + 0.24, 0.9, red, [cx, roofY, cz], "x"),
        arched(g, 0.78, 1.5, mintDk, [DX, Y0, fz]),
        windowPane(g, 0.95, 1.0, pane, [0.45, Y0 + 0.5, fz], 0, gold),
        windowPane(g, 0.45, 0.6, pane, [cx + w / 2, Y0 + 0.9, cz], 90),
        stripedAwning(g, 2.5, 0.55, 0.22, red, cream, 7, [cx, Y0 + 1.95, fz]),
      );
      if (L >= 5) {
        // ikinci kat: kat kuşağı, iki pencere, çiçek saksılı küçük balkon
        parts.push(
          box(g, [w + 0.06, 0.1, d + 0.06], gold, [cx, Y0 + 2.25, cz], g.P1),
          windowPane(g, 0.5, 0.62, pane, [-1.05, Y0 + 2.75, fz]),
          arched(g, 0.62, 1.1, mintDk, [0.35, Y0 + 2.42, fz]),
          box(g, [1.1, 0.1, 0.45], woodLt, [0.35, Y0 + 2.36, fz + 0.2], g.P1),
          box(g, [1.1, 0.22, 0.18], wood, [0.35, Y0 + 2.46, fz + 0.38], g.P1),
          fine && bush(g, 0.16, leaf, [0.12, Y0 + 2.62, fz + 0.38], [1.4, 0.7, 0.8]),
          fine && ball(g, 0.07, red, [0.55, Y0 + 2.72, fz + 0.4]),
          windowPane(g, 0.45, 0.55, pane, [cx + w / 2, Y0 + 2.7, cz], 90),
        );
      }
      // imza tabelası çatı mahyasında: L3 fincan, A pasta; B'de semaver avluda, fincan kalır
      const ridgeY = roofY + 0.84;
      if (S === 1) parts.push(cakeSign(g, cream, red, redDk, [0.35, ridgeY, cz]));
      else parts.push(cupSign(g, cream, dark, [0.35, ridgeY, cz], 1.1));
      table("sit_1", -1.35, 0.85);
      table("sit_3", 1.45, 0.85);
      pts.unshift(pt("queue_1", "queue", [0.45, Y0, fz + 0.75], 180), pt("queue_2", "queue", [0.4, Y0, fz + 1.25], 180));
      path = pathStones(g, cream, DX, 1.3, fz + 0.4, 2);
      if (L < 5) parts.push(fine && bush(g, 0.26, leaf, [1.62, Y0, -1.15]));
      if (S === 1) {
        // pastane: taş fırın kubbesi, yuvarlak baca
        const ox = 1.48, oz = -0.85;
        parts.push(
          box(g, [0.9, 0.45, 0.9], woodLt, [ox, Y0, oz], g.P2),
          dome(g, 0.42, wood, [ox, Y0 + 0.43, oz], 0.9),
          arched(g, 0.32, 0.3, dark, [ox, Y0 + 0.45, oz + 0.38]),
          cyl(g, 0.1, 0.12, L >= 5 ? 4.0 : 3.2, wood, [ox + 0.15, Y0 + 0.5, oz - 0.25], undefined, g.P1),
          cyl(g, 0.15, 0.15, 0.12, redDk, [ox + 0.15, Y0 + (L >= 5 ? 4.45 : 3.65), oz - 0.25], undefined, g.P1),
        );
        pts.push(pt("work_1", "work", [ox, Y0, oz + 0.85], 180));
      } else if (S === 2) {
        // çay bahçesi: sarmaşıklı çardak, altında semaver
        const posts: Vec3[] = [[1.0, Y0, -1.38], [1.9, Y0, -1.38], [1.0, Y0, 1.38], [1.9, Y0, 1.38]];
        parts.push(
          ...posts.map((q) => box(g, [0.1, 2.3, 0.1], wood, q, g.P1)),
          box(g, [0.1, 0.12, 2.86], wood, [1.0, Y0 + 2.24, 0], g.P1),
          box(g, [0.1, 0.12, 2.86], wood, [1.9, Y0 + 2.24, 0], g.P1),
          ...[-1.15, -0.4, 0.4, 1.15].map((z) => box(g, [1.06, 0.08, 0.1], woodLt, [1.45, Y0 + 2.36, z], g.P1 / 2 + 0.02)),
          bush(g, 0.3, leaf, [1.3, Y0 + 2.3, -0.9], [1.3, 0.55, 1.2]),
          bush(g, 0.32, mintDk, [1.6, Y0 + 2.3, 0.1], [1.2, 0.55, 1.4]),
          bush(g, 0.28, leaf, [1.35, Y0 + 2.3, 1.0], [1.3, 0.55, 1.2]),
          fine && bush(g, 0.14, leaf, [1.9, Y0 + 1.7, 0.6], [0.8, 1.6, 0.8]),
          box(g, [0.5, 0.45, 0.5], woodLt, [1.45, Y0, -0.8], g.P1),
          samovar(g, gold, dark, [1.45, Y0 + 0.45, -0.8]),
        );
        pts.push(pt("work_1", "work", [1.45, Y0, -0.1], 180));
      }
      if (L >= 5) {
        // bahçe: köşe fenerleri arasında ışık zinciri, saksılı çalılar, bank
        const glow = g.emit("warm");
        parts.push(
          lampPost(g, 1.9, wood, glow, [-1.82, Y0, 1.32], "lamp_l"),
          stringLights(g, [-1.82, Y0 + 1.95, 1.32], [-0.9, Y0 + 2.2, fz + 0.62], 0.12, dark, glow, 4),
          stringLights(g, [-1.82, Y0 + 1.95, 1.32], [1.0, Y0 + 2.2, fz + 0.62], 0.2, dark, glow, 6),
          box(g, [0.36, 0.3, 0.36], wood, [-1.75, Y0, -0.05], g.P1),
          bush(g, 0.24, leaf, [-1.75, Y0 + 0.28, -0.05]),
          bench(g, 0.8, woodLt, wood, [1.0, Y0, 1.3], 0),
        );
        if (S === 2) parts.push(lampPost(g, 1.6, wood, glow, [1.45, Y0, 0.05], "lamp_r"));
        pts.push(pt("sit_5", "sit", [1.0, Y0 + 0.35, 1.32]));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], tile), path), parts, pts);
  },
});
