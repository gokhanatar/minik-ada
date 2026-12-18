import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  bench,
  box,
  bush,
  finish,
  gableRoof,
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

const ID = "bld.nature.pet_corner_01";

/** Lathe segments: n at LOD0, 40% of that further away (open-segment lathes do not reduce automatically with detail). */
const seg = (g: BuildCtx, n: number) => (g.detail === 0 ? n : Math.max(4, Math.round(n * 0.4)));

/** Lathe piece: the profile revolves around the y axis, base at pos.y. */
function turn(g: BuildCtx, nodes: readonly PNode[], n: number, c: C | null, pos: Vec3, rot?: Vec3): Mesh {
  const m = g.lathe(nodes, { segments: seg(g, n) });
  return g.stand(c ? g.paint(m, c) : m, pos, rot);
}

/** Small ball (bird, toy): cheap lathe egg; centered at pos. */
function blob(g: BuildCtx, r: number, c: C, pos: Vec3, s: Vec3 = [1, 1, 1]): Mesh {
  const m = g.paint(g.lathe([[0, -r], { p: [r * 0.9, -r * 0.45], smooth: true }, { p: [r, r * 0.15], smooth: true }, { p: [r * 0.6, r * 0.8], smooth: true }, [0, r]], { segments: seg(g, 8) }), c);
  return g.at(g.scale(m, s), pos);
}

/** Low fence: round-topped pickets between the endpoints + a single rail. */
function fence(g: BuildCtx, a: [number, number], b: [number, number], h: number, post: C, rail: C): Mesh {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
  const n = Math.max(2, Math.round(len / 0.95) + 1);
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const at: Vec3 = [a[0] + dx * t, Y0, a[1] + dz * t];
    // the round top is invisible further away: the picket is a plain box
    parts.push(g.detail === 0 ? turn(g, [[0, 0], [0.065, 0], { p: [0.065, h - 0.04], smooth: true }, { p: [0.04, h + 0.02], smooth: true }, [0, h + 0.04]], 6, post, at) : box(g, [0.12, h + 0.04, 0.12], post, at, g.P1));
  }
  parts.push(g.stand(g.paint(g.roundedBox([0.07, 0.12, len], g.P1), rail), [(a[0] + b[0]) / 2, Y0 + h * 0.45, (a[1] + b[1]) / 2], [0, yaw, 0]));
  return g.merge(...parts);
}

/** Food / water bowl: wide bowl, filled; base at pos.y. */
function bowl(g: BuildCtx, r: number, c: C, fill: C, pos: Vec3): Mesh {
  return turn(g, [{ p: [0, 0], c }, [r * 0.8, 0], [r, 0.13], { p: [r * 0.82, 0.13], c: fill }, [0, 0.1]], 10, null, pos);
}

/** Round cushion (puffy rim); base at pos.y. */
function cushion(g: BuildCtx, r: number, c: C, mid: C, pos: Vec3): Mesh {
  return turn(g, [{ p: [0, 0.07], c: mid }, { p: [r * 0.6, 0.07], smooth: true }, { p: [r * 0.8, 0.16], smooth: true, c }, { p: [r, 0.09], smooth: true }, [r * 0.92, 0], [0, 0]], 12, null, pos);
}

/** Paw print: flat pad + three toes (sign decoration); pos: center, faces +z. */
function paw(g: BuildCtx, s: number, c: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const pad = (r: number, px: number, py: number) => g.at(g.paint(g.lathe([[0, 0], { p: [r, 0.02], smooth: true }, { p: [r * 0.7, 0.06], smooth: true }, [0, 0.07]], { segments: seg(g, 8) }), c), [px, py, z], [90, 0, 0]);
  return g.merge(pad(0.11 * s, x, y - 0.03 * s), ...[-1, 0, 1].map((k) => g.lod(0) && pad(0.05 * s, x + k * 0.1 * s, y + 0.12 * s - Math.abs(k) * 0.03 * s)));
}

