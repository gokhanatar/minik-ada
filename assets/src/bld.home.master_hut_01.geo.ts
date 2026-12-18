import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  box,
  cyl,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  shedRoof,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.home.master_hut_01";

/** Drafting table: two legs, top tilted forward, blueprint sheet, roll. Front (+z) faces the user; base at pos.y. */
function draftTable(g: BuildCtx, wood: C, top: C, sheet: C, roll: C, pos: Vec3, yaw = 0): Mesh {
  const m = g.merge(
    box(g, [0.08, 0.72, 0.5], wood, [-0.38, 0, 0], g.P1),
    box(g, [0.08, 0.72, 0.5], wood, [0.38, 0, 0], g.P1),
    g.lod(1) && box(g, [0.8, 0.06, 0.06], wood, [0, 0.25, 0], g.P1 / 2 + 0.02),
    box(g, [0.92, 0.06, 0.62], top, [0, 0.72, 0], g.P1, [10, 0, 0]),
    box(g, [0.66, 0.03, 0.42], sheet, [0, 0.77, 0.02], g.P1 / 2 + 0.02, [10, 0, 0]),
    g.at(g.paint(g.capsule(0.045, 0.62), roll), [0.05, 0.86, -0.27], [0, 0, 90]),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Wheelbarrow: tray, front wheel, two handles, two legs; wheel toward +z. Base at pos.y. */
function wheelbarrow(g: BuildCtx, tray: C, wheel: C, handle: C, pos: Vec3, yaw = 0): Mesh {
  const m = g.merge(
    box(g, [0.42, 0.24, 0.55], tray, [0, 0.2, 0], g.P1),
    cyl(g, 0.14, 0.14, 0.07, wheel, [0, 0, 0.36], [0, 0, 90], g.P1 / 2 + 0.02),
    rod(g, [-0.16, 0.3, -0.25], [-0.2, 0.42, -0.55], 0.03, handle),
    rod(g, [0.16, 0.3, -0.25], [0.2, 0.42, -0.55], 0.03, handle),
    box(g, [0.05, 0.22, 0.05], handle, [-0.15, 0, -0.18], g.P1 / 2 + 0.02),
    box(g, [0.05, 0.22, 0.05], handle, [0.15, 0, -0.18], g.P1 / 2 + 0.02),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Scaffold: two uprights, two levels of planks, cross brace; planks extend toward the wall (-z). */
function scaffold(g: BuildCtx, x0: number, x1: number, z: number, h: number, pole: C, plank: C): Mesh {
  const xm = (x0 + x1) / 2, w = x1 - x0 + 0.16;
  return g.merge(
    rod(g, [x0, Y0, z], [x0, Y0 + h, z], 0.045, pole),
    rod(g, [x1, Y0, z], [x1, Y0 + h, z], 0.045, pole),
    box(g, [w, 0.07, 0.34], plank, [xm, Y0 + 0.95, z - 0.12], g.P1),
    box(g, [w, 0.07, 0.34], plank, [xm, Y0 + 1.8, z - 0.12], g.P1),
    g.lod(1) && rod(g, [x0, Y0 + 0.2, z + 0.03], [x1, Y0 + 0.95, z + 0.03], 0.03, pole),
  );
}

/** Stone arch: two piers and a semicircular opening; faces the yaw direction. pos: bottom center. */
function stoneArch(g: BuildCtx, w: number, h: number, open: number, c: C, pos: Vec3, yaw: number): Mesh {
  const hw = w / 2, ar = open / 2, spring = h - ar - 0.2;
  const outline: PNode[] = [
    { p: [-hw, 0], r: 0.05 },
    { p: [-ar, 0], r: 0.04 },
    ...g.arc([0, spring], ar, 180, 0),
    { p: [ar, 0], r: 0.04 },
    { p: [hw, 0], r: 0.05 },
    { p: [hw, h], r: 0.06 },
    { p: [-hw, h], r: 0.06 },
  ];
  return g.stand(g.paint(g.extrude(outline, 0.26, { bevel: g.P1 }), c), pos, [0, yaw, 0]);
}

/** Summit flag: pole, rectangular flag, ball. Base at pos.y. */
function topFlag(g: BuildCtx, h: number, pole: C, cloth: C, knob: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(rod(g, [x, y, z], [x, y + h, z], 0.035, pole), box(g, [0.5, 0.32, 0.05], cloth, [x + 0.27, y + h - 0.38, z], g.P1 / 2 + 0.02, [0, 0, -4]), ball(g, 0.06, knob, [x, y + h + 0.05, z]));
}

// Master's Hut (docs/11 §3.7): L1 drafting table under a tent canopy -> L2 tool
// shed with tools hanging on its wall -> L3 two-room hut with scaffolding -> L4
// A stone-carving yard (blocks, column, arch) / B timber-framed upper story,
// pergola, lumber stack -> L5 masters' guild with flags and a small tower.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "home", "master_hut"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const cream = g.color("honey", 1);
    const yellow = g.color("honey", 2);
    const gold = g.color("honey", 3);
    const sand = g.color("clay", 1);
    const woodLt = g.color("clay", 2);
    const wood = g.color("clay", 3);
    const dark = g.color("clay", 4);
    const gravel = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const iron = g.color("pebble", 4);
    const paper = g.color("sky", 1);
    const blue = g.color("sky", 2);
    const blueDk = g.color("sky", 3);
    const fine = g.lod(1);
    const DX = 0;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part;

    if (L === 1) {
      // tent canopy on four posts with a drafting table and stool beneath; wheelbarrow, plank and stone in front
      const cx = -0.15, cz = -0.35;
      parts.push(
        ...[-0.75, 0.75].flatMap((dx) => [-0.6, 0.6].map((dz) => rod(g, [cx + dx, Y0, cz + dz], [cx + dx, Y0 + 1.75, cz + dz], 0.045, wood))),
        gableRoof(g, 1.75, 1.45, 0.5, yellow, [cx, Y0 + 1.72, cz], "x", 0.08),
        g.at(g.paint(g.capsule(0.07, 1.6), gold), [cx, Y0 + 1.74, cz + 0.72], [0, 0, 90]),
        draftTable(g, wood, woodLt, paper, blue, [cx, Y0, cz - 0.1]),
        cyl(g, 0.15, 0.13, 0.42, blueDk, [cx + 0.62, Y0, cz + 0.05], undefined, g.P1),
        wheelbarrow(g, yellow, dark, wood, [0.85, Y0, 0.75], -30),
        box(g, [0.95, 0.08, 0.2], woodLt, [-0.85, Y0, 0.85], g.P1, [0, 12, 0]),
        box(g, [0.95, 0.08, 0.2], wood, [-0.82, Y0 + 0.08, 0.9], g.P1, [0, 4, 0]),
        ball(g, 0.16, stone, [-1.05, Y0 + 0.1, 1.2], [1, 0.7, 1]),
        fine && ball(g, 0.12, stoneDk, [-0.8, Y0 + 0.08, 1.25], [1, 0.7, 1]),
      );
      pts.push(pt("resident_1", "resident", [cx, Y0, cz + 0.45], 180));
      path = pathStones(g, gravel, DX, 1.25, 0.75, 2);
    } else if (L === 2) {
      // tool shed: single-pitch roof, door, tools hanging on the front wall; drafting table on the right
      const cx = -0.55, cz = -0.75, w = 1.4, d = 1.1, h = 1.75;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], sand, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.24, d + 0.06], stone, [cx, Y0, cz], g.P1),
        shedRoof(g, w + 0.2, d + 0.25, 0.3, blueDk, [cx, Y0 + h - 0.05, cz]),
        box(g, [0.5, 1.25, 0.1], dark, [-0.92, Y0, fz], g.P1),
        // tool board: hammer, saw, wrench
        box(g, [0.62, 0.72, 0.06], wood, [-0.27, Y0 + 0.75, fz + 0.02], g.P1),
        rod(g, [-0.45, Y0 + 0.9, fz + 0.08], [-0.45, Y0 + 1.3, fz + 0.08], 0.025, dark),
        box(g, [0.18, 0.08, 0.08], iron, [-0.45, Y0 + 1.32, fz + 0.09], g.P1 / 2 + 0.02),
        box(g, [0.14, 0.44, 0.04], stone, [-0.25, Y0 + 0.87, fz + 0.08], g.P1 / 2 + 0.02),
        box(g, [0.06, 0.38, 0.05], gold, [-0.08, Y0 + 0.9, fz + 0.08], g.P1 / 2 + 0.02),
        draftTable(g, wood, woodLt, paper, blue, [0.85, Y0, -0.5]),
        wheelbarrow(g, yellow, dark, wood, [-0.95, Y0, 1.0], 20),
        // ladder leaning against the hut
        rod(g, [0.22, Y0, -0.95], [0.22, Y0 + 1.65, -1.2], 0.03, woodLt),
        rod(g, [0.22, Y0, -0.45], [0.22, Y0 + 1.65, -0.7], 0.03, woodLt),
        fine && box(g, [0.06, 0.05, 0.5], woodLt, [0.22, Y0 + 0.6, -0.79], g.P1 / 2 + 0.02),
        fine && box(g, [0.06, 0.05, 0.5], woodLt, [0.22, Y0 + 1.1, -0.87], g.P1 / 2 + 0.02),
      );
      pts.push(pt("resident_1", "resident", [-0.6, Y0, 0.35], 180), pt("work_1", "work", [0.85, Y0, 0.1], 180));
      path = pathStones(g, gravel, DX, 1.25, 0.55, 2);
    } else {
      // L3+: two-room hut: main room with a gable roof, lower side room on the right; at L5 the main room rises into the guild hall
      const A = S === 1, B = S === 2;
      const MX = -0.45, MW = 1.6, MZ = -0.6, MD = 1.4;
      const wallH = L >= 5 ? 2.6 : 1.95;
      const mf = MZ + MD / 2;
      const SX = 0.75, SW = 0.7, SZ = -0.75, SD = 1.1;
      const sf = SZ + SD / 2;
      const pane = L >= 5 ? g.emit("warm") : blue;
      parts.push(
        box(g, [MW, wallH, MD], sand, [MX, Y0, MZ], g.P3),
        box(g, [MW + 0.06, 0.26, MD + 0.06], stone, [MX, Y0, MZ], g.P1),
        gableRoof(g, MD + 0.2, MW + 0.2, 0.75, gold, [MX, Y0 + wallH - 0.06, MZ], "z"),
        arched(g, 0.55, 1.2, wood, [DX, Y0, mf]),
        windowPane(g, 0.42, 0.5, pane, [-0.8, Y0 + 0.95, mf], 0, yellow),
      );
      path = pathStones(g, gravel, DX, 1.25, mf + 0.4, 2);
      pts.push(pt("resident_1", "resident", [-0.95, Y0, 0.7], 180), pt("resident_2", "resident", [0.0, Y0, 0.6], 0));

      if (!A && !B) {
        // side room: single-pitch roof; drafting table in front, scaffold on the left, wheelbarrow in front
        parts.push(
          box(g, [SW, 1.5, SD], woodLt, [SX, Y0, SZ], g.P2),
          shedRoof(g, SW + 0.16, SD + 0.2, 0.25, blueDk, [SX, Y0 + 1.45, SZ]),
          windowPane(g, 0.3, 0.36, pane, [SX, Y0 + 0.8, sf]),
          scaffold(g, -1.3, -0.6, mf + 0.3, 2.3, wood, yellow),
          draftTable(g, wood, woodLt, paper, blue, [0.95, Y0, 0.6]),
          wheelbarrow(g, yellow, dark, wood, [-0.85, Y0, 1.2], 90),
        );
        pts.push(pt("work_1", "work", [0.95, Y0, 1.15], 180));
      }
      if (A) {
        // stone carving: the side room becomes a stone workshop tower (crenellated); column, arch and blocks in front
        const th = L >= 5 ? 3.45 : 3.3;
        parts.push(
          box(g, [SW, th, SD], stone, [SX, Y0, SZ], g.P2),
          box(g, [SW + 0.1, 0.14, SD + 0.1], stoneDk, [SX, Y0 + th - 0.06, SZ], g.P1),
          box(g, [0.24, 0.22, 0.24], stoneDk, [SX - 0.2, Y0 + th + 0.06, SZ + 0.38], g.P1),
          box(g, [0.24, 0.22, 0.24], stoneDk, [SX + 0.2, Y0 + th + 0.06, SZ - 0.38], g.P1),
          arched(g, 0.4, 0.9, dark, [SX, Y0, sf]),
          windowPane(g, 0.28, 0.34, pane, [SX, Y0 + 1.6, sf]),
          // column: base, shaft, capital
          box(g, [0.38, 0.16, 0.38], stoneDk, [1.22, Y0, 0.25], g.P1),
          cyl(g, 0.15, 0.17, 2.45, gravel, [1.22, Y0 + 0.14, 0.25], undefined, g.P1),
          box(g, [0.42, 0.16, 0.42], stoneDk, [1.22, Y0 + 2.57, 0.25], g.P1),
          // the arch faces sideways (+x): the yard's gateway
          stoneArch(g, 0.9, 1.45, 0.5, stone, [0.7, Y0, 0.95], 90),
          // blocks and carving bench
          box(g, [0.5, 0.34, 0.4], gravel, [1.15, Y0, 1.15], g.P1, [0, 8, 0]),
          box(g, [0.34, 0.28, 0.32], stone, [1.17, Y0 + 0.34, 1.12], g.P1, [0, -6, 0]),
          box(g, [0.5, 0.45, 0.4], wood, [-0.75, Y0, 1.25], g.P1),
          box(g, [0.3, 0.3, 0.28], cream, [-0.75, Y0 + 0.45, 1.25], g.P1),
          scaffold(g, -1.3, -0.6, mf + 0.3, 2.3, wood, yellow),
        );
        pts.push(pt("work_1", "work", [-0.75, Y0, 0.85], 0), pt("work_2", "work", [1.2, Y0, 0.72], 180));
      }
      if (B) {
        // woodworking master: side room becomes a two-story timber frame (dark beams); pergola, lumber stack and sawhorse in front
        const th = L >= 5 ? 2.75 : 2.6;
        const ux = 0.87, uw = 1.08, uf = sf + 0.05;
        parts.push(
          box(g, [SW, 1.3, SD], woodLt, [SX, Y0, SZ], g.P2),
          // jettied upper story: overhangs to the side and front, dark timber-frame beams
          box(g, [uw, th - 1.3, SD + 0.1], cream, [ux, Y0 + 1.3, SZ], g.P2),
          box(g, [0.08, th - 1.4, 0.06], dark, [ux - 0.44, Y0 + 1.35, uf + 0.02], g.P1 / 2 + 0.02),
          box(g, [0.08, th - 1.4, 0.06], dark, [ux + 0.44, Y0 + 1.35, uf + 0.02], g.P1 / 2 + 0.02),
          box(g, [uw, 0.1, 0.06], dark, [ux, Y0 + 1.3, uf + 0.02], g.P1 / 2 + 0.02),
          rod(g, [ux - 0.38, Y0 + 1.42, uf + 0.04], [ux + 0.38, Y0 + th - 0.15, uf + 0.04], 0.03, dark),
          gableRoof(g, SD + 0.24, uw + 0.1, 0.6, blueDk, [ux, Y0 + th - 0.05, SZ], "z"),
          windowPane(g, 0.28, 0.36, pane, [SX, Y0 + 0.7, sf]),
          // pergola: two posts, two beams, three slats
          box(g, [0.1, 2.05, 0.1], wood, [0.45, Y0, 1.2], g.P1),
          box(g, [0.1, 2.05, 0.1], wood, [1.35, Y0, 1.2], g.P1),
          box(g, [0.1, 0.1, 1.55], woodLt, [0.45, Y0 + 2.0, 0.5], g.P1),
          box(g, [0.1, 0.1, 1.55], woodLt, [1.35, Y0 + 2.0, 0.5], g.P1),
          ...[0.2, 0.65, 1.1].map((z) => box(g, [1.12, 0.08, 0.12], wood, [0.9, Y0 + 2.1, z], g.P1)),
          // lumber stack: three layers of boards, logs beside it
          box(g, [0.5, 0.16, 0.9], woodLt, [1.15, Y0, 0.25], g.P1),
          box(g, [0.5, 0.16, 0.9], wood, [1.15, Y0 + 0.16, 0.27], g.P1),
          box(g, [0.46, 0.16, 0.86], woodLt, [1.15, Y0 + 0.32, 0.23], g.P1),
          cyl(g, 0.12, 0.12, 0.8, wood, [-0.95, Y0, 1.25], [0, 0, 90], g.P1),
          cyl(g, 0.12, 0.12, 0.7, woodLt, [-0.95, Y0 + 0.2, 1.25], [0, 0, 90], g.P1),
          // sawhorse and board
          box(g, [0.08, 0.5, 0.4], wood, [0.55, Y0, 0.9], g.P1),
          box(g, [0.08, 0.5, 0.4], wood, [1.05, Y0, 0.9], g.P1),
          box(g, [0.8, 0.07, 0.24], cream, [0.8, Y0 + 0.5, 0.9], g.P1),
          scaffold(g, -1.3, -0.6, mf + 0.3, 2.3, wood, yellow),
        );
        pts.push(pt("work_1", "work", [-0.35, Y0, 1.25], 270), pt("work_2", "work", [0.8, Y0, 1.35], 180));
      }
      if (L >= 5) {
        // guild: small flagged tower at back left; A stone, B wood
        const tx = -0.95, tz = -1.0, tw = 0.62, tTop = Y0 + 4.6;
        parts.push(
          box(g, [tw, tTop - Y0, tw], A ? stone : woodLt, [tx, Y0, tz], g.P2),
          box(g, [tw + 0.1, 0.12, tw + 0.1], A ? stoneDk : dark, [tx, tTop - 0.85, tz], g.P1),
          windowPane(g, 0.24, 0.36, pane, [tx, tTop - 0.65, tz + tw / 2]),
          hipRoof(g, tw + 0.22, tw + 0.22, 0.7, A ? gold : blueDk, [tx, tTop - 0.04, tz]),
          topFlag(g, 0.9, iron, A ? blue : yellow, gold, [tx, tTop + 0.6, tz]),
          // guild banner on the main room's facade
          box(g, [0.36, 0.6, 0.05], blue, [-0.8, Y0 + 1.75, mf + 0.04], g.P1),
          box(g, [0.5, 0.08, 0.08], gold, [-0.8, Y0 + 2.36, mf + 0.06], g.P1 / 2 + 0.02),
        );
        pts.push(pt("resident_3", "resident", [0.3, Y0, 1.3], 0));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], gravel), path), parts, pts);
  },
});
