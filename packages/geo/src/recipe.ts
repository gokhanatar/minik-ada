import {
  deriveCollision,
  deriveFlatSockets,
  deriveFootprint,
  mergeSockets,
  visualBoundsU,
  voxelize,
  type AxisDir,
  type BoxU,
  type Footprint,
  type SocketU,
} from "./derive";
import { hashString, mulberry32, type Vec2, type Vec3 } from "./math";
import * as M from "./mesh";
import type { Mark, Mesh } from "./mesh";
import { cullInterior } from "./cull";
import * as Df from "./deform";
import { emitColor, toneColor, type EmitId, type PaletteColor, type ToneId, type ToneValue } from "./palette";
import { HANDLE_KINDS, type HandleKind } from "./part";
import * as Pr from "./primitives";
import { arcNodes, arcPath, makeProfile, path, rectOutline, ngonOutline, type PNode, type Profile } from "./profile";
import { familyBevel, KIT_VERSION, P1, P2, P3, P4, U_PER_M, type Detail } from "./quality";

export type SizeClass = "small" | "medium" | "large" | "building";

export const TRI_BUDGET: Readonly<Record<SizeClass, number>> = { small: 300, medium: 800, large: 2000, building: 6000 };

/** docs/35 §3.5 oran tablosu (m). */
export const PROPORTIONS = {
  seat: { min: 0.3, max: 0.4, measure: "sit" },
  table: { min: 0.5, max: 0.6, measure: "surface" },
  counter: { min: 0.6, max: 0.7, measure: "surface" },
  fence: { min: 0.45, max: 0.7, measure: "height" },
  streetLamp: { min: 1.6, max: 2.2, measure: "height" },
  treeSmall: { min: 1.4, max: 2.4, measure: "height" },
  treeLarge: { min: 3.0, max: 4.5, measure: "height" },
  bush: { min: 0.4, max: 0.9, measure: "height" },
  door: { min: 1.5, max: 1.7, measure: "height" },
} as const;
export type ProportionKey = keyof typeof PROPORTIONS;

/** Integer-stepped parameter (docs/48 §3.3). */
export interface ParamSpec {
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly default: number;
}

export type ParamValues<P> = { readonly [K in keyof P]: number };

export interface SocketDef {
  readonly id: string;
  readonly type: string;
  /** Position relative to the normalized pivot (m). */
  readonly pos: Vec3;
  readonly normal: AxisDir;
}

export type Placed = Mesh | null | undefined | false;

/** Context seen by the recipe: kit builders (bound to `detail`) + palette + seeded random. */
export interface BuildCtx {
  readonly detail: Detail;
  readonly seed: number;
  /** Tohumlu [0, 1). */
  rng(): number;
  /** Tohumlu [a, b). */
  rand(a: number, b: number): number;
  /** Whether this piece should be generated up to the given detail level (e.g. lod(0) for LOD0 only). */
  lod(maxDetail: Detail): boolean;

  color(tone: ToneId, value: ToneValue): PaletteColor;
  emit(id: EmitId): PaletteColor;

  readonly P1: number;
  readonly P2: number;
  readonly P3: number;
  readonly P4: number;
  familyBevel(shortEdge: number): number;

  roundedBox(size: Vec3, radius?: number): Mesh;
  cylinder(rTop: number, rBottom: number, height: number, bevel?: number): Mesh;
  cone(rBottom: number, height: number, bevel?: number): Mesh;
  sphere(radius: number): Mesh;
  capsule(radius: number, height: number): Mesh;
  superellipsoid(radii: Vec3, e1: number, e2: number): Mesh;
  torus(R: number, r: number, arcDeg?: number): Mesh;
  lathe(nodes: readonly PNode[], opts?: Omit<Pr.LatheOpts, "detail"> & { round?: number }): Mesh;
  sweep(section: readonly PNode[], pathPts: readonly Vec3[], opts?: Omit<Pr.SweepOpts, "detail">): Mesh;
  extrude(outline: readonly PNode[], depth: number, opts?: Omit<Pr.ExtrudeOpts, "detail">): Mesh;
  plate(outline: readonly PNode[], thickness: number): Mesh;
  wedge(size: Vec3, apex?: number, opts?: Omit<Pr.WedgeOpts, "detail">): Mesh;
  arch(span: number, rise: number, thickness: number, depth: number, opts?: Omit<Pr.ArchOpts, "detail">): Mesh;
  profile(nodes: readonly PNode[], opts?: { closed?: boolean; round?: number }): Profile;
  arc(center: Vec2, radius: number, a0Deg: number, a1Deg: number, c?: PaletteColor): PNode[];
  /** Arc for an extrusion perimeter: smooth interior points, ends as beveled corners. */
  arcPath(center: Vec2, radius: number, a0Deg: number, a1Deg: number, opts?: { ends?: "corner" | "none" }): PNode[];
  readonly path: typeof path;
  rect(w: number, h: number): Vec2[];
  ngon(n: number, r: number, startDeg?: number): Vec2[];

