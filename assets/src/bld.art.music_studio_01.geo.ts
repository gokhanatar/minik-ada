import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  ball,
  box,
  cyl,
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

const ID = "bld.art.music_studio_01";

/** Speaker cabinet: body + woofer and tweeter cones; pos is the base center, the front faces the yaw direction. */
function speaker(g: BuildCtx, w: number, h: number, d: number, body: C, cone: C, pos: Vec3, yaw = 0): Mesh {
  const m = g.merge(
    g.stand(g.paint(g.roundedBox([w, h, d], g.P2), body), [0, 0, 0]),
    g.at(g.paint(g.cylinder(w * 0.32, w * 0.32, 0.08, g.P1), cone), [0, h * 0.36, d / 2], [90, 0, 0]),
    g.lod(1) && g.at(g.paint(g.cylinder(w * 0.15, w * 0.15, 0.08, g.P1), cone), [0, h * 0.77, d / 2], [90, 0, 0]),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Drum: shell color on the sides, head on top (single lathe, two colors); base at pos.y. */
function drum(g: BuildCtx, r: number, h: number, shell: C, skin: C, pos: Vec3): Mesh {
  return g.stand(g.lathe([{ p: [0, 0], c: shell }, { p: [r, 0], r: g.P1 }, { p: [r, h], r: g.P1, c: skin }, [0, h]]), pos);
}

/** Drum kit: bass drum on its side, snare, floor tom, cymbal; pos is the base center, the kit faces +z. */
function drumKit(g: BuildCtx, shell: C, skin: C, metal: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    g.at(g.paint(g.cylinder(0.25, 0.25, 0.32, g.P1), shell), [x, y + 0.25, z], [90, 0, 0]),
    g.at(g.paint(g.cylinder(0.2, 0.2, 0.06, g.P1), skin), [x, y + 0.25, z + 0.16], [90, 0, 0]),
    drum(g, 0.13, 0.16, shell, skin, [x - 0.02, y + 0.5, z - 0.04]),
    drum(g, 0.17, 0.38, shell, skin, [x - 0.42, y, z + 0.02]),
    rod(g, [x + 0.38, y, z + 0.04], [x + 0.38, y + 0.46, z + 0.04], 0.03, metal),
    drum(g, 0.15, 0.14, shell, skin, [x + 0.38, y + 0.46, z + 0.04]),
    rod(g, [x + 0.5, y, z - 0.18], [x + 0.5, y + 0.98, z - 0.18], 0.03, metal),
    g.at(g.paint(g.cylinder(0.04, 0.22, 0.07, g.P1), metal), [x + 0.5, y + 1.02, z - 0.18], [0, 0, -8]),
  );
}

/** Microphone on a stand; base at pos.y. */
function micStand(g: BuildCtx, h: number, metal: C, head: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    cyl(g, 0.13, 0.16, 0.06, metal, pos, undefined, g.P1),
    rod(g, [x, y + 0.04, z], [x, y + h, z], 0.03, metal),
    ball(g, 0.09, head, [x, y + h + 0.08, z], [1, 1.25, 1]),
  );
}

/** Keyboard stand: X-shaped legs, case with keys; long edge along x. */
function keyboard(g: BuildCtx, body: C, keys: C, leg: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    rod(g, [x - 0.3, y, z - 0.1], [x - 0.3, y + 0.58, z + 0.1], 0.03, leg),
    rod(g, [x - 0.3, y, z + 0.1], [x - 0.3, y + 0.58, z - 0.1], 0.03, leg),
    rod(g, [x + 0.3, y, z - 0.1], [x + 0.3, y + 0.58, z + 0.1], 0.03, leg),
    rod(g, [x + 0.3, y, z + 0.1], [x + 0.3, y + 0.58, z - 0.1], 0.03, leg),
    box(g, [0.92, 0.12, 0.32], body, [x, y + 0.6, z], g.P1),
    box(g, [0.8, 0.06, 0.14], keys, [x, y + 0.7, z + 0.06], g.P1),
  );
}

