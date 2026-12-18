import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  barrel,
  barrelRoof,
  box,
  coneRoof,
  crate,
  cyl,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  shedRoof,
  stripedAwning,
  umbrella,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.community.market_01";

/** Counter with an awning: counter body, top, four posts, striped awning. pos is the base center of the counter. */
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

/** Balance scale: foot, post, beam, two pans. Base at pos.y. */
function scale(g: BuildCtx, metal: C, pan: C, pos: Vec3, rods = true): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.26, 0.08, 0.18], metal, [x, y, z], g.P1),
    box(g, [0.07, 0.42, 0.07], metal, [x, y + 0.06, z], g.P1 / 2 + 0.02),
    box(g, [0.56, 0.06, 0.07], metal, [x, y + 0.44, z], g.P1 / 2 + 0.02),
    cyl(g, 0.12, 0.08, 0.07, pan, [x - 0.25, y + 0.24, z], undefined, g.P1 / 2 + 0.02),
    cyl(g, 0.12, 0.08, 0.07, pan, [x + 0.25, y + 0.2, z], undefined, g.P1 / 2 + 0.02),
    rods && g.lod(1) && rod(g, [x - 0.25, y + 0.31, z], [x - 0.25, y + 0.46, z], 0.03, metal),
    rods && g.lod(1) && rod(g, [x + 0.25, y + 0.27, z], [x + 0.25, y + 0.46, z], 0.03, metal),
  );
}

/** Produce crate: crate + fruit on top. */
function produce(g: BuildCtx, box_: C, fruit: C, pos: Vec3, yaw = 0): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    crate(g, 0.42, box_, null, pos, yaw),
    ball(g, 0.11, fruit, [x - 0.1, y + 0.45, z - 0.04]),
    ball(g, 0.11, fruit, [x + 0.1, y + 0.45, z + 0.05]),
    g.lod(0) && ball(g, 0.1, fruit, [x, y + 0.5, z - 0.08]),
  );
}

/** Sack: flattened ball, tied neck. */
function sack(g: BuildCtx, c: C, tie: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(ball(g, 0.2, c, [x, y + 0.18, z], [1, 0.95, 0.9]), g.lod(1) && cyl(g, 0.07, 0.09, 0.1, tie, [x, y + 0.34, z], undefined, g.P1 / 2 + 0.02));
}

/** Hanging lantern: hanger, glowing body, four-segment cap. pos is where the hanger attaches. */
function lantern(g: BuildCtx, frame: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  return g.markLight(
    g.merge(rod(g, [x, y, z], [x, y - 0.28, z], 0.025, frame), box(g, [0.18, 0.22, 0.18], glow, [x, y - 0.56, z], g.P1), coneRoof(g, 0.15, 0.13, frame, [x, y - 0.36, z], undefined, 4)),
    id,
    [x, y - 0.45, z],
  );
}

