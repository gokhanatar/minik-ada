import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  box,
  crate,
  chimney,
  cyl,
  finish,
  gableRoof,
  lv,
  pathStones,
  pt,
  rod,
  shedRoof,
  stool,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.home.workshop_01";

/** Giant mallet: handle + round head (the workshop's signature). Base at pos.y, lies horizontally. */
function mallet(g: BuildCtx, handle: C, head: C, pos: Vec3, s = 1, yaw = 0): Mesh {
  const m = g.merge(
    g.at(g.paint(g.capsule(0.035 * s, 0.5 * s), handle), [0.12 * s, 0.07 * s, 0], [0, 0, 90]),
    g.at(g.paint(g.cylinder(0.075 * s, 0.075 * s, 0.24 * s, g.P1), head), [-0.17 * s, 0.075 * s, 0], [90, 0, 0]),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Workbench (0.65 m) with a board and tools on top. */
function workbench(g: BuildCtx, len: number, top: C, leg: C, tool: C, metal: C, pos: Vec3, yaw = 0): Mesh {
  const lx = len / 2 - 0.12;
  const m = g.merge(
    g.stand(g.paint(g.roundedBox([len, 0.1, 0.62], g.P1), top), [0, 0.55, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.55, 0.5], g.P1), leg), [-lx, 0, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.55, 0.5], g.P1), leg), [lx, 0, 0]),
    g.stand(g.paint(g.roundedBox([len - 0.3, 0.08, 0.08], g.P1), leg), [0, 0.18, -0.2]),
    mallet(g, leg, metal, [-len * 0.18, 0.65, 0.08], 1, 20),
    g.lod(1) && g.stand(g.paint(g.roundedBox([0.5, 0.06, 0.18], g.P1), tool), [len * 0.2, 0.65, -0.05], [0, -12, 0]),
    g.lod(0) && g.stand(g.paint(g.roundedBox([0.34, 0.05, 0.16], 0.025 + 0.015), metal), [len * 0.25, 0.71, 0.12], [0, 25, 0]),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Log pile (pyramid), cut ends facing front. */
function logPile(g: BuildCtx, bark: C, pos: Vec3, len = 0.9, rows = 3): Mesh {
  const r = 0.11;
  const parts: Mesh[] = [];
  for (let row = 0; row < rows; row++) {
    const n = rows - row;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * r * 2.05;
      parts.push(g.at(g.paint(g.cylinder(r, r, len, g.P1), bark), [pos[0] + x, pos[1] + r + row * r * 1.75, pos[2]], [90, 0, 0]));
    }
  }
  return g.merge(...parts);
}

