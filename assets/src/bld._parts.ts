import type { BuildCtx, Mesh, PaletteColor, PNode, Vec2, Vec3 } from "../../packages/geo/src/index";

/**
 * Shared parts for the building recipes (docs/10, docs/11, docs/35). This is not a recipe (not a
 * `*.geo.ts` file); the 16 building recipes take their roof, window, door, yard and marker helpers
 * from here.
 *
 * Lot frame: x is east-west, z is front-back; the front (door edge) is +z (docs/47 §2: z = south;
 * the default camera and the thumbnail camera look from the +x+z quadrant). The lot center is at
 * the origin; because the yard paving covers the whole lot, the pivot stays at the lot center at
 * every level.
 */

export type C = PaletteColor;
export type Part = Mesh | null | undefined | false;

/** Top of the yard paving (m); building parts sit here. */
export const Y0 = 0.1;

export interface LotInfo {
  /** Cells (x). */
  readonly w: number;
  /** Cells (z). */
  readonly d: number;
  /** Door cell: cell index along the front edge, counted from the west (docs/10 §4 `door.offset`). */
  readonly door: number;
  /** Shore building (land + water cells). */
  readonly shore?: boolean;
}

/** Lot dimensions from docs/10 §3.10; the door is on the front (+z) edge. */
export const LOTS = {
  "bld.home.house_01": { w: 4, d: 4, door: 1 },
  "bld.home.workshop_01": { w: 4, d: 3, door: 1 },
  "bld.home.storage_01": { w: 3, d: 3, door: 1 },
  "bld.home.master_hut_01": { w: 3, d: 3, door: 1 },
  "bld.nature.garden_01": { w: 4, d: 4, door: 1 },
  "bld.nature.grove_quarry_01": { w: 5, d: 4, door: 2 },
  "bld.nature.pet_corner_01": { w: 4, d: 4, door: 1 },
  "bld.nature.pier_01": { w: 2, d: 5, door: 0, shore: true },
  "bld.knowledge.library_01": { w: 4, d: 4, door: 1 },
  "bld.knowledge.lab_01": { w: 4, d: 3, door: 1 },
  "bld.knowledge.observatory_01": { w: 3, d: 3, door: 1 },
  "bld.art.music_studio_01": { w: 3, d: 3, door: 1 },
  "bld.motion.sports_field_01": { w: 6, d: 4, door: 2 },
  "bld.community.cafe_01": { w: 4, d: 3, door: 1 },
  "bld.community.market_01": { w: 4, d: 4, door: 1 },
  "bld.community.plaza_01": { w: 6, d: 6, door: 2 },
} as const satisfies Readonly<Record<string, LotInfo>>;

export type BuildingId = keyof typeof LOTS;

/** Center of the door cell (m, lot frame). */
export function doorX(l: LotInfo): number {
  return -l.w / 2 + l.door + 0.5;
}

/** Parameters shared by all building recipes (docs/48 §3.3: `stage`, `spec`). */
export const BLD_PARAMS = {
  /** Level 1..5. */
  stage: { min: 1, max: 5, step: 1, default: 1 },
  /** 0 = not chosen, 1 / 2 = the L4 pair (docs/11 §3.7). Ignored at L1..L3; at L4+ with 0, A is shown. */
  spec: { min: 0, max: 2, step: 1, default: 0 },
  /** Yard paving; 0 is only for the content generator (collision is derived without paving). */
  yard: { min: 0, max: 1, step: 1, default: 1 },
};

export interface Lv {
  /** Level 1..5. */
  readonly L: number;
  /** Active specialization: 1/2 at L4 and L5 (1 = A if not chosen), 0 below that. */
  readonly S: number;
}

export function lv(p: { readonly stage: number; readonly spec: number }): Lv {
  // L4 cannot be left without choosing a specialization (docs/11 §3.6); an unchosen spec shows the A silhouette
  return { L: p.stage, S: p.stage >= 4 ? p.spec || 1 : 0 };
}

/** Interaction point types (docs/10 §3.5); the content generator maps them to schema types. */
export type Role = "work" | "sit" | "look" | "gather" | "queue" | "resident" | "pet";

export interface Pt {
  readonly id: string;
  readonly role: Role;
  readonly pos: Vec3;
  readonly yaw: number;
}

export const pt = (id: string, role: Role, pos: Vec3, yaw = 0): Pt => ({ id, role, pos, yaw });

