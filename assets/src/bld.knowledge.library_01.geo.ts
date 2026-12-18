import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec2, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  bench,
  box,
  bush,
  coneRoof,
  cyl,
  dome,
  finish,
  gableRoof,
  lv,
  pathStones,
  pt,
  rod,
  roundWindow,
  stripedAwning,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Face,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.knowledge.library_01";

/** Fixed-segment arc nodes (g.arc segments grow with diameter; a few segments are enough for arches on budget). */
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

/** Arched panel (window, door, niche); pos: bottom center, in the facade plane. */
function archPlate(g: BuildCtx, w: number, h: number, c: C, pos: Vec3, face: Face = 0, depth = 0.1): Mesh {
  const r = w / 2;
  const outline: PNode[] = [{ p: [-r, 0], r: 0.05 }, { p: [r, 0], r: 0.05 }, ...arcN(g, [0, h - r], r, 0, 180, 6)];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1 }), c), pos, [0, face, 0]);
}

/** Arch frame (single U-shaped piece): the inside of the arch stays open and what is behind shows. pos: bottom center. */
function archFrame(g: BuildCtx, w: number, h: number, t: number, c: C, pos: Vec3, face: Face = 0, depth = 0.16): Mesh {
  const r = w / 2;
  const outline: PNode[] = [[-r, 0], [-r + t, 0], ...arcN(g, [0, h - r], r - t, 180, 0, 6), [r - t, 0], [r, 0], ...arcN(g, [0, h - r], r, 0, 180, 6)];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1, round: 0.05 }), c), pos, [0, face, 0]);
}

/** Low-segment round body (drum, tower); base at pos.y. */
function drum(g: BuildCtx, r: number, h: number, c: C, pos: Vec3, segs = 8): Mesh {
  const m = g.lathe([[0, 0], { p: [r, 0], r: g.P1 }, { p: [r, h], r: g.P1 }, [0, h]], { segments: g.detail === 0 ? segs : Math.max(4, segs / 2) });
  return g.stand(g.paint(m, c), pos);
}

/** Row of books: n books with alternating heights and colors; base at y, spines face +z. */
function books(g: BuildCtx, cx: number, w: number, y: number, z: number, h: number, cols: readonly C[], n: number): Mesh {
  if (!g.lod(1)) return box(g, [w, h * 0.9, 0.16], cols[0]!, [cx, y, z], g.P1);
  const bw = w / n;
  const out: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const hh = h * (i % 3 === 1 ? 0.82 : i % 3 === 2 ? 0.92 : 1);
    out.push(box(g, [bw - 0.025, hh, 0.16], cols[i % cols.length]!, [cx - w / 2 + bw * (i + 0.5), y, z], g.P1));
  }
  return g.merge(...out);
}

/** Bookcase: body, crown, shelf boards and rows of books in front. pos: base center, front +z. */
function bookcase(g: BuildCtx, w: number, h: number, d: number, body: C, board: C, cols: readonly C[], pos: Vec3, rows: readonly number[], n = 5): Mesh {
  const [x, y, z] = pos;
  const fz = z + d / 2 + 0.06;
  const parts: Mesh[] = [box(g, [w, h, d], body, pos, g.P2), box(g, [w + 0.12, 0.12, d + 0.1], board, [x, y + h - 0.06, z], g.P1)];
  rows.forEach((ry, i) => {
    parts.push(box(g, [w - 0.06, 0.07, 0.22], board, [x, y + ry, fz - 0.02], g.P1));
    parts.push(books(g, x, w - 0.2, y + ry + 0.07, fz, 0.38, i % 2 ? [...cols].reverse() : cols, n));
  });
  return g.merge(...parts);
}

/** Open book: cover and block of pages; lies flat. */
function openBook(g: BuildCtx, s: number, cover: C, page: C, pos: Vec3, rot: Vec3 = [0, 0, 0]): Mesh {
  const m = g.merge(
    box(g, [0.66 * s, 0.06, 0.46 * s], cover, [0, 0, 0], g.P1),
    box(g, [0.58 * s, 0.07, 0.4 * s], page, [0, 0.04, 0], g.P1),
  );
  return g.at(m, pos, rot);
}

