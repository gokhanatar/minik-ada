import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  barrel,
  barrelRoof,
  box,
  crate,
  cyl,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  stringLights,
  stripedAwning,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.community.market_01";

/** Tenteli tezgâh: tezgâh gövdesi, tabla, dört direk, çizgili tente. pos tezgâhın taban ortası. */
function stall(g: BuildCtx, w: number, a: C, b: C, top: C, body: C, post: C, pos: Vec3, h = 2.0): Mesh {
  const [x, y, z] = pos;
  const d = 0.62;
  const zb = z - d / 2 - 0.25;
  const n = Math.max(4, Math.round(w / 0.3));
  return g.merge(
    box(g, [w, 0.6, d], body, [x, y, z], g.P2),
    box(g, [w + 0.1, 0.08, d + 0.1], top, [x, y + 0.58, z], g.P1),
    box(g, [0.1, h, 0.1], post, [x - w / 2 + 0.05, y, zb], g.P1),
    box(g, [0.1, h, 0.1], post, [x + w / 2 - 0.05, y, zb], g.P1),
    box(g, [0.1, h - 0.32, 0.1], post, [x - w / 2 + 0.05, y, z + d / 2 + 0.22], g.P1),
    box(g, [0.1, h - 0.32, 0.1], post, [x + w / 2 - 0.05, y, z + d / 2 + 0.22], g.P1),
    stripedAwning(g, w + 0.2, d + 0.62, 0.3, a, b, n, [x, y + h + 0.04, zb - 0.05]),
  );
}

/** Kefeli terazi: ayak, direk, kol, iki kefe. Taban pos.y'de. */
function scale(g: BuildCtx, metal: C, pan: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.26, 0.08, 0.18], metal, [x, y, z], g.P1),
    box(g, [0.07, 0.42, 0.07], metal, [x, y + 0.06, z], g.P1 / 2 + 0.02),
    box(g, [0.56, 0.06, 0.07], metal, [x, y + 0.44, z], g.P1 / 2 + 0.02),
    cyl(g, 0.12, 0.08, 0.07, pan, [x - 0.25, y + 0.24, z], undefined, g.P1 / 2 + 0.02),
    cyl(g, 0.12, 0.08, 0.07, pan, [x + 0.25, y + 0.2, z], undefined, g.P1 / 2 + 0.02),
    g.lod(1) && rod(g, [x - 0.25, y + 0.31, z], [x - 0.25, y + 0.46, z], 0.03, metal),
    g.lod(1) && rod(g, [x + 0.25, y + 0.27, z], [x + 0.25, y + 0.46, z], 0.03, metal),
  );
}

/** Ürün kasası: sandık + üstte üç meyve. */
function produce(g: BuildCtx, box_: C, fruit: C, pos: Vec3, yaw = 0): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    crate(g, 0.42, box_, null, pos, yaw),
    ball(g, 0.11, fruit, [x - 0.1, y + 0.45, z - 0.04]),
    ball(g, 0.11, fruit, [x + 0.1, y + 0.45, z + 0.05]),
    g.lod(0) && ball(g, 0.1, fruit, [x, y + 0.5, z - 0.08]),
  );
}

/** Çuval: basık top, bağlı ağız. */
function sack(g: BuildCtx, c: C, tie: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(ball(g, 0.2, c, [x, y + 0.18, z], [1, 0.95, 0.9]), g.lod(1) && cyl(g, 0.07, 0.09, 0.1, tie, [x, y + 0.34, z], undefined, g.P1 / 2 + 0.02));
}

/** Asılı fener: askı, gövde ışıklı, şapka. pos askının tavana değdiği nokta. */
function lantern(g: BuildCtx, frame: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  return g.markLight(
    g.merge(
      rod(g, [x, y, z], [x, y - 0.3, z], 0.025, frame),
      box(g, [0.18, 0.22, 0.18], glow, [x, y - 0.56, z], g.P1),
      cyl(g, 0.03, 0.14, 0.1, frame, [x, y - 0.36, z], undefined, g.P1 / 2 + 0.02),
    ),
    id,
    [x, y - 0.45, z],
  );
}

/** Kemerli çarşı cephesi: dikdörtgen + yarım daire alın, alttan kemerli giriş açıklığı. */
function bazaarFront(g: BuildCtx, w: number, wallH: number, archW: number, archH: number, depth: number, c: C, pos: Vec3): Mesh {
  const hw = w / 2, ar = archW / 2, spring = archH - ar;
  const outline: PNode[] = [
    { p: [-hw, 0], r: 0.06 },
    { p: [-ar, 0], r: 0.05 },
    ...g.arc([0, spring], ar, 180, 0),
    { p: [ar, 0], r: 0.05 },
    { p: [hw, 0], r: 0.06 },
    ...g.arc([0, wallH], hw, 0, 180),
  ];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1 }), c), pos);
}

