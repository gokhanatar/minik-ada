import { defineRecipe, type BuildCtx, type Mesh, type Vec2, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  barrel,
  barrelRoof,
  box,
  bush,
  crate,
  cyl,
  finish,
  gableRoof,
  gambrelRoof,
  hipRoof,
  lampPost,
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

const ID = "bld.home.storage_01";

/** Barn gable: wall-colored mansard panel set in front of the roof prism (the roof edge reads like a frame). */
function gablePlate(g: BuildCtx, span: number, rise: number, c: C, pos: Vec3): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [[-h, 0], [h, 0], [h * 0.66, rise * 0.62], [0, rise], [-h * 0.66, rise * 0.62]];
  return g.stand(g.paint(g.extrude(outline, 0.06, { bevel: g.P1, round: 0.04 }), c), pos);
}

/** Barn door with cross braces: frame panel behind, door leaf in front. pos: bottom center, in the facade plane. */
function barnDoor(g: BuildCtx, w: number, h: number, leaf: C, frame: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const fz = z + 0.1;
  return g.merge(
    box(g, [w + 0.18, h + 0.1, 0.08], frame, [x, y, z], g.P1),
    box(g, [w, h, 0.1], leaf, [x, y, z + 0.03], g.P1),
    rod(g, [x - w / 2 + 0.1, y + 0.12, fz], [x + w / 2 - 0.1, y + h - 0.12, fz], 0.035, frame),
    g.lod(1) && rod(g, [x + w / 2 - 0.1, y + 0.12, fz], [x - w / 2 + 0.1, y + h - 0.12, fz], 0.035, frame),
  );
}

/** Open full crate: lumps of material on top (the crates outside show how full the stock is). */
function fullCrate(g: BuildCtx, s: number, c: C, goods: C, goods2: C, pos: Vec3, yaw = 0): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    crate(g, s, c, null, pos, yaw),
    ball(g, s * 0.26, goods, [x - s * 0.16, y + s, z - s * 0.08], [1, 0.7, 1]),
    ball(g, s * 0.24, goods2, [x + s * 0.18, y + s, z + s * 0.06], [1, 0.7, 1]),
  );
}

/** Drying bundle: tied at the top, a six-segment cone flaring downward. pos: the point it hangs from. */
function bundle(g: BuildCtx, c: C, pos: Vec3): Mesh {
  const m = g.lathe([[0, 0], { p: [0.1, 0], r: g.P1 }, { p: [0.04, 0.32], r: g.P1 }, [0, 0.32]], { segments: 6 });
  return g.stand(g.paint(m, c), [pos[0], pos[1] - 0.36, pos[2]]);
}

/** Mine cart: long tray along z, two axle wheel pairs, ore lumps. Base at pos.y. */
function minecart(g: BuildCtx, body: C, rim: C, wheel: C, ore: C, ore2: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    cyl(g, 0.11, 0.11, 0.54, wheel, [x, y, z - 0.2], [0, 0, 90], g.P1),
    cyl(g, 0.11, 0.11, 0.54, wheel, [x, y, z + 0.2], [0, 0, 90], g.P1),
    box(g, [0.46, 0.34, 0.68], body, [x, y + 0.12, z], g.P2),
    box(g, [0.52, 0.08, 0.74], rim, [x, y + 0.44, z], g.P1),
    ball(g, 0.17, ore, [x, y + 0.5, z - 0.12], [1, 0.75, 1]),
    ball(g, 0.15, ore2, [x - 0.02, y + 0.52, z + 0.16], [1, 0.75, 1]),
  );
}

