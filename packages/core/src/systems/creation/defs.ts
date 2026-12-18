import type { Creation, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";

/**
 * Editor view of part definitions (docs/14 §3.22, docs/15 §3.1, §3.7). The content definition
 * is read loosely: spatial block (`spatial`), sockets, handles. A module instance is converted to the
 * same form from the finished creation's `space` block. A part without a definition or with the
 * placeholder flag becomes a gray box (placeholder): no silent deletion (plan §4.9).
 */

export type V3 = [number, number, number];

export const SOCKET_TYPES = ["flat", "edge", "peg", "hole", "rail", "frame", "insert", "ridge", "eave", "hang", "hook", "axle", "hub", "magic"] as const;

/**
 * docs/15 §3.7.3 compatibility table. The primary source is `packages/content/rules/socket-compat.json`;
 * this copy is used when the content rule is not loaded (unit tests). testkit checks the two are equal.
 */
export const SOCKET_COMPAT_DEFAULT: Readonly<Record<string, readonly string[]>> = {
  flat: ["flat", "edge", "peg", "ridge", "magic"],
  edge: ["flat", "edge", "rail", "ridge", "eave", "magic"],
  peg: ["flat", "hole", "magic"],
  hole: ["peg", "axle", "magic"],
  rail: ["edge", "rail", "magic"],
  frame: ["insert", "magic"],
  insert: ["frame", "magic"],
  ridge: ["flat", "edge", "eave", "magic"],
  eave: ["edge", "ridge", "magic"],
  hang: ["hook", "magic"],
  hook: ["hang", "magic"],
  axle: ["hole", "hub", "magic"],
  hub: ["axle", "magic"],
  magic: SOCKET_TYPES,
};

/** docs/47 legacy names -> docs/15 types. */
const SOCKET_ALIAS: Readonly<Record<string, string>> = { post: "peg" };

export interface LocalBox {
  min: V3;
  max: V3;
  /** Extra yaw at the box center if it is an Obb. */
  yaw: number;
}

export interface SocketDef {
  type: string;
  pos: V3;
  normal: V3;
  size: string;
  capacity: number;
  rollStep: number;
}

export interface HandleDef {
  id: string;
  kind: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface PartDef {
  id: string;
  ver: number;
  boxes: LocalBox[];
  step: number;
  tiltable: boolean;
  scaleClass: "FREE" | "LIMITED" | "FIXED";
  selfSupported: boolean;
  sockets: SocketDef[];
  handles: HandleDef[];
  colorChannels: number;
  defaultColors: number[];
  free: boolean;
  recipe: string | undefined;
  recipeId: string;
  geoParams: Record<string, number>;
  /** Estimated LOD0 triangles (Creation Health and Detail Points). */
  tris: number;
  placeholder: boolean;
  /** ID of the module creation, if this is a module instance. */
  module?: number;
  /** Module instance: the module's own Detail Points (instanced draw cost). */
  moduleCost?: number;
}

interface RawSocket {
  type?: unknown;
  pos?: unknown;
  normal?: unknown;
  size?: unknown;
  capacity?: unknown;
  rollStep?: unknown;
}
interface RawBox {
  min?: number[];
  size?: number[];
  c?: number[];
  half?: number[];
  yaw?: number;
}
interface RawDef {
  id?: string;
  ver?: number;
  free?: boolean;
  recipe?: string;
  colorChannels?: number;
  defaultColors?: number[];
  handles?: HandleDef[];
  geo?: { recipe?: string; params?: Record<string, number> };
  tris?: { lod0?: number };
  spatial?: {
    collision?: RawBox[];
    rotation?: { step?: number; axes?: string };
    scaleClass?: string;
    selfSupported?: boolean;
    sockets?: RawSocket[];
  };
}

const NORMAL_NAMES: Readonly<Record<string, V3>> = {
  "+x": [1, 0, 0],
  "-x": [-1, 0, 0],
  "+y": [0, 1, 0],
  "-y": [0, -1, 0],
  "+z": [0, 0, 1],
  "-z": [0, 0, -1],
};

function vec3(v: unknown): V3 | null {
  if (!Array.isArray(v) || v.length !== 3 || !v.every((n) => Number.isSafeInteger(n))) return null;
  return [v[0] as number, v[1] as number, v[2] as number];
}

function normalOf(v: unknown): V3 | null {
  if (typeof v === "string") return NORMAL_NAMES[v] ?? null;
  const n = vec3(v);
  if (!n) return null;
  // No oblique normals (docs/15 §3.7.1): single axis, unit length.
  const nz = n.filter((x) => x !== 0);
  return nz.length === 1 && Math.abs(nz[0]!) === 1 ? n : null;
}

const MULTI = new Set(["flat", "edge", "ridge"]);

function socketOf(s: RawSocket): SocketDef | null {
  const pos = vec3(s.pos);
  const normal = normalOf(s.normal);
  if (!pos || !normal || typeof s.type !== "string") return null;
  const type = SOCKET_ALIAS[s.type] ?? s.type;
  const size = typeof s.size === "string" ? s.size : "any";
  const capacity = typeof s.capacity === "number" && s.capacity >= 1 ? Math.floor(s.capacity) : MULTI.has(type) ? 99 : 1;
  const rollStep = s.rollStep === 0 || s.rollStep === 15 || s.rollStep === 45 ? s.rollStep : 90;
  return { type, pos, normal, size, capacity, rollStep };
}

function boxOf(b: RawBox): LocalBox | null {
  if (b.min && b.size) {
    const min = vec3(b.min);
    const size = vec3(b.size);
    if (!min || !size) return null;
    return { min, max: [min[0] + size[0], min[1] + size[1], min[2] + size[2]], yaw: 0 };
  }
  const c = vec3(b.c);
  const h = vec3(b.half);
  if (!c || !h) return null;
  return { min: [c[0] - h[0], c[1] - h[1], c[2] - h[2]], max: [c[0] + h[0], c[1] + h[1], c[2] + h[2]], yaw: (((b.yaw ?? 0) % 360) + 360) % 360 };
}

export const PLACEHOLDER_ID = "placeholder";

export const PLACEHOLDER_DEF: PartDef = {
  id: PLACEHOLDER_ID,
  ver: 1,
  boxes: [{ min: [-8, 0, -8], max: [8, 16, 8], yaw: 0 }],
  step: 1,
  tiltable: true,
  scaleClass: "FREE",
  selfSupported: false,
  sockets: [],
  handles: [],
  colorChannels: 1,
  defaultColors: [0],
  free: true,
  recipe: undefined,
  recipeId: PLACEHOLDER_ID,
  geoParams: {},
  tris: 12,
  placeholder: true,
};

const defCache = new WeakMap<ContentLookup, Map<string, PartDef | null>>();

/** Content definition -> editor part definition; null if there is no spatial block. */
export function partDef(content: ContentLookup, id: string): PartDef | null {
  let m = defCache.get(content);
  if (!m) {
    m = new Map();
    defCache.set(content, m);
  }
  const hit = m.get(id);
  if (hit !== undefined) return hit;
  const raw = content.get<RawDef>(id);
  const def = raw?.spatial ? readDef(id, raw) : null;
  m.set(id, def);
  return def;
}

function readDef(id: string, raw: RawDef): PartDef | null {
  const sp = raw.spatial!;
  const boxes = (sp.collision ?? []).map(boxOf).filter((b): b is LocalBox => b !== null);
  if (boxes.length === 0) return null;
  const step = sp.rotation?.step === 90 || sp.rotation?.step === 45 || sp.rotation?.step === 15 ? sp.rotation.step : 1;
  const scaleClass = sp.scaleClass === "FREE" || sp.scaleClass === "LIMITED" ? sp.scaleClass : "FIXED";
  const handles = (raw.handles ?? []).filter((h) => typeof h.id === "string" && h.step >= 1 && h.min <= h.max);
  return {
    id,
    ver: raw.ver ?? 1,
    boxes,
    step,
    tiltable: sp.rotation?.axes === "yaw+tilt",
    scaleClass,
    selfSupported: sp.selfSupported === true,
    sockets: (sp.sockets ?? []).slice(0, 32).map(socketOf).filter((s): s is SocketDef => s !== null),
    handles,
    colorChannels: Math.max(0, Math.min(3, raw.colorChannels ?? 1)),
    defaultColors: raw.defaultColors ?? [],
    free: raw.free === true,
    recipe: raw.recipe,
    recipeId: raw.geo?.recipe ?? id,
    geoParams: raw.geo?.params ?? {},
    tris: Math.max(1, raw.tris?.lod0 ?? 48),
    placeholder: false,
  };
}

const moduleDefCache = new WeakMap<object, PartDef>();

/** Module instance definition of a finished creation (docs/14 §3.10: single node, FIXED scale, tilt 0). */
export function moduleDef(c: Creation): PartDef | null {
  const sp = c.space;
  if (!sp) return null;
  const hit = moduleDefCache.get(sp);
  if (hit) return hit;
  const boxes = sp.collision.map((b) => boxOf(b as RawBox)).filter((b): b is LocalBox => b !== null);
  const def: PartDef = {
    id: `-${c.id}`,
    ver: c.rev,
    boxes,
    step: 1,
    tiltable: false,
    scaleClass: "FIXED",
    selfSupported: sp.selfSupported === true,
    sockets: [],
    handles: [],
    colorChannels: 0,
    defaultColors: [],
    free: true,
    recipe: undefined,
    recipeId: `-${c.id}`,
    geoParams: {},
    tris: 1,
    placeholder: false,
    module: c.id,
    moduleCost: sp.cost,
  };
  moduleDefCache.set(sp, def);
  return def;
}

export const FLAG = { locked: 1, hidden: 2, moving: 4, legacy: 8, placeholder: 16 } as const;

/** Creation ID -> record (built once per command). */
export function creationIndex(root: SaveRoot): Map<number, Creation> {
  const m = new Map<number, Creation>();
  for (const c of root.creations) m.set(c.id, c);
  return m;
}

/** Definition of a part record: module, content or placeholder. null if the module cannot be resolved. */
export function defOfRef(root: SaveRoot, content: ContentLookup, ref: number, flags: number, byId?: Map<number, Creation>): PartDef | null {
  if (ref < 0) {
    const m = byId ? byId.get(-ref) : root.creations.find((c) => c.id === -ref);
    return m ? moduleDef(m) : null;
  }
  if (flags & FLAG.placeholder) return PLACEHOLDER_DEF;
  const id = root.idTable[ref];
  if (!id) return PLACEHOLDER_DEF;
  return partDef(content, id) ?? PLACEHOLDER_DEF;
}

export function socketCompat(content: ContentLookup): Readonly<Record<string, readonly string[]>> {
  return content.rule<{ compat?: Record<string, string[]> }>("socket-compat")?.compat ?? SOCKET_COMPAT_DEFAULT;
}

export function compatible(table: Readonly<Record<string, readonly string[]>>, a: string, b: string): boolean {
  return table[a]?.includes(b) === true;
}
