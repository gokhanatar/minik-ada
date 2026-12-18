import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  bench,
  box,
  crate,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  roundWindow,
  windowPane,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.nature.pier_01";

/** Top of the deck (m); the water surface is at y = 0. */
const DY = 0.32;

/** Lathe segments: n at LOD0, 40% of that further away (open-segment lathes do not reduce automatically with detail). */
const seg = (g: BuildCtx, n: number) => (g.detail === 0 ? n : Math.max(4, Math.round(n * 0.4)));

/** Lathe piece: the profile revolves around the y axis, base at pos.y. */
function turn(g: BuildCtx, nodes: readonly PNode[], n: number, c: C | null, pos: Vec3, rot?: Vec3): Mesh {
  const m = g.lathe(nodes, { segments: seg(g, n) });
  return g.stand(c ? g.paint(m, c) : m, pos, rot);
}

/** Pile: round post rising from the water (y = 0). */
function piling(g: BuildCtx, r: number, h: number, c: C, x: number, z: number): Mesh {
  return turn(g, [[0, 0], [r, 0], { p: [r, h - 0.03], smooth: true }, [0, h]], 6, c, [x, 0, z]);
}

/** Deck section: plank top with beams and piles beneath (x0..x1, z0 > z1). */
function deck(g: BuildCtx, x0: number, x1: number, z0: number, z1: number, plank: C, beam: C): Mesh {
  const w = x1 - x0, d = z0 - z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const parts: Mesh[] = [box(g, [w, 0.1, d], plank, [cx, DY - 0.1, cz], g.P1)];
  const n = Math.max(2, Math.ceil(d / 1.0) + 1);
  for (let i = 0; i < n; i++) {
    const z = z0 - 0.12 - ((d - 0.24) * i) / (n - 1);
    parts.push(piling(g, 0.075, DY - 0.08, beam, x0 + 0.1, z), piling(g, 0.075, DY - 0.08, beam, x1 - 0.1, z));
  }
  // edge board: gives the top thickness and an outline
  if (g.lod(0)) parts.push(box(g, [0.08, 0.12, d], beam, [x1 - 0.04, DY - 0.14, cz], g.P1 / 2 + 0.02));
  return g.merge(...parts);
}

/** Log raft: logs lying along z, two cross boards on top. Base at y = 0 (water surface). */
function raft(g: BuildCtx, cx: number, cz: number, w: number, len: number, log: C, band: C): Mesh {
  const n = Math.max(2, Math.round(w / 0.27));
  const r = 0.12;
  const out: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const x = cx - w / 2 + r + ((w - 2 * r) * i) / (n - 1);
    out.push(rod(g, [x, r, cz - len / 2 + r], [x, r, cz + len / 2 - r], r, log));
  }
  for (const s of [-1, 1]) out.push(box(g, [w + 0.04, 0.06, 0.16], band, [cx, 0.2, cz + s * (len / 2 - 0.28)], g.P1 / 2 + 0.02));
  return g.merge(...out);
}

/** Bollard (for tying ropes): bellied cast iron; base at pos.y. */
function bollard(g: BuildCtx, c: C, pos: Vec3): Mesh {
  return turn(g, [[0, 0], [0.12, 0], { p: [0.09, 0.12], smooth: true }, [0.1, 0.2], { p: [0.14, 0.24], smooth: true }, [0.12, 0.3], [0, 0.31]], 8, c, pos);
}

/** Buoy / net float: two-color egg; base at pos.y. */
function buoy(g: BuildCtx, r: number, a: C, b: C, pos: Vec3): Mesh {
  return turn(g, [{ p: [0, 0], c: a }, { p: [r * 0.9, r * 0.4], smooth: true }, { p: [r, r * 0.9], smooth: true, c: b }, { p: [r * 0.7, r * 1.55], smooth: true, c: a }, [0, r * 1.75]], 8, null, pos);
}

/** Small fish (aquarium decoration): body + tail. */
function fish(g: BuildCtx, s: number, c: C, pos: Vec3, yaw: number): Mesh {
  const body = g.scale(g.lathe([[0, -0.1], { p: [0.06, -0.04], smooth: true }, { p: [0.05, 0.05], smooth: true }, [0, 0.1]], { segments: seg(g, 6) }), [0.6, 1, 1]);
  const tail = g.at(g.lathe([[0, 0], [0.05, 0.06], [0, 0.07]], { segments: 4 }), [0, 0.08, 0]);
  return g.at(g.scale(g.paint(g.merge(body, tail), c), s), pos, [90, yaw, 0]);
}