  paint(m: Mesh, c: PaletteColor): Mesh;
  at(m: Mesh, pos: Vec3, rotDeg?: Vec3): Mesh;
  stand(m: Mesh, pos: Vec3, rotDeg?: Vec3): Mesh;
  rotate(m: Mesh, deg: Vec3): Mesh;
  scale(m: Mesh, s: number | Vec3): Mesh;
  mirror(m: Mesh, axis: "x" | "y" | "z"): Mesh;
  merge(...parts: Placed[]): Mesh;
  radial(m: Mesh, n: number, startDeg?: number): Mesh;
  array(m: Mesh, n: number, step: Vec3): Mesh;
  /** Slight seeded asymmetry (default 3%; cap 4% / 3 degrees). */
  asym(m: Mesh, amount?: number): Mesh;
  lumpy(m: Mesh, amp: number, freq?: number): Mesh;
  warp(m: Mesh, fn: (p: Vec3) => Vec3): Mesh;
  flattenBase(m: Mesh, y?: number): Mesh;
  offsetShell(m: Mesh, thickness: number): Mesh;
  bend(m: Mesh, angleDeg: number, opts?: Omit<Df.BendOpts, "detail">): Mesh;
  twist(m: Mesh, angleDeg: number, opts?: Omit<Df.TwistOpts, "detail">): Mesh;
  taper(m: Mesh, ratio: number, axis?: Df.Axis, start?: number): Mesh;
  clip(m: Mesh, target: Df.ClipPlane | Df.ClipBox): Mesh;
  cullInterior(m: Mesh): Mesh;

  markInteraction(m: Mesh, id: string, kind: string, pos: Vec3, yawDeg: number): Mesh;
  markSurface(m: Mesh, id: string, pos: Vec3, size: Vec2): Mesh;
  markLight(m: Mesh, id: string, pos: Vec3): Mesh;
  markSocket(m: Mesh, id: string, type: string, pos: Vec3, normal: AxisDir): Mesh;
}

export interface RecipeDef<P extends Record<string, ParamSpec>> {
  readonly id: string;
  readonly kitVer: number;
  readonly sizeClass: SizeClass;
  /** Object with an interaction point: colors from the B (saturated) band. */
  readonly interactive?: boolean;
  /** Nature asset: colors from the D (theme) band. */
  readonly themed?: boolean;
  /** Measurements from the docs/35 proportion table applied to this object. */
  readonly proportions?: readonly ProportionKey[];
  readonly tags?: readonly string[];
  readonly params: P;
  /** Parameters exposed to the player as shape handles, and the handle kind (docs/48 §3.3 `handles`). */
  readonly handles?: { readonly [K in keyof P]?: HandleKind };
  readonly sockets?: readonly SocketDef[] | ((p: ParamValues<P>) => readonly SocketDef[]);
  build(ctx: BuildCtx, p: ParamValues<P>): Mesh;
}

/** Type-erased recipe (for listings, the studio, the validator). */
export interface Recipe {
  readonly id: string;
  readonly kitVer: number;
  readonly sizeClass: SizeClass;
  readonly interactive: boolean;
  readonly themed: boolean;
  readonly proportions: readonly ProportionKey[];
  readonly tags: readonly string[];
  readonly params: Readonly<Record<string, ParamSpec>>;
  readonly handles: Readonly<Record<string, HandleKind>>;
  readonly sockets?: readonly SocketDef[] | ((p: Readonly<Record<string, number>>) => readonly SocketDef[]);
  build(ctx: BuildCtx, p: Readonly<Record<string, number>>): Mesh;
}

export const RECIPE_ID_RE = /^[a-z]+\.[a-z]+\.[a-z0-9_]+_\d{2}$/;

