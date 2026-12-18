import { Mesh, type Material, type Scene } from "@babylonjs/core";
import { LOD1_DETAIL } from "./catalog";
import { mergeParts, triangleCount, type Part } from "./geometry";
import { mulberry32, pick, range } from "./rng";

export interface BakedCreation {
  mesh: Mesh;
  lod1: Mesh;
  parts: number;
  tris: number;
  trisLod1: number;
  bakeMs: number;
}

/** Player creation mock: a 150-part tower/structure inside an 8x8x12 cell box. */
export function makeCreationParts(seed: number, count = 150): Part[] {
  const rng = mulberry32(seed);
  const parts: Part[] = [];
  let y = 0;
  for (let i = 0; i < count; i++) {
    const ring = i % 10;
    if (ring === 0) y += range(rng, 0.4, 0.9);
    const ang = (ring / 10) * Math.PI * 2 + range(rng, -0.1, 0.1);
    const rad = Math.max(0.3, 2.2 - y * 0.12) + range(rng, -0.2, 0.2);
    const col = pick(rng, [0, 2, 5, 6, 9, 10, 11]);
    const row = Math.floor(rng() * 3);
    const shape: Part["shape"] =
      rng() < 0.55
        ? { kind: "box", w: range(rng, 0.3, 0.8), h: range(rng, 0.3, 0.7), d: range(rng, 0.3, 0.8) }
        : rng() < 0.7
          ? { kind: "cyl", h: range(rng, 0.3, 0.9), top: range(rng, 0.2, 0.6), bottom: range(rng, 0.2, 0.6), tess: 10 }
          : { kind: "sphere", d: range(rng, 0.3, 0.6), seg: 4 };
    parts.push({
      shape,
      color: { col, row },
      pos: [Math.cos(ang) * rad, y, Math.sin(ang) * rad],
      rotY: ang,
    });
  }
  return parts;
}

export function bakeCreation(scene: Scene, material: Material, seed: number, x: number, z: number): BakedCreation {
  const parts = makeCreationParts(seed);
  const t0 = performance.now();
  const vd = mergeParts(parts);
  const vd1 = mergeParts(parts, LOD1_DETAIL);
  const make = (data: typeof vd, name: string) => {
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh, false);
    mesh.material = material;
    mesh.position.set(x, 0, z);
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    return mesh;
  };
  const mesh = make(vd, `creation_${seed}`);
  const lod1 = make(vd1, `creation_${seed}_l1`);
  lod1.setEnabled(false);
  const bakeMs = performance.now() - t0;
  return { mesh, lod1, parts: parts.length, tris: triangleCount(vd), trisLod1: triangleCount(vd1), bakeMs };
}
