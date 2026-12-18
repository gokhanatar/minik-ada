import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec2, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  bench,
  box,
  bush,
  cyl,
  dome,
  finish,
  lv,
  pathStones,
  pt,
  rod,
  roundWindow,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.knowledge.observatory_01";

/** Low-segment round body (drum, tower, plinth); base at pos.y. */
function drum(g: BuildCtx, r: number, h: number, c: C, pos: Vec3, segs = 10): Mesh {
  const m = g.lathe([[0, 0], { p: [r, 0], r: g.P1 }, { p: [r, h], r: g.P1 }, [0, h]], { segments: g.detail === 0 ? segs : Math.max(5, Math.round(segs / 2)) });
  return g.stand(g.paint(m, c), pos);
}

/** Fixed-segment arc nodes. */
function arcN(g: BuildCtx, c: Vec2, r: number, a0: number, a1: number, segs: number): PNode[] {
  const n = g.detail === 0 ? segs : Math.max(2, Math.ceil(segs / 2));
  const out: PNode[] = [];
  for (let k = 0; k <= n; k++) {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    const dir: Vec2 = [Math.cos(a), Math.sin(a)];
    out.push({ p: [c[0] + dir[0] * r, c[1] + dir[1] * r], n: a1 > a0 ? dir : [-dir[0], -dir[1]] });
  }
  return out;
}

/** Truncated-cone tube along a -> b (telescope body, light beam). */
function tube(g: BuildCtx, a: Vec3, b: Vec3, rA: number, rB: number, c: C, bevel?: number): Mesh {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const pitch = (Math.acos(Math.max(-1, Math.min(1, d[1] / len))) * 180) / Math.PI;
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  const m = g.paint(g.cylinder(rB, rA, len, bevel), c);
  return g.at(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [pitch, yaw, 0]);
}

/** Dome slit: dark strip on the dome surface running from the front to the top. center: dome base center. */
function slit(g: BuildCtx, R: number, w: number, c: C, center: Vec3, a0 = 18, a1 = 96): Mesh {
  // end nodes stay as corners (no normals); the side faces are sharp
  const sharp = (q: PNode[]): PNode[] => q.map((n, i) => (i === 0 || i === q.length - 1) && typeof n === "object" && "p" in n ? n.p : n);
  const outline: PNode[] = [...sharp(arcN(g, [0, 0], R + 0.035, a0, a1, 6)), ...sharp(arcN(g, [0, 0], R - 0.12, a1, a0, 6))];
  const m = g.rotate(g.paint(g.extrude(outline, w, { bevel: g.P1 }), c), [0, -90, 0]);
  return g.at(m, center);
}

/** Garden telescope: tripod, hub, tilted brass tube. pos: tripod base; the telescope points toward -z and upward. */
function telescope(g: BuildCtx, brass: C, leg: C, dark: C, pos: Vec3, s = 1, yaw = 0): Mesh {
  const hub = 1.0 * s;
  const legs = g.lod(1)
    ? [0, 120, 240].map((a) => {
        const t = ((a + 30) * Math.PI) / 180;
        return rod(g, [0, hub, 0], [Math.sin(t) * 0.36 * s, 0.03, Math.cos(t) * 0.36 * s], 0.03, leg);
      })
    : [box(g, [0.1, hub, 0.1], leg, [0, 0, 0], g.P1)];
  const m = g.merge(
    ...legs,
    ball(g, 0.08 * s, dark, [0, hub, 0]),
    tube(g, [0, hub + 0.02 - 0.22 * s, 0.42 * s], [0, hub + 0.48 * s, -0.36 * s], 0.07 * s, 0.12 * s, brass, g.P1),
    tube(g, [0, hub - 0.2 * s, 0.38 * s], [0, hub - 0.26 * s, 0.48 * s], 0.035 * s, 0.035 * s, dark, g.P1 / 2 + 0.02),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Star chart table: tilted top with a lavender chart and brass compasses on it. */
function chartDesk(g: BuildCtx, wood: C, chart: C, brass: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.7, 0.62, 0.46], wood, pos, g.P2),
    box(g, [0.78, 0.07, 0.54], chart, [x, y + 0.64, z], g.P1, [-10, 0, 0]),
    g.lod(0) && ball(g, 0.05, brass, [x + 0.2, y + 0.74, z - 0.05]),
    g.lod(0) && ball(g, 0.04, brass, [x - 0.15, y + 0.73, z + 0.05]),
  );
}