/**
 * Yard paving that covers the lot (docs/10 §3.4 "the building's own yard paving"). Inset 2 cm from
 * the lot edge; other parts must stay within this boundary so the pivot (bounding box center) stays
 * at the lot center.
 */
export function yardSlab(g: BuildCtx, l: LotInfo, c: C): Mesh {
  return g.stand(g.paint(g.roundedBox([l.w - 0.04, Y0, l.d - 0.04], g.P1), c), [0, 0, 0]);
}

/**
 * Merges the parts, adds the yard (p.yard), and places the door and interaction point markers.
 * The door marker sits on the front edge at the middle of the door cell, facing outward (+z, yaw 0);
 * it is the same for L1..L5.
 */
export function finish(g: BuildCtx, id: BuildingId, p: { readonly yard: number }, yard: Part, parts: readonly Part[], pts: readonly Pt[]): Mesh {
  const l: LotInfo = LOTS[id];
  let m = g.merge(p.yard ? yard : null, ...parts);
  m = g.markInteraction(m, "door", "door", [doorX(l), 0, l.d / 2], 0);
  for (const q of pts) m = g.markInteraction(m, q.id, q.role, q.pos, q.yaw);
  return m;
}

// --- basic painted primitives -----------------------------------------------------------------

/** Painted chamfered box; its base sits at pos.y, its x/z center at pos. */
export function box(g: BuildCtx, size: Vec3, c: C, pos: Vec3, r?: number, rot?: Vec3): Mesh {
  const m = g.paint(g.roundedBox(size, r ?? g.familyBevel(Math.min(size[0], size[1], size[2]))), c);
  return rot ? g.stand(m, pos, rot) : g.stand(m, pos);
}

/** Painted cylinder / truncated cone; base at pos.y. */
export function cyl(g: BuildCtx, rTop: number, rBot: number, h: number, c: C, pos: Vec3, rot?: Vec3, bevel?: number): Mesh {
  const m = g.paint(g.cylinder(rTop, rBot, h, bevel), c);
  return rot ? g.stand(m, pos, rot) : g.stand(m, pos);
}

/** Painted sphere centered at pos. */
export function ball(g: BuildCtx, r: number, c: C, pos: Vec3, squash: Vec3 = [1, 1, 1]): Mesh {
  return g.at(g.paint(g.scale(g.sphere(r), squash), c), pos);
}

/** Painted capsule rod between two endpoints (post, arm, rope). */
export function rod(g: BuildCtx, a: Vec3, b: Vec3, r: number, c: C): Mesh {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const pitch = (Math.acos(Math.max(-1, Math.min(1, d[1] / len))) * 180) / Math.PI;
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  const m = g.paint(g.capsule(r, len + 2 * r), c);
  return g.at(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [pitch, yaw, 0]);
}

// --- roofs -------------------------------------------------------------------------------------

/**
 * Gable roof: solid triangular prism (toy-block roof), eave thickness `eave`. `len` is the ridge
 * length, `span` the distance between eaves. axis "x": ridge runs along x (eave faces front); "z":
 * the triangular gable end faces front.
 */
export function gableRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, axis: "x" | "z" = "x", eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [[-h, 0], [h, 0], [h, eave], [0, rise], [-h, eave]];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.12 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Single-pitch (lean-to) roof: high at the back (-z), low at the front. `len` is the x size, `span` the z size. */
export function shedRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [[-h, 0], [h, 0], [h, eave], [-h, eave + rise]];
  const m = g.rotate(g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.1 }), c), [0, -90, 0]);
  return g.stand(m, pos);
}

/** Barn (mansard) roof: a gable with two breaks. */
export function gambrelRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, axis: "x" | "z" = "z", eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [
    [-h, 0],
    [h, 0],
    [h, eave],
    [h * 0.66, rise * 0.62],
    [0, rise],
    [-h * 0.66, rise * 0.62],
    [-h, eave],
  ];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.12 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Barrel-vault (half-cylinder) roof; axis "x": vault axis runs along x. */
