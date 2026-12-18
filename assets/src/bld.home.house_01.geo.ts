import { defineRecipe } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  bench,
  box,
  bush,
  chimney,
  cyl,
  finish,
  gableRoof,
  hipRoof,
  lampPost,
  lv,
  pathStones,
  pine,
  pt,
  rod,
  roundTable,
  roundWindow,
  stool,
  windowPane,
  yardSlab,
  LOTS,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.home.house_01";

// House (docs/11 §3.7): L1 single-room hut with a flat roof -> L2 gable roof, chimney, porch -> L3
// two stories, balcony -> L4 A wide house with a veranda and a swing / B house with an attic tower
// -> L5 large three-story house: lit windows, garden fence, garden gate with a lantern.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "home", "house"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const roof = g.color("coral", 2);
    const roofDk = g.color("coral", 3);
    const brick = g.color("coral", 4);
    const wall = g.color("apricot", 1);
    const wall2 = g.color("apricot", 2);
    const trim = g.color("apricot", 3);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const stone = g.color("clay", 1);
    const lawn = g.color("grass", 1);
    const leaf = g.color("grass", 3);
    const leaf2 = g.color("grass", 2);
    const pane = L >= 5 ? g.emit("warm") : g.color("clay", 4);
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    // the door path is part of the yard (walkable, excluded from collision)
    let path: Part;

    if (L === 1) {
      // single-room hut: chubby body, thick flat roof cap, one window
      const cx = -0.25, cz = -0.45, w = 2.0, d = 1.7, h = 1.9;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], wall, [cx, Y0, cz], g.P3),
        box(g, [w + 0.3, 0.26, d + 0.3], roof, [cx, Y0 + h - 0.04, cz], g.P2),
        arched(g, 0.78, 1.5, wood, [DX, Y0, fz]),
        windowPane(g, 0.55, 0.55, pane, [0.32, Y0 + 0.75, fz], 0, trim),
        bench(g, 0.8, woodLt, wood, [1.25, Y0, 0.6]),
        fine && bush(g, 0.32, leaf, [-1.55, Y0, 0.65]),
        fine && bush(g, 0.26, leaf2, [1.5, Y0, -1.35]),
      );
      path = pathStones(g, stone, DX, 1.65, fz + 0.35, 3);
      pts.push(pt("sit_1", "sit", [1.25, Y0 + 0.35, 0.62]));
    } else if (L === 2) {
      // gable roof (gable end facing front), chimney, full-width porch and bench in front
      const cx = -0.2, cz = -0.55, w = 2.4, d = 1.9, h = 2.0;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], wall, [cx, Y0, cz], g.P3),
        gableRoof(g, d + 0.36, w + 0.36, 1.1, roof, [cx, Y0 + h - 0.06, cz], "z"),
        chimney(g, 0.32, 1.0, roofDk, brick, [cx + 0.7, Y0 + h + 0.2, cz - 0.4]),
        roundWindow(g, 0.17, pane, [cx, Y0 + h + 0.42, cz + d / 2 + 0.18], 0),
        box(g, [2.6, 0.12, 0.9], woodLt, [cx, Y0, fz + 0.43], g.P1),
        arched(g, 0.78, 1.5, wood, [DX, Y0 + 0.1, fz]),
        windowPane(g, 0.55, 0.6, pane, [0.5, Y0 + 0.82, fz], 0, trim),
        windowPane(g, 0.5, 0.55, pane, [cx + w / 2, Y0 + 0.85, cz], 90),
        box(g, [0.12, 1.56, 0.12], wood, [cx - 1.2, Y0 + 0.1, fz + 0.8], g.P1),
        box(g, [0.12, 1.56, 0.12], wood, [cx + 1.2, Y0 + 0.1, fz + 0.8], g.P1),
        box(g, [2.8, 0.16, 1.05], roofDk, [cx, Y0 + 1.66, fz + 0.45], g.P1, [-9, 0, 0]),
        bench(g, 0.8, woodLt, wood, [0.45, Y0 + 0.12, fz + 0.48]),
        fine && bush(g, 0.3, leaf, [-1.6, Y0, -1.3]),
        fine && bush(g, 0.34, leaf2, [1.5, Y0, 1.45]),
      );
      path = pathStones(g, stone, DX, 1.7, fz + 1.15, 2);
      pts.push(pt("sit_1", "sit", [0.25, Y0 + 0.47, fz + 0.5]), pt("sit_2", "sit", [0.65, Y0 + 0.47, fz + 0.5]));
    } else {
      // L3+: two-story body (third story at L5), floor bands; A wide body + veranda, B tower
      const wide = S === 1;
      const tower = S === 2;
      const cx = wide ? 0.15 : -0.1, w = wide ? 3.3 : 2.6, cz = -0.75, d = 2.1;
      const h = L >= 5 ? 4.85 : 3.5;
      const fz = cz + d / 2;
      const floor2 = Y0 + 1.95, floor3 = Y0 + 3.55;
      const right = cx + w / 2;
      parts.push(
        box(g, [w, h, d], tower ? wall2 : wall, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.1, d + 0.06], trim, [cx, Y0 + 1.85, cz], g.P1),
        L >= 5 && box(g, [w + 0.06, 0.1, d + 0.06], trim, [cx, Y0 + 3.45, cz], g.P1),
        gableRoof(g, d + 0.3, w + 0.36, 1.25, roof, [cx, Y0 + h - 0.06, cz], "z"),
        chimney(g, 0.34, 1.0, roofDk, brick, [cx - w / 2 + 0.55, Y0 + h + 0.3, cz - 0.45]),
        roundWindow(g, 0.2, pane, [cx, Y0 + h + 0.45, cz + d / 2 + 0.18], 0),
        arched(g, 0.78, 1.5, wood, [DX, Y0, fz]),
        arched(g, 0.7, 1.3, wood, [-0.35, floor2 + 0.12, fz]),
        windowPane(g, 0.6, 0.62, pane, [0.6, floor2 + 0.4, fz], 0),
        windowPane(g, 0.5, 0.6, pane, [right, Y0 + 0.8, cz + 0.2], 90),
        windowPane(g, 0.5, 0.6, pane, [right, floor2 + 0.4, cz + 0.2], 90),
        !tower && windowPane(g, 0.62, 0.62, pane, [0.6, Y0 + 0.75, fz], 0, trim),
        wide && windowPane(g, 0.5, 0.62, pane, [1.4, Y0 + 0.75, fz], 0, trim),
        wide && windowPane(g, 0.5, 0.62, pane, [1.4, floor2 + 0.4, fz], 0),
      );
      if (L >= 5) {
        // third story: three small windows, side window
        parts.push(
          ...[-0.4, 0.55, ...(wide ? [1.4] : [])].map((x) => windowPane(g, 0.46, 0.5, pane, [x, floor3 + 0.4, fz])),
          windowPane(g, 0.46, 0.5, pane, [right, floor3 + 0.4, cz + 0.2], 90),
        );
      }
      if (wide) {
        // full-width veranda: deck, four posts, flat roof = upper-story balcony; swing on the right
        const vz = fz + 0.45;
        parts.push(
          box(g, [3.4, 0.12, 0.92], woodLt, [cx, Y0, vz], g.P1),
          box(g, [3.5, 0.14, 1.0], woodLt, [cx, floor2 - 0.02, vz + 0.02], g.P1),
          ...[-1.45, -0.95, -0.05, 1.75].map((x) => box(g, [0.12, 1.72, 0.12], wood, [x, Y0 + 0.12, vz + 0.36], g.P1)),
          box(g, [3.4, 0.08, 0.07], wood, [cx, floor2 + 0.55, vz + 0.42], g.P1),
          ...[-1.45, -0.5, 0.65, 1.75].map((x) => box(g, [0.08, 0.45, 0.08], wood, [x, floor2 + 0.12, vz + 0.42], g.P1)),
          // swing: two ropes, seat, backrest
          rod(g, [0.65, floor2 - 0.02, vz + 0.05], [0.65, Y0 + 0.6, vz + 0.05], 0.025, trim),
          rod(g, [1.25, floor2 - 0.02, vz + 0.05], [1.25, Y0 + 0.6, vz + 0.05], 0.025, trim),
          box(g, [0.78, 0.08, 0.36], roofDk, [0.95, Y0 + 0.55, vz + 0.05], g.P1),
          box(g, [0.78, 0.3, 0.06], roofDk, [0.95, Y0 + 0.62, vz - 0.13], g.P1, [-10, 0, 0]),
          roundTable(g, 0.22, woodLt, wood, [-1.12, Y0 + 0.12, vz - 0.05]),
          stool(g, roofDk, [-1.4, Y0 + 0.12, vz + 0.18]),
          fine && cyl(g, 0.2, 0.22, 0.1, roofDk, [1.5, Y0 + 0.12, vz - 0.12], undefined, g.P1),
          fine && box(g, [0.7, 0.18, 0.2], wood, [0.6, floor2 + 0.12, vz + 0.36], g.P1),
          fine && ball(g, 0.09, roof, [0.43, floor2 + 0.36, vz + 0.36]),
          fine && ball(g, 0.09, wall2, [0.63, floor2 + 0.38, vz + 0.36]),
          fine && ball(g, 0.09, roof, [0.83, floor2 + 0.36, vz + 0.36]),
        );
        pts.push(
          pt("sit_1", "sit", [0.78, Y0 + 0.6, vz + 0.1]),
          pt("sit_2", "sit", [1.12, Y0 + 0.6, vz + 0.1]),
          pt("sit_3", "sit", [-1.4, Y0 + 0.47, vz + 0.18], 90),
          pt("look_1", "look", [-0.35, floor2 + 0.12, vz + 0.2]),
          pt("pet_1", "pet", [1.5, Y0 + 0.22, vz - 0.12]),
        );
      } else {
        // balcony: deck, railing and three posts; bench in the yard
        parts.push(
          box(g, [1.5, 0.12, 0.66], woodLt, [-0.35, floor2, fz + 0.3], g.P1),
          box(g, [1.5, 0.08, 0.07], wood, [-0.35, floor2 + 0.55, fz + 0.6], g.P1),
          ...[-1.05, -0.35, 0.35].map((x) => box(g, [0.08, 0.45, 0.08], wood, [x, floor2 + 0.12, fz + 0.6], g.P1)),
          bench(g, 0.9, woodLt, wood, [1.3, Y0, 1.25]),
        );
        pts.push(
          pt("sit_1", "sit", [1.1, Y0 + 0.35, 1.28]),
          pt("sit_2", "sit", [1.5, Y0 + 0.35, 1.28]),
          pt("look_1", "look", [-0.35, floor2 + 0.12, fz + 0.35]),
        );
      }
      if (tower) {
        // attic tower (back right) and mannequin display
        const tx = 1.3, tz = -1.3, tw = 1.1, th = L >= 5 ? 5.6 : 5.0;
        parts.push(
          box(g, [tw, th, tw], wall, [tx, Y0, tz], g.P3),
          box(g, [tw + 0.06, 0.1, tw + 0.06], trim, [tx, Y0 + th - 1.45, tz], g.P1),
          hipRoof(g, tw + 0.24, tw + 0.24, 1.1, roof, [tx, Y0 + th - 0.06, tz], roofDk),
          roundWindow(g, 0.2, pane, [tx, Y0 + th - 0.7, tz + tw / 2], 0),
          windowPane(g, 0.36, 0.6, pane, [tx + tw / 2, Y0 + th - 1.15, tz], 90),
          // display: projecting bay window, mannequin in front of dark glass
          box(g, [1.0, 1.3, 0.42], wall, [0.6, Y0 + 0.2, fz + 0.12], g.P2),
          box(g, [1.14, 0.12, 0.56], roofDk, [0.6, Y0 + 1.48, fz + 0.14], g.P1),
          box(g, [0.78, 0.95, 0.1], L >= 5 ? pane : brick, [0.6, Y0 + 0.36, fz + 0.33], g.P1),
          cyl(g, 0.05, 0.05, 0.55, wood, [0.6, Y0 + 0.2, fz + 0.48], undefined, g.P1),
          ball(g, 0.14, roof, [0.6, Y0 + 0.92, fz + 0.48], [1, 1.5, 0.8]),
          fine && ball(g, 0.07, wood, [0.6, Y0 + 1.22, fz + 0.48]),
          cyl(g, 0.21, 0.23, 0.1, roofDk, [1.55, Y0, 0.75], undefined, g.P1),
        );
        pts.push(pt("look_2", "look", [0.6, Y0, fz + 0.95], 180), pt("pet_1", "pet", [1.55, Y0 + 0.1, 0.75]));
      }
      if (L >= 5) {
        // front fence, garden gate with a lantern, flower bed
        const zf = 1.86;
        const posts = [-1.88, -1.45, 0.45, 0.9, 1.4, 1.88];
        parts.push(
          ...posts.map((x) => g.stand(g.paint(g.capsule(0.05, 0.62), wall), [x, Y0, zf])),
          box(g, [0.86, 0.08, 0.05], wall, [-1.45, Y0 + 0.32, zf - 0.04], g.P1),
          box(g, [1.86, 0.08, 0.05], wall, [0.95, Y0 + 0.32, zf - 0.04], g.P1),
          lampPost(g, 1.25, wood, g.emit("warm"), [-1.02, Y0, 1.78], "lamp_l"),
          lampPost(g, 1.25, wood, g.emit("warm"), [0.02, Y0, 1.78], "lamp_r"),
          fine && box(g, [0.5, 0.16, 0.5], wood, [-1.55, Y0, 1.35], g.P1),
          fine && ball(g, 0.1, roof, [-1.65, Y0 + 0.24, 1.28]),
          fine && ball(g, 0.1, wall2, [-1.45, Y0 + 0.24, 1.45]),
        );
        if (wide) {
          parts.push(stool(g, roofDk, [-0.85, Y0 + 0.12, fz + 0.6]));
          pts.push(pt("sit_4", "sit", [-0.85, Y0 + 0.47, fz + 0.6], 270));
        } else {
          parts.push(bench(g, 0.8, woodLt, wood, [-1.62, Y0, 0.6], 90), pine(g, 2.3, 0.32, leaf, leaf2, wood, [-1.62, Y0, -1.55]));
          pts.push(pt("sit_3", "sit", [-1.55, Y0 + 0.35, 0.4], 90), pt("sit_4", "sit", [-1.55, Y0 + 0.35, 0.8], 90));
        }
      }
      path = pathStones(g, stone, DX, L >= 5 ? 1.45 : 1.65, fz + (wide ? 1.15 : 0.3), wide || L >= 5 ? 2 : 3);
      if (L < 5) parts.push(!wide && fine && bush(g, 0.32, leaf, [-1.62, Y0, 0.85]), fine && bush(g, 0.28, leaf2, [-1.6, Y0, -1.55]), !tower && fine && bush(g, 0.26, leaf, [1.62, Y0, -1.55]));
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], lawn), path), parts, pts);
  },
});