/** Weathervane post: thin post, four-armed direction cross, arrow vane, cup anemometer. pos: base. */
function windMast(g: BuildCtx, h: number, iron: C, vane: C, cup: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const t = y + h;
  return g.merge(
    rod(g, [x, y, z], [x, t, z], 0.035, iron),
    rod(g, [x - 0.22, t - 0.35, z], [x + 0.22, t - 0.35, z], 0.022, iron),
    rod(g, [x, t - 0.35, z - 0.22], [x, t - 0.35, z + 0.22], 0.022, iron),
    box(g, [0.42, 0.09, 0.09], vane, [x, t - 0.07, z], g.P1 / 2 + 0.02, [0, 25, 0]),
    box(g, [0.09, 0.22, 0.18], vane, [x - 0.16, t - 0.14, z + 0.07], g.P1 / 2 + 0.02, [0, 25, 0]),
    ball(g, 0.05, cup, [x, t + 0.03, z]),
    ...(g.lod(1) ? [0, 120, 240].map((a) => ball(g, 0.06, cup, [x + Math.sin((a * Math.PI) / 180) * 0.17, t - 0.65, z + Math.cos((a * Math.PI) / 180) * 0.17], [1, 0.7, 1])) : []),
    rod(g, [x - 0.17, t - 0.65, z], [x + 0.17, t - 0.65, z], 0.015, iron),
  );
}