/** Post lantern: thick post, glowing lantern box, pointed cap; light marker. pos: base. */
function lanternPost(g: BuildCtx, h: number, post: C, cap: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  return g.markLight(
    g.merge(
      box(g, [0.3, 0.12, 0.3], cap, pos, g.P1),
      box(g, [0.18, h, 0.18], post, pos, g.P1),
      box(g, [0.36, 0.42, 0.36], glow, [x, y + h, z], g.P1),
      hipRoof(g, 0.46, 0.46, 0.3, cap, [x, y + h + 0.4, z]),
      g.lod(0) && rod(g, [x + 0.02, y + h - 0.35, z], [x + 0.32, y + h - 0.35, z], 0.03, post),
    ),
    id,
    [x, y + h + 0.21, z],
  );
}

/** Rowboat: flattened egg hull, inner seat, oar. pos: base center, extends along z. */
function boat(g: BuildCtx, hull: C, rim: C, seat: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const top = 0.1;
  let m = g.scale(g.sphere(0.24), [1.2, 0.95, 3.0]);
  m = g.warp(m, ([px, py, pz]) => [px, Math.min(py, top), pz]);
  return g.merge(
    g.stand(g.paint(m, hull), pos),
    box(g, [0.46, 0.08, 1.5], rim, [x, y + 0.3, z], g.P1),
    box(g, [0.5, 0.07, 0.18], seat, [x, y + 0.3, z - 0.1], g.P1 / 2 + 0.02),
    g.lod(0) && rod(g, [x - 0.12, y + 0.42, z + 0.45], [x + 0.18, y + 0.38, z - 0.55], 0.03, seat),
  );
}