// Storehouse (docs/11 §3.7): L1 stack of crates under a tarp -> L2 wooden shed
// with shelves -> L3 barn with a mansard roof, winch crane -> L4 hayloft story; A
// cool cellar (stone vault, hanging drying bundles) / B mine storehouse (stone
// wall, ore silo, rail cart) -> L5 large barn, roof lantern, full crates outside.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "home", "storage"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const wall = g.color("apricot", 2);
    const wallDk = g.color("apricot", 3);
    const trim = g.color("apricot", 1);
    const rust = g.color("apricot", 4);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const woodDk = g.color("clay", 4);
    const rope = g.color("clay", 1);
    const gravel = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const iron = g.color("pebble", 4);
    const tarp = g.color("mint", 2);
    const tarpDk = g.color("mint", 3);
    const leaf = g.color("mint", 4);
    const pane = L >= 5 ? g.emit("warm") : woodDk;
    const fine = g.lod(1);
    const DX = 0;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const ground: Part[] = [];

    // two-tone crate: the color order keeps the stack lively; the band only on the crate that asks for it
    const cr = (s: number, i: number, pos: Vec3, yaw = 0, band = false) => crate(g, s, i % 2 ? wallDk : woodLt, band ? (i % 2 ? rust : wood) : null, pos, yaw);

    if (L === 1) {
      // tarp tent on four posts with a two-layer stack of crates on a pallet beneath
      const cx = -0.3, cz = -0.5;
      const py = Y0 + 0.12;
      parts.push(
        box(g, [1.7, 0.12, 1.25], woodLt, [cx, Y0, cz], g.P1),
        cr(0.5, 0, [cx - 0.55, py, cz - 0.3], 0, true),
        cr(0.5, 1, [cx - 0.02, py, cz - 0.32], 4),
        cr(0.5, 0, [cx + 0.52, py, cz - 0.28], -5, true),
        cr(0.48, 1, [cx - 0.45, py, cz + 0.28], 6, true),
        cr(0.46, 0, [cx + 0.15, py, cz + 0.26]),
        cr(0.48, 1, [cx - 0.3, py + 0.5, cz - 0.3], -6),
        cr(0.44, 0, [cx + 0.25, py + 0.5, cz - 0.28], 8, true),
        ...[-0.85, 0.85].flatMap((x) => [-1.15, 0.15].map((z) => rod(g, [cx + x, Y0, z], [cx + x, Y0 + 1.5, z], 0.05, wood))),
        gableRoof(g, 2.05, 1.85, 0.62, tarp, [cx, Y0 + 1.5, cz], "x", 0.08),
        // rolled-up tarp in front
        g.at(g.paint(g.capsule(0.08, 1.9), tarpDk), [cx, Y0 + 1.5, cz + 0.93], [0, 0, 90]),
        fine && rod(g, [cx - 0.85, Y0 + 1.55, cz + 0.9], [cx - 1.15, Y0 + 0.05, cz + 1.2], 0.03, rope),
        fine && rod(g, [cx + 0.85, Y0 + 1.55, cz + 0.9], [cx + 1.15, Y0 + 0.05, cz + 1.2], 0.03, rope),
        // loose crates and sacks at the side
        cr(0.42, 1, [0.62, Y0, 0.72], 12, true),
        cr(0.32, 0, [0.62, Y0 + 0.42, 0.72], -10),
        ball(g, 0.22, trim, [-1.05, Y0 + 0.18, 0.75], [1, 0.85, 0.9]),
        fine && ball(g, 0.15, trim, [-1.18, Y0 + 0.12, 1.08], [1, 0.85, 0.9]),
        fine && bush(g, 0.3, leaf, [-1.2, Y0, -1.2]),
      );
      ground.push(pathStones(g, gravel, DX, 1.25, 0.8, 2));
      pts.push(pt("look_1", "look", [-0.35, Y0, 0.6], 180));
    } else if (L === 2) {
      // wooden shed: single-pitch roof, shelved service hatch to the left of the door; outdoor shelf on the right side
      const cx = -0.25, cz = -0.6, w = 2.2, d = 1.4, h = 1.8;
      const fz = cz + d / 2;
      const bayX = -0.75;
      parts.push(
        box(g, [w, h, d], wall, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.22, d + 0.06], stone, [cx, Y0, cz], g.P1),
        shedRoof(g, w + 0.24, d + 0.3, 0.35, tarpDk, [cx, Y0 + h - 0.06, cz]),
        barnDoor(g, 0.8, 1.6, wood, trim, [DX, Y0, fz]),
        // shelved service hatch: dark recess, three shelf boards, jars and boxes on the shelves
        box(g, [0.7, 1.15, 0.1], woodDk, [bayX, Y0 + 0.5, fz], g.P1),
        ...[0.5, 0.9, 1.3].map((y) => box(g, [0.78, 0.07, 0.24], woodLt, [bayX, Y0 + y, fz + 0.06], g.P1)),
        box(g, [0.9, 0.08, 0.32], trim, [bayX, Y0 + 1.66, fz + 0.06], g.P1),
        cyl(g, 0.07, 0.07, 0.2, tarp, [bayX - 0.17, Y0 + 0.57, fz + 0.08], undefined, g.P1),
        cyl(g, 0.07, 0.07, 0.2, stone, [bayX + 0.03, Y0 + 0.57, fz + 0.08], undefined, g.P1),
        box(g, [0.24, 0.2, 0.18], wallDk, [bayX + 0.18, Y0 + 0.97, fz + 0.06], g.P1),
        fine && cyl(g, 0.07, 0.07, 0.18, tarpDk, [bayX - 0.16, Y0 + 0.97, fz + 0.08], undefined, g.P1),
        fine && box(g, [0.3, 0.16, 0.18], woodLt, [bayX - 0.02, Y0 + 1.37, fz + 0.06], g.P1),
        windowPane(g, 0.42, 0.45, pane, [0.55, Y0 + 0.85, fz], 0, trim),
        // outdoor shelf: two uprights, three shelves, crates and a sack on the shelves
        box(g, [0.08, 1.75, 1.0], wood, [0.94, Y0, -0.6], g.P1),
        rod(g, [1.38, Y0, -1.06], [1.38, Y0 + 1.75, -1.06], 0.045, wood),
        rod(g, [1.38, Y0, -0.14], [1.38, Y0 + 1.75, -0.14], 0.045, wood),
        ...[0.15, 0.75, 1.35].map((y) => box(g, [0.52, 0.07, 1.0], woodLt, [1.17, Y0 + y, -0.6], g.P1)),
        box(g, [0.6, 0.1, 1.1], woodDk, [1.17, Y0 + 1.75, -0.6], g.P1),
        cr(0.34, 1, [1.15, Y0 + 0.22, -0.82], 0, true),
        cr(0.3, 0, [1.15, Y0 + 0.22, -0.4], 6),
        cr(0.3, 0, [1.15, Y0 + 0.82, -0.75], -4, true),
        barrel(g, 0.15, 0.4, woodLt, woodDk, [1.15, Y0 + 0.82, -0.32]),
        ball(g, 0.14, trim, [1.15, Y0 + 1.5, -0.7], [1.2, 0.8, 1]),
        fine && ball(g, 0.12, trim, [1.15, Y0 + 1.48, -0.42], [1.2, 0.8, 1]),
        // small tarp-covered stack at front left (left over from L1): cover on top, flap hanging forward
        cr(0.42, 0, [-1.05, Y0, 0.8], 0, true),
        cr(0.36, 1, [-1.05, Y0 + 0.42, 0.8], 8),
        box(g, [0.5, 0.08, 0.5], tarp, [-1.05, Y0 + 0.78, 0.8], g.P1),
        box(g, [0.5, 0.36, 0.06], tarp, [-1.05, Y0 + 0.48, 1.06], g.P1),
        ball(g, 0.2, trim, [0.75, Y0 + 0.16, 1.0], [1, 0.85, 0.9]),
      );
      ground.push(pathStones(g, gravel, DX, 1.25, fz + 0.35, 3));
      pts.push(pt("look_1", "look", [1.15, Y0, 0.3], 180), pt("work_1", "work", [bayX, Y0, fz + 0.45], 180));
    } else {
      // L3+: barn with a mansard roof; the hayloft story rises at L4, another story and a roof lantern at L5
      const A = S === 1, B = S === 2;
      const bx = 0, bz = -0.35, W = 2.1, D = 1.9;
      const wallH = L >= 5 ? 3.1 : L === 4 ? 2.55 : 2.0;
      const rise = L >= 5 ? 1.4 : L === 4 ? 1.25 : 1.15;
      const fz = bz + D / 2;
      const roofY = Y0 + wallH - 0.06;
      const roofFz = bz + (D + 0.3) / 2;
      parts.push(
        box(g, [W, wallH, D], wall, [bx, Y0, bz], g.P3),
        box(g, [W + 0.08, B ? 1.0 : 0.3, D + 0.08], stone, [bx, Y0, bz], g.P2),
        gambrelRoof(g, D + 0.3, W + 0.36, rise, tarp, [bx, roofY, bz], "z"),
        gablePlate(g, W * 0.9, rise * 0.76, wall, [bx, roofY + 0.14, roofFz + 0.02]),
        barnDoor(g, 0.82, 1.62, wood, trim, [DX, Y0, fz]),
        windowPane(g, 0.5, 0.5, pane, [bx + W / 2, Y0 + 0.9, bz - 0.2], 90, trim),
        // hayloft hatch and pulley beam
        box(g, [0.5, 0.55, 0.08], wood, [bx, roofY + 0.24, roofFz + 0.07], g.P1),
        box(g, [0.14, 0.14, 0.6], woodDk, [bx, roofY + rise * 0.8 - 0.06, roofFz + 0.25], g.P1),
        fine && rod(g, [bx, roofY + rise * 0.8 - 0.05, roofFz + 0.48], [bx, roofY + 0.55, roofFz + 0.48], 0.03, rope),
      );
      if (L >= 4) {
        // hayloft story: floor band and two small windows
        parts.push(
          windowPane(g, 0.42, 0.45, pane, [-0.62, Y0 + wallH - 0.8, fz]),
          windowPane(g, 0.42, 0.45, pane, [0.62, Y0 + wallH - 0.8, fz]),
          box(g, [W + 0.1, 0.1, D + 0.1], wallDk, [bx, Y0 + 1.95, bz], g.P1),
        );
      }
      if (L >= 5) {
        // roof lantern: small lit tower with louvers on the ridge, pyramid roof, weathervane
        const ly = roofY + rise - 0.12;
        parts.push(
          box(g, [0.62, 0.55, 0.62], wall, [bx, ly, bz], g.P2),
          box(g, [0.4, 0.32, 0.1], pane, [bx, ly + 0.11, bz + 0.3], g.P1),
          box(g, [0.1, 0.32, 0.4], pane, [bx + 0.3, ly + 0.11, bz], g.P1),
          hipRoof(g, 0.84, 0.84, 0.55, tarpDk, [bx, ly + 0.53, bz], trim),
          rod(g, [bx, ly + 1.05, bz], [bx, ly + 1.4, bz], 0.03, iron),
        );
      }
      // winch crane: post at front right, boom reaching forward, crate hanging from the rope; crank winch at its foot
      const vx = 1.22, vz = 0.35, vh = L >= 5 ? 2.6 : 2.3;
      parts.push(
        box(g, [0.18, vh, 0.18], wood, [vx, Y0, vz], g.P1),
        box(g, [0.16, 0.16, 1.0], wood, [vx, Y0 + vh - 0.2, vz + 0.42], g.P1),
        rod(g, [vx, Y0 + vh - 0.75, vz + 0.06], [vx, Y0 + vh - 0.2, vz + 0.6], 0.045, woodLt),
        rod(g, [vx, Y0 + vh - 0.22, vz + 0.84], [vx, Y0 + 1.05, vz + 0.84], 0.03, rope),
        cr(0.36, 1, [vx, Y0 + 0.7, vz + 0.84]),
        box(g, [0.5, 0.36, 0.26], woodLt, [vx, Y0, vz + 0.42], g.P1),
        cyl(g, 0.1, 0.1, 0.44, woodDk, [vx, Y0 + 0.3, vz + 0.42], [0, 0, 90], g.P1),
        rod(g, [vx - 0.3, Y0 + 0.4, vz + 0.42], [vx - 0.3, Y0 + 0.62, vz + 0.5], 0.035, iron),
        fine && rod(g, [vx + 0.02, Y0 + 0.5, vz + 0.42], [vx + 0.02, Y0 + vh - 0.3, vz + 0.1], 0.03, rope),
      );
      ground.push(pathStones(g, gravel, DX, 1.25, fz + 0.38, 2));
      pts.push(pt("work_1", "work", [vx - 0.62, Y0, vz + 0.42], 90), pt("resident_1", "resident", [0.72, Y0, 1.2], 0));

      // front left corner: barrel + crate at L3; cellar entrance and crates for A, rail cart for B
      if (B) {
        // the rail is yard decoration (walkable); the cart sits on the rail
        parts.push(minecart(g, wallDk, iron, woodDk, stoneDk, tarp, [-1.15, Y0 + 0.04, 1.05]));
        ground.push(
          box(g, [0.08, 0.08, 1.3], iron, [-1.33, Y0 - 0.04, 0.8], g.P1),
          box(g, [0.08, 0.08, 1.3], iron, [-0.97, Y0 - 0.04, 0.8], g.P1),
          box(g, [0.56, 0.08, 0.12], woodDk, [-1.15, Y0 - 0.05, 0.4], g.P1),
        );
        pts.push(pt("look_1", "look", [-0.6, Y0, 0.78], 270));
      } else if (A) {
        parts.push(
          L >= 5 ? fullCrate(g, 0.38, woodLt, tarp, trim, [-0.75, Y0, 1.24]) : cr(0.36, 0, [-0.75, Y0, 1.24], 6, true),
          L >= 5 ? fullCrate(g, 0.3, wallDk, stoneDk, tarpDk, [-0.75, Y0 + 0.38, 1.24], -8) : cr(0.28, 1, [-0.75, Y0 + 0.36, 1.24], -8),
        );
        pts.push(pt("look_1", "look", [-0.62, Y0, 0.85], 0));
      } else {
        parts.push(barrel(g, 0.2, 0.52, woodLt, woodDk, [-1.22, Y0, 1.2]), cr(0.34, 0, [-0.82, Y0, 1.25], 6, true));
        pts.push(pt("look_1", "look", [-0.98, Y0, 0.78], 0));
      }

      if (A) {
        // cool cellar: stone vault reaching forward on the left side, vaulted roof, door with an ice sign, vent stack
        const kx = -1.24, kd = 1.9, kz = 0.05, kh = L >= 5 ? 1.75 : 1.45;
        const kf = kz + kd / 2;
        parts.push(
          box(g, [0.44, kh, kd], stone, [kx, Y0, kz], g.P2),
          barrelRoof(g, kd + 0.08, 0.48, stoneDk, [kx, Y0 + kh - 0.04, kz], "z", 0.08),
          box(g, [0.34, 1.0, 0.08], woodDk, [kx, Y0, kf], g.P1),
          box(g, [0.42, 0.1, 0.1], stoneDk, [kx, Y0 + 1.0, kf + 0.01], g.P1),
          ball(g, 0.09, tarp, [kx, Y0 + 1.25, kf + 0.02], [1, 1, 0.6]),
          cyl(g, 0.08, 0.08, 0.5, iron, [kx, Y0 + kh + 0.15, kz - 0.5], undefined, g.P1),
          // drying shed: sloped roof leaning against the barn, two posts, bundles hanging from the beam
          box(g, [0.48, 0.08, 1.35], woodDk, [1.22, Y0 + 1.66, -0.62], g.P1, [0, 0, -18]),
          rod(g, [1.4, Y0, -1.22], [1.4, Y0 + 1.66, -1.22], 0.045, wood),
          rod(g, [1.4, Y0, -0.04], [1.4, Y0 + 1.66, -0.04], 0.045, wood),
          rod(g, [1.32, Y0 + 1.55, -1.2], [1.32, Y0 + 1.55, -0.06], 0.035, wood),
          ...[-1.0, -0.78, -0.56, -0.34].map((z, i) => bundle(g, i % 2 ? tarpDk : trim, [1.32, Y0 + 1.55, z])),
        );
        pts.push(pt("work_2", "work", [kx, Y0, kf + 0.32], 180));
      }
      if (B) {
        // mine storehouse: four-legged ore silo at back right, chute running down
        const hx = 1.26, hz = -0.85, hh = L >= 5 ? 2.45 : 1.95;
        parts.push(
          ...[-0.13, 0.13].flatMap((dx) => [-0.24, 0.24].map((dz) => rod(g, [hx + dx, Y0, hz + dz], [hx + dx, Y0 + hh, hz + dz], 0.05, woodDk))),
          g.stand(g.scale(g.paint(g.lathe([[0, 0], { p: [0.16, 0], r: g.P1 }, { p: [0.42, 0.75], r: g.P1 }, { p: [0.42, 0.95], r: g.P1 }, [0, 0.95]], { segments: 4, startDeg: 45 }), stoneDk), [0.62, 1, 1]), [hx, Y0 + hh - 0.1, hz]),
          ball(g, 0.2, iron, [hx, Y0 + hh + 0.88, hz], [0.9, 0.6, 1.3]),
          ball(g, 0.12, tarp, [hx - 0.05, Y0 + hh + 0.98, hz + 0.16], [1, 0.8, 1]),
          rod(g, [hx - 0.06, Y0 + hh - 0.05, hz + 0.2], [hx - 0.06, Y0 + 0.85, hz + 0.5], 0.06, wood),
        );
        pts.push(pt("work_2", "work", [1.28, Y0, -0.12], 180));
        if (L >= 5) parts.push(fullCrate(g, 0.34, woodLt, stoneDk, tarp, [-0.62, Y0, 1.26], -6));
      }
      if (L >= 5) parts.push(lampPost(g, 1.7, woodDk, g.emit("warm"), [0.4, Y0, 1.32], "lamp_r"));
      if (L === 3) parts.push(fine && bush(g, 0.26, leaf, [-1.2, Y0, -1.15]));
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], gravel), ...ground), parts, pts);
  },
});