/** Plump armchair; seat top at 0.36 m. pos: base center, rotates with yaw (0 = faces +z). */
function armchair(g: BuildCtx, base: C, cushion: C, pos: Vec3, yaw = 0): Mesh {
  const m = g.merge(
    box(g, [0.78, 0.26, 0.66], base, [0, 0, 0], g.P2),
    box(g, [0.5, 0.12, 0.5], cushion, [0, 0.24, 0.04], g.P1),
    box(g, [0.78, 0.66, 0.2], base, [0, 0.2, -0.25], g.P2),
    box(g, [0.16, 0.26, 0.6], base, [-0.31, 0.22, 0.02], g.P1),
    box(g, [0.16, 0.26, 0.6], base, [0.31, 0.22, 0.02], g.P1),
  );
  return g.at(m, pos, [0, yaw, 0]);
}

/** Floor reading lamp. */
function readLamp(g: BuildCtx, post: C, shade: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(cyl(g, 0.14, 0.16, 0.06, post, pos, undefined, g.P1 / 2 + 0.02), g.stand(g.paint(g.capsule(0.04, 1.3), post), [x, y + 0.04, z]), cyl(g, 0.11, 0.2, 0.24, shade, [x, y + 1.2, z], undefined, g.P1));
}

/** Book cart: box, two wheels on a single axle, books and a handle on top. */
function bookCart(g: BuildCtx, body: C, wheel: C, cols: readonly C[], pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.72, 0.4, 0.44], body, [x, y + 0.12, z], g.P2),
    cyl(g, 0.13, 0.13, 0.86, wheel, [x + 0.04, y + 0.13, z], [0, 0, 90], g.P1 / 2 + 0.02),
    books(g, x - 0.06, 0.42, y + 0.52, z, 0.3, cols, 2),
    g.lod(1) && rod(g, [x + 0.3, y + 0.5, z - 0.14], [x + 0.3, y + 0.8, z - 0.14], 0.03, wheel),
  );
}

/** Lectern: stand, tilted top, open book on top. */
function lectern(g: BuildCtx, wood: C, cover: C, page: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.36, 0.08, 0.32], wood, pos, g.P1),
    box(g, [0.16, 0.85, 0.16], wood, [x, y + 0.06, z], g.P1),
    openBook(g, 0.95, cover, page, [x, y + 0.92, z], [-18, 0, 0]),
  );
}

/** Globe: stand, ball, top knob. The ball is built at a small radius and scaled up (few segments, chubby look). */
function globe(g: BuildCtx, r: number, sea: C, brass: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    box(g, [0.4, 0.12, 0.4], brass, pos, g.P1),
    g.lod(1) && rod(g, [x, y + 0.1, z], [x + r * 0.5, y + r * 1.5, z], 0.04, brass),
    g.at(g.paint(g.scale(g.sphere(0.24), r / 0.24), sea), [x, y + r * 1.45, z]),
    g.at(drum(g, r + 0.05, 0.08, brass, [0, -0.04, 0], 10), [x, y + r * 1.45, z], [0, 0, 20]),
  );
}

