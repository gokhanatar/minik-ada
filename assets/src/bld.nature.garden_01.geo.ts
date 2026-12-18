import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  bench,
  box,
  bush,
  coneRoof,
  cyl,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  tree,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.nature.garden_01";

/** Raised soil bed: wooden frame, dark soil, a row of sprouts or flowers on top. */
function bed(g: BuildCtx, frame: C, soil: C, crop: C, pos: Vec3, flowers?: readonly C[]): Mesh {
  const [x, y, z] = pos;
  const parts: Part[] = [
    box(g, [1.1, 0.3, 0.65], frame, pos, g.P2),
    box(g, [0.96, 0.06, 0.51], soil, [x, y + 0.27, z], g.P1 / 2 + 0.02),
    // a flower bed gets large flowers instead of a row of sprouts
    !flowers && bush(g, 0.12, crop, [x, y + 0.3, z], [3.6, 0.9, 1.6]),
  ];
  if (flowers) flowers.forEach((c, i) => parts.push(ball(g, 0.07, c, [x - 0.3 + i * 0.3, y + 0.4, z + (i % 2 ? 0.1 : -0.08)], [1.45, 1.15, 1.45])));
  return g.merge(...parts);
}

/** Scarecrow (garden scarecrow): post, arms, shirt, straw hat. */
function scarecrow(g: BuildCtx, pole: C, shirt: C, straw: C, hat: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    g.stand(g.paint(g.capsule(0.05, 1.55), pole), pos),
    g.at(g.paint(g.capsule(0.04, 0.95), pole), [x, y + 1.1, z], [0, 0, 90]),
    box(g, [0.5, 0.48, 0.22], shirt, [x, y + 0.72, z], g.P1),
    ball(g, 0.16, straw, [x, y + 1.38, z]),
    coneRoof(g, 0.24, 0.24, hat, [x, y + 1.45, z], undefined, 10),
  );
}

/** Well with a stone ring, two posts, pointed roof. */
function well(g: BuildCtx, stone: C, dark: C, wood: C, roof: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const ring = g.lathe([
    { p: [0, 0.38], c: dark },
    { p: [0.25, 0.38], r: 0 },
    { p: [0.25, 0.55], r: g.P1, c: stone },
    { p: [0.36, 0.55], r: g.P1 },
    { p: [0.37, 0], r: g.P1 },
    [0, 0],
  ]);
  return g.merge(
    g.stand(ring, pos),
    box(g, [0.08, 1.15, 0.08], wood, [x - 0.31, y + 0.1, z], g.P1),
    box(g, [0.08, 1.15, 0.08], wood, [x + 0.31, y + 0.1, z], g.P1),
    g.lod(1) && rod(g, [x - 0.28, y + 0.95, z], [x + 0.28, y + 0.95, z], 0.035, wood),
    coneRoof(g, 0.52, 0.4, roof, [x, y + 1.2, z], wood, 4),
  );
}

/** Straw beehive (skep) on a stump. */
function hive(g: BuildCtx, straw: C, dark: C, stand: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const skep = g.lathe([
    [0, 0],
    { p: [0.24, 0], r: g.P1 },
    { p: [0.25, 0.1], smooth: true },
    { p: [0.22, 0.22], smooth: true },
    { p: [0.16, 0.34], smooth: true },
    { p: [0.08, 0.41], smooth: true },
    [0, 0.43],
  ]);
  return g.merge(
    cyl(g, 0.2, 0.22, 0.42, stand, pos, undefined, g.P1),
    g.stand(g.paint(skep, straw), [x, y + 0.42, z]),
    box(g, [0.12, 0.08, 0.06], dark, [x, y + 0.47, z + 0.22], g.P1 / 2 + 0.02),
  );
}