export function barrelRoof(g: BuildCtx, len: number, span: number, c: C, pos: Vec3, axis: "x" | "z" = "x", eave = 0.1): Mesh {
  const h = span / 2;
  const outline: PNode[] = [{ p: [-h, 0], r: 0.06 }, { p: [h, 0], r: 0.06 }, ...g.arc([0, eave], h, 0, 180)];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Soft pyramid roof (4-segment lathe) on a w x d base; ball on top. */
export function hipRoof(g: BuildCtx, w: number, d: number, h: number, c: C, pos: Vec3, finial?: C): Mesh {
  const s = Math.max(w, d);
  const R = (s / 2) * Math.SQRT2;
  const m = g.lathe(
    [
      [0, 0],
      { p: [R, 0], r: g.P1 },
      { p: [R, 0.1], r: g.P1 },
      [0, h],
    ],
    { segments: 4, startDeg: 45 },
  );
  const roof = g.stand(g.scale(g.paint(m, c), [w / s, 1, d / s]), pos);
  return g.merge(roof, finial && ball(g, 0.09, finial, [pos[0], pos[1] + h - 0.02, pos[2]]));
}

/** Cone roof (tower, tent); ball on top. */
export function coneRoof(g: BuildCtx, r: number, h: number, c: C, pos: Vec3, finial?: C, segments?: number): Mesh {
  const nodes: PNode[] = [[0, 0], { p: [r, 0], r: g.P1 }, { p: [r, 0.08], r: g.P1 }, [0, h]];
  const m = g.paint(segments ? g.lathe(nodes, { segments }) : g.lathe(nodes), c);
  return g.merge(g.stand(m, pos), finial && ball(g, Math.min(0.1, r * 0.2), finial, [pos[0], pos[1] + h - 0.02, pos[2]]));
}

/** Dome (hemisphere, flattened with `squash`); base at pos.y. */
export function dome(g: BuildCtx, r: number, c: C, pos: Vec3, squash = 1): Mesh {
  const m = g.paint(g.lathe([[0, 0], ...g.arc([0, 0], r, 0, 90)]), c);
  return g.stand(squash === 1 ? m : g.scale(m, [1, squash, 1]), pos);
}

// --- facade ------------------------------------------------------------------------------------

/** Direction: front facade +z (yaw 0), right +x (90), back -z (180), left -x (270). */
export type Face = 0 | 90 | 180 | 270;

/** Window pane set on the facade surface (+ optional sill). pos: bottom center, in the facade plane. */
export function windowPane(g: BuildCtx, w: number, h: number, pane: C, pos: Vec3, face: Face = 0, sill?: C): Mesh {
  const glass = g.stand(g.paint(g.roundedBox([w, h, 0.1], g.P1), pane), pos, [0, face, 0]);
  if (!sill || !g.lod(0)) return glass;
  const off = 0.06;
  const dx = Math.sin((face * Math.PI) / 180) * off;
  const dz = Math.cos((face * Math.PI) / 180) * off;
  const s = g.stand(g.paint(g.roundedBox([w + 0.12, 0.07, 0.12], g.P1), sill), [pos[0] + dx, pos[1] - 0.06, pos[2] + dz], [0, face, 0]);
  return g.merge(glass, s);
}

/** Arched window / door panel (rectangle + semicircular top). pos: bottom center, in the facade plane. */
export function arched(g: BuildCtx, w: number, h: number, c: C, pos: Vec3, face: Face = 0, depth = 0.1): Mesh {
  const r = w / 2;
  const outline: PNode[] = [{ p: [-r, 0], r: 0.05 }, { p: [r, 0], r: 0.05 }, ...g.arc([0, h - r], r, 0, 180)];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1 }), c), pos, [0, face, 0]);
}

/** Round window (oculus); centered at pos, perpendicular to the facade. */
export function roundWindow(g: BuildCtx, r: number, pane: C, pos: Vec3, face: Face = 0, frame?: C): Mesh {
  const glass = g.at(g.paint(g.cylinder(r, r, 0.1, g.P1), pane), pos, [90, face, 0]);
  if (!frame || !g.lod(0)) return glass;
  return g.merge(glass, g.at(g.paint(g.torus(r + 0.02, 0.04), frame), pos, [90, face, 0]));
}

/** Brick / stone chimney. */
export function chimney(g: BuildCtx, w: number, h: number, c: C, cap: C, pos: Vec3): Mesh {
  return g.merge(box(g, [w, h, w], c, pos, g.P1), box(g, [w + 0.1, 0.1, w + 0.1], cap, [pos[0], pos[1] + h - 0.04, pos[2]], g.P1));
}

// --- yard and decoration -----------------------------------------------------------------------

/** Lumpy bush (organic asymmetry allowed); base at pos.y. */
export function bush(g: BuildCtx, r: number, c: C, pos: Vec3, stretch: Vec3 = [1, 0.8, 1]): Mesh {
  // Spheres under 0.25 m use 10 segments (instead of 16): ~80 triangles per bush; larger ones come from scaling
  const r0 = Math.min(r, 0.24);
  const k = r / r0;
  const s: Vec3 = [stretch[0] * k, stretch[1] * k, stretch[2] * k];
  const m = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(r0), s), r * 0.12, 3 / k)), -r * stretch[1] * 0.55), c);
  return g.stand(m, pos);
}