// Observatory (docs/11 §3.7): L1 telescope on a stone platform -> L2 small dome -> L3 rotating dome
// with a slit opening and a telescope poking out -> L4 A hemispherical planetarium / B weather
// station with a weathervane and balloon -> L5 twin domes, night light beam. The main structure is
// at back left; the right side is left for the wings.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "knowledge", "observatory"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const sky = g.color("sky", 2);
    const skyDk = g.color("sky", 3);
    const night = g.color("sky", 4);
    const ground = g.color("pebble", 1);
    const stone = g.color("honey", 1);
    const stone2 = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const iron = g.color("pebble", 4);
    const cream = g.color("sky", 1);
    const gold = g.color("honey", 2);
    const brass = g.color("honey", 3);
    const wood = g.color("honey", 4);
    const lav = g.color("lavender", 1);
    const lav2 = g.color("lavender", 2);
    const lav3 = g.color("lavender", 3);
    const lavDk = g.color("lavender", 4);
    const pane = L >= 5 ? g.emit("warm") : night;
    const fine = g.lod(1);
    const parts: Part[] = [];
    const pts: Pt[] = [];
    // main structure center (back left)
    const mx = -0.5, mz = -0.55;
    let path: Part;

    if (L === 1) {
      // stone platform, front step, large telescope on a stone base in the middle; chart stand beside it
      const ph = 0.34;
      parts.push(
        drum(g, 0.9, ph, stone2, [mx, Y0, mz], 12),
        box(g, [0.8, ph * 0.5, 0.36], stoneDk, [mx, Y0, mz + 0.98], g.P1),
        drum(g, 0.18, 0.55, stone, [mx, Y0 + ph, mz], 6),
        cyl(g, 0.22, 0.26, 0.1, brass, [mx, Y0 + ph + 0.52, mz], undefined, g.P1),
        tube(g, [mx, Y0 + ph + 0.85, mz + 0.35], [mx + 0.15, Y0 + ph + 1.85, mz - 0.55], 0.12, 0.2, brass, g.P1),
        ball(g, 0.12, iron, [mx, Y0 + ph + 0.78, mz + 0.05]),
        tube(g, [mx, Y0 + ph + 0.74, mz + 0.34], [mx, Y0 + ph + 0.62, mz + 0.48], 0.05, 0.05, iron, g.P1 / 2 + 0.02),
        // ring railing: four short stone bollards with brass balls on top
        ...[45, 135, 225, 315].map((a) => {
          const t = (a * Math.PI) / 180;
          return box(g, [0.14, 0.42, 0.14], stone, [mx + Math.sin(t) * 0.76, Y0 + ph, mz + Math.cos(t) * 0.76], g.P1);
        }),
        ...[45, 315].map((a) => ball(g, 0.08, gold, [mx + Math.sin((a * Math.PI) / 180) * 0.76, Y0 + ph + 0.48, mz + Math.cos((a * Math.PI) / 180) * 0.76])),
        chartDesk(g, wood, lav2, brass, [0.95, Y0, -0.3]),
        fine && bush(g, 0.3, lav3, [1.1, Y0, 1.05]),
        fine && bush(g, 0.24, lav2, [-1.2, Y0, 1.1]),
      );
      path = pathStones(g, stone2, -0.25, 1.22, 0.7, 2);
      pts.push(pt("look_1", "look", [mx, Y0 + ph, mz + 0.55], 180));
    } else {
      // L2+: stone plinth, round body, brass ring, sky-blue dome
      const tall = L >= 3;
      const r = tall ? 0.82 : 0.7;
      const h = L >= 5 ? 2.8 : tall ? 2.2 : 1.5;
      const ph = 0.25;
      const base = Y0 + ph;
      const top = base + h;
      const R = r + 0.04;
      const fz = mz + r;
      parts.push(
        drum(g, 0.92, ph, stone2, [mx, Y0, mz], 12),
        drum(g, r, h, stone, [mx, base, mz], tall ? 12 : 10),
        drum(g, r + 0.06, 0.14, stoneDk, [mx, base, mz], 10),
        drum(g, r + 0.08, 0.14, brass, [mx, top - 0.04, mz], 12),
        dome(g, R, sky, [mx, top + 0.08, mz]),
        arched(g, 0.56, 1.12, lav3, [mx + 0.05, base, fz - 0.04]),
        box(g, [0.7, 0.12, 0.3], stoneDk, [mx + 0.05, Y0 + 0.13, fz + 0.15], g.P1),
        roundWindow(g, 0.14, pane, [mx - 0.55, base + 1.0, mz + 0.5], 0),
        ball(g, 0.08, gold, [mx, top + 0.08 + R + 0.04, mz]),
      );
      if (tall) {
        // rotating dome: slit strip, telescope poking out of the slit; second row of windows on the body
        parts.push(
          slit(g, R, 0.3, lavDk, [mx, top + 0.08, mz]),
          tube(g, [mx, top + 0.08 + R * 0.55, mz + R * 0.5], [mx, top + 0.08 + R * 1.05, mz + R * 1.0], 0.1, 0.15, brass, g.P1),
          windowPane(g, 0.3, 0.46, pane, [mx + r, base + 1.35, mz], 90),
          roundWindow(g, 0.14, pane, [mx + 0.45, base + 1.75, mz + 0.66], 0),
        );
      }
      if (L >= 5) {
        // upper balcony band, lit windows, light beam from the slit to the sky
        parts.push(
          drum(g, r + 0.1, 0.12, stoneDk, [mx, base + 2.0, mz], 12),
          roundWindow(g, 0.14, pane, [mx - 0.2, base + 2.4, mz + 0.79], 0),
          tube(g, [mx, top + 0.08 + R * 1.0, mz + R * 0.4], [mx + 0.25, top + 3.0, mz + 0.55], 0.12, 0.42, g.emit("cool"), g.P1),
        );
      }
      // garden telescope at front left, bench at front right, stepping stones to the door
      parts.push(telescope(g, brass, wood, iron, [-1.05, Y0, 0.85], 1, 0), bench(g, 0.9, lav2, wood, [0.75, Y0, 1.24]));
      pts.push(pt("look_1", "look", [-1.05, Y0, 1.36], 180), pt("sit_1", "sit", [0.75, Y0 + 0.35, 1.27], 0));
      path = pathStones(g, stone2, -0.1, 1.22, 0.72, 2);
      if (L <= 3) parts.push(fine && bush(g, 0.3, lav3, [1.15, Y0, -1.1]));
      if (L <= 3) parts.push(chartDesk(g, wood, lav2, brass, [0.95, Y0, -0.3]));
      if (L === 3) pts.push(pt("work_1", "work", [0.95, Y0, 0.25], 180));
      if (L >= 4) pts.push(pt("resident_1", "resident", [mx + 0.05, Y0, 0.78], 0));
      if (S === 1) {
        // hemispherical planetarium: low body, lavender dome, star speckles, arched entrance
        const px = 0.88, pz = -0.3, pr = 0.56, phh = 1.5;
        parts.push(
          drum(g, pr, phh, lav, [px, Y0, pz], 12),
          drum(g, pr + 0.04, 0.12, gold, [px, Y0 + phh - 0.04, pz], 12),
          dome(g, pr + 0.02, lav2, [px, Y0 + phh + 0.06, pz]),
          // entrance porch: small mass projecting forward, brass cap
          box(g, [0.5, 1.2, 0.5], lav, [px - 0.05, Y0, pz + pr + 0.1], g.P1),
          box(g, [0.58, 0.12, 0.58], gold, [px - 0.05, Y0 + 1.16, pz + pr + 0.1], g.P1),
          arched(g, 0.34, 0.8, lavDk, [px - 0.05, Y0 + 0.02, pz + pr + 0.35]),
          ball(g, 0.07, cream, [px, Y0 + phh + pr + 0.1, pz]),
          ...(g.lod(0) ? ([[-0.25, 1.8, 0.3], [0.2, 1.95, 0.25], [0.32, 1.7, -0.05], [-0.05, 2.1, -0.1]] as const).map(([dx, y, dz]) => ball(g, 0.045, cream, [px + dx, Y0 + y, pz + dz])) : []),
        );
        pts.push(pt("work_1", "work", [px - 0.05, Y0, 0.86], 180));
      } else if (S === 2) {
        // weather station: stone measurement hut (domed tower at L5), weathervane on the roof, tethered balloon
        const hx = 0.95, hz = -0.6, hh = L >= 5 ? 2.4 : 2.0;
        parts.push(
          box(g, [0.86, hh, 0.86], stone, [hx, Y0, hz], g.P2),
          box(g, [0.94, 0.14, 0.94], stoneDk, [hx, Y0 + hh - 0.04, hz], g.P1),
          windowPane(g, 0.36, 0.42, pane, [hx, Y0 + 0.8, hz + 0.43], 0, cream),
          windMast(g, 1.5, iron, lav3, brass, [hx + 0.24, Y0 + hh + 0.1, hz - 0.26]),
          // instrument shelter (white louvered box on legs) and the balloon tethered to it
          box(g, [0.36, 0.36, 0.3], cream, [1.12, Y0 + 0.5, 0.45], g.P1),
          box(g, [0.3, 0.5, 0.24], wood, [1.12, Y0, 0.45], g.P1),
          rod(g, [1.12, Y0 + 0.86, 0.45], [1.1, Y0 + 3.0, 0.5], 0.012, iron),
          ball(g, 0.3, gold, [1.1, Y0 + 3.3, 0.5], [1, 1.12, 1]),
          box(g, [0.14, 0.12, 0.14], wood, [1.1, Y0 + 2.92, 0.5], g.P1),
        );
        pts.push(pt("work_1", "work", [1.12, Y0, 0.9], 180));
      }
      if (L >= 5) {
        // second dome: for A a slim tower behind the planetarium; for B on top of the measurement hut
        if (S === 1) {
          const tx = 0.55, tz = -1.1, tr = 0.32, th = 3.3;
          parts.push(
            drum(g, tr, th, stone, [tx, Y0, tz], 10),
            drum(g, tr + 0.06, 0.12, brass, [tx, Y0 + th - 0.04, tz], 10),
            dome(g, tr + 0.03, skyDk, [tx, Y0 + th + 0.06, tz]),
            windowPane(g, 0.24, 0.34, pane, [tx + 0.1, Y0 + 1.9, tz + tr - 0.03], 0),
          );
        } else {
          const hx = 0.95, hz = -0.6;
          parts.push(drum(g, 0.34, 0.2, brass, [hx - 0.08, Y0 + 2.46, hz + 0.06], 10), dome(g, 0.36, skyDk, [hx - 0.08, Y0 + 2.64, hz + 0.06]));
        }
        pts.push(pt("look_2", "look", [-0.15, Y0, 0.95], 0));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], ground), path), parts, pts);
  },
});