// Workshop (docs/11 §3.7, example from plan §3.4): L1 open bench with an
// awning -> L2 tool wall, half roof -> L3 roofed workshop with a door and
// chimney -> L4 A carpenter (log pile, circular saw) / B blacksmith (anvil,
// bellows, stone chimney) -> L5 two-story master workshop, crane arm, sign.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "home", "workshop"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const roof = g.color("sky", 2);
    const roofDk = g.color("sky", 3);
    const tarp = g.color("sky", 1);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const plank = g.color("clay", 1);
    const dark = g.color("clay", 4);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const metal = g.color("pebble", 4);
    const gravel = g.color("pebble", 1);
    const gold = g.color("honey", 2);
    const goldDk = g.color("honey", 3);
    const pane = L >= 5 ? g.emit("warm") : dark;
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part;

    if (L === 1) {
      // open bench, sloped awning on four posts, plank and log stool beside it
      parts.push(
        workbench(g, 1.6, woodLt, wood, plank, metal, [0.1, Y0, -0.35]),
        ...[[-0.9, -1.0], [1.1, -1.0], [-0.9, 0.45], [1.1, 0.45]].map(([x, z], i) => box(g, [0.1, i < 2 ? 2.25 : 1.95, 0.1], wood, [x!, Y0, z!], g.P1)),
        box(g, [2.3, 0.08, 1.75], tarp, [0.1, Y0 + 2.05, -0.27], g.P1, [-10, 0, 0]),
        box(g, [2.32, 0.18, 0.06], roof, [0.1, Y0 + 1.86, 0.62], g.P1),
        box(g, [0.9, 0.08, 0.24], plank, [-1.45, Y0, -0.9], g.P1, [0, 10, 0]),
        box(g, [0.9, 0.08, 0.24], woodLt, [-1.45, Y0 + 0.08, -0.88], g.P1, [0, 4, 0]),
        cyl(g, 0.17, 0.19, 0.38, wood, [1.55, Y0, 0.6], undefined, g.P1),
        crate(g, 0.34, woodLt, gold, [-1.6, Y0, 0.9], 12),
      );
      pts.push(pt("work_1", "work", [0.1, Y0, 0.4], 180));
      path = pathStones(g, plank, DX, 1.2, 0.85, 2);
    } else if (L === 2) {
      // tool wall at the back (hanging saw, hammer, wrench), half roof sloping forward, two benches
      const wz = -1.05;
      parts.push(
        box(g, [2.8, 2.25, 0.22], woodLt, [-0.05, Y0, wz], g.P2),
        ...[-1.15, -0.4, 0.35, 1.1].map((x) => box(g, [0.06, 2.0, 0.05], wood, [x, Y0 + 0.1, wz + 0.12], g.P1 / 2 + 0.02)),
        g.at(g.paint(g.roundedBox([0.62, 0.22, 0.05], 0.025 + 0.015), metal), [-0.85, Y0 + 1.5, wz + 0.16], [0, 0, -8]),
        mallet(g, wood, metal, [0.0, Y0 + 1.45, wz + 0.2], 1.1, 0),
        g.at(g.paint(g.roundedBox([0.08, 0.5, 0.05], 0.025 + 0.015), metal), [0.75, Y0 + 1.55, wz + 0.16], [0, 0, 18]),
        fine && g.at(g.paint(g.torus(0.09, 0.03), metal), [0.75, Y0 + 1.86, wz + 0.16], [90, 0, 0]),
        box(g, [0.12, 2.05, 0.12], wood, [-1.3, Y0, -0.05], g.P1),
        box(g, [0.12, 2.05, 0.12], wood, [1.2, Y0, -0.05], g.P1),
        shedRoof(g, 3.0, 1.3, 0.35, roof, [-0.05, Y0 + 2.05, -0.52]),
        workbench(g, 1.5, woodLt, wood, plank, metal, [-0.35, Y0, -0.45]),
        workbench(g, 1.0, woodLt, wood, plank, metal, [1.35, Y0, 0.2], 90),
        stool(g, wood, [-1.55, Y0, 0.85]),
      );
      pts.push(pt("work_1", "work", [-0.35, Y0, 0.25], 180), pt("work_2", "work", [0.75, Y0, 0.2], 90));
      path = pathStones(g, plank, DX, 1.2, 0.9, 2);
    } else {
      // L3+: roofed workshop with a door and the gable facing front (two stories at L5), chimney;
      // the right strip is left for the L4 wing
      const cx = -0.55, cz = -0.6, w = 2.5, d = 1.5;
      const h = L >= 5 ? 3.9 : 2.3;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], woodLt, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.4, d + 0.06], stone, [cx, Y0, cz], g.P2),
        gableRoof(g, d + 0.24, w + 0.3, 1.05, roof, [cx, Y0 + h - 0.06, cz], "z"),
        chimney(g, 0.36, 1.2, stone, stoneDk, [cx + 0.75, Y0 + h + 0.2, cz - 0.3]),
        // double door and cross braces
        box(g, [0.46, 1.6, 0.1], wood, [DX - 0.24, Y0, fz], g.P1),
        box(g, [0.46, 1.6, 0.1], wood, [DX + 0.24, Y0, fz], g.P1),
        fine && rod(g, [DX - 0.42, Y0 + 0.2, fz + 0.06], [DX - 0.06, Y0 + 1.45, fz + 0.06], 0.03, goldDk),
        fine && rod(g, [DX + 0.06, Y0 + 1.45, fz + 0.06], [DX + 0.42, Y0 + 0.2, fz + 0.06], 0.03, goldDk),
        box(g, [1.12, 0.14, 0.18], wood, [DX, Y0 + 1.62, fz + 0.04], g.P1),
        windowPane(g, 0.5, 0.55, pane, [-1.4, Y0 + 0.85, fz], 0, wood),
        windowPane(g, 0.45, 0.55, pane, [cx + w / 2, Y0 + 0.9, cz], 90),
      );
      if (L >= 5) {
        // second story: band, two windows, mallet sign above the door; crane arm at back left
        parts.push(
          box(g, [w + 0.06, 0.1, d + 0.06], wood, [cx, Y0 + 2.3, cz], g.P1),
          windowPane(g, 0.5, 0.55, pane, [-1.25, Y0 + 2.8, fz]),
          windowPane(g, 0.5, 0.55, pane, [0.15, Y0 + 2.8, fz]),
          windowPane(g, 0.45, 0.55, pane, [cx + w / 2, Y0 + 2.8, cz], 90),
          box(g, [1.0, 0.42, 0.1], gold, [DX, Y0 + 1.86, fz + 0.06], g.P1),
          mallet(g, wood, metal, [DX + 0.02, Y0 + 1.95, fz + 0.16], 1.1, 0),
          // crane: post, arm, rope, hanging crate
          box(g, [0.16, 5.3, 0.16], wood, [-1.86, Y0, -1.2], g.P1),
          box(g, [0.14, 0.14, 2.3], wood, [-1.86, Y0 + 5.0, -0.2], g.P1),
          rod(g, [-1.86, Y0 + 4.2, -1.12], [-1.86, Y0 + 5.0, -0.3], 0.03, wood),
          rod(g, [-1.86, Y0 + 5.0, 0.85], [-1.86, Y0 + 2.75, 0.85], 0.02, goldDk),
          box(g, [0.24, 0.4, 0.4], wood, [-1.76, Y0 + 2.32, 0.85], g.P1),
        );
        pts.push(pt("look_1", "look", [-1.25, Y0, 1.25], 180));
      }
      if (S === 1) {
        // carpenter: log shed closed at the back, giant circular-saw
        // sign on its roof, saw on a stand, log pile in front
        parts.push(
          box(g, [0.1, 2.15, 0.1], wood, [0.85, Y0, -1.35], g.P1),
          box(g, [0.1, 2.15, 0.1], wood, [1.88, Y0, -1.35], g.P1),
          box(g, [0.1, 1.85, 0.1], wood, [0.85, Y0, -0.3], g.P1),
          box(g, [0.1, 1.85, 0.1], wood, [1.88, Y0, -0.3], g.P1),
          shedRoof(g, 1.2, 1.3, 0.3, roofDk, [1.37, Y0 + 1.85, -0.82]),
          box(g, [1.08, 1.9, 0.08], plank, [1.37, Y0, -1.38], g.P1),
          box(g, [0.08, 1.8, 1.0], plank, [1.9, Y0, -0.83], g.P1),
          logPile(g, wood, [1.37, Y0, -0.95], 0.75, 4),
          g.at(g.paint(g.cylinder(0.42, 0.42, 0.06, g.P1 / 2 + 0.02), stone), [1.37, Y0 + 2.62, -0.6], [90, 0, 0]),
          g.at(g.paint(g.cylinder(0.12, 0.12, 0.08, g.P1 / 2 + 0.02), goldDk), [1.37, Y0 + 2.62, -0.56], [90, 0, 0]),
          box(g, [0.1, 0.5, 0.1], wood, [1.37, Y0 + 2.12, -0.62], g.P1),
          box(g, [0.95, 0.1, 0.36], woodLt, [1.4, Y0 + 0.5, -0.12], g.P1),
          box(g, [0.1, 0.5, 0.34], wood, [1.0, Y0, -0.12], g.P1),
          box(g, [0.1, 0.5, 0.34], wood, [1.8, Y0, -0.12], g.P1),
          g.at(g.paint(g.cylinder(0.24, 0.24, 0.04, g.P1 / 2 + 0.02), metal), [1.4, Y0 + 0.7, -0.12], [90, 0, 0]),
          logPile(g, wood, [1.4, Y0, 0.85], 0.7, 2),
        );
        pts.push(pt("work_3", "work", [1.4, Y0, 0.28], 180));
      } else if (S === 2) {
        // blacksmith: stone forge, tall stone chimney, glowing mouth, anvil and bellows
        parts.push(
          box(g, [1.15, 1.0, 1.0], stone, [1.38, Y0, -0.85], g.P2),
          box(g, [0.5, 0.32, 0.1], g.emit("warm"), [1.38, Y0 + 0.45, -0.34], g.P1),
          box(g, [0.82, 1.4, 0.7], stoneDk, [1.42, Y0 + 0.98, -0.95], g.P2),
          box(g, [0.6, 1.6, 0.52], stone, [1.45, Y0 + 2.34, -1.0], g.P2),
          box(g, [0.72, 0.14, 0.64], stoneDk, [1.45, Y0 + 3.92, -1.0], g.P1),
          L >= 5 && box(g, [0.5, 0.9, 0.44], stone, [1.45, Y0 + 4.04, -1.0], g.P2),
          cyl(g, 0.2, 0.24, 0.45, wood, [1.35, Y0, 0.75], undefined, g.P1),
          box(g, [0.44, 0.16, 0.2], metal, [1.35, Y0 + 0.45, 0.75], g.P1),
          box(g, [0.24, 0.12, 0.14], metal, [1.35, Y0 + 0.6, 0.75], g.P1),
          g.at(g.paint(g.scale(g.sphere(0.2), [1, 0.45, 1.3]), woodLt), [0.92, Y0 + 0.4, -0.32]),
        );
        pts.push(pt("work_3", "work", [1.35, Y0, 1.25], 180));
      } else {
        // L3: outdoor bench and log pile
        parts.push(workbench(g, 1.05, woodLt, wood, plank, metal, [1.4, Y0, -0.6], 270), logPile(g, wood, [1.45, Y0, 0.75], 0.8, 2));
      }
      pts.push(
        pt("work_1", "work", S === 0 ? [0.85, Y0, -0.6] : [-1.4, Y0, fz + 0.55], S === 0 ? 90 : 180),
        pt("work_2", "work", [DX + 0.05, Y0, fz + 0.6], 180),
        pt("resident_1", "resident", [0.45, Y0, fz + 0.75], 200),
      );
      path = pathStones(g, plank, DX, 1.25, fz + 0.4, 2);
      parts.push(crate(g, 0.32, woodLt, gold, [-1.7, Y0, 1.05], -10));
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], gravel), path), parts, pts);
  },
});