// Library (docs/11 §3.7): L1 bookcase and armchair under an awning -> L2 single-room stone library ->
// L3 two stories, small dome on a drum -> L4 A archive wing (scroll shelves, map table, globe) / B
// arched reading courtyard (portico, tree) -> L5 large library with a round tower and lit windows.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "knowledge", "library"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const roof = g.color("lavender", 2);
    const roofDk = g.color("lavender", 3);
    const lav = g.color("lavender", 1);
    const lavDk = g.color("lavender", 4);
    const stone = g.color("pebble", 1);
    const stone2 = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const woodDk = g.color("clay", 4);
    const sand = g.color("clay", 1);
    const gold = g.color("honey", 3);
    const cream = g.color("honey", 1);
    const amber = g.color("honey", 2);
    const pane = L >= 5 ? g.emit("warm") : lavDk;
    const cols: C[] = [amber, roofDk, woodLt, gold, lav];
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part;
    let rug: Part = null;

    if (L === 1) {
      // open-air reading corner: bookcase at the back with a striped awning above, armchair and lamp in front
      const cx = 0.15, bz = -1.45;
      parts.push(
        bookcase(g, 2.0, 1.85, 0.42, wood, woodLt, cols, [cx, Y0, bz], [0.12, 0.66, 1.18], 4),
        ...[-1.15, 1.15].map((dx) => box(g, [0.12, 2.48, 0.12], woodDk, [cx + dx, Y0, bz], g.P1)),
        ...[-1.15, 1.15].map((dx) => box(g, [0.12, 2.06, 0.12], woodDk, [cx + dx, Y0, 0.0], g.P1)),
        stripedAwning(g, 2.5, 1.5, 0.4, roof, cream, 7, [cx, Y0 + 2.52, bz - 0.05]),
        armchair(g, roofDk, lav, [0.7, Y0, -0.55]),
        readLamp(g, woodDk, amber, [1.25, Y0, -0.75]),
        box(g, [0.42, 0.14, 0.32], amber, [-1.1, Y0, -0.75], g.P1, [0, 12, 0]),
        box(g, [0.38, 0.12, 0.3], roofDk, [-1.08, Y0 + 0.13, -0.76], g.P1, [0, -8, 0]),
        fine && bush(g, 0.3, roof, [-1.6, Y0, 1.55]),
        fine && bush(g, 0.26, roofDk, [1.62, Y0, -1.6]),
      );
      rug = box(g, [1.3, 0.06, 1.0], amber, [0.55, Y0 - 0.03, -0.45], g.P1);
      path = pathStones(g, stone2, DX, 1.7, 0.4, 3);
      pts.push(pt("sit_1", "sit", [0.7, Y0 + 0.36, -0.5]), pt("work_1", "work", [-0.45, Y0, -0.7], 180));
    } else {
      // L2+: stone body (L2 one story with a gable roof; L3+ two stories, flat roof, dome on a drum)
      const cx = -0.35, cz = -0.88, w = 2.6, d = 1.9;
      const tall = L >= 3;
      const h = L >= 5 ? 4.4 : tall ? 3.7 : 2.1;
      const fz = cz + d / 2;
      const right = cx + w / 2;
      const top = Y0 + h;
      parts.push(
        box(g, [w, h, d], stone, [cx, Y0, cz], g.P3),
        box(g, [w + 0.1, 0.22, d + 0.1], stoneDk, [cx, Y0, cz], g.P1),
        archPlate(g, 1.04, 1.76, stone2, [DX, Y0 + 0.1, fz], 0, 0.14),
        archPlate(g, 0.8, 1.62, wood, [DX, Y0 + 0.12, fz + 0.05]),
        archPlate(g, 0.48, 0.95, pane, [0.45, Y0 + 0.72, fz]),
        box(g, [0.62, 0.08, 0.16], stoneDk, [0.45, Y0 + 0.64, fz + 0.04], g.P1),
        windowPane(g, 0.46, 0.7, pane, [right, Y0 + 0.8, cz + 0.2], 90),
      );
      if (!tall) {
        parts.push(
          gableRoof(g, d + 0.18, w + 0.36, 1.15, roof, [cx, top - 0.06, cz], "z"),
          roundWindow(g, 0.2, pane, [cx, top + 0.38, fz + 0.1], 0),
          // book-stack sign at the end of the ridge
          box(g, [0.62, 0.14, 0.4], roofDk, [cx, top + 0.92, fz - 0.12], g.P1, [0, 6, 0]),
          box(g, [0.54, 0.13, 0.36], gold, [cx + 0.02, top + 1.06, fz - 0.12], g.P1, [0, -8, 0]),
          box(g, [0.46, 0.12, 0.32], cream, [cx - 0.02, top + 1.19, fz - 0.12], g.P1, [0, 10, 0]),
        );
      } else {
        // two stories: floor band, cornice, corner pilasters, upper-story windows, drum + dome
        const domeR = L >= 5 ? 0.72 : 0.64;
        parts.push(
          box(g, [w + 0.08, 0.12, d + 0.08], stone2, [cx, Y0 + 1.92, cz], g.P1),
          box(g, [w + 0.24, 0.2, d + 0.2], stoneDk, [cx, top - 0.06, cz], g.P1),
          ...[cx - w / 2 + 0.12, right - 0.12].map((x) => box(g, [0.26, h - 0.2, 0.26], stone2, [x, Y0 + 0.1, fz - 0.08], g.P1)),
          ...[-1.1, 0.4].map((x) => archPlate(g, 0.48, 0.9, pane, [x, Y0 + 2.25, fz])),
          openBook(g, 0.9, roofDk, cream, [-0.35, Y0 + 2.6, fz + 0.1], [80, 0, 0]),
          windowPane(g, 0.46, 0.7, pane, [right, Y0 + 2.4, cz + 0.2], 90),
          drum(g, domeR - 0.04, 0.42, stone2, [cx, top + 0.1, cz]),
          dome(g, domeR, roof, [cx, top + 0.5, cz]),
          rod(g, [cx, top + 0.5 + domeR, cz], [cx, top + 0.72 + domeR, cz], 0.035, gold),
          ball(g, 0.09, gold, [cx, top + 0.8 + domeR, cz]),
        );
        if (L >= 5) {
          // third-story strip: small lit windows
          parts.push(
            ...[-1.1, 0.4].map((x) => windowPane(g, 0.42, 0.42, pane, [x, Y0 + 3.85, fz])),
          );
        }
      }
      // yard: book cart (left, against the wall); bench at front right (for B the bench is under the portico)
      parts.push(bookCart(g, wood, woodDk, cols, [-1.3, Y0, 0.5]));
      pts.push(pt("work_1", "work", [-1.3, Y0, 1.05], 180));
      if (S !== 2) {
        parts.push(bench(g, 0.9, woodLt, wood, [1.3, Y0, 1.45]));
        pts.push(pt("sit_1", "sit", [1.1, Y0 + 0.35, 1.47]), pt("sit_2", "sit", [1.5, Y0 + 0.35, 1.47]));
      }
      path = pathStones(g, stone2, DX, 1.7, fz + 0.45, 2);
      if (L === 2) parts.push(fine && bush(g, 0.3, roof, [1.55, Y0, -1.5]));
      if (L < 5) parts.push(fine && bush(g, 0.26, roofDk, [-1.65, Y0, 1.62]));
      if (L === 3 || S === 2) {
        parts.push(lectern(g, wood, roofDk, cream, [0.5, Y0, 0.85]));
        pts.push(pt("look_1", "look", [0.5, Y0, 1.4], 180));
      }
      if (L === 3) parts.push(fine && bush(g, 0.32, roof, [1.5, Y0, -0.5]));
      if (L >= 4) pts.push(pt("resident_1", "resident", [0.0, Y0, 0.45], 0));
      if (S === 1) {
        // archive wing: facade with scroll shelves, map table, giant globe on the roof
        const ax = 1.45, aw = 0.92, az = -0.55, ad = 2.6, ah = 3.1;
        const afz = az + ad / 2;
        parts.push(
          box(g, [aw, ah, ad], stone2, [ax, Y0, az], g.P3),
          box(g, [aw + 0.06, 0.2, ad + 0.06], stoneDk, [ax, Y0, az], g.P1),
          box(g, [aw + 0.06, 0.18, ad + 0.06], roofDk, [ax, Y0 + ah - 0.06, az], g.P1),
          // scroll shelf: dark niche, scrolls lying on their side
          box(g, [0.7, 1.1, 0.12], woodDk, [ax, Y0 + 0.45, afz], g.P1),
          ...[0.62, 1.12].map((y, i) => cyl(g, 0.09, 0.09, 0.6, i ? amber : cream, [ax, Y0 + y, afz + 0.1], [0, 0, 90], g.P1)),
          roundWindow(g, 0.22, pane, [ax, Y0 + 2.2, afz], 0),
          windowPane(g, 0.42, 0.62, pane, [ax + aw / 2, Y0 + 1.9, az - 0.3], 90),
          globe(g, 0.42, roof, gold, [ax, Y0 + ah + 0.12, az + 0.25]),
          // map table: top, map, single leg
          box(g, [0.9, 0.08, 0.62], wood, [0.5, Y0 + 0.58, 0.85], g.P1),
          box(g, [0.76, 0.06, 0.5], cream, [0.5, Y0 + 0.65, 0.85], g.P1),
          box(g, [0.3, 0.6, 0.3], wood, [0.5, Y0, 0.85], g.P1),
        );
        pts.push(pt("look_1", "look", [0.5, Y0, 1.4], 180));
      } else if (S === 2) {
        // reading courtyard: arched portico (wall at the back) with a long bench beneath; lavender tree behind it at L4
        const ax = 1.47, az0 = -0.45, az1 = 1.3;
        const amid = (az0 + az1) / 2;
        parts.push(
          box(g, [0.96, 0.14, az1 - az0 + 0.1], stoneDk, [ax, Y0, amid], g.P1),
          archFrame(g, 0.92, 2.3, 0.18, stone, [ax, Y0 + 0.12, az1 - 0.08], 0, 0.2),
          box(g, [0.92, 2.3, 0.2], stone2, [ax, Y0 + 0.12, az0 + 0.1], g.P2),
          archFrame(g, az1 - az0 - 0.2, 2.3, 0.18, stone, [1.06, Y0 + 0.12, amid], 90, 0.18),
          box(g, [0.98, 0.2, az1 - az0 + 0.16], roof, [ax, Y0 + 2.4, amid], g.P2),
          bench(g, 1.1, woodLt, wood, [1.72, Y0 + 0.12, amid], 270),
          L < 5 && tree(g, roof, woodDk, [1.3, Y0, -1.35]),
        );
        pts.push(pt("sit_1", "sit", [1.66, Y0 + 0.47, amid - 0.3], 270), pt("sit_2", "sit", [1.66, Y0 + 0.47, amid + 0.3], 270));
      }
      if (L >= 5) {
        // round corner tower (back right), conical roof; wall lantern, bench on the left edge, book display
        const tx = 1.42, tz = -1.35, tr = 0.44, th = 5.5;
        const glow = g.emit("warm");
        parts.push(
          drum(g, tr, th, stone2, [tx, Y0, tz], 12),
          archPlate(g, 0.3, 0.6, pane, [tx, Y0 + 4.5, tz + tr - 0.05]),
          windowPane(g, 0.28, 0.4, pane, [tx, Y0 + 3.5, tz + tr - 0.04]),
          coneRoof(g, tr + 0.08, 1.1, roof, [tx, Y0 + th - 0.02, tz], gold, g.detail === 0 ? 10 : 5),
          box(g, [0.18, 0.26, 0.16], glow, [-1.2, Y0 + 1.5, fz + 0.06], g.P1),
          bench(g, 0.9, woodLt, wood, [-1.72, Y0, 1.45], 90),
          // your-own-book display: plinth with a lit open book on top
          box(g, [0.46, 0.7, 0.4], wood, [0.08, Y0, 1.65], g.P1),
          box(g, [0.38, 0.08, 0.3], glow, [0.08, Y0 + 0.7, 1.65], g.P1, [0, 0, 12]),
        );
        // B: lantern hanging in the portico arch
        if (S === 2) parts.push(rod(g, [1.47, Y0 + 2.3, 1.3], [1.47, Y0 + 2.05, 1.3], 0.03, woodDk), box(g, [0.18, 0.24, 0.18], glow, [1.47, Y0 + 1.8, 1.3], g.P1));
        pts.push(pt("sit_3", "sit", [-1.66, Y0 + 0.35, 1.25], 90), pt("sit_4", "sit", [-1.66, Y0 + 0.35, 1.65], 90), pt("work_2", "work", [0.56, Y0, 1.65], 270));
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], sand), rug, path), parts, pts);
  },
});

/** Lavender (purple cluster) tree; the crown is scaled up from a small sphere (few segments). */
function tree(g: BuildCtx, leaf: C, bark: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  return g.merge(
    cyl(g, 0.09, 0.13, 2.8, bark, pos, undefined, g.P1),
    g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(0.24), [2.7, 2.3, 2.7]), 0.06, 1.0)), leaf), [x, y + 3.2, z]),
    g.lod(1) && bush(g, 0.3, leaf, [x + 0.25, y + 1.9, z + 0.25]),
  );
}