/** Guitar (body of two flattened balls + neck); leans against the cabinet. pos is the base center. */
function guitar(g: BuildCtx, body: C, neck: C, pos: Vec3, lean = -12): Mesh {
  const m = g.merge(
    ball(g, 0.2, body, [0, 0.2, 0], [1, 1, 0.45]),
    ball(g, 0.15, body, [0, 0.45, 0], [1, 1, 0.45]),
    box(g, [0.08, 0.55, 0.06], neck, [0, 0.55, 0], g.P1 / 2 + 0.02),
    box(g, [0.12, 0.14, 0.07], neck, [0, 1.08, 0], g.P1 / 2 + 0.02),
  );
  return g.stand(m, pos, [0, 0, lean]);
}

/** Beamed eighth-note statue (roof signature); front faces +z. pos is the base center, s is the scale. */
function noteSculpture(g: BuildCtx, c: C, base: C, pos: Vec3, s = 1): Mesh {
  const [x, y, z] = pos;
  const head = (hx: number) => g.at(g.paint(g.scale(g.sphere(0.22 * s), [1.3, 0.95, 0.75]), c), [x + hx, y + 0.32 * s, z], [0, 0, 18]);
  return g.merge(
    box(g, [0.95 * s, 0.14, 0.36], base, [x + 0.05 * s, y, z], g.P1),
    head(-0.28 * s),
    head(0.4 * s),
    box(g, [0.11 * s, 1.0 * s, 0.11 * s], c, [x - 0.06 * s, y + 0.38 * s, z], g.P1),
    box(g, [0.11 * s, 0.92 * s, 0.11 * s], c, [x + 0.62 * s, y + 0.38 * s, z], g.P1),
    box(g, [0.84 * s, 0.2 * s, 0.12 * s], c, [x + 0.28 * s, y + 1.2 * s, z], g.P1, [0, 0, 6]),
    g.lod(1) && box(g, [0.76 * s, 0.14 * s, 0.11 * s], c, [x + 0.3 * s, y + 0.98 * s, z], g.P1, [0, 0, 6]),
  );
}

/** Giant microphone head: grilled ball, ring and stem; base at pos.y. */
function micHead(g: BuildCtx, r: number, grille: C, band: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    cyl(g, r * 0.4, r * 0.55, r * 0.7, band, pos, undefined, g.P1),
    cyl(g, r * 1.02, r * 1.02, 0.12, band, [x, y + r * 0.7 + r * 0.55, z], undefined, g.P1),
    ball(g, r, grille, [x, y + r * 0.7 + r, z]),
    g.lod(1) && g.at(g.paint(g.torus(r * 0.86, 0.04), band), [x, y + r * 0.7 + r * 1.45, z]),
  );
}

/** Light tower: lattice body, cross-shaped head, two spotlights. Base at pos.y. */
function lightPole(g: BuildCtx, h: number, frame: C, lamp: C, glow: C, pos: Vec3, aim: number, id: string): Mesh {
  const [x, y, z] = pos;
  const head = y + h;
  // spotlight: single lathe, dark sides, lit front face
  const spot = (dx: number) =>
    g.at(g.lathe([{ p: [0, -0.12], c: lamp }, { p: [0.12, -0.12], r: g.P1 }, { p: [0.14, 0.12], r: g.P1, c: glow }, [0, 0.12]]), [x + dx, head + 0.12, z + 0.06], [70, aim, 0]);
  return g.markLight(
    g.merge(
      box(g, [0.18, h, 0.18], frame, [x, y, z], g.P1),
      box(g, [0.62, 0.1, 0.14], frame, [x, head - 0.02, z], g.P1),
      spot(-0.2),
      spot(0.2),
    ),
    id,
    [x, head + 0.12, z + 0.2],
  );
}

/** Stage shell: half-disc back + arch rings shrinking toward the front; front is +z. pos is the base center. */
function bandShell(g: BuildCtx, R: number, back: C, ringA: C, ringB: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const disc: PNode[] = [{ p: [-R, 0], r: 0.06 }, { p: [R, 0], r: 0.06 }, ...g.arc([0, 0], R, 0, 180)];
  const ring = (r: number, dz: number, c: C) => g.at(g.paint(g.torus(r, 0.11, 180), c), [x, y, z + dz], [90, 0, 0]);
  return g.merge(
    g.stand(g.paint(g.extrude(disc, 0.14, { bevel: g.P1 }), back), [x, y, z - 0.1]),
    ring(R - 0.08, 0.08, ringA),
    ring(R - 0.24, 0.3, ringB),
    g.lod(1) && ring(R - 0.4, 0.52, ringA),
  );
}