/** Saat kadranı: yuvarlak kadran, iki ibre; yüz yönü yaw. pos kadran merkezi. */
function clockFace(g: BuildCtx, r: number, face: C, hand: C, pos: Vec3, yaw: number): Mesh {
  const m = g.merge(
    g.at(g.paint(g.cylinder(r, r, 0.08, g.P1), face), [0, 0, 0], [90, 0, 0]),
    g.at(g.paint(g.torus(r, 0.05), hand), [0, 0, 0], [90, 0, 0]),
    box(g, [0.07, r * 0.75, 0.06], hand, [0, -0.04, 0.06], g.P1 / 2 + 0.02),
    box(g, [r * 0.6, 0.07, 0.06], hand, [r * 0.26, -0.035, 0.08], g.P1 / 2 + 0.02),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

// Pazar (docs/11 §3.7): L1 tek tezgâh, terazi -> L2 iki tezgâh, renkli tente -> L3 kemerli girişli
// kapalı çarşı -> L4 A asılı fenerli eski eşya dükkânı / B tahtalı, kasalı borsa tezgâhı -> L5 saat
// kuleli pazar.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "community", "market"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const red = g.color("coral", 2);
    const redDk = g.color("coral", 3);
    const redLt = g.color("coral", 1);
    const blue = g.color("sky", 2);
    const blueDk = g.color("sky", 3);
    const cream = g.color("honey", 1);
    const butter = g.color("honey", 2);
    const gold = g.color("honey", 3);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const sand = g.color("clay", 1);
    const dark = g.color("clay", 4);
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part = null;

    if (L === 1) {
      // tek tezgâh: çizgili tente, tezgâhta terazi, önde kasalar ve çuvallar
      parts.push(
        stall(g, 1.6, red, cream, woodLt, wood, dark, [0.35, Y0, -0.7]),
        scale(g, dark, gold, [0.1, Y0 + 0.66, -0.72]),
        fine && ball(g, 0.1, redDk, [0.75, Y0 + 0.76, -0.75]),
        fine && ball(g, 0.1, gold, [0.92, Y0 + 0.76, -0.65]),
        produce(g, woodLt, redDk, [1.45, Y0, -0.1]),
        produce(g, woodLt, gold, [1.5, Y0, 0.4], 10),
        sack(g, butter, wood, [-0.9, Y0, -0.75]),
        fine && sack(g, cream, wood, [-1.2, Y0, -0.45]),
        crate(g, 0.4, wood, dark, [-1.15, Y0, -1.25]),
      );
      pts.push(pt("work_1", "work", [0.35, Y0, 0.0], 180), pt("resident_1", "resident", [0.35, Y0, -1.15], 0));
      path = pathStones(g, cream, DX, 1.7, 0.85, 2);
    } else if (L === 2) {
      // iki tezgâh: mercan ve gök mavisi tente; aralarında fıçı, önde kasalar
      parts.push(
        stall(g, 1.5, red, cream, woodLt, wood, dark, [-1.0, Y0, -0.9]),
        stall(g, 1.4, blue, cream, woodLt, wood, dark, [1.1, Y0, -0.5], 2.25),
        scale(g, dark, gold, [-1.25, Y0 + 0.66, -0.92]),
        fine && ball(g, 0.1, redDk, [-0.75, Y0 + 0.76, -0.95]),
        fine && ball(g, 0.1, blueDk, [1.0, Y0 + 0.76, -0.5]),
        fine && ball(g, 0.1, blueDk, [1.2, Y0 + 0.76, -0.45]),
        barrel(g, 0.24, 0.6, wood, dark, [0.1, Y0, -1.5]),
        produce(g, woodLt, redDk, [-1.55, Y0, 0.3]),
        produce(g, woodLt, gold, [1.6, Y0, 0.85], -8),
        fine && produce(g, woodLt, blueDk, [1.1, Y0, 0.9], 6),
        sack(g, butter, wood, [0.15, Y0, -0.9]),
      );
      pts.push(
        pt("work_1", "work", [-1.0, Y0, -0.18], 180),
        pt("resident_1", "resident", [-1.0, Y0, -1.35], 0),
        pt("work_2", "work", [1.1, Y0, 0.22], 180),
        pt("resident_2", "resident", [1.1, Y0, -0.95], 0),
      );
      path = pathStones(g, cream, DX, 1.7, 0.75, 2);
    } else {
      // L3+: kapalı çarşı: yan duvarlar, tonoz çatı, kemerli cephe; içeride tezgâh
      const hx = -0.5, hw = 2.9, hz0 = -1.95, fz = 0.4;
      const wallH = L >= 5 ? 2.7 : 2.3;
      const hd = fz - hz0;
      const hzc = (hz0 + fz) / 2;
      parts.push(
        box(g, [0.26, wallH, hd - 0.3], cream, [hx - hw / 2 + 0.13, Y0, hzc - 0.15], g.P2),
        box(g, [0.26, wallH, hd - 0.3], cream, [hx + hw / 2 - 0.13, Y0, hzc - 0.15], g.P2),
        box(g, [hw, wallH, 0.24], cream, [hx, Y0, hz0 + 0.12], g.P2),
        barrelRoof(g, hd - 0.32, hw + 0.08, red, [hx, Y0 + wallH - 0.04, hzc - 0.16], "z"),
        bazaarFront(g, hw + 0.1, wallH, 1.2, 2.0, 0.3, butter, [hx, Y0, fz - 0.15]),
        box(g, [hw + 0.16, 0.14, 0.36], gold, [hx, Y0 + wallH - 0.06, fz - 0.15], g.P1),
        fine && windowPane(g, 0.42, 0.62, blueDk, [hx - 0.95, Y0 + 0.9, fz], 0, gold),
        fine && windowPane(g, 0.42, 0.62, blueDk, [hx + 0.95, Y0 + 0.9, fz], 0, gold),
        // içeride tezgâh ve terazi (kemerden görünür)
        box(g, [1.5, 0.62, 0.6], wood, [hx, Y0, -1.15], g.P2),
        box(g, [1.6, 0.08, 0.7], woodLt, [hx, Y0 + 0.6, -1.15], g.P1),
        scale(g, dark, gold, [hx - 0.35, Y0 + 0.68, -1.15]),
        fine && produce(g, woodLt, redDk, [hx + 0.35, Y0 + 0.68, -1.2]),
        // önde kasalar, fıçı
        produce(g, woodLt, redDk, [-1.6, Y0, 0.95]),
        fine && produce(g, woodLt, gold, [-1.6, Y0, 1.45], 8),
        barrel(g, 0.24, 0.6, wood, dark, [-1.15, Y0, 1.6]),
      );
      pts.push(
        pt("work_1", "work", [hx, Y0, -0.5], 180),
        pt("resident_1", "resident", [hx + 0.4, Y0, -1.65], 0),
        pt("look_1", "look", [0.45, Y0, 1.35], 180),
      );
      path = pathStones(g, cream, DX, 1.7, fz + 0.4, 2);

      if (S === 0) {
        // yanda tek tenteli tezgâh
        parts.push(stall(g, 0.85, blue, cream, woodLt, wood, dark, [1.5, Y0, -0.6], 2.1), produce(g, woodLt, blueDk, [1.5, Y0, 0.6]));
        pts.push(pt("work_2", "work", [1.5, Y0, 0.1], 180), pt("resident_2", "resident", [1.5, Y0, -1.08], 0));
      } else if (S === 1) {
        // eski eşya dükkânı: beşik çatılı yan dükkân, vitrin, önde dolu tezgâh, asılı fenerler
        const ax = 1.5, aw = 0.92, az = -1.1, ad = 1.7, ah = L >= 5 ? 4.6 : 3.0;
        const glow = g.emit("warm");
        parts.push(
          box(g, [aw, ah, ad], redLt, [ax, Y0, az], g.P3),
          gableRoof(g, ad + 0.2, aw + 0.14, 0.75, blueDk, [ax, Y0 + ah - 0.06, az], "z"),
          windowPane(g, 0.6, 0.9, L >= 5 ? glow : blue, [ax, Y0 + 0.5, az + ad / 2], 0, gold),
          box(g, [0.7, 0.3, 0.1], gold, [ax, Y0 + 1.85, az + ad / 2], g.P1),
          // eşya tezgâhı: gramofon, ayaklı saat, sandık
          box(g, [0.85, 0.55, 0.5], wood, [ax, Y0, 0.25], g.P2),
          cyl(g, 0.2, 0.04, 0.32, gold, [ax - 0.2, Y0 + 0.62, 0.2], [0, 0, -35], g.P1 / 2 + 0.02),
          box(g, [0.18, 0.12, 0.18], dark, [ax - 0.15, Y0 + 0.55, 0.25], g.P1),
          box(g, [0.3, 1.25, 0.24], dark, [1.75, Y0, 0.85], g.P1),
          fine && cyl(g, 0.11, 0.11, 0.06, cream, [1.75, Y0 + 1.0, 0.98], [90, 0, 0], g.P1 / 2 + 0.02),
          box(g, [0.5, 0.32, 0.34], redDk, [ax + 0.2, Y0 + 0.55, 0.25], g.P1),
          // fener zinciri çarşı cephesinden dükkâna
          stringLights(g, [hx - 1.2, Y0 + wallH + 0.15, fz + 0.1], [ax - 0.3, Y0 + 2.3, az + ad / 2 + 0.1], 0.18, dark, glow, 3),
          lantern(g, dark, glow, [-1.25, Y0 + wallH - 0.2, fz + 0.12], "lantern_1"),
          lantern(g, dark, glow, [0.25, Y0 + wallH - 0.2, fz + 0.12], "lantern_2"),
          fine && lantern(g, dark, glow, [ax, Y0 + 2.75, az + ad / 2 + 0.12], "lantern_3"),
        );
        pts.push(
          pt("work_2", "work", [ax - 0.05, Y0, -0.18], 180),
          pt("resident_2", "resident", [1.05, Y0, 0.85], 90),
          pt("look_2", "look", [ax, Y0, 1.35], 180),
        );
      } else {
        // borsa tezgâhı: uzun tezgâh, direkli fiyat tahtası, üst üste kasalar
        const bx = 1.45;
        parts.push(
          box(g, [0.95, 0.64, 1.5], wood, [bx, Y0, -0.75], g.P2),
          box(g, [1.05, 0.08, 1.6], woodLt, [bx, Y0 + 0.62, -0.75], g.P1),
          box(g, [0.14, 3.3, 0.14], dark, [1.05, Y0, -1.75], g.P1),
          box(g, [0.14, 3.3, 0.14], dark, [1.85, Y0, -1.75], g.P1),
          box(g, [1.0, 1.25, 0.14], dark, [bx, Y0 + 2.0, -1.72], g.P2),
          box(g, [0.86, 1.1, 0.06], cream, [bx, Y0 + 2.08, -1.62], g.P1),
          ...[0, 1, 2].map((i) => box(g, [0.62, 0.12, 0.06], i === 1 ? redDk : blueDk, [bx, Y0 + 2.3 + i * 0.3, -1.57], g.P1 / 2 + 0.02)),
          gableRoof(g, 0.5, 1.3, 0.35, red, [bx, Y0 + 3.28, -1.72], "x", 0.1),
          // kasa yığınları
          crate(g, 0.44, woodLt, wood, [1.25, Y0, 0.55]),
          crate(g, 0.44, woodLt, wood, [1.72, Y0, 0.55]),
          crate(g, 0.44, woodLt, wood, [1.48, Y0 + 0.44, 0.55], 6),
          fine && crate(g, 0.4, wood, dark, [1.72, Y0, 1.05]),
          produce(g, woodLt, gold, [bx - 0.15, Y0 + 0.66, -0.4]),
        );
        pts.push(
          pt("work_2", "work", [0.75, Y0, -0.75], 90),
          pt("resident_2", "resident", [bx + 0.05, Y0, -1.35], 0),
          pt("look_2", "look", [1.0, Y0, -0.1], 180),
        );
      }

      if (L >= 5) {
        // saat kulesi: çarşı tonozunun arkasından yükselir; dört yüzde kadran, piramit çatı
        const tx = hx, tz = -1.25, tw = 1.2, ty0 = Y0 + 2.0, tH = 3.7;
        const tTop = ty0 + tH;
        parts.push(
          box(g, [tw, tH, tw], cream, [tx, ty0, tz], g.P3),
          box(g, [tw + 0.12, 0.14, tw + 0.12], gold, [tx, tTop - 1.25, tz], g.P1),
          clockFace(g, 0.36, cream, dark, [tx, tTop - 0.62, tz + tw / 2 + 0.03], 0),
          clockFace(g, 0.36, cream, dark, [tx + tw / 2 + 0.03, tTop - 0.62, tz], 90),
          hipRoof(g, tw + 0.3, tw + 0.3, 0.95, red, [tx, tTop - 0.04, tz], gold),
          // üçüncü tüccar: önde el arabası tezgâh
          box(g, [0.9, 0.5, 0.55], blue, [0.75, Y0 + 0.14, 1.2], g.P2),
          cyl(g, 0.15, 0.15, 0.08, dark, [0.42, Y0 + 0.15, 1.5], [90, 0, 0], g.P1 / 2 + 0.02),
          cyl(g, 0.15, 0.15, 0.08, dark, [1.08, Y0 + 0.15, 1.5], [90, 0, 0], g.P1 / 2 + 0.02),
          produce(g, woodLt, redDk, [0.75, Y0 + 0.64, 1.2]),
        );
        pts.push(pt("work_3", "work", [0.75, Y0, 0.6], 0), pt("resident_3", "resident", [0.75, Y0, 1.78], 180));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], sand), path), parts, pts);
  },
});