/** Round tree: trunk + lumpy crown. Base at pos.y. */
export function tree(g: BuildCtx, h: number, crown: number, leaf: C, bark: C, pos: Vec3): Mesh {
  const trunkH = h - crown * 1.4;
  const trunk = cyl(g, 0.07, 0.11, trunkH + 0.1, bark, pos, undefined, g.P1);
  const top = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(crown), [1, 0.9, 1]), crown * 0.09, 2.4)), leaf), [pos[0], pos[1] + h - crown * 0.9, pos[2]]);
  return g.merge(trunk, top);
}

/** Pine: two cone tiers + top. Base at pos.y. */
export function pine(g: BuildCtx, h: number, r: number, leaf: C, leaf2: C, bark: C, pos: Vec3): Mesh {
  const trunk = cyl(g, 0.06, 0.08, h * 0.25, bark, pos, undefined, g.P1);
  const tier = (rr: number, hh: number, y: number, c: C, yaw: number) =>
    g.at(g.paint(g.lathe([[0, 0], { p: [rr, 0], r: g.P2 }, { p: [0.04, hh], r: g.P1 }, [0, hh]], { segments: g.detail === 0 ? 10 : 5 }), c), [pos[0], pos[1] + y, pos[2]], [0, yaw, 0]);
  return g.merge(trunk, tier(r, h * 0.5, h * 0.2, leaf, 0), tier(r * 0.72, h * 0.45, h * 0.52, leaf2, 20));
}

/** Lantern on a post; adds a light marker. Base at pos.y. */
export function lampPost(g: BuildCtx, h: number, post: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  const stem = g.stand(g.paint(g.capsule(0.05, h + 0.05), post), pos);
  const head = box(g, [0.18, 0.2, 0.18], glow, [x, y + h - 0.02, z], g.P1);
  const cap = coneRoof(g, 0.16, 0.16, post, [x, y + h + 0.16, z], undefined, 4);
  return g.markLight(g.merge(stem, head, cap), id, [x, y + h + 0.08, z]);
}

/** Chamfered wooden bench (seat + two legs); rotates with yaw, base at pos.y. */
export function bench(g: BuildCtx, len: number, seat: C, leg: C, pos: Vec3, yaw = 0): Mesh {
  const parts = g.merge(
    g.stand(g.paint(g.roundedBox([len, 0.08, 0.38], g.P1), seat), [0, 0.27, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.28, 0.3], g.P1), leg), [-len / 2 + 0.14, 0, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.28, 0.3], g.P1), leg), [len / 2 - 0.14, 0, 0]),
  );
  return g.at(parts, pos, [0, yaw, 0]);
}

/** Round table (top + leg); base at pos.y. */
export function roundTable(g: BuildCtx, r: number, top: C, leg: C, pos: Vec3): Mesh {
  return g.merge(cyl(g, r, r, 0.07, top, [pos[0], pos[1] + 0.48, pos[2]], undefined, g.P1), cyl(g, 0.05, 0.12, 0.5, leg, pos, undefined, g.P1));
}

/** Stool; base at pos.y. */
export function stool(g: BuildCtx, c: C, pos: Vec3): Mesh {
  return cyl(g, 0.15, 0.13, 0.34, c, pos, undefined, g.P1);
}

/** Crate. */
export function crate(g: BuildCtx, s: number, c: C, band: C | null, pos: Vec3, yaw = 0): Mesh {
  const body = g.stand(g.paint(g.roundedBox([s, s, s], g.P1), c), pos, [0, yaw, 0]);
  if (!band || !g.lod(0)) return body;
  return g.merge(body, g.stand(g.paint(g.roundedBox([s + 0.03, s * 0.2, s + 0.03], g.P1), band), [pos[0], pos[1] + s * 0.4, pos[2]], [0, yaw, 0]));
}

/** Bellied barrel. */
export function barrel(g: BuildCtx, r: number, h: number, c: C, hoop: C, pos: Vec3): Mesh {
  const m = g.lathe([
    { p: [0, 0], c },
    { p: [r * 0.86, 0], r: g.P1 },
    { p: [r * 0.93, h * 0.12], smooth: true, c: hoop },
    { p: [r, h * 0.24], smooth: true, c },
    { p: [r, h * 0.76], smooth: true, c: hoop },
    { p: [r * 0.93, h * 0.88], smooth: true, c },
    { p: [r * 0.86, h], r: g.P1 },
    [0, h],
  ]);
  return g.stand(m, pos);
}