// Garden (docs/11 §3.7): L1 two soil beds, small sign -> L2 fenced garden, scarecrow -> L3 arbor
// and well -> L4 A arched rose walk, colorful beds / B vegetable rows, bean-pole tepees -> L5 large
// garden: gazebo, beehive, fruit tree, night lanterns.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "nature", "garden"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const lawn = g.color("grass", 1);
    const leaf = g.color("grass", 3);
    const leaf2 = g.color("grass", 2);
    const leafDk = g.color("grass", 4);
    const frame = g.color("clay", 3);
    const soil = g.color("clay", 4);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const stone = g.color("clay", 1);
    const rose = g.color("coral", 2);
    const roseDk = g.color("coral", 3);
    const straw = g.color("honey", 2);
    const strawLt = g.color("honey", 1);
    const strawDk = g.color("honey", 3);
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const flowers = S === 1 ? [rose, strawLt, roseDk] : undefined;

    // beds: L1 two at the back, L2+ two more in front; for B the front row becomes long vegetable beds
    parts.push(bed(g, frame, soil, leaf, [-1.3, Y0, -0.9], flowers), bed(g, frame, soil, leaf2, [0.3, Y0, -0.9], flowers));
    pts.push(pt("gather_1", "gather", [-1.3, Y0, -0.32], 180), pt("gather_2", "gather", [0.3, Y0, -0.32], 180));
    // sign in the corner, stepping stones along the door path
    parts.push(box(g, [0.08, 0.75, 0.08], wood, [-1.62, Y0, 1.5], g.P1), box(g, [0.46, 0.3, 0.06], strawLt, [-1.62, Y0 + 0.5, 1.53], g.P1, [0, 0, 4]));
    pts.push(pt("work_1", "work", [-1.15, Y0, 1.5], 270));
    if (L >= 2) {
      parts.push(
        bed(g, frame, soil, leaf2, [-1.3, Y0, 0.25], flowers),
        bed(g, frame, soil, leaf, [0.3, Y0, 0.25], flowers),
        bush(g, 0.24, leafDk, [0, Y0, -1.74], [8, 1.1, 1.0]),
        bush(g, 0.24, leafDk, [-1.74, Y0, -0.4], [1.0, 1.1, 5.5]),
        scarecrow(g, wood, roseDk, strawLt, strawDk, [1.35, Y0, 0.3]),
      );
      pts.push(pt("gather_3", "gather", [-1.3, Y0, 0.83], 180), pt("gather_4", "gather", [0.3, Y0, 0.83], 180));
    }
    if (L >= 3) {
      // arbor (a roofed gazebo at L5) at back right with a bench beneath; well at front right
      const ax = 1.42, az = -1.3;
      const posts: Vec3[] = [[ax - 0.45, Y0, az - 0.48], [ax + 0.45, Y0, az - 0.48], [ax - 0.45, Y0, az + 0.48], [ax + 0.45, Y0, az + 0.48]];
      parts.push(
        ...posts.map((q) => box(g, [0.1, 2.15, 0.1], wood, q, g.P1)),
        box(g, [1.04, 0.1, 0.1], wood, [ax, Y0 + 2.1, az - 0.48], g.P1),
        box(g, [1.04, 0.1, 0.1], wood, [ax, Y0 + 2.1, az + 0.48], g.P1),
        bench(g, 0.8, woodLt, wood, [ax, Y0, az - 0.2]),
        well(g, stone, soil, wood, roseDk, [1.4, Y0, 1.35]),
      );
      if (L >= 5) {
        parts.push(
          hipRoof(g, 1.1, 1.14, 0.75, rose, [ax, Y0 + 2.18, az], strawDk),
          g.markLight(box(g, [0.16, 0.2, 0.16], g.emit("warm"), [ax, Y0 + 1.75, az + 0.1], g.P1), "lantern", [ax, Y0 + 1.85, az + 0.1]),
          box(g, [0.14, 0.18, 0.14], g.emit("warm"), [1.4, Y0 + 0.95, 1.35], g.P1),
        );
      } else {
        parts.push(
          gableRoof(g, 1.1, 1.1, 0.42, leaf, [ax, Y0 + 2.14, az], "x", 0.14),
          fine && ball(g, 0.08, rose, [ax - 0.3, Y0 + 2.4, az + 0.3]),
          fine && ball(g, 0.08, rose, [ax + 0.25, Y0 + 2.48, az + 0.05]),
          fine && bush(g, 0.14, leaf, [ax - 0.45, Y0 + 1.6, az + 0.5], [0.8, 3.2, 0.8]),
        );
      }
      pts.push(pt("sit_1", "sit", [ax, Y0 + 0.35, az - 0.18]), pt("work_2", "work", [1.4, Y0, 0.8], 180));
    }
    if (S === 1) {
      // rose walk: flowered arch over the door path, rose obelisk on the left
      const az = 1.2;
      parts.push(
        box(g, [0.08, 1.7, 0.08], wood, [DX - 0.46, Y0, az], g.P1),
        box(g, [0.08, 1.7, 0.08], wood, [DX + 0.46, Y0, az], g.P1),
        g.at(g.paint(g.torus(0.46, 0.05, 180), wood), [DX, Y0 + 1.7, az], [90, 0, 0]),
        bush(g, 0.2, leaf, [DX - 0.3, Y0 + 1.95, az], [1.4, 0.9, 0.9]),
        bush(g, 0.2, leaf2, [DX + 0.3, Y0 + 1.95, az], [1.4, 0.9, 0.9]),
        ball(g, 0.07, rose, [DX - 0.2, Y0 + 2.2, az + 0.12]),
        ball(g, 0.07, rose, [DX + 0.35, Y0 + 2.12, az + 0.12]),
        fine && ball(g, 0.07, roseDk, [DX + 0.5, Y0 + 1.3, az + 0.1]),
        // obelisk
        coneRoof(g, 0.32, 1.9, leaf, [0.35, Y0, 1.32], rose, 10),
        fine && ball(g, 0.07, rose, [0.45, Y0 + 0.9, 1.55]),
        fine && ball(g, 0.07, strawLt, [0.22, Y0 + 1.3, 1.48]),
      );
      pts.push(pt("look_1", "look", [-0.95, Y0, 0.85], 270));
    } else if (S === 2) {
      // vegetable patch: bean-pole tepees, pumpkins
      const teepee = (x: number, z: number) =>
        g.merge(
          ...[0, 120, 240].map((a) => {
            const r = 0.36, t = (a * Math.PI) / 180;
            return rod(g, [x + Math.cos(t) * r, Y0, z + Math.sin(t) * r], [x, Y0 + 2.35, z], 0.03, wood);
          }),
          coneRoof(g, 0.36, 1.8, leaf, [x, Y0 + 0.3, z], undefined, 10),
          g.lod(1) && ball(g, 0.07, roseDk, [x + 0.2, Y0 + 0.8, z + 0.14]),
          g.lod(0) && ball(g, 0.07, roseDk, [x - 0.12, Y0 + 1.2, z + 0.16]),
        );
      parts.push(
        teepee(-0.45, -1.42),
        teepee(0.35, 1.35),
        ball(g, 0.2, straw, [-1.6, Y0 + 0.16, 1.08], [1.1, 0.8, 1.0]),
        ball(g, 0.16, strawDk, [0.85, Y0 + 0.13, 1.5], [1.2, 0.8, 1.0]),
      );
      pts.push(pt("look_1", "look", [-0.95, Y0, 0.85], 270));
    }
    if (L >= 5) {
      // fruit tree, beehive, lantern at the door
      parts.push(
        tree(g, 3.1, 0.6, leaf2, wood, [-1.28, Y0, -1.25]),
        g.lod(0) && ball(g, 0.07, rose, [-0.84, Y0 + 2.4, -0.98]),
        hive(g, straw, soil, woodLt, [0.45, Y0, -1.6]),
      );
    }
    const path = pathStones(g, stone, DX, 1.7, L >= 2 ? -0.35 : 0.2, L >= 2 ? 4 : 3);
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], lawn), path), parts, pts);
  },
});
