import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  barrelRoof,
  bench,
  box,
  bush,
  cyl,
  finish,
  hipRoof,
  lv,
  pt,
  rod,
  stringLights,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.community.plaza_01";

/** Walkable paving piece: flat box half sunk into the yard (walkable on top). */
function pave(g: BuildCtx, sx: number, sz: number, c: C, x: number, z: number): Mesh {
  return g.stand(g.paint(g.roundedBox([sx, 0.06, sz], g.P1 / 2 + 0.02), c), [x, Y0 - 0.03, z]);
}

/** Pennant pole: thin pole, rectangular paper flag (waves toward +x). Base at pos.y. */
function pennant(g: BuildCtx, h: number, pole: C, cloth: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(rod(g, [x, y, z], [x, y + h, z], 0.045, pole), box(g, [0.55, 0.36, 0.06], cloth, [x + 0.3, y + h - 0.42, z], g.P1 / 2 + 0.02, [0, 0, -4]));
}

/** Notice board: two posts, wooden board, paper notices, cap. Front faces +z; base at pos.y. */
function noticeBoard(g: BuildCtx, post: C, board: C, paper: C, cap: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.12, 2.0, 0.12], post, [x - 0.55, y, z], g.P1),
    box(g, [0.12, 2.0, 0.12], post, [x + 0.55, y, z], g.P1),
    box(g, [1.25, 0.9, 0.12], board, [x, y + 0.9, z + 0.02], g.P2),
    box(g, [0.36, 0.46, 0.04], paper, [x - 0.28, y + 1.12, z + 0.09], g.P1 / 2 + 0.02),
    g.lod(1) && box(g, [0.4, 0.3, 0.04], paper, [x + 0.24, y + 1.3, z + 0.09], g.P1 / 2 + 0.02),
    box(g, [1.45, 0.14, 0.32], cap, [x, y + 1.9, z + 0.02], g.P1),
  );
}

/** Square fountain: stone basin, water surface, central column, upper bowl and jet ball. Base at pos.y. */
function fountain(g: BuildCtx, stone: C, stoneDk: C, water: C, spray: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    cyl(g, 0.85, 0.9, 0.42, stone, pos, undefined, g.P2),
    cyl(g, 0.72, 0.72, 0.06, water, [x, y + 0.36, z], undefined, g.P1),
    cyl(g, 0.13, 0.17, 0.62, stoneDk, [x, y + 0.36, z], undefined, g.P1),
    cyl(g, 0.38, 0.18, 0.16, stone, [x, y + 0.95, z], undefined, g.P1),
    ball(g, 0.2, spray, [x, y + 1.16, z], [1, 0.7, 1]),
  );
}

/** Festival tent: canvas body, pyramid top, side door opening (doorDir +1: +x, -1: -x). Base at pos.y. */
function tent(g: BuildCtx, w: number, d: number, wallH: number, roofH: number, canvas: C, roof: C, dark: C, pos: Vec3, doorDir: number): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [w, wallH, d], canvas, pos, g.P2),
    hipRoof(g, w + 0.2, d + 0.2, roofH, roof, [x, y + wallH - 0.04, z]),
    box(g, [0.08, wallH * 0.8, d * 0.45], dark, [x + doorDir * (w / 2 + 0.01), y, z], g.P1),
  );
}

/** Abstract statue on a plinth: stone plinth, ball, tilted capsule, small ball. Base at pos.y. */
function sculpture(g: BuildCtx, base: C, a: C, b: C, pos: Vec3, h: number): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.7, h, 0.7], base, pos, g.P2),
    ball(g, 0.24, a, [x, y + h + 0.2, z], [1.2, 1, 1.2]),
    g.at(g.paint(g.capsule(0.15, 1.1), b), [x + 0.1, y + h + 0.85, z], [0, 0, -14]),
    ball(g, 0.14, a, [x + 0.26, y + h + 1.48, z]),
  );
}