/** Segmented two-color umbrella (pole + dome + top ball). Base at pos.y. */
export function umbrella(g: BuildCtx, R: number, h: number, a: C, b: C, pole: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const stem = cyl(g, 0.035, 0.035, h, pole, pos, undefined, g.P1);
  const nodes: PNode[] = [[0, 0.3], { p: [R * 0.55, 0.17], smooth: true }, { p: [R, 0], r: g.P1 }, { p: [R, 0.04], r: g.P1 }, { p: [R * 0.55, 0.24], smooth: true }, [0, 0.36]];
  const canopy = g.lod(1) ? g.lathe(nodes, { sectors: { count: 8, colors: [a, b] } }) : g.paint(g.lathe(nodes), a);
  return g.merge(stem, g.at(canopy, [x, y + h - 0.3, z]), ball(g, 0.05, pole, [x, y + h + 0.07, z]));
}

/**
 * Striped awning: `n` stripes; the back edge rests against the wall at pos.y and slopes forward by
 * `drop`. Width along x, depth toward +z. pos: middle of the back edge.
 */
export function stripedAwning(g: BuildCtx, w: number, depth: number, drop: number, a: C, b: C, n: number, pos: Vec3): Mesh {
  const tilt = (Math.atan2(drop, depth) * 180) / Math.PI;
  const len = Math.hypot(depth, drop);
  const sw = w / n;
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const strip = g.paint(g.roundedBox([sw + 0.01, 0.06, len], g.P1), i % 2 ? b : a);
    parts.push(g.at(strip, [pos[0] - w / 2 + sw * (i + 0.5), pos[1] - drop / 2, pos[2] + depth / 2], [tilt, 0, 0]));
  }
  // front valance: short curtain with rounded ends
  const valance = g.lod(1) && g.at(g.paint(g.roundedBox([w + 0.02, 0.14, 0.06], g.P1), a), [pos[0], pos[1] - drop - 0.05, pos[2] + depth + 0.01]);
  return g.merge(...parts, valance);
}

/** Triangular pennant on a pole. Base at pos.y. */
export function flag(g: BuildCtx, h: number, pole: C, cloth: C, pos: Vec3, yaw = 0): Mesh {
  const [x, y, z] = pos;
  const stem = cyl(g, 0.035, 0.04, h, pole, pos, undefined, g.P1);
  const tri: PNode[] = [{ p: [0, 0], r: 0.03 }, { p: [0.5, 0.17], r: 0.03 }, { p: [0, 0.34], r: 0.03 }];
  const cl = g.paint(g.extrude(tri, 0.04, { bevel: g.P1 / 2 + 0.02, round: 0.05 }), cloth);
  return g.merge(stem, g.at(cl, [x + 0.03, y + h - 0.4, z], [0, yaw, 0]), ball(g, 0.055, pole, [x, y + h + 0.03, z]));
}

/** Stepping stones: path from the door cell to the building. */
export function pathStones(g: BuildCtx, c: C, x: number, z0: number, z1: number, n: number): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const z = z0 + (z1 - z0) * t;
    parts.push(g.stand(g.paint(g.roundedBox([0.46, 0.06, 0.34], 0.03 + 0.01), c), [x + (i % 2 ? 0.05 : -0.05), Y0 - 0.03, z], [0, i % 2 ? 8 : -6, 0]));
  }
  return g.merge(...parts);
}

/**
 * String lights: a cable sagging between two poles with glowing bulbs (bulbs only at LOD0).
 */
export function stringLights(g: BuildCtx, a: Vec3, b: Vec3, sag: number, wire: C, bulb: C, n: number): Mesh {
  const pts: Vec3[] = [];
  const seg = 6;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  const cable = g.paint(g.sweep(g.ngon(4, 0.025, 45), pts), wire);
  if (!g.lod(0)) return cable;
  const bulbs: Mesh[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    bulbs.push(ball(g, 0.05, bulb, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.06, a[2] + (b[2] - a[2]) * t]));
  }
  return g.merge(cable, ...bulbs);
}

/** Repeats the same part along x (a row of windows, etc.). */
export function rowX(g: BuildCtx, make: (x: number) => Part, xs: readonly number[]): Mesh {
  return g.merge(...xs.map(make));
}