export function defineRecipe<P extends Record<string, ParamSpec>>(def: RecipeDef<P>): Recipe {
  if (!RECIPE_ID_RE.test(def.id)) throw new Pr.GeoError(`reçete kimliği biçimi: ${def.id}`);
  for (const [k, s] of Object.entries(def.params)) {
    const ok =
      Number.isInteger(s.min) && Number.isInteger(s.max) && Number.isInteger(s.step) && Number.isInteger(s.default) &&
      s.step > 0 && s.min <= s.default && s.default <= s.max && (s.default - s.min) % s.step === 0;
    if (!ok) throw new Pr.GeoError(`${def.id}: parametre ${k} tamsayı adımlı aralıkta olmalı`);
  }
  const handles: Record<string, HandleKind> = {};
  for (const [k, kind] of Object.entries(def.handles ?? {}) as [string, HandleKind | undefined][]) {
    if (!kind) continue;
    if (!(k in def.params)) throw new Pr.GeoError(`${def.id}: tutamaç ${k} bir parametre değil`);
    if (!HANDLE_KINDS.includes(kind)) throw new Pr.GeoError(`${def.id}: bilinmeyen tutamaç türü ${kind}`);
    handles[k] = kind;
  }
  const r: Recipe = {
    id: def.id,
    kitVer: def.kitVer,
    sizeClass: def.sizeClass,
    interactive: def.interactive ?? false,
    themed: def.themed ?? false,
    proportions: def.proportions ?? [],
    tags: def.tags ?? [],
    params: def.params,
    handles,
    build: (ctx, p) => def.build(ctx, p as ParamValues<P>),
  };
  if (def.sockets) {
    const s = def.sockets;
    return { ...r, sockets: typeof s === "function" ? (p) => s(p as ParamValues<P>) : s };
  }
  return r;
}

/** A missing parameter falls back to the default, an out-of-range one is clamped and snapped to the step. */
export function resolveParams(recipe: Recipe, given: Readonly<Record<string, number>> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, s] of Object.entries(recipe.params)) {
    const raw = given[k];
    let v = raw === undefined || !Number.isFinite(raw) ? s.default : raw;
    v = Math.min(s.max, Math.max(s.min, v));
    v = s.min + Math.round((v - s.min) / s.step) * s.step;
    out[k] = Math.min(s.max, v);
  }
  return out;
}

export function createCtx(recipe: Pick<Recipe, "id" | "interactive" | "themed">, detail: Detail, seedSalt = 0): BuildCtx {
  const seed = (hashString(recipe.id) ^ Math.imul(seedSalt, 0x9e3779b1)) >>> 0;
  const rng = mulberry32(seed);
  const band = recipe.interactive ? "B" : recipe.themed ? "D" : "A";
  const q = { detail };
  let lumpSeed = seed;
  return {
    detail,
    seed,
    rng,
    rand: (a, b) => a + (b - a) * rng(),
    lod: (maxDetail) => detail <= maxDetail,
    color: (tone, value) => toneColor(tone, value, band),
    emit: (id) => emitColor(id),
    P1,
    P2,
    P3,
    P4,
    familyBevel,
    roundedBox: (size, radius) => Pr.roundedBox(size, radius, q),
    cylinder: (rTop, rBottom, height, bevel) => Pr.cylinder(rTop, rBottom, height, bevel, q),
    cone: (rBottom, height, bevel) => Pr.cylinder(0, rBottom, height, bevel, q),
    sphere: (r) => Pr.sphere(r, q),
    capsule: (r, h) => Pr.capsule(r, h, q),
    superellipsoid: (radii, e1, e2) => Pr.superellipsoid(radii, e1, e2, q),
    torus: (R, r, arcDeg) => Pr.torus(R, r, arcDeg, q),
    lathe: (nodes, opts = {}) => Pr.lathe(nodes, { ...opts, detail }),
    sweep: (section, pts, opts = {}) => Pr.sweep(section, pts, { ...opts, detail }),
    extrude: (outline, depth, opts = {}) => Pr.extrude(outline, depth, { ...opts, detail }),
    plate: (outline, t) => Pr.plate(outline, t, q),
    wedge: (size, apex, opts = {}) => Pr.wedge(size, apex, { ...opts, detail }),
    arch: (span, rise, t, depth, opts = {}) => Pr.arch(span, rise, t, depth, { ...opts, detail }),
    profile: (nodes, opts = {}) => makeProfile(nodes, { ...opts, detail }),
    arc: (center, radius, a0, a1, c) => arcNodes(center, radius, a0, a1, detail, c ? { c } : {}),
    arcPath: (center, radius, a0, a1, opts = {}) => arcPath(center, radius, a0, a1, detail, opts),
    path,
    rect: rectOutline,
    ngon: ngonOutline,
    paint: M.paint,
    at: M.at,
    stand: M.stand,
    rotate: M.rotate,
    scale: M.scale,
    mirror: M.mirror,
    merge: (...parts) => M.merge(...parts),
    radial: M.radial,
    array: M.array,
    asym: (m, amount = 0.03) => M.asym(m, amount, rng),
    lumpy: (m, amp, freq) => M.lumpy(m, amp, (lumpSeed = (lumpSeed + 0x9e37) >>> 0), freq),
    warp: M.warp,
    flattenBase: (m, y) => M.flattenBase(m, y),
    offsetShell: M.offsetShell,
    bend: (m, angle, opts = {}) => Df.bend(m, angle, { ...opts, detail }),
    twist: (m, angle, opts = {}) => Df.twist(m, angle, { ...opts, detail }),
    taper: (m, ratio, axis, start) => Df.taper(m, ratio, axis, start),
    clip: Df.clip,
    cullInterior: (m) => cullInterior(m),
    markInteraction: (m, id, kind, pos, yawDeg) => M.addMark(m, { kind: "interaction", id, pos, data: { kind, yaw: yawDeg } }),
    markSurface: (m, id, pos, size) => M.addMark(m, { kind: "surface", id, pos, data: { w: size[0], d: size[1] } }),
    markLight: (m, id, pos) => M.addMark(m, { kind: "light", id, pos }),
    markSocket: (m, id, type, pos, normal) => M.addMark(m, { kind: "socket", id, pos, data: { type, normal } }),
  };
}

