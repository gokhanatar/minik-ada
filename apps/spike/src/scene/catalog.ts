import type { VertexData } from "@babylonjs/core";
import { mergeParts, triangleCount, type Part } from "./geometry";
import type { PaletteColor } from "./palette";
import { mulberry32, pick, range, type Rng } from "./rng";

export interface ObjectType {
  id: number;
  name: string;
  data: VertexData;
  /** Coarse version of the same recipe (far view). */
  lod1: VertexData;
  tris: number;
  trisLod1: number;
  /** Footprint half-width (m), to roughly avoid overlap when placing. */
  radius: number;
}

const c = (col: number, row: number): PaletteColor => ({ col, row });

type Archetype = (rng: Rng) => { name: string; parts: Part[]; radius: number };

const ARCHETYPES: Archetype[] = [
  (rng) => {
    const h = range(rng, 0.8, 1.6);
    const crown = range(rng, 0.9, 1.5);
    return {
      name: "tree",
      radius: crown / 2,
      parts: [
        { shape: { kind: "cyl", h, top: 0.16, bottom: 0.22, tess: 6 }, color: c(1, 3), pos: [0, h / 2, 0] },
        { shape: { kind: "sphere", d: crown, seg: 4 }, color: c(pick(rng, [3, 4, 5]), 1), pos: [0, h + crown * 0.35, 0] },
      ],
    };
  },
  (rng) => {
    const r = range(rng, 0.3, 0.7);
    return {
      name: "rock",
      radius: r,
      parts: [{ shape: { kind: "ico", r, sub: 1 }, color: c(pick(rng, [0, 7, 8]), 2), pos: [0, r * 0.6, 0], scale: [1, 0.7, 1] }],
    };
  },
  (rng) => {
    const w = range(rng, 1.0, 1.8);
    const col = c(pick(rng, [0, 1, 6, 9]), 1);
    return {
      name: "bench",
      radius: w / 2,
      parts: [
        { shape: { kind: "box", w, h: 0.08, d: 0.4 }, color: col, pos: [0, 0.42, 0] },
        { shape: { kind: "box", w, h: 0.35, d: 0.06 }, color: col, pos: [0, 0.65, -0.18] },
        { shape: { kind: "box", w: 0.08, h: 0.42, d: 0.35 }, color: c(0, 3), pos: [-w / 2 + 0.1, 0.21, 0] },
        { shape: { kind: "box", w: 0.08, h: 0.42, d: 0.35 }, color: c(0, 3), pos: [w / 2 - 0.1, 0.21, 0] },
      ],
    };
  },
  (rng) => {
    const h = range(rng, 1.4, 2.2);
    return {
      name: "lamp",
      radius: 0.2,
      parts: [
        { shape: { kind: "cyl", h, top: 0.08, bottom: 0.12, tess: 8 }, color: c(8, 3), pos: [0, h / 2, 0] },
        { shape: { kind: "sphere", d: 0.35, seg: 6 }, color: c(2, 0), pos: [0, h + 0.1, 0] },
      ],
    };
  },
  (rng) => {
    const w = range(rng, 1.0, 2.0);
    const col = c(pick(rng, [0, 1, 11]), 0);
    return {
      name: "fence",
      radius: w / 2,
      parts: [
        { shape: { kind: "box", w: 0.1, h: 0.8, d: 0.1 }, color: col, pos: [-w / 2, 0.4, 0] },
        { shape: { kind: "box", w: 0.1, h: 0.8, d: 0.1 }, color: col, pos: [w / 2, 0.4, 0] },
        { shape: { kind: "box", w, h: 0.08, d: 0.06 }, color: col, pos: [0, 0.6, 0] },
        { shape: { kind: "box", w, h: 0.08, d: 0.06 }, color: col, pos: [0, 0.3, 0] },
      ],
    };
  },
  (rng) => {
    const h = range(rng, 0.3, 0.6);
    return {
      name: "flower",
      radius: 0.15,
      parts: [
        { shape: { kind: "cyl", h, top: 0.03, bottom: 0.03, tess: 5 }, color: c(4, 2), pos: [0, h / 2, 0] },
        { shape: { kind: "cyl", h: 0.05, top: 0.25, bottom: 0.25, tess: 8 }, color: c(pick(rng, [0, 10, 11, 2]), 1), pos: [0, h, 0] },
        { shape: { kind: "sphere", d: 0.1, seg: 3 }, color: c(2, 1), pos: [0, h + 0.04, 0] },
      ],
    };
  },
  (rng) => {
    const w = range(rng, 1.6, 2.6);
    const d = range(rng, 1.6, 2.4);
    const h = range(rng, 1.4, 2.0);
    return {
      name: "hut",
      radius: Math.max(w, d) / 2,
      parts: [
        { shape: { kind: "box", w, h, d }, color: c(pick(rng, [1, 2, 6, 9]), 0), pos: [0, h / 2, 0] },
        { shape: { kind: "cyl", h: w * 1.1, top: d * 1.25, bottom: d * 1.25, tess: 3 }, color: c(pick(rng, [0, 10, 7]), 2), pos: [0, h + d * 0.2, 0], rotX: Math.PI / 2, rotY: Math.PI / 2, scale: [1, 1, 0.6] },
        { shape: { kind: "box", w: 0.5, h: 0.9, d: 0.06 }, color: c(1, 3), pos: [0, 0.45, d / 2 + 0.02] },
        { shape: { kind: "box", w: 0.4, h: 0.4, d: 0.06 }, color: c(6, 0), pos: [w / 4, h * 0.6, d / 2 + 0.02] },
      ],
    };
  },
  (rng) => {
    const h = range(rng, 0.5, 0.9);
    return {
      name: "barrel",
      radius: 0.3,
      parts: [{ shape: { kind: "cyl", h, top: 0.5, bottom: 0.45, tess: 10 }, color: c(pick(rng, [1, 0, 7]), 2), pos: [0, h / 2, 0] }],
    };
  },
  (rng) => {
    const h = range(rng, 0.25, 0.5);
    return {
      name: "mushroom",
      radius: 0.25,
      parts: [
        { shape: { kind: "cyl", h, top: 0.1, bottom: 0.14, tess: 6 }, color: c(1, 0), pos: [0, h / 2, 0] },
        { shape: { kind: "sphere", d: 0.5, seg: 5, slice: 0.5 }, color: c(0, 2), pos: [0, h, 0] },
      ],
    };
  },
  (rng) => {
    const n = 2 + Math.floor(rng() * 3);
    const parts: Part[] = [];
    for (let i = 0; i < n; i++) {
      parts.push({
        shape: { kind: "box", w: 0.6, h: 0.6, d: 0.6 },
        color: c(pick(rng, [1, 2]), 1 + (i % 2)),
        pos: [(i % 2) * 0.35 - 0.15, 0.3 + i * 0.6, 0],
        rotY: range(rng, -0.3, 0.3),
      });
    }
    return { name: "crates", radius: 0.5, parts };
  },
];

export const LOD1_DETAIL = 0.4;

/** 60 object types: 10 archetypes x 6 variants. */
export function buildCatalog(seed = 7): ObjectType[] {
  const rng = mulberry32(seed);
  const types: ObjectType[] = [];
  for (let i = 0; i < 60; i++) {
    const arche = ARCHETYPES[i % ARCHETYPES.length]!;
    const { name, parts, radius } = arche(rng);
    const data = mergeParts(parts);
    const lod1 = mergeParts(parts, LOD1_DETAIL);
    types.push({
      id: i,
      name: `${name}_${Math.floor(i / ARCHETYPES.length)}`,
      data,
      lod1,
      tris: triangleCount(data),
      trisLod1: triangleCount(lod1),
      radius,
    });
  }
  return types;
}