// Pier (docs/11 §3.7): L1 short wooden pier, one bollard -> L2 small hut at the
// end -> L3 long pier, post lantern -> L4 A boathouse with a rowboat, net drying
// / B diving tower, ladder -> L5 large pier with an aquarium pool and a two-story
// hut. Lot 2x5: the front row (z 1.5..2.5) is land, the rest is water (y = 0).
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "nature", "pier", "fishing"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const sand = g.color("clay", 1);
    const plank = g.color("clay", 2);
    const beam = g.color("clay", 3);
    const stoneLt = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const iron = g.color("pebble", 3);
    const red = g.color("coral", 2);
    const redDk = g.color("coral", 3);
    const pink = g.color("coral", 1);
    const wall = g.color("sky", 1);
    const glass = g.color("sky", 2);
    const sea = g.color("sky", 3);
    const glow = g.emit("warm");
    const fine = g.lod(1);
    const DX = -0.5;
    const XC = -0.3;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const boatSpec = S === 1;
    const dive = S === 2;
    const big = L >= 5;

    // --- land end: stone footing, step, crate and bucket; old mooring piles in the far water corners
    parts.push(
      box(g, [1.3, DY, 0.42], stone, [XC, 0, 1.68], g.P1),
      box(g, [0.7, DY - 0.1, 0.24], stoneLt, [DX, 0, 2.0], g.P1),
      piling(g, 0.1, 0.62, beam, -0.88, -2.39),
      piling(g, 0.1, 0.48, beam, 0.88, -2.39),
      g.lod(0) && turn(g, [[0, 0], [0.09, 0], [0.09, 0.05], [0, 0.05]], 8, sand, [-0.88, 0.6, -2.39]),
    );
    parts.push(
      crate(g, 0.36, plank, beam, [0.55, Y0, 2.05], 12),
      turn(g, [{ p: [0, 0], c: iron }, [0.13, 0], [0.16, 0.26], { p: [0.14, 0.26], c: sea }, [0, 0.22]], 10, null, [0.55, Y0 + 0.36, 2.05]),
    );

    // --- deck: short at L1, up to the hut at L2, long with an end platform on the right at L3+; raft moored in the far water at L1-L2
    const end = L === 1 ? -0.6 : L === 2 ? -1.45 : -2.35;
    if (L <= 2) {
      const rz0 = L === 1 ? -1.0 : -1.62, rz1 = -2.3;
      parts.push(raft(g, 0, (rz0 + rz1) / 2, 1.4, rz0 - rz1, beam, plank), rod(g, [XC + 0.45, DY - 0.05, end + 0.12], [0.3, 0.24, rz0 + 0.1], 0.025, sand));
    }
    parts.push(deck(g, XC - 0.55, XC + 0.55, 1.62, end, plank, beam));
    if (L >= 3) parts.push(deck(g, XC + 0.55, 0.85, -1.6, -2.35, plank, beam));
    if (L === 1) {
      parts.push(
        bollard(g, iron, [XC + 0.38, DY, -0.1]),
        // fishing rod: rod planted in the planks with a float at its tip
        rod(g, [XC - 0.4, DY, -0.2], [XC - 0.3, DY + 1.3, -0.75], 0.025, beam),
        buoy(g, 0.07, red, stoneLt, [XC - 0.25, 0, -0.85]),
      );
      pts.push(pt("work_1", "work", [XC - 0.1, DY, -0.3], 180));
    } else {
      parts.push(bollard(g, iron, [0.1, DY, 1.3]), bench(g, big ? 0.95 : 0.62, plank, beam, [-0.65, DY, big ? 0.2 : 0], 90));
      pts.push(pt("work_1", "work", [0.0, DY, 0.15], 90));
      if (big) pts.push(pt("sit_1", "sit", [-0.67, DY + 0.35, -0.05], 90), pt("sit_2", "sit", [-0.67, DY + 0.35, 0.45], 90));
      else pts.push(pt("sit_1", "sit", [-0.67, DY + 0.35, 0], 90));
    }

    // --- L2+: hut at the end (gable end faces the land); taller at L3, two stories and a roof kiosk at L5
    if (L >= 2) {
      const hutW = big ? 1.2 : 1.0, hutD = big ? 1.1 : 1.0;
      const hutH = big ? 3.0 : L >= 3 ? 2.1 : 1.6;
      const hx = -0.33, hz = -0.95;
      const fz = hz + hutD / 2;
      const top = DY + hutH;
      const rise = big ? 0.8 : 0.7;
      parts.push(
        box(g, [hutW, hutH, hutD], wall, [hx, DY, hz], g.P2),
        box(g, [hutW + 0.06, 0.1, hutD + 0.06], stoneLt, [hx, DY + 1.0, hz], g.P1),
        gableRoof(g, hutD + 0.24, hutW + 0.06, rise, red, [hx, top - 0.06, hz], "z"),
        arched(g, 0.62, 1.3, beam, [hx - 0.12, DY, fz]),
        roundWindow(g, 0.16, glass, [hx + hutW / 2, DY + 1.25, hz], 90, stoneLt),
      );
      if (L >= 3) parts.push(windowPane(g, 0.36, 0.4, glass, [hx + 0.3, DY + 1.35, fz], 0, stoneLt));
      if (big) {
        // second story: floor band, lit windows, kiosk and flag on the ridge
        parts.push(
          box(g, [hutW + 0.06, 0.1, hutD + 0.06], stoneLt, [hx, DY + 2.0, hz], g.P1),
          windowPane(g, 0.4, 0.5, glow, [hx - 0.25, DY + 2.25, fz]),
          windowPane(g, 0.4, 0.5, glow, [hx + 0.28, DY + 2.25, fz]),
          box(g, [0.46, 0.5, 0.46], wall, [hx, top + 0.4, hz], g.P1),
          hipRoof(g, 0.6, 0.6, 0.34, redDk, [hx, top + 0.88, hz], stoneLt),
          rod(g, [hx + 0.2, top + 0.9, hz - 0.2], [hx + 0.2, top + 1.7, hz - 0.2], 0.03, beam),
          box(g, [0.42, 0.28, 0.05], red, [hx + 0.42, top + 1.36, hz - 0.2], g.P1 / 2 + 0.02),
        );
      }
    }

    // --- L3+: post lantern at the left end, buoys in the water
    if (L >= 3) {
      parts.push(lanternPost(g, big ? 3.6 : 3.1, beam, redDk, glow, [-0.68, DY, -2.12], "lamp_end"), buoy(g, 0.13, red, stoneLt, [0.62, 0, -1.2]), fine && buoy(g, 0.11, red, stoneLt, [0.7, 0, 1.0]));
      pts.push(pt("look_1", "look", [-0.3, DY, -2.05], 180));
    }

    // --- L4-A: boathouse (back wall, side screen, gable roof), net drying on the end platform
    if (boatSpec) {
      const bx = 0.64, bz0 = -1.25, bz1 = 0.3, bh = 2.1;
      const bmid = (bz0 + bz1) / 2;
      parts.push(
        ...[0.38, 0.9].map((x) => box(g, [0.12, bh, 0.12], beam, [x, 0, bz1 - 0.06], g.P1)),
        box(g, [0.64, bh - 0.05, 0.12], plank, [bx, 0, bz0 + 0.06], g.P1),
        box(g, [0.08, 1.4, bz1 - bz0 - 0.1], plank, [0.9, 0.7, bmid], g.P1),
        gableRoof(g, bz1 - bz0 + 0.1, 0.66, 0.42, red, [bx, bh - 0.04, bmid], "z"),
        boat(g, red, stoneLt, plank, [bx, 0, -0.45]),
        g.lod(0) && rod(g, [0.36, DY, -0.1], [0.5, DY - 0.05, -0.2], 0.03, sand),
        // net drying: two posts, top beam, hanging net and floats
        box(g, [0.1, 1.6, 0.1], beam, [0.35, DY, -2.2], g.P1),
        box(g, [0.1, 1.6, 0.1], beam, [0.88, DY, -2.2], g.P1),
        box(g, [0.66, 0.1, 0.12], beam, [0.615, DY + 1.57, -2.2], g.P1),
        box(g, [0.46, 0.8, 0.06], stoneLt, [0.615, DY + 0.72, -2.2], g.P1),
        ...[0.5, 0.73].map((x) => buoy(g, 0.07, red, pink, [x, DY + 1.42, -2.15])),
      );
      pts.push(pt("work_2", "work", [0.08, DY, -0.2], 90));
    }

    // --- L4-B: diving tower on the end platform (climbing ladder, diving board), ladder down into the water
    if (dive) {
      const tx = 0.6, tz = -2.0, H = big ? 3.3 : 2.8;
      parts.push(
        box(g, [0.5, H, 0.5], plank, [tx, DY, tz], g.P2),
        box(g, [0.7, 0.12, 0.7], beam, [tx, DY + H, tz], g.P1),
        box(g, [0.7, 0.5, 0.08], red, [tx, DY + H + 0.1, tz - 0.31], g.P1),
        box(g, [0.08, 0.5, 0.62], stoneLt, [tx + 0.31, DY + H + 0.1, tz], g.P1),
        box(g, [0.26, 0.07, 0.75], stoneLt, [tx, DY + H - 0.02, tz + 0.65], g.P1),
        rod(g, [tx - 0.3, DY, tz - 0.12], [tx - 0.3, DY + H, tz - 0.12], 0.03, iron),
        rod(g, [tx - 0.3, DY, tz + 0.12], [tx - 0.3, DY + H, tz + 0.12], 0.03, iron),
        ...[0.5, 1.1, 1.7, 2.3, 2.9].filter((v) => v < H).map((v) => box(g, [0.06, 0.06, 0.3], iron, [tx - 0.3, DY + v, tz], g.P1 / 2 + 0.02)),
        rod(g, [0.25, DY + 0.5, -1.2], [0.25, 0.06, -1.2], 0.03, iron),
        rod(g, [0.25, DY + 0.5, -0.9], [0.25, 0.06, -0.9], 0.03, iron),
      );
      pts.push(pt("work_2", "work", [tx, DY + H + 0.12, tz], 0));
    }

    // --- L5: aquarium pool in the water on the right (glass wall, stone rim, fish inside)
    if (big) {
      const ax = 0.62, az = 0.92;
      parts.push(
        box(g, [0.6, 0.62, 1.0], glass, [ax, 0, az], g.P1),
        box(g, [0.66, 0.1, 1.06], stoneLt, [ax, 0.62, az], g.P1),
        box(g, [0.5, 0.05, 0.9], sea, [ax, 0.66, az], g.P1 / 2 + 0.02),
        fish(g, 1.2, red, [ax - 0.08, 0.38, az + 0.53], 90),
        fish(g, 1.0, pink, [ax - 0.33, 0.3, az + 0.15], 0),
        g.lod(0) && fish(g, 0.9, redDk, [ax - 0.33, 0.45, az - 0.25], 180),
      );
      pts.push(pt("resident_1", "resident", [0.05, DY, 0.85], 90));
    }

    // land paving only on land cells; stepping stones from the door to the pier
    const yard = g.merge(g.stand(g.paint(g.roundedBox([1.96, Y0, 0.98], g.P1), sand), [0, 0, 1.99]), pathStones(g, stoneLt, DX, 2.22, 2.22, 1));
    return finish(g, ID, p, yard, parts, pts);
  },
});