/** Pivot at the base center: y min = 0, x/z bounding box center = 0 (docs/48 kit rule). */
export function normalizePivot(m: Mesh): Mesh {
  if (m.positions.length === 0) return m;
  const b = M.bounds(m);
  const t: Vec3 = [-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2];
  return M.translate(m, t);
}

export interface MarkU {
  readonly kind: Mark["kind"];
  readonly id: string;
  readonly pos: readonly [number, number, number];
  readonly data?: Readonly<Record<string, number | string>>;
}

export interface Derived {
  readonly tris: number;
  readonly visualBounds: BoxU;
  readonly height: number;
  readonly collision: readonly BoxU[];
  readonly collisionCoarse: boolean;
  readonly footprint: Footprint;
  readonly sockets: readonly SocketU[];
  readonly marks: readonly MarkU[];
}

export interface BuildResult {
  readonly recipeId: string;
  readonly params: Readonly<Record<string, number>>;
  readonly detail: Detail;
  readonly mesh: Mesh;
  readonly tris: number;
  readonly hash: string;
}

/** Runs the recipe at the given detail; enforces the pivot. */
export function runRecipe(recipe: Recipe, params: Readonly<Record<string, number>> = {}, detail: Detail = 0): BuildResult {
  const p = resolveParams(recipe, params);
  const ctx = createCtx(recipe, detail);
  const mesh = normalizePivot(recipe.build(ctx, p));
  return { recipeId: recipe.id, params: p, detail, mesh, tris: M.triCount(mesh), hash: M.hashMesh(mesh) };
}

const roundU = (m: number) => {
  const v = Math.round(m * U_PER_M);
  return v === 0 ? 0 : v;
};

/** Spatial metadata from the LOD0 mesh (integer U). */
export function deriveMeta(recipe: Recipe, lod0: BuildResult): Derived {
  const mesh = lod0.mesh;
  const vb = visualBoundsU(mesh);
  const grid = voxelize(mesh);
  const coll = deriveCollision(mesh, grid);
  const footprint = deriveFootprint(coll.boxes);
  const manual: SocketU[] = [];
  const defs = typeof recipe.sockets === "function" ? recipe.sockets(lod0.params) : (recipe.sockets ?? []);
  for (const s of defs) manual.push({ id: s.id, type: s.type, pos: [roundU(s.pos[0]), roundU(s.pos[1]), roundU(s.pos[2])], normal: s.normal, auto: false });
  for (const k of mesh.marks) {
    if (k.kind !== "socket") continue;
    manual.push({
      id: k.id,
      type: String(k.data?.["type"] ?? "flat"),
      pos: [roundU(k.pos[0]), roundU(k.pos[1]), roundU(k.pos[2])],
      normal: (k.data?.["normal"] as AxisDir | undefined) ?? "+y",
      auto: false,
    });
  }
  const sockets = mergeSockets([...manual, ...deriveFlatSockets(mesh)]);
  const marks: MarkU[] = mesh.marks
    .filter((k) => k.kind !== "socket")
    .map((k) => {
      const base = { kind: k.kind, id: k.id, pos: [roundU(k.pos[0]), roundU(k.pos[1]), roundU(k.pos[2])] as const };
      return k.data ? { ...base, data: k.data } : base;
    });
  return {
    tris: lod0.tris,
    visualBounds: vb,
    height: vb.max[1] - vb.min[1],
    collision: coll.boxes,
    collisionCoarse: coll.coarse,
    footprint,
    sockets,
    marks,
  };
}

export interface RecipeOutput extends BuildResult {
  readonly meta: Derived;
}

/** Recipe + parameters + detail -> mesh + derived metadata (metadata always from LOD0). */
export function buildRecipe(recipe: Recipe, params: Readonly<Record<string, number>> = {}, detail: Detail = 0): RecipeOutput {
  const lod0 = runRecipe(recipe, params, 0);
  const result = detail === 0 ? lod0 : runRecipe(recipe, params, detail);
  return { ...result, meta: deriveMeta(recipe, lod0) };
}

export { KIT_VERSION };