/** Kennel: body, gable roof (gable end facing front), dark arched door, name plate. pos: base center. */
function doghouse(g: BuildCtx, w: number, h: number, d: number, wall: C, roof: C, hole: C, plate: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [w, h, d], wall, pos, g.P2),
    gableRoof(g, d + 0.24, w + 0.26, w * 0.55, roof, [x, y + h - 0.06, z], "z"),
    arched(g, w * 0.46, h * 0.82, hole, [x, y, z + d / 2 - 0.02]),
    g.lod(0) && box(g, [w * 0.42, 0.12, 0.06], plate, [x, y + h + 0.1, z + d / 2 + 0.1], g.P1 / 2 + 0.02),
  );
}

/** Play tower: deck on four posts topped by a hut with a round window and a pointed roof, ramp descending to the back. */
function playTower(g: BuildCtx, post: C, deck: C, hut: C, roof: C, hole: C, ramp: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const D = 1.0;
  const rampLen = Math.hypot(D + 0.1, 0.95);
  // slope: the back end on the ground, the front end at the deck edge
  const tilt = (Math.atan2(D + 0.1, 0.95) * 180) / Math.PI;
  return g.merge(
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => rod(g, [x + sx * 0.36, y, z + sz * 0.36], [x + sx * 0.36, y + D, z + sz * 0.36], 0.055, post))),
    box(g, [0.92, 0.12, 0.92], deck, [x, y + D, z], g.P1),
    box(g, [0.72, 0.62, 0.66], hut, [x, y + D + 0.1, z - 0.08], g.P2),
    hipRoof(g, 0.92, 0.86, 0.5, roof, [x, y + D + 0.68, z - 0.08]),
    g.at(g.paint(g.lathe([[0, 0], [0.15, 0], [0.15, 0.06], [0, 0.06]], { segments: seg(g, 10) }), hole), [x, y + D + 0.42, z + 0.24], [90, 0, 0]),
    // ramp: descends to the back (-z), with step slats on top
    g.at(g.paint(g.roundedBox([0.36, 0.08, rampLen], g.P1), ramp), [x, y + (D + 0.1) / 2, z - 0.46 - 0.47], [-tilt, 0, 0]),
  );
}

/** Play tunnel lying on its side (along z): striped rings, dark openings. pos: base center. */
function tunnel(g: BuildCtx, r: number, len: number, a: C, b: C, mouth: C, pos: Vec3): Mesh {
  const h = len / 2;
  const nodes: PNode[] = [
    { p: [0, -h], c: mouth },
    { p: [r * 0.75, -h], c: a },
    { p: [r, -h + 0.05], smooth: true },
    { p: [r, -h / 3], c: b },
    { p: [r, h / 3], c: a },
    { p: [r, h - 0.05], smooth: true },
    { p: [r * 0.75, h], c: mouth },
    [0, h],
  ];
  return g.stand(g.lathe(nodes, { segments: seg(g, 12) }), pos, [90, 0, 0]);
}

/** Aviary tower: square body, stacked bird houses with pointed roofs, perches, birds. pos: base. */
function birdTower(g: BuildCtx, H: number, wood: C, house: C, roof: C, hole: C, bird: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const parts: Part[] = [box(g, [0.28, H, 0.28], wood, pos, g.P1), box(g, [0.7, 0.14, 0.7], wood, pos, g.P1)];
  const levels = H > 5 ? [1.6, 2.6, 3.6, 4.6] : [1.6, 2.6, 3.5];
  levels.forEach((ly, i) => {
    const side = i % 2 ? -1 : 1;
    const hx = x + side * 0.24, hy = y + ly;
    parts.push(
      box(g, [0.44, 0.44, 0.4], house, [hx, hy, z], g.P1),
      hipRoof(g, 0.56, 0.52, 0.3, roof, [hx, hy + 0.42, z]),
      g.lod(0) && g.at(g.paint(g.lathe([[0, 0], [0.07, 0], [0.07, 0.05], [0, 0.05]], { segments: 6 }), hole), [hx, hy + 0.24, z + 0.19], [90, 0, 0]),
      rod(g, [x - 0.52 * side, hy - 0.2, z], [x, hy - 0.2, z], 0.03, wood),
      g.lod(0) && blob(g, 0.1, bird, [x - 0.42 * side, hy - 0.06, z], [1, 0.9, 1.25]),
    );
  });
  return g.merge(...parts);
}

