import { defineRecipe, type BuildCtx, type Mesh, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  box,
  bush,
  coneRoof,
  finish,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.nature.grove_quarry_01";

/** Lathe segments: n at LOD0, 40% of that further away (open-segment lathes do not reduce automatically with detail). */
const seg = (g: BuildCtx, n: number) => (g.detail === 0 ? n : Math.max(4, Math.round(n * 0.4)));

/** Viewing angle from a point to a target (yaw 0 = +z, 90 = +x). */
function yawTo(fx: number, fz: number, tx: number, tz: number): number {
  const a = (Math.atan2(tx - fx, tz - fz) * 180) / Math.PI;
  return Math.round((a + 360) % 360);
}

/** Round tree: thin lathe trunk + lumpy lathe crown (dark underside); base at pos.y. */
function oak(g: BuildCtx, h: number, cr: number, top: C, under: C, bark: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const ch = cr * 1.65;
  const th = h - ch + 0.25;
  const trunk = g.paint(g.lathe([[0, 0], [0.14, 0], [0.08, th], [0, th]], { segments: seg(g, 7) }), bark);
  const crown = g.lathe(
    [
      { p: [0, 0], c: under },
      { p: [cr * 0.72, ch * 0.08], smooth: true },
      { p: [cr, ch * 0.45], smooth: true, c: top },
      { p: [cr * 0.8, ch * 0.84], smooth: true },
      [0, ch],
    ],
    { segments: seg(g, 12) },
  );
  return g.merge(g.stand(trunk, pos), g.at(g.asym(g.lumpy(crown, cr * 0.1, 2.0 / cr)), [x, y + h - ch, z]));
}

/** Pine: trunk + three conical tiers; base at pos.y. */
function fir(g: BuildCtx, h: number, r: number, a: C, b: C, bark: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const n = seg(g, 9);
  const parts: Mesh[] = [g.stand(g.paint(g.lathe([[0, 0], [0.11, 0], [0.07, h * 0.3], [0, h * 0.3]], { segments: seg(g, 6) }), bark), pos)];
  // two tiers are enough further away; the height stays the same
  const tiers = g.detail === 0 ? 3 : 2;
  const step = 0.75 / tiers;
  for (let i = 0; i < tiers; i++) {
    const rr = r * (1 - i * (0.78 / tiers)), th = h * (0.42 - i * 0.05 + (3 - tiers) * 0.06);
    const tier = g.lathe([[0, 0], [rr, 0.04], [rr * 0.8, th * 0.16], [0, th]], { segments: n });
    parts.push(g.at(g.paint(tier, i % 2 ? b : a), [x, y + h * (0.17 + i * step), z], [0, i * 20, 0]));
  }
  return g.merge(...parts);
}

/** Lumpy rock (organic, asymmetry allowed); scaled from a small superellipsoid to keep the segment count low. */
function rock(g: BuildCtx, r: number, c: C, pos: Vec3, s: Vec3 = [1, 0.72, 0.86], yaw = 0): Mesh {
  const k = Math.max(1, r / 0.24);
  let m = g.superellipsoid([(r * s[0]) / k, (r * s[1]) / k, (r * s[2]) / k], 0.6, 0.8);
  m = g.asym(g.lumpy(g.scale(m, k), r * 0.08, 1.2 / r));
  m = g.flattenBase(m, -r * s[1] * 0.62);
  return g.stand(g.paint(m, c), pos, [0, yaw, 0]);
}

/** Hexagonal crystal; base at pos, leans with tilt. */
function crystal(g: BuildCtx, h: number, r: number, c: C, pos: Vec3, tilt: Vec3 = [0, 0, 0]): Mesh {
  const m = g.paint(g.lathe([[0, 0], [r, 0], [r, h * 0.66], [0, h]], { segments: g.detail === 0 ? 6 : 4 }), c);
  return g.at(m, pos, tilt);
}

/** Cluster of three crystals; leans toward the yaw direction (yaw 0 = +z). */
function crystals(g: BuildCtx, s: number, a: C, b: C, pos: Vec3, yaw = 0): Mesh {
  return g.at(
    g.merge(
      crystal(g, 0.5 * s, 0.1 * s, a, [0, 0, 0], [14, 0, 0]),
      g.lod(0) && crystal(g, 0.34 * s, 0.08 * s, b, [-0.11 * s, 0, 0.02], [24, 0, 30]),
      g.lod(0) && crystal(g, 0.28 * s, 0.07 * s, a, [0.12 * s, 0, 0.03], [26, 0, -32]),
    ),
    pos,
    [0, yaw, 0],
  );
}

/** Stump: ringed top face; base at pos.y. */
function stump(g: BuildCtx, r: number, h: number, bark: C, top: C, ring: C, pos: Vec3): Mesh {
  if (g.detail > 0) return g.stand(g.lathe([{ p: [0, 0], c: bark }, [r * 1.1, 0], { p: [r, h], c: top }, [0, h]], { segments: seg(g, 8) }), pos);
  const m = g.lathe(
    [
      { p: [0, 0], c: bark },
      { p: [r * 1.2, 0] },
      { p: [r, h * 0.35], smooth: true },
      { p: [r, h], r: g.P1, c: top },
      { p: [r * 0.55, h], c: ring },
      { p: [r * 0.3, h], c: top },
      [0, h],
    ],
    { segments: seg(g, 8) },
  );
  return g.stand(m, pos);
}

/** Fallen log (along x or z) with light-colored ends; base at pos.y. */
function log(g: BuildCtx, r: number, len: number, side: C, end: C, pos: Vec3, axis: "x" | "z" = "x"): Mesh {
  const h = len / 2;
  const m = g.lathe(
    [
      { p: [0, -h], c: end },
      { p: [r - 0.03, -h], c: side },
      { p: [r, -h + 0.04], smooth: true },
      { p: [r, h - 0.04], smooth: true },
      { p: [r - 0.03, h], c: end },
      [0, h],
    ],
    { segments: seg(g, 9) },
  );
  return g.stand(m, pos, axis === "x" ? [0, 0, 90] : [90, 0, 0]);
}

/** Axe stuck in a stump. */
function axe(g: BuildCtx, handle: C, head: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(rod(g, [x, y + 0.02, z], [x + 0.22, y + 0.38, z + 0.08], 0.03, handle), box(g, [0.07, 0.14, 0.2], head, [x, y - 0.04, z], g.P1, [0, 20, -32]));
}

/** Wheel / disc (on the x axis); centered at pos. A small wheel shows no chamfer, a flat edge is enough. */
function wheel(g: BuildCtx, r: number, w: number, c: C, pos: Vec3, n = 8): Mesh {
  const m = g.lathe([[0, -w / 2], [r, -w / 2], [r, w / 2], [0, w / 2]], { segments: seg(g, n) });
  return g.at(g.paint(m, c), pos, [0, 0, 90]);
}

/** Wheelbarrow: tray, single wheel, two handles, a stone on top; rotates with yaw. */
function barrow(g: BuildCtx, body: C, wood: C, tire: C, load: C, pos: Vec3, yaw: number): Mesh {
  const m = g.merge(
    box(g, [0.5, 0.26, 0.58], body, [0, 0.16, 0], g.P1),
    wheel(g, 0.15, 0.1, tire, [0, 0.15, 0.36]),
    g.lod(0) && rod(g, [-0.18, 0.3, -0.2], [-0.24, 0.42, -0.62], 0.03, wood),
    g.lod(0) && rod(g, [0.18, 0.3, -0.2], [0.24, 0.42, -0.62], 0.03, wood),
    g.lod(1) && rock(g, 0.2, load, [0, 0.4, 0.02]),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Clay pit: low soil rim, wet clay center, shovel with a handle. */
function clayPit(g: BuildCtx, r: number, rim: C, wet: C, handle: C, blade: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const pit = g.lathe(
    [
      { p: [0, 0], c: rim },
      { p: [r, 0] },
      { p: [r * 0.86, 0.17], smooth: true },
      { p: [r * 0.7, 0.1], c: wet },
      [0, 0.08],
    ],
    { segments: seg(g, 14) },
  );
  return g.merge(
    g.stand(pit, pos),
    g.lod(0) && rod(g, [x + r * 0.35, y + 0.08, z - r * 0.2], [x + r * 0.5, y + 0.8, z - r * 0.35], 0.03, handle),
    g.lod(0) && box(g, [0.18, 0.22, 0.06], blade, [x + r * 0.34, y + 0.02, z - r * 0.19], g.P1 / 2 + 0.02, [0, 30, 8]),
  );
}

/** Mushroom: stem + wide cap; base at pos.y. */
function mushroom(g: BuildCtx, s: number, stem: C, cap: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const st = g.paint(g.lathe([[0, 0], [0.05 * s, 0], [0.04 * s, 0.16 * s], [0, 0.16 * s]], { segments: 6 }), stem);
  const hat = g.paint(g.lathe([[0, 0], { p: [0.14 * s, 0.01], r: g.P1 }, { p: [0.1 * s, 0.09 * s], smooth: true }, [0, 0.12 * s]], { segments: seg(g, 9) }), cap);
  return g.merge(g.stand(st, pos), g.stand(hat, [x, y + 0.13 * s, z]));
}

/** Windlass: two uprights, drum, crank, hanging rope and bucket. pos: base center between the uprights; the rope hangs at +z. */
function windlass(g: BuildCtx, wood: C, dark: C, rope: C, pail: C, pos: Vec3, drop: number): Mesh {
  const [x, y, z] = pos;
  const H = 0.95;
  return g.merge(
    rod(g, [x - 0.36, y, z], [x - 0.36, y + H, z], 0.06, wood),
    rod(g, [x + 0.36, y, z], [x + 0.36, y + H, z], 0.06, wood),
    wheel(g, 0.09, 0.8, dark, [x, y + H - 0.12, z]),
    g.lod(0) && rod(g, [x + 0.46, y + H - 0.12, z], [x + 0.46, y + H - 0.32, z + 0.14], 0.03, dark),
    g.lod(0) && rod(g, [x, y + H - 0.16, z + 0.08], [x, y + H - 0.2 - drop, z + 0.08], 0.025, rope),
    g.lod(0) && g.stand(g.paint(g.lathe([[0, 0], { p: [0.1, 0], r: g.P1 / 2 + 0.02 }, [0.13, 0.2], [0, 0.18]], { segments: seg(g, 8) }), pail), [x, y + H - 0.4 - drop, z + 0.08]),
  );
}

/** Rail mine cart: tray, four wheels, ore and crystals on top. pos: rail center, base. */
function cart(g: BuildCtx, body: C, tire: C, ore: C, gem: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const wheels = g.lod(0) ? [-0.2, 0.2].flatMap((dz) => [-0.27, 0.27].map((dx) => wheel(g, 0.09, 0.07, tire, [x + dx, y + 0.09, z + dz], 6))) : [];
  return g.merge(
    ...wheels,
    box(g, [0.5, 0.32, 0.62], body, [x, y + 0.1, z], g.P1),
    g.lod(0) && rock(g, 0.2, ore, [x - 0.06, y + 0.38, z - 0.08]),
    crystal(g, 0.32, 0.07, gem, [x + 0.12, y + 0.36, z + 0.1], [10, 0, -14]),
  );
}

/** Paddle water wheel (turns on the x axis): lathe drum, outer ring bent into paddle teeth. pos: center. */
function waterWheel(g: BuildCtx, R: number, w: number, wood: C, dark: C, pos: Vec3): Mesh {
  // LOD0: 3 segments per paddle (flat-ended paddle), 2 further away (pointed tooth); the paddle count stays 8
  const n = g.detail === 0 ? 24 : 16;
  const per = n / 8;
  const drum = g.lathe([[0, -w / 2], { p: [R, -w / 2], r: g.P1 }, { p: [R, w / 2], r: g.P1 }, [0, w / 2]], { segments: n });
  // every third segment is pulled inward: 8 flat-ended paddles with troughs between them
  const teeth = g.warp(drum, ([px, py, pz]) => {
    const rr = Math.hypot(px, pz);
    if (rr < R * 0.5) return [px, py, pz];
    const k = Math.round(((Math.atan2(pz, px) / (Math.PI * 2)) * n + n) % n);
    const s = k % per === per - 1 ? 0.72 : 1;
    return [px * s, py, pz * s];
  });
  const hub = g.lathe([[0, -w / 2 - 0.1], [0.2, -w / 2 - 0.1], [0.2, w / 2 + 0.1], [0, w / 2 + 0.1]], { segments: seg(g, 8) });
  return g.at(g.merge(g.paint(teeth, wood), g.paint(hub, dark)), pos, [0, 0, 90]);
}

// Grove & Quarry (docs/11 §3.7): L1 three trees, rock cluster, stump -> L2 log
// bench, wheelbarrow, clay pit -> L3 stepped quarry, windlass, crystal vein ->
// L4 A dense, tall grove with mushroom-covered logs / B tunnel mouth in a
// hill, rail cart, mine tower -> L5 large grove-quarry with a water wheel.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "nature", "grove", "quarry"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const lawn = g.color("grass", 1);
    const leafLt = g.color("grass", 2);
    const leaf = g.color("grass", 3);
    const leafDk = g.color("grass", 4);
    const earth = g.color("clay", 1);
    const wood = g.color("clay", 2);
    const bark = g.color("clay", 3);
    const dark = g.color("clay", 4);
    const stoneLt = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const ore = g.color("pebble", 4);
    const gem = g.color("lagoon", 2);
    const gem2 = g.color("lagoon", 3);
    const water = g.color("lagoon", 1);
    const fine = g.lod(1);
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const forest = S === 1;
    const mine = S === 2;
    const big = L >= 5;
    let ground: Part = null;
    const look = (id: string, role: "gather" | "work", x: number, z: number, tx: number, tz: number) => pts.push(pt(id, role, [x, Y0, z], yawTo(x, z, tx, tz)));

    // --- grove (back left + front left): in the Forest Grove the trees grow taller and pines are added
    const t1: Vec3 = [-1.72, Y0, -1.18];
    const t3: Vec3 = [-1.85, Y0, 0.3];
    if (forest) {
      parts.push(
        oak(g, big ? 5.4 : 4.4, 0.68, leaf, leafDk, bark, t1),
        fir(g, big ? 5.6 : 5.0, 0.62, leafDk, leaf, bark, [-0.95, Y0, -1.3]),
        oak(g, 3.2, 0.54, leafLt, leaf, bark, t3),
        fir(g, 4.0, 0.38, leaf, leafDk, bark, [-2.08, Y0, -0.42]),
      );
    } else {
      parts.push(oak(g, big ? 3.6 : 2.65, 0.6, leaf, leafDk, bark, t1), oak(g, 2.3, 0.5, leafLt, leaf, bark, [-0.95, Y0, -1.38]), oak(g, big ? 2.8 : 2.2, 0.5, leaf, leafDk, bark, t3));
    }
    look("gather_1", "gather", -1.22, -0.48, t1[0], t1[2]);
    // center back tree (L2+): tall pine in the Forest Grove, a towering tree at L5; in the Mine the hill takes its place
    if (L >= 2 && !mine) {
      if (forest && big) parts.push(oak(g, 6.6, 0.95, leaf, leafDk, bark, [0.05, Y0, -1.0]));
      else if (forest) parts.push(fir(g, 4.6, 0.6, leafLt, leaf, bark, [0.02, Y0, -1.32]));
      else parts.push(oak(g, 2.9, 0.58, leafLt, leaf, bark, [0.02, Y0, -1.3]));
    }

    // --- cutting area (front left): L1 stump + axe, L2+ log bench and woodpile
    if (L === 1) {
      parts.push(stump(g, 0.26, 0.42, bark, wood, earth, [-0.75, Y0, 0.5]), axe(g, wood, stoneDk, [-0.72, Y0 + 0.42, 0.5]));
      look("work_1", "work", -0.75, 1.1, -0.75, 0.5);
    } else {
      parts.push(
        stump(g, 0.18, 0.34, bark, wood, earth, [-1.3, Y0, 0.5]),
        stump(g, 0.18, 0.34, bark, wood, earth, [-0.4, Y0, 0.5]),
        log(g, 0.2, 1.25, bark, wood, [-0.85, Y0 + 0.3, 0.5]),
        box(g, [0.5, 0.14, 0.06], stoneLt, [-0.98, Y0 + 0.66, 0.52], g.P1 / 2 + 0.02),
        axe(g, wood, stoneDk, [-0.6, Y0 + 0.68, 0.45]),
        // woodpile
        log(g, 0.13, 0.9, bark, wood, [-1.95, Y0, 1.32]),
        g.lod(0) && log(g, 0.13, 0.9, bark, wood, [-1.95, Y0, 1.6]),
        g.lod(0) && log(g, 0.13, 0.9, bark, wood, [-1.95, Y0 + 0.22, 1.46]),
      );
      look("work_1", "work", -0.85, 1.1, -0.85, 0.5);
    }

    // --- metal vein: dark rock, ore tips (pulled inward at L5 to make room for the wheel)
    const mx = big ? 1.25 : 2.05, mz = big ? 0.62 : 0.38;
    parts.push(
      rock(g, 0.4, stoneDk, [mx, Y0, mz], [1, 0.78, 0.9], 20),
      ...[
        [-0.18, 0.4, 0.04],
        [0.12, 0.36, 0.2],
        [0.22, 0.3, -0.06],
      ].map(([dx, dy, dz]) => g.lod(0) && crystal(g, 0.18, 0.06, ore, [mx + dx!, Y0 + dy!, mz + dz!], [dz! * 120, 0, -dx! * 120])),
    );
    look("gather_3", "gather", mx - 0.6, mz + 0.38, mx, mz);

    // --- stone side (back right): rock cluster at L1-2, stepped quarry at L3+
    if (L <= 2) {
      parts.push(
        rock(g, 0.62, stone, [1.55, Y0, -1.0], [1, 0.8, 0.85], 15),
        rock(g, 0.34, stoneLt, [2.12, Y0, -0.4], [1, 0.75, 0.9], -30),
        rock(g, 0.32, stoneDk, [0.98, Y0, -1.52], [1, 0.8, 0.9], 40),
        fine && rock(g, 0.16, stoneLt, [1.05, Y0, -0.45]),
      );
      look("gather_2", "gather", 0.75, -0.5, 1.55, -1.0);
    } else {
      // back, middle and front tiers; crystal vein; on top of the back tier a windlass and (L3, A) a pine / (B) mine tower / (L5) water tank
      const fx1 = big ? 1.85 : 2.45;
      parts.push(
        box(g, [1.65, 2.4, 0.76], stone, [1.625, Y0, -1.58], g.P3),
        box(g, [1.5, 1.5, 0.62], stoneLt, [1.7, Y0, -0.94], g.P3),
        box(g, [fx1 - 1.1, 0.7, 0.56], stone, [(fx1 + 1.1) / 2, Y0, -0.43], g.P2),
        crystals(g, 1.1, gem, gem2, [1.12, Y0 + 0.2, -0.43], 270),
        crystals(g, 1.0, gem2, gem, [1.35, Y0 + 1.5, -0.8], 0),
        fine && crystals(g, 0.8, gem, gem2, [1.7, Y0 + 0.7, -0.3], 20),
        windlass(g, wood, dark, earth, stoneDk, [1.22, Y0 + 2.4, -1.3], 0.5),
      );
      if (!big && !mine) parts.push(fir(g, 1.6, 0.42, leaf, leafDk, bark, [2.0, Y0 + 2.4, -1.52]));
      // in the Mine the hill covers the front of the back tier; stone is broken from the hillside
      if (mine) look("gather_2", "gather", -0.45, -0.3, -0.3, -1.0);
      else look("gather_2", "gather", 0.52, -1.05, 0.8, -1.05);
      look("gather_5", "gather", 0.55, -0.43, 1.12, -0.43);
    }

    // --- L2+: wheelbarrow, clay pit
    if (L >= 2) {
      const cx = big ? 1.35 : 1.5, cz = big ? 1.5 : 1.38;
      parts.push(barrow(g, stoneDk, wood, dark, stone, [0.72, Y0, 0.3], 200), clayPit(g, 0.46, earth, bark, wood, stoneDk, [cx, Y0, cz]));
      look("gather_4", "gather", cx - 0.72, cz, cx, cz);
    }

    // --- Forest Grove: mushroom-covered log, bush
    if (forest) {
      parts.push(
        stump(g, 0.22, 0.34, bark, wood, earth, [-1.12, Y0, 1.45]),
        mushroom(g, 1.3, earth, dark, [-1.1, Y0 + 0.34, 1.45]),
        mushroom(g, 0.9, earth, dark, [-0.88, Y0, 1.6]),
        g.lod(0) && mushroom(g, 0.75, earth, bark, [-1.36, Y0, 1.62]),
        fine && bush(g, 0.26, leafLt, [-2.2, Y0, -1.72]),
      );
      look("gather_6", "gather", -0.55, 1.45, -1.12, 1.45);
    }

    // --- Mine: hill, tunnel mouth, rails and cart, mine lamp, tower above the quarry
    if (mine) {
      const px = 0.42, pz = -0.78;
      const towerH = big ? 2.2 : 1.4;
      parts.push(
        rock(g, 1.1, stone, [px, Y0, -1.3], [1.05, 1.55, 0.55], 0),
        box(g, [0.66, 1.0, 0.24], dark, [px, Y0, pz - 0.06], g.P1),
        box(g, [0.14, 1.22, 0.16], bark, [px - 0.4, Y0, pz], g.P1),
        box(g, [0.14, 1.22, 0.16], bark, [px + 0.4, Y0, pz], g.P1),
        box(g, [1.06, 0.16, 0.22], bark, [px, Y0 + 1.18, pz], g.P1),
        cart(g, bark, dark, stoneDk, gem, [px, Y0 + 0.06, 0.0]),
        g.markLight(g.merge(rod(g, [px - 0.62, Y0, -0.62], [px - 0.62, Y0 + 1.3, -0.62], 0.05, bark), box(g, [0.18, 0.22, 0.18], g.emit("warm"), [px - 0.62, Y0 + 1.3, -0.62], g.P1)), "lamp_mine", [px - 0.62, Y0 + 1.42, -0.62]),
        crystals(g, 1.2, gem, gem2, [px + 0.7, Y0 + 1.2, -0.95], 20),
        // mine tower: plank tower and pulley; at L5 the water tank sits on top
        box(g, [0.78, towerH, 0.7], bark, [1.95, Y0 + 2.4, -1.5], g.P2),
        wheel(g, 0.3, 0.1, dark, [1.95, Y0 + 2.4 + towerH - 0.4, -1.12], 10),
        !big && hipRoof(g, 0.92, 0.84, 0.5, dark, [1.95, Y0 + 2.4 + towerH - 0.04, -1.5]),
      );
      if (big) parts.push(fir(g, 2.2, 0.5, leaf, leafDk, bark, [px - 0.1, Y0 + 2.55, -1.35]), fir(g, 4.2, 0.38, leaf, leafDk, bark, [-2.08, Y0, -0.42]));
      look("gather_6", "gather", px, 0.75, px, 0.0);
      // the rails and the sleeper bed are ground decoration: walkable
      ground = g.merge(
        box(g, [0.72, 0.05, 1.2], wood, [px, Y0 - 0.02, -0.1], g.P1 / 2 + 0.02),
        box(g, [0.06, 0.06, 1.2], stoneDk, [px - 0.24, Y0 + 0.01, -0.1], g.P1 / 2 + 0.02),
        box(g, [0.06, 0.06, 1.2], stoneDk, [px + 0.24, Y0 + 0.01, -0.1], g.P1 / 2 + 0.02),
      );
    }

    // --- L5: water wheel, water bed under the wheel, flume, water tank
    if (big) {
      const wx = 2.17, wz = 0.45, wy = Y0 + 1.0;
      const tankY = Y0 + 2.4 + (mine ? 2.2 : 1.5);
      parts.push(
        waterWheel(g, 0.82, 0.36, wood, dark, [wx, wy, wz]),
        box(g, [0.14, 1.0, 0.16], bark, [wx - 0.3, Y0, wz], g.P1),
        box(g, [0.58, 0.14, 1.9], bark, [wx, Y0, wz + 0.02], g.P1),
        box(g, [0.44, 0.06, 1.8], water, [wx, Y0 + 0.11, wz + 0.02], g.P1 / 2 + 0.02),
        // flume: sloped trough from the tank to the top of the wheel, with water on top
        box(g, [0.3, 0.16, 1.9], bark, [wx, Y0 + 2.45, -0.55], g.P1, [-24, 0, 0]),
        box(g, [0.18, 0.06, 1.86], water, [wx, Y0 + 2.58, -0.55], g.P1 / 2 + 0.02, [-24, 0, 0]),
        box(g, [0.12, 0.95, 0.12], bark, [wx, Y0 + 1.5, -0.75], g.P1),
      );
      if (!mine) {
        // water tank: stone plinth, barrel, conical roof (on top of the quarry's back tier)
        parts.push(box(g, [0.8, 1.5, 0.7], stoneDk, [1.95, Y0 + 2.4, -1.5], g.P2));
      }
      parts.push(
        g.stand(
          g.lathe([{ p: [0, 0], c: wood }, { p: [0.4, 0] }, { p: [0.44, 0.4], smooth: true, c: bark }, { p: [0.4, 0.8], c: wood }, [0, 0.8]], { segments: seg(g, 12) }),
          [1.95, tankY, -1.48],
        ),
        coneRoof(g, 0.45, 0.5, dark, [1.95, tankY + 0.78, -1.48], undefined, 8),
      );
      look("work_2", "work", 1.65, 0.05, wx, 0.05);
    }

    // yard: stepping stones from the door to the clearing
    const path = pathStones(g, stoneLt, 0, 1.7, 1.0, 2);
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], lawn), path, ground), parts, pts);
  },
});