/** Clock face: round dial, two hands (the second only at the near LOD); faces the yaw direction. pos is the dial center. */
function clockFace(g: BuildCtx, r: number, face: C, hand: C, pos: Vec3, yaw: number): Mesh {
  const m = g.merge(
    g.at(g.paint(g.cylinder(r, r, 0.08, g.P1), face), [0, 0, 0], [90, 0, 0]),
    box(g, [0.07, r * 0.75, 0.06], hand, [0, -0.04, 0.06], g.P1 / 2 + 0.02),
    g.lod(1) && box(g, [r * 0.6, 0.07, 0.06], hand, [r * 0.26, -0.035, 0.08], g.P1 / 2 + 0.02),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

// Market (docs/11 §3.7): L1 single counter, scale -> L2 two counters, colored awnings -> L3 covered
// bazaar with an arched entrance -> L4 A antique shop with hanging lanterns / B exchange counter
// with boards and crates -> L5 market with a clock tower and a third merchant's handcart.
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
    const glow = g.emit("warm");
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part;

    if (L === 1) {
      // single counter: striped awning, scale on the counter, crates and sacks in front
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
      pts.push(pt("work_1", "work", [0.35, Y0, 0.0], 180), pt("resident_1", "resident", [0.35, Y0, -1.32], 0));
      path = pathStones(g, cream, DX, 1.7, 0.85, 2);
    } else if (L === 2) {
      // two counters: coral and sky-blue awnings; barrel between them, crates in front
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
        pt("resident_1", "resident", [-1.0, Y0, -1.52], 0),
        pt("work_2", "work", [1.1, Y0, 0.22], 180),
        pt("resident_2", "resident", [1.1, Y0, -1.12], 0),
      );
      path = pathStones(g, cream, DX, 1.7, 0.75, 2);
    } else {
      // L3+: covered bazaar: solid body, vaulted roof, arched entrance
      // with a striped awning above; front counter on the left
      const HX = -0.65, HW = 2.5, HZ0 = -1.9, HF = 0.25;
      const HD = HF - HZ0, HZC = (HZ0 + HF) / 2, wallH = 2.0;
      parts.push(
        box(g, [HW, wallH, HD], cream, [HX, Y0, HZC], g.P3),
        box(g, [HW + 0.06, 0.24, HD + 0.06], redDk, [HX, Y0, HZC], g.P1),
        barrelRoof(g, HD + 0.12, HW + 0.1, red, [HX, Y0 + wallH - 0.04, HZC], "z"),
        arched(g, 1.22, 1.72, gold, [DX, Y0, HF]),
        arched(g, 0.98, 1.56, dark, [DX, Y0, HF + 0.04]),
        stripedAwning(g, 1.5, 0.5, 0.2, red, cream, 4, [DX, Y0 + 1.96, HF]),
        box(g, [1.0, 0.34, 0.08], butter, [HX, Y0 + wallH + 0.25, HF + 0.1], g.P1),
        windowPane(g, 0.42, 0.55, L >= 5 ? glow : blueDk, [-1.5, Y0 + 1.0, HF]),
        // front counter: top, fruit; sack beside it
        box(g, [0.8, 0.62, 0.5], wood, [-1.45, Y0, 1.0], g.P2),
        box(g, [0.9, 0.08, 0.6], woodLt, [-1.45, Y0 + 0.6, 1.0], g.P1),
        ball(g, 0.1, redDk, [-1.62, Y0 + 0.78, 0.98]),
        ball(g, 0.1, gold, [-1.4, Y0 + 0.78, 1.05]),
        fine && ball(g, 0.1, blueDk, [-1.2, Y0 + 0.78, 0.96]),
        sack(g, butter, wood, [-0.95, Y0, 1.05]),
      );
      pts.push(pt("resident_1", "resident", [-1.45, Y0, 0.55], 0), pt("work_1", "work", [-1.45, Y0, 1.6], 180), pt("look_1", "look", [0.25, Y0, 0.62], 180));
      path = pathStones(g, cream, DX, 1.7, HF + 0.55, 2);

      if (S === 0) {
        // fruit table with an umbrella on the right, crate in front
        parts.push(
          box(g, [0.85, 0.55, 0.5], wood, [1.3, Y0, -0.3], g.P2),
          umbrella(g, 0.6, 2.0, blue, cream, dark, [1.3, Y0, -0.3]),
          ball(g, 0.1, gold, [1.1, Y0 + 0.65, -0.25]),
          produce(g, woodLt, redDk, [1.55, Y0, 1.35]),
        );
        pts.push(pt("resident_2", "resident", [1.3, Y0, -0.95], 0), pt("work_2", "work", [1.3, Y0, 0.3], 180));
      } else if (S === 1) {
        // antique shop: side shop with a gable roof (two stories at L5), display window, full counter in front, hanging lanterns
        const ax = 1.33, aw = 1.16, az = -1.15, ad = 1.45, ah = L >= 5 ? 3.5 : 2.9;
        const af = az + ad / 2;
        parts.push(
          box(g, [aw, ah, ad], redLt, [ax, Y0, az], g.P3),
          gableRoof(g, ad + 0.15, aw + 0.1, 0.7, blueDk, [ax, Y0 + ah - 0.06, az], "z"),
          windowPane(g, 0.7, 0.85, L >= 5 ? glow : blue, [ax, Y0 + 0.5, af], 0, gold),
          box(g, [0.75, 0.26, 0.08], gold, [ax, Y0 + 1.6, af + 0.02], g.P1),
          L >= 5 && windowPane(g, 0.45, 0.5, glow, [ax, Y0 + 2.4, af]),
          // goods counter: gramophone, chest
          box(g, [0.9, 0.55, 0.45], wood, [ax, Y0, 0.3], g.P2),
          cyl(g, 0.18, 0.04, 0.3, gold, [ax - 0.2, Y0 + 0.62, 0.28], [0, 0, -35], g.P1 / 2 + 0.02),
          box(g, [0.2, 0.1, 0.2], dark, [ax - 0.15, Y0 + 0.55, 0.3], g.P1),
          box(g, [0.4, 0.28, 0.3], redDk, [ax + 0.2, Y0 + 0.55, 0.3], g.P1),
          lantern(g, dark, glow, [-1.75, Y0 + wallH - 0.05, HF + 0.12], "lantern_1"),
          lantern(g, dark, glow, [0.42, Y0 + wallH - 0.05, HF + 0.12], "lantern_2"),
          lantern(g, dark, glow, [ax + 0.42, Y0 + 2.35, af + 0.12], "lantern_3"),
        );
        pts.push(pt("resident_2", "resident", [ax, Y0, -0.1], 0), pt("work_2", "work", [ax, Y0, 0.95], 180), pt("look_2", "look", [1.75, Y0, 1.6], 180));
      } else {
        // exchange counter: long counter under a lean-to, scale, price board on posts at the back, stack of crates in front
        const bx = 1.33, bh = L >= 5 ? 4.1 : 3.6;
        parts.push(
          ...[0.82, 1.86].flatMap((x) => [-1.2, 0.95].map((z) => rod(g, [x, Y0, z], [x, Y0 + 2.3, z], 0.05, dark))),
          shedRoof(g, 1.26, 2.5, 0.25, red, [bx, Y0 + 2.3, -0.12]),
          box(g, [0.55, 0.62, 1.5], wood, [1.42, Y0, -0.15], g.P2),
          box(g, [0.65, 0.08, 1.6], woodLt, [1.42, Y0 + 0.6, -0.15], g.P1),
          scale(g, dark, gold, [1.42, Y0 + 0.68, -0.5], false),
          box(g, [0.12, bh, 0.12], dark, [0.86, Y0, -1.72], g.P1),
          box(g, [0.12, bh, 0.12], dark, [1.8, Y0, -1.72], g.P1),
          box(g, [1.1, 1.15, 0.14], dark, [bx, Y0 + bh - 1.2, -1.7], g.P2),
          box(g, [0.95, 1.0, 0.06], cream, [bx, Y0 + bh - 1.12, -1.61], g.P1),
          box(g, [0.62, 0.12, 0.06], redDk, [bx, Y0 + bh - 0.95, -1.57], g.P1 / 2 + 0.02),
          box(g, [0.62, 0.12, 0.06], blueDk, [bx, Y0 + bh - 0.65, -1.57], g.P1 / 2 + 0.02),
          box(g, [1.26, 0.12, 0.3], red, [bx, Y0 + bh - 0.06, -1.7], g.P1),
          // stack of crates
          crate(g, 0.44, woodLt, null, [1.25, Y0, 1.45]),
          crate(g, 0.44, wood, null, [1.72, Y0, 1.45]),
          crate(g, 0.4, woodLt, null, [1.48, Y0 + 0.44, 1.45], 8),
        );
        pts.push(pt("work_2", "work", [0.9, Y0, -0.15], 90), pt("resident_2", "resident", [1.85, Y0, -0.15], 270), pt("look_2", "look", [0.72, Y0, 1.55], 90));
      }

      if (L >= 5) {
        // clock tower: rises behind the vault; dials on the front and right, pyramid roof
        const tx = -1.05, tz = -1.3, tw = 0.95, ty0 = Y0 + 1.8, tTop = Y0 + 5.5;
        parts.push(
          box(g, [tw, tTop - ty0, tw], cream, [tx, ty0, tz], g.P3),
          box(g, [tw + 0.12, 0.14, tw + 0.12], gold, [tx, tTop - 1.2, tz], g.P1),
          box(g, [0.42, 0.55, 0.08], dark, [tx, tTop - 0.95, tz + tw / 2], g.P1),
          clockFace(g, 0.3, cream, dark, [tx, tTop - 1.62, tz + tw / 2 + 0.04], 0),
          clockFace(g, 0.3, cream, dark, [tx + tw / 2 + 0.04, tTop - 1.62, tz], 90),
          hipRoof(g, tw + 0.28, tw + 0.28, 0.9, red, [tx, tTop - 0.04, tz], gold),
          // third merchant: handcart in front
          box(g, [0.6, 0.42, 0.45], blue, [0.15, Y0 + 0.14, 1.5], g.P2),
          cyl(g, 0.14, 0.14, 0.08, dark, [-0.05, Y0 + 0.14, 1.75], [90, 0, 0], g.P1 / 2 + 0.02),
          cyl(g, 0.14, 0.14, 0.08, dark, [0.35, Y0 + 0.14, 1.75], [90, 0, 0], g.P1 / 2 + 0.02),
          ball(g, 0.11, redDk, [0.05, Y0 + 0.62, 1.48]),
          ball(g, 0.11, gold, [0.27, Y0 + 0.62, 1.53]),
        );
        pts.push(pt("resident_3", "resident", [0.15, Y0, 1.0], 0), pt("work_3", "work", [-0.45, Y0, 1.5], 90));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], sand), path), parts, pts);
  },
});
