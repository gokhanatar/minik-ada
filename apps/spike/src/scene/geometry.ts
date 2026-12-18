import {
  CreateBoxVertexData,
  CreateCapsuleVertexData,
  CreateCylinderVertexData,
  CreateIcoSphereVertexData,
  CreateSphereVertexData,
  Matrix,
  Quaternion,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import { paletteUv, type PaletteColor } from "./palette";

/**
 * Minimal procedural geometry kit (spike). The real kit will be in packages/geo (docs/48);
 * the only goal here is to produce a realistic triangle/draw load.
 */
export type Shape =
  | { kind: "box"; w: number; h: number; d: number }
  | { kind: "cyl"; h: number; top: number; bottom: number; tess: number }
  | { kind: "sphere"; d: number; seg: number; slice?: number }
  | { kind: "ico"; r: number; sub: number }
  | { kind: "capsule"; h: number; r: number; tess: number };

export interface Part {
  shape: Shape;
  color: PaletteColor;
  pos: [number, number, number];
  rotY?: number;
  rotX?: number;
  scale?: [number, number, number];
}

/**
 * `detail` < 1 produces coarser geometry from the same recipe (LOD1). The advantage of
 * procedural LOD: no separate model is needed, the silhouette is always consistent (docs/48).
 */
function shapeData(s: Shape, detail: number): VertexData {
  const t = (n: number, min: number) => Math.max(min, Math.round(n * detail));
  switch (s.kind) {
    case "box":
      return CreateBoxVertexData({ width: s.w, height: s.h, depth: s.d });
    case "cyl":
      return CreateCylinderVertexData({
        height: s.h,
        diameterTop: s.top,
        diameterBottom: s.bottom,
        tessellation: t(s.tess, s.tess <= 4 ? s.tess : 4),
      });
    case "sphere":
      return CreateSphereVertexData({ diameter: s.d, segments: t(s.seg, 2), slice: s.slice ?? 1 });
    case "ico":
      return CreateIcoSphereVertexData({ radius: s.r, subdivisions: detail < 1 ? 1 : s.sub, flat: true });
    case "capsule":
      return CreateCapsuleVertexData({
        height: s.h,
        radius: s.r,
        tessellation: t(s.tess, 4),
        capSubdivisions: detail < 1 ? 1 : 3,
        subdivisions: 1,
      });
  }
}

const tmpQ = new Quaternion();
const tmpScale = new Vector3();
const tmpPos = new Vector3();

export function partMatrix(p: Part, out: Matrix): Matrix {
  Quaternion.RotationYawPitchRollToRef(p.rotY ?? 0, p.rotX ?? 0, 0, tmpQ);
  const s = p.scale ?? [1, 1, 1];
  tmpScale.set(s[0], s[1], s[2]);
  tmpPos.set(p.pos[0], p.pos[1], p.pos[2]);
  return Matrix.ComposeToRef(tmpScale, tmpQ, tmpPos, out);
}

/** Single part: shape + transform + palette UV. */
export function partData(p: Part, detail = 1): VertexData {
  const vd = shapeData(p.shape, detail);
  vd.transform(partMatrix(p, Matrix.Identity()));
  const [u, v] = paletteUv(p.color);
  const n = (vd.positions?.length ?? 0) / 3;
  const uvs = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  vd.uvs = uvs;
  return vd;
}

/** Merges a part list into a single VertexData ("baking"). */
export function mergeParts(parts: readonly Part[], detail = 1): VertexData {
  const datas = parts.map((p) => partData(p, detail));
  const first = datas[0];
  if (!first) return new VertexData();
  if (datas.length > 1) first.merge(datas.slice(1), true);
  return first;
}

/** Transformed copy of a VertexData (for chunk merging). */
export function transformedCopy(src: VertexData, m: Matrix): VertexData {
  const vd = new VertexData();
  vd.positions = src.positions ? Float32Array.from(src.positions) : null;
  vd.normals = src.normals ? Float32Array.from(src.normals) : null;
  vd.uvs = src.uvs ? Float32Array.from(src.uvs) : null;
  vd.indices = src.indices ? Uint32Array.from(src.indices) : null;
  vd.transform(m);
  return vd;
}

export function triangleCount(vd: VertexData): number {
  return (vd.indices?.length ?? 0) / 3;
}
