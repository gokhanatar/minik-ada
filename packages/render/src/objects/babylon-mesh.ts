import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Mesh as GeoMesh } from "@minik/geo";
import { M_PER_U, type TransformU } from "./coords";
import { flippedIndices } from "./merge";

/** Tekil geo mesh -> Babylon mesh (sol el sarımı; bkz. merge.ts). Dönüşüm düğümde tutulur. */
export function geoToBabylon(name: string, geo: GeoMesh, scene: Scene, material: Material | null): Mesh {
  const m = new Mesh(name, scene);
  setGeo(m, geo);
  m.material = material;
  m.isPickable = false;
  return m;
}

export function setGeo(m: Mesh, geo: GeoMesh): void {
  m.setVerticesData(VertexBuffer.PositionKind, geo.positions, false);
  m.setVerticesData(VertexBuffer.NormalKind, geo.normals, false);
  m.setVerticesData(VertexBuffer.UVKind, geo.uvs, false);
  m.setIndices(flippedIndices(geo), null, false);
}

/** Core dönüşümü (U, derece, çeyrek ölçek) -> düğüm. Babylon sol el `rotation.y` core yaw ile aynı yönde. */
export function applyNodeTransform(node: TransformNode, t: TransformU, extra?: { dx?: number; dy?: number; sy?: number; s?: number }): void {
  const yaw = (t.yaw * Math.PI) / 180;
  const dx = extra?.dx ?? 0;
  // Ek öteleme yerel x boyunca (yan sarsıntı), dünyaya yaw ile döner.
  node.position.set(t.pos[0] * M_PER_U + dx * Math.cos(yaw), t.pos[1] * M_PER_U + (extra?.dy ?? 0), t.pos[2] * M_PER_U - dx * Math.sin(yaw));
  node.rotation.set(0, yaw, 0);
  const s = extra?.s ?? 1;
  node.scaling.set((t.scale[0] / 4) * s, (t.scale[1] / 4) * s * (extra?.sy ?? 1), (t.scale[2] / 4) * s);
}