/** Tiered fountain: low basin, raised top bowl, spouting water; pos: base. */
function fountain(g: BuildCtx, r: number, stone: C, water: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    turn(g, [{ p: [0, 0], c: stone }, [r, 0], [r, 0.36], [r - 0.1, 0.36], { p: [r - 0.12, 0.26], c: water }, [0, 0.26]], 16, null, pos),
    turn(g, [{ p: [0, 0], c: stone }, [0.11, 0], [0.08, 0.7], [0.32, 0.8], { p: [0.27, 0.86], c: water }, [0, 0.84]], 12, null, [x, y + 0.26, z]),
    g.lod(0) && turn(g, [[0, 0], { p: [0.09, 0.12], smooth: true }, [0.04, 0.3], [0, 0.34]], 8, water, [x, y + 1.08, z]),
  );
}

/** Framed tire jump ring (faces +z); pos: base center. */
function tireJump(g: BuildCtx, R: number, frame: C, tire: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const cy = y + 0.45 + R;
  const top = cy + R + 0.1;
  return g.merge(
    box(g, [0.1, top - y, 0.12], frame, [x - R - 0.18, y, z], g.P1),
    box(g, [0.1, top - y, 0.12], frame, [x + R + 0.18, y, z], g.P1),
    box(g, [2 * R + 0.5, 0.1, 0.12], frame, [x, top, z], g.P1),
    g.at(g.paint(g.torus(R, 0.08), tire), [x, cy, z], [90, 0, 0]),
    g.lod(0) && rod(g, [x, top, z], [x, cy + R + 0.04, z], 0.025, frame),
  );
}

/** A-frame ramp (along x) with colored contact bands at the ends; pos: base center. */
function aFrame(g: BuildCtx, span: number, h: number, w: number, a: C, b: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const len = Math.hypot(span / 2, h);
  const tilt = (Math.atan2(h, span / 2) * 180) / Math.PI;
  const side = (s: number) =>
    g.merge(
      g.at(g.paint(g.roundedBox([len, 0.1, w], g.P1), a), [x + (s * span) / 4, y + h / 2, z], [0, 0, -s * tilt]),
      g.lod(1) && g.at(g.paint(g.roundedBox([len * 0.3, 0.11, w + 0.02], g.P1), b), [x + (s * span * 3) / 8, y + h / 4, z], [0, 0, -s * tilt]),
    );
  return g.merge(side(-1), side(1));
}