/** Street clock: plinth, post, clock box, front-facing dial, pyramid cap. Base at pos.y. */
function streetClock(g: BuildCtx, post: C, body: C, face: C, hand: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const hy = y + 2.6;
  return g.merge(
    box(g, [0.36, 0.3, 0.36], post, pos, g.P1),
    cyl(g, 0.07, 0.08, 2.4, post, [x, y + 0.25, z], undefined, g.P1),
    box(g, [0.56, 0.56, 0.36], body, [x, hy, z], g.P1),
    g.at(g.paint(g.cylinder(0.2, 0.2, 0.06, g.P1), face), [x, hy + 0.28, z + 0.19], [90, 0, 0]),
    box(g, [0.05, 0.17, 0.04], hand, [x, hy + 0.25, z + 0.23], g.P1 / 2 + 0.02),
    hipRoof(g, 0.66, 0.46, 0.3, post, [x, hy + 0.54, z]),
  );
}

// Square (docs/11 §3.7): L1 stone-paved area, notice board -> L2 central
// fountain, benches -> L3 stage, pennant poles -> L4 A festival ground with
// tents and string lights / B open-air gallery with a statue plinth and
// frames -> L5 stage roof, monument plinth and clock post (in both branches).
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "community", "plaza"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const slab = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const iron = g.color("pebble", 4);
    const sand = g.color("clay", 1);
    const woodLt = g.color("clay", 2);
    const wood = g.color("clay", 3);
    const dark = g.color("clay", 4);
    const coralLt = g.color("coral", 1);
    const coral = g.color("coral", 2);
    const coralDk = g.color("coral", 3);
    const waterLt = g.color("lagoon", 1);
    const water = g.color("lagoon", 2);
    const teal = g.color("lagoon", 3);
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];

    // paving pattern (walkable): fountain circle, path from the door, branch to the notice board
    const ground: Part[] = [
      g.stand(g.paint(g.cylinder(1.35, 1.35, 0.06, g.P1 / 2 + 0.02), stone), [-0.45, Y0 - 0.03, 0.15]),
      pave(g, 0.9, 1.5, sand, DX, 2.2),
      pave(g, 1.6, 0.6, sand, 1.4, 2.25),
    ];
    // notice board at front right; potted tree at front left
    parts.push(
      noticeBoard(g, dark, wood, slab, coralDk, [1.75, Y0, 1.45]),
      cyl(g, 0.3, 0.24, 0.42, coralDk, [-2.5, Y0, 2.45], undefined, g.P1),
      bush(g, 0.32, teal, [-2.5, Y0 + 0.36, 2.45], [1, 1.1, 1]),
    );
    pts.push(pt("look_1", "look", [1.75, Y0, 2.2], 180), pt("look_2", "look", [-0.45, Y0, 1.25], 180), pt("resident_1", "resident", [0.9, Y0, -1.0], 0));
    if (L === 1) parts.push(fine && bush(g, 0.26, water, [2.5, Y0, -2.4]), box(g, [0.5, 0.36, 0.5], stoneDk, [-0.45, Y0, 0.15], g.P2));

    if (L >= 2) {
      // fountain with benches on both sides (seated characters face the fountain)
      parts.push(fountain(g, stone, stoneDk, water, waterLt, [-0.45, Y0, 0.15]), bench(g, 1.2, woodLt, dark, [-2.1, Y0, 0.15], 90), bench(g, 1.2, woodLt, dark, [1.25, Y0, 0.0], 90));
      pts.push(pt("sit_1", "sit", [-2.1, Y0 + 0.35, 0.15], 90), pt("sit_2", "sit", [1.25, Y0 + 0.35, 0.0], 270));
    }

    if (L >= 3) {
      // stage: raised platform, step, curtained backdrop; pennant poles on both sides
      const sx = -0.6, sz = -2.25, sw = 2.8, sd = 1.3, sh = 0.45;
      parts.push(
        box(g, [sw, sh, sd], wood, [sx, Y0, sz], g.P2),
        box(g, [0.8, 0.22, 0.32], woodLt, [sx, Y0, sz + sd / 2 + 0.15], g.P1),
        box(g, [2.6, 1.9, 0.18], coral, [sx, Y0 + sh, -2.78], g.P2),
        box(g, [2.7, 0.16, 0.26], coralDk, [sx, Y0 + sh + 1.86, -2.78], g.P1),
        box(g, [0.42, 0.42, 0.06], waterLt, [sx, Y0 + sh + 1.0, -2.67], g.P1, [0, 0, 45]),
        pennant(g, 3.2, iron, water, [-2.55, Y0, -2.4]),
        pennant(g, 3.0, iron, coralLt, [1.05, Y0, -2.65]),
      );
      pts.push(pt("work_1", "work", [sx, Y0 + sh, -2.05], 0));
    }

    if (S === 1) {
      // festival ground: two tents, string lights spanning the entrance
      parts.push(
        tent(g, 1.2, 1.2, 1.35, 1.5, slab, coral, dark, [-2.25, Y0, 1.5], 1),
        tent(g, 1.1, 1.1, 1.25, 1.35, slab, water, dark, [2.3, Y0, -0.7], -1),
        stringLights(g, [-2.25, Y0 + 2.75, 1.5], [1.75, Y0 + 2.1, 1.47], 0.35, dark, g.emit("warm"), 6),
      );
      pts.push(pt("work_2", "work", [-1.3, Y0, 1.65], 270));
    } else if (S === 2) {
      // art square: statue on a plinth on the left, gallery wall carrying two framed pictures on the right
      parts.push(
        sculpture(g, stone, water, coral, [-2.3, Y0, 1.4], 1.0),
        box(g, [0.95, 2.65, 0.2], woodLt, [2.4, Y0, -0.9], g.P2),
        box(g, [0.68, 0.85, 0.06], water, [2.4, Y0 + 1.55, -0.78], g.P1),
        box(g, [0.68, 0.62, 0.06], coral, [2.4, Y0 + 0.65, -0.78], g.P1),
        box(g, [1.02, 0.14, 0.4], dark, [2.4, Y0 + 2.6, -0.9], g.P1),
      );
      pts.push(pt("look_3", "look", [-1.45, Y0, 1.4], 270));
    }

    if (L >= 5) {
      // stage roof, monument plinth and statue at back right, clock post at front left
      const mx = 2.0, mz = -2.05;
      parts.push(
        box(g, [0.14, 2.1, 0.14], dark, [-1.92, Y0 + 0.45, -1.68], g.P1),
        box(g, [0.14, 2.1, 0.14], dark, [0.72, Y0 + 0.45, -1.68], g.P1),
        barrelRoof(g, 2.9, 1.35, teal, [-0.6, Y0 + 2.5, -2.25], "x"),
        box(g, [1.1, 0.4, 1.1], stone, [mx, Y0, mz], g.P1),
        box(g, [0.8, 0.45, 0.8], stoneDk, [mx, Y0 + 0.4, mz], g.P1),
        box(g, [0.55, 2.5, 0.55], stone, [mx, Y0 + 0.85, mz], g.P2),
        g.stand(g.paint(g.capsule(0.22, 0.9), stoneDk), [mx, Y0 + 3.35, mz]),
        ball(g, 0.18, stoneDk, [mx, Y0 + 4.42, mz]),
        rod(g, [mx + 0.18, Y0 + 3.95, mz], [mx + 0.42, Y0 + 4.55, mz + 0.1], 0.06, stoneDk),
        streetClock(g, iron, coral, slab, dark, [-1.35, Y0, 2.35]),
      );
      pts.push(pt("resident_2", "resident", [0.5, Y0, 1.6], 0));
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], slab), ...ground), parts, pts);
  },
});