// Music Studio (docs/11 §3.7): L1 small stage, drum -> L2 studio cabin with
// speakers -> L3 studio with a glass facade and a roof antenna -> L4 A open-air
// rooftop stage with light towers / B soundproofed recording room with a
// microphone tower -> L5 two-story lit music house with a note statue on the roof.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "art", "music_studio"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const lil = g.color("lilac", 1);
    const lilDk = g.color("lilac", 3);
    const lilLt = g.color("lilac", 2);
    const plum = g.color("lilac", 4);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const sand = g.color("clay", 1);
    const dark = g.color("clay", 4);
    const white = g.color("pebble", 1);
    const grey = g.color("pebble", 2);
    const metal = g.color("pebble", 3);
    const sky = g.color("sky", 3);
    const glass = g.color("sky", 2);
    const pane = L >= 5 ? g.emit("warm") : glass;
    const fine = g.lod(1);
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part;

    if (L === 1) {
      // open stage: wooden platform, arched backdrop curtain, drum kit, speaker, microphone
      const sx = 0.1, sz = -0.5, sw = 2.4, sd = 1.56, sh = 0.32;
      const SY = Y0 + sh;
      parts.push(
        box(g, [sw, sh, sd], woodLt, [sx, Y0, sz], g.P2),
        box(g, [sw + 0.04, 0.1, 0.1], lil, [sx, Y0 + 0.12, sz + sd / 2 - 0.02], g.P1),
        box(g, [0.7, 0.16, 0.32], wood, [0, Y0, sz + sd / 2 + 0.14], g.P1),
        arched(g, 1.5, 1.75, lil, [sx - 0.15, SY, -1.24]),
        roundWindow(g, 0.22, plum, [sx - 0.15, SY + 1.32, -1.16], 0, lilLt),
        drumKit(g, lilDk, white, metal, [-0.35, SY, -0.72]),
        speaker(g, 0.56, 0.78, 0.46, dark, grey, [0.88, SY, -0.86], -12),
        speaker(g, 0.44, 0.42, 0.4, dark, grey, [0.88, SY + 0.78, -0.86], -12),
        micStand(g, 1.2, metal, grey, [0.38, SY, -0.08]),
        guitar(g, sky, wood, [0.42, SY, -1.0], -8),
        fine && box(g, [0.5, 0.3, 0.34], plum, [-1.05, Y0, 0.95], g.P1),
      );
      pts.push(pt("work_1", "work", [-0.35, SY, -1.08], 0), pt("look_1", "look", [-0.6, Y0, 1.0], 180));
      path = pathStones(g, sand, 0, 1.24, 0.75, 2);
    } else if (L === 2) {
      // studio cabin: thick flat roof, record sign on the roof, speakers on both sides, keyboard in front
      const cx = -0.15, cz = -0.65, w = 2.1, d = 1.5, h = 2.2;
      const fz = cz + d / 2;
      parts.push(
        box(g, [w, h, d], lil, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.14, d + 0.06], wood, [cx, Y0, cz], g.P1),
        box(g, [w + 0.3, 0.24, d + 0.2], lilDk, [cx, Y0 + h - 0.04, cz + 0.05], g.P2),
        arched(g, 0.8, 1.6, wood, [0, Y0, fz]),
        windowPane(g, 0.42, 0.5, glass, [-0.75, Y0 + 0.95, fz], 0, white),
        roundWindow(g, 0.22, glass, [cx + w / 2, Y0 + 1.3, cz], 90, white),
        // record sign: black disc, colored label, on legs
        box(g, [0.3, 0.2, 0.2], wood, [0.25, Y0 + h + 0.2, cz], g.P1),
        g.at(g.paint(g.cylinder(0.5, 0.5, 0.1, g.P1), dark), [0.25, Y0 + h + 0.88, cz], [90, 0, 0]),
        g.at(g.paint(g.cylinder(0.18, 0.18, 0.06, g.P1), sky), [0.25, Y0 + h + 0.88, cz + 0.06], [90, 0, 0]),
        speaker(g, 0.6, 1.3, 0.5, dark, grey, [-0.88, Y0, 0.42]),
        speaker(g, 0.54, 1.0, 0.48, dark, grey, [1.18, Y0, -0.35], -8),
        speaker(g, 0.46, 0.56, 0.42, dark, grey, [1.18, Y0 + 1.0, -0.35], -8),
        keyboard(g, plum, white, metal, [0.92, Y0, 0.95]),
      );
      pts.push(
        pt("work_1", "work", [0.92, Y0, 1.32], 180),
        pt("look_1", "look", [-0.95, Y0, 1.15], 180),
        pt("resident_1", "resident", [0.5, Y0, 0.5], 0),
      );
      path = pathStones(g, sand, 0, 1.24, fz + 0.4, 2);
    } else {
      // L3+: glass-fronted studio (two stories at L5); A rooftop stage, B recording room and microphone tower
      const cx = -0.05, cz = -0.62, w = 2.5, d = 1.6;
      const h = L >= 5 ? 4.3 : 2.8;
      const fz = cz + d / 2;
      const roofY = Y0 + h - 0.04;
      const top = roofY + 0.26;
      parts.push(
        box(g, [w, h, d], lil, [cx, Y0, cz], g.P3),
        box(g, [w + 0.06, 0.14, d + 0.06], wood, [cx, Y0, cz], g.P1),
        box(g, [w + 0.24, 0.26, d + 0.16], lilDk, [cx, roofY, cz + 0.04], g.P2),
        arched(g, 0.8, 1.6, wood, [0, Y0, fz]),
        // glass facade: two side panes, upper band of glass, white frames
        windowPane(g, 0.72, 1.5, pane, [-0.78, Y0 + 0.35, fz], 0, white),
        windowPane(g, 0.62, 1.5, pane, [0.76, Y0 + 0.35, fz], 0, white),
        windowPane(g, 2.1, 0.62, pane, [cx, Y0 + 2.0, fz]),
        windowPane(g, 0.5, 1.0, pane, [cx + w / 2, Y0 + 0.9, cz], 90),
        keyboard(g, plum, white, metal, [0.92, Y0, 0.98]),
      );
      if (L >= 5) {
        // second story: floor band, three lit windows, front balcony
        parts.push(
          box(g, [w + 0.06, 0.12, d + 0.06], plum, [cx, Y0 + 2.8, cz], g.P1),
          windowPane(g, 0.5, 0.7, pane, [-0.8, Y0 + 3.25, fz]),
          arched(g, 0.62, 1.1, wood, [0.1, Y0 + 2.92, fz]),
          windowPane(g, 0.42, 0.7, pane, [0.85, Y0 + 3.25, fz]),
          windowPane(g, 0.5, 0.7, pane, [cx + w / 2, Y0 + 3.25, cz], 90),
          box(g, [1.3, 0.12, 0.5], woodLt, [0.1, Y0 + 2.86, fz + 0.24], g.P1),
          box(g, [1.3, 0.08, 0.07], wood, [0.1, Y0 + 3.42, fz + 0.46], g.P1),
          ...[-0.5, 0.7].map((x) => box(g, [0.08, 0.5, 0.08], wood, [x, Y0 + 2.96, fz + 0.46], g.P1)),
        );
        pts.push(pt("look_3", "look", [0.1, Y0 + 2.98, fz + 0.2], 0));
      }
      if (S === 0) {
        // roof antenna and record sign
        parts.push(
          cyl(g, 0.05, 0.06, 1.7, metal, [-0.7, top, -0.95], undefined, g.P1),
          rod(g, [-1.0, top + 1.05, -0.95], [-0.4, top + 1.05, -0.95], 0.03, metal),
          rod(g, [-0.9, top + 1.4, -0.95], [-0.5, top + 1.4, -0.95], 0.03, metal),
          ball(g, 0.1, sky, [-0.7, top + 1.76, -0.95]),
          box(g, [0.3, 0.2, 0.2], wood, [0.45, top, cz + 0.1], g.P1),
          g.at(g.paint(g.cylinder(0.48, 0.48, 0.1, g.P1), dark), [0.45, top + 0.66, cz + 0.1], [90, 0, 0]),
          g.at(g.paint(g.cylinder(0.17, 0.17, 0.06, g.P1), sky), [0.45, top + 0.66, cz + 0.16], [90, 0, 0]),
          speaker(g, 0.6, 1.3, 0.5, dark, grey, [-0.95, Y0, 0.5]),
        );
      }
      if (S === 1) {
        // rooftop stage: arched shell, two light towers; speaker on the ground
        const glow = g.emit("pink");
        parts.push(
          box(g, [w + 0.1, 0.1, d + 0.04], woodLt, [cx, top - 0.02, cz + 0.04], g.P1),
          bandShell(g, 1.15, lilLt, lil, plum, [cx, top + 0.08, -1.05]),
          lightPole(g, 1.9, metal, dark, glow, [-1.12, top + 0.08, 0.08], 20, "spot_l"),
          lightPole(g, 1.9, metal, dark, glow, [1.12, top + 0.08, 0.08], -20, "spot_r"),
          micStand(g, 1.1, metal, grey, [0.0, top + 0.08, -0.15]),
          speaker(g, 0.6, 1.3, 0.5, dark, grey, [-0.95, Y0, 0.5]),
        );
        pts.push(pt("work_2", "work", [0.0, top + 0.08, -0.5], 0));
      } else if (S === 2) {
        // recording room: padded box on the roof, pink "on air" lamp instead of red; microphone tower
        const rx = -0.35, rw = 1.6, rd = 1.2, rh = 1.25;
        parts.push(
          box(g, [rw, rh, rd], lilDk, [rx, top, cz - 0.05], g.P3),
          box(g, [rw + 0.16, 0.16, rd + 0.16], plum, [rx, top + rh - 0.06, cz - 0.05], g.P2),
          box(g, [0.5, 0.22, 0.12], g.emit("pink"), [rx, top + rh - 0.42, cz - 0.05 + rd / 2], g.P1),
          windowPane(g, 0.5, 0.4, pane, [rx + rw / 2, top + 0.45, cz - 0.05], 90),
          // microphone tower: round body at front left, giant microphone on top
          cyl(g, 0.34, 0.4, L >= 5 ? 4.6 : 3.3, lilLt, [-1.06, Y0, 0.98], undefined, g.P2),
          box(g, [0.06 + 0.7, 0.12, 0.06 + 0.7], plum, [-1.06, Y0 + 1.4, 0.98], g.P1),
          micHead(g, 0.36, grey, plum, [-1.06, Y0 + (L >= 5 ? 4.6 : 3.3), 0.98]),
        );
        if (fine) {
          // padding texture: two rows of plump cushions on the front face
          for (const yy of [0.25, 0.62]) for (const xx of [-0.55, 0, 0.55]) parts.push(box(g, [0.4, 0.28, 0.1], lil, [rx + xx * 0.95, top + yy - 0.05, cz - 0.05 + rd / 2], g.P1));
        }
        pts.push(pt("work_2", "work", [-0.5, Y0, 0.6], 270));
      }
      pts.push(
        pt("work_1", "work", [0.92, Y0, 1.35], 180),
        pt("look_1", "look", [-0.4, Y0, 1.3], 180),
        pt("resident_1", "resident", [0.5, Y0, 0.52], 0),
        pt("look_2", "look", [0.25, Y0, 1.15], 180),
      );
      if (L >= 5) {
        // note statue on the roof: next to the shell for A, next to the recording room for B
        parts.push(noteSculpture(g, S === 2 ? plum : lil, wood, [S === 2 ? 0.72 : 0.62, top + (S === 1 ? 0.08 : 0), S === 2 ? -0.3 : -0.25], S === 2 ? 0.95 : 0.85));
      }
      path = pathStones(g, sand, 0, 1.24, fz + 0.4, 2);
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], sand), path), parts, pts);
  },
});