// Animal Corner (docs/11 §3.7): L1 corner with a low fence, food bowl -> L2 small kennel, water bowl ->
// L3 play area with a tunnel and climbing -> L4 A aviary tower, perches / B obstacle course, ramp -> L5
// animal garden with a fountain, night lamps and an entrance arch with a paw.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "nature", "pets"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const lawn = g.color("mint", 1);
    const mint = g.color("mint", 2);
    const mintDk = g.color("mint", 3);
    const leaf = g.color("mint", 4);
    const cream = g.color("honey", 1);
    const straw = g.color("honey", 2);
    const gold = g.color("honey", 3);
    const wood = g.color("clay", 2);
    const woodDk = g.color("clay", 3);
    const dark = g.color("clay", 4);
    const sand = g.color("clay", 1);
    const red = g.color("coral", 2);
    const pink = g.color("coral", 1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const birds = S === 1;
    const agility = S === 2;
    const big = L >= 5;

    // --- fence: back-left corner at L1; at L2+ full length along the back and left, plus a back-right section
    if (L === 1) parts.push(fence(g, [-1.86, -1.86], [0.3, -1.86], 0.5, cream, mint), fence(g, [-1.86, -1.4], [-1.86, 0.1], 0.5, cream, mint));
    else parts.push(fence(g, [-1.86, -1.86], [1.86, -1.86], 0.5, cream, mint), fence(g, [-1.86, -1.4], [-1.86, 1.25], 0.5, cream, mint), fence(g, [1.86, -1.4], [1.86, -0.6], 0.5, cream, mint));

    // shade tree (back left), cushion and the first pet point
    const th = big ? 2.4 : 1.75;
    parts.push(
      turn(g, [[0, 0], [0.14, 0], [0.08, th], [0, th]], 7, woodDk, [-1.3, Y0, -1.3]),
      g.at(g.paint(g.asym(g.lumpy(g.lathe([[0, 0], { p: [0.42, 0.06], smooth: true }, { p: [0.6, 0.5], smooth: true }, { p: [0.45, 0.92], smooth: true }, [0, 1.05]], { segments: seg(g, 12) }), 0.05, 3.5)), leaf), [-1.3, Y0 + th - 0.2, -1.3]),
      cushion(g, 0.4, straw, cream, [-1.0, Y0, -0.5]),
    );
    pts.push(pt("pet_1", "pet", [-1.0, Y0 + 0.12, -0.5], 135));

    // food bowl (L1), water bowl (L2+), toy ball; friendship path point
    parts.push(bowl(g, 0.17, red, sand, [0.15, Y0, -0.3]), L >= 2 && bowl(g, 0.17, mintDk, mint, [0.55, Y0, -0.35]), g.lod(0) && blob(g, 0.1, red, [0.8, Y0 + 0.1, 0.55]));
    pts.push(pt("work_1", "work", [0.35, Y0, 0.25], 180));

    // bird feeder (front right corner; joins the tower in the Bird House, replaced by a lantern at L5)
    const fx = 1.55, fz = 1.5;
    if (!birds && !big) {
      parts.push(
        rod(g, [fx, Y0, fz], [fx, Y0 + 1.25, fz], 0.05, woodDk),
        box(g, [0.46, 0.08, 0.46], wood, [fx, Y0 + 1.22, fz], g.P1),
        g.lod(0) && blob(g, 0.13, gold, [fx, Y0 + 1.33, fz], [1.3, 0.45, 1.3]),
        hipRoof(g, 0.52, 0.52, 0.26, red, [fx, Y0 + 1.55, fz]),
        g.lod(0) && rod(g, [fx - 0.19, Y0 + 1.28, fz - 0.19], [fx - 0.19, Y0 + 1.55, fz - 0.19], 0.03, woodDk),
        g.lod(0) && rod(g, [fx + 0.19, Y0 + 1.28, fz + 0.19], [fx + 0.19, Y0 + 1.55, fz + 0.19], 0.03, woodDk),
      );
    }

    // --- L2+: kennel and the doormat in front of it (pet point)
    if (L >= 2) {
      parts.push(doghouse(g, 0.95, 0.78, 0.85, straw, red, dark, cream, [1.05, Y0, -1.15]), g.lod(0) && paw(g, 0.9, cream, [1.05, Y0 + 1.12, -0.62]));
      pts.push(pt("pet_2", "pet", [1.05, Y0, -0.4], 0));
    }

    // --- L3+: play tower (left) and play tunnel (right edge, along z)
    if (L >= 3) {
      parts.push(playTower(g, woodDk, wood, straw, red, dark, mint, [-0.3, Y0, 0.35]), tunnel(g, 0.3, 1.3, red, gold, dark, [1.58, Y0, 0.55]));
      pts.push(pt("pet_3", "pet", [-0.3, Y0, 0.35], 90), pt("work_2", "work", [1.58, Y0, -0.4], 0));
    }

    // --- L4: bench (sit), A aviary tower + perches, B obstacle course
    if (L >= 4) {
      parts.push(bench(g, 0.8, wood, woodDk, [-1.5, Y0, 1.45]));
      pts.push(pt("sit_1", "sit", [-1.5, Y0 + 0.35, 1.45], 0));
    }
    if (birds) {
      parts.push(birdTower(g, big ? 5.4 : 4.2, woodDk, straw, red, dark, gold, [-0.25, Y0, -1.4]));
      // perches: two T-shaped poles with birds on them
      for (const [tx, tz, h] of [
        [0.55, 0.65, 1.35],
        [1.05, 0.35, 1.0],
      ] as const) {
        parts.push(rod(g, [tx, Y0, tz], [tx, Y0 + h, tz], 0.045, woodDk), rod(g, [tx - 0.28, Y0 + h, tz], [tx + 0.28, Y0 + h, tz], 0.03, wood), g.lod(0) && blob(g, 0.1, pink, [tx + 0.12, Y0 + h + 0.12, tz], [1, 0.9, 1.25]));
      }
    }
    if (agility) {
      parts.push(
        aFrame(g, 1.3, 1.55, 0.7, mint, red, [-1.25, Y0, 0.6]),
        tireJump(g, 0.3, cream, red, [0.8, Y0, 0.62]),
        // jump bars: two low fences in front of the kennel
        box(g, [0.08, 0.45, 0.08], cream, [-0.25, Y0, -1.2], g.P1),
        box(g, [0.08, 0.45, 0.08], cream, [0.3, Y0, -1.2], g.P1),
        box(g, [0.62, 0.07, 0.08], red, [0.02, Y0 + 0.34, -1.2], g.P1),
        // start arch: two posts, striped banner, paw
        box(g, [0.1, 2.15, 0.1], woodDk, [0.32, Y0, -0.5], g.P1),
        box(g, [0.1, 2.15, 0.1], woodDk, [1.85, Y0, -0.5], g.P1),
        box(g, [1.62, 0.48, 0.1], mint, [1.085, Y0 + 1.62, -0.5], g.P1),
        box(g, [1.62, 0.12, 0.12], red, [1.085, Y0 + 1.6, -0.48], g.P1),
        paw(g, 1.0, cream, [1.085, Y0 + 1.86, -0.42]),
      );
    }

    // --- L5: fountain, night lamps, entrance arch with a paw
    if (big) {
      const glow = g.emit("warm");
      parts.push(
        fountain(g, 0.5, cream, mint, [0.62, Y0, 1.25]),
        ...[DX - 0.62, DX + 0.62].map((x) => box(g, [0.22, 2.0, 0.22], cream, [x, Y0, 1.8], g.P1)),
        box(g, [1.6, 0.42, 0.16], red, [DX, Y0 + 2.0, 1.8], g.P1),
        paw(g, 1.3, cream, [DX, Y0 + 2.21, 1.88]),
        ...[DX - 0.62, DX + 0.62].map((x) => g.markLight(box(g, [0.2, 0.2, 0.2], glow, [x, Y0 + 2.42, 1.8], g.P1), `lamp_${x < DX ? "l" : "r"}`, [x, Y0 + 2.52, 1.8])),
        g.markLight(g.merge(rod(g, [1.7, Y0, 1.75], [1.7, Y0 + 1.5, 1.75], 0.05, woodDk), box(g, [0.2, 0.24, 0.2], glow, [1.7, Y0 + 1.5, 1.75], g.P1)), "lamp_c", [1.7, Y0 + 1.62, 1.75]),
        g.lod(0) && bush(g, 0.24, leaf, [-1.68, Y0, -0.02]),
      );
      pts.push(pt("resident_1", "resident", [0.0, Y0, 1.0], 90));
    }

    const path = pathStones(g, sand, DX, 1.7, 0.95, 2);
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], lawn), path), parts, pts);
  },
});
