import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { patternMask, PATTERN_KINDS, PATTERN_MASK_PX, PRINT_ATLAS_PX, type OverlayGeo } from "./overlay";

/**
 * Overlay materials and meshes (Babylon). One shared material per pattern type (repeating mask
 * texture + vertex color); an atlas material per creation for prints. Both are alpha-tested
 * (no sorting issues) and, since they are drawn just above the surface, pulled forward with `zOffset`.
 * The editor and the island use the same class: the same look in both places.
 */

const AMBIENT = new Color3(0.35, 0.33, 0.38);

function base(name: string, scene: Scene, tex: RawTexture): StandardMaterial {
  const mat = new StandardMaterial(name, scene);
  mat.diffuseTexture = tex;
  mat.useAlphaFromDiffuseTexture = true;
  mat.transparencyMode = Material.MATERIAL_ALPHATEST;
  mat.alphaCutOff = 0.5;
  mat.specularColor = Color3.Black();
  mat.ambientColor = AMBIENT;
  mat.zOffset = -2;
  mat.backFaceCulling = true;
  return mat;
}

export class OverlayMaterials {
  private readonly patterns = new Map<number, StandardMaterial>();
  private readonly prints = new Set<StandardMaterial>();

  constructor(private readonly scene: Scene) {}

  /** Shared material for a pattern type (1..4). */
  pattern(kind: number): StandardMaterial {
    const k = (PATTERN_KINDS as readonly number[]).includes(kind) ? kind : 1;
    let m = this.patterns.get(k);
    if (!m) {
      const tex = RawTexture.CreateRGBATexture(patternMask(k), PATTERN_MASK_PX, PATTERN_MASK_PX, this.scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
      tex.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
      tex.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE;
      tex.hasAlpha = true;
      m = base(`overlay_pattern_${k}`, this.scene, tex);
      this.patterns.set(k, m);
    }
    return m;
  }

  /** Print atlas material (256x256 RGBA). The caller releases it with `disposePrint`. */
  print(name: string, rgba: Uint8Array): StandardMaterial {
    const tex = RawTexture.CreateRGBATexture(rgba, PRINT_ATLAS_PX, PRINT_ATLAS_PX, this.scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE);
    tex.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    tex.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
    tex.hasAlpha = true;
    const m = base(name, this.scene, tex);
    // The print has a slight emissive term so it stays readable at night.
    m.emissiveColor = new Color3(0.22, 0.22, 0.22);
    this.prints.add(m);
    return m;
  }

  disposePrint(m: Material | null | undefined): void {
    if (!m || !(m instanceof StandardMaterial) || !this.prints.delete(m)) return;
    m.diffuseTexture?.dispose();
    m.dispose();
  }

  dispose(): void {
    for (const m of this.patterns.values()) {
      m.diffuseTexture?.dispose();
      m.dispose();
    }
    this.patterns.clear();
    for (const m of [...this.prints]) this.disposePrint(m);
  }
}

/** Left-handed winding (same as merge.ts `flippedIndices`). */
function flip(src: Uint32Array): Uint32Array {
  const out = new Uint32Array(src.length);
  for (let t = 0; t < src.length; t += 3) {
    out[t] = src[t]!;
    out[t + 1] = src[t + 2]!;
    out[t + 2] = src[t + 1]!;
  }
  return out;
}

/** Overlay mesh (geo winding flipped to left-handed); disabled by default. */
export function overlayMesh(scene: Scene, name: string, geo: OverlayGeo, material: Material): Mesh {
  const m = new Mesh(name, scene);
  m.setVerticesData(VertexBuffer.PositionKind, geo.positions, false);
  m.setVerticesData(VertexBuffer.NormalKind, geo.normals, false);
  m.setVerticesData(VertexBuffer.UVKind, geo.uvs, false);
  m.setVerticesData(VertexBuffer.ColorKind, geo.colors, false, 4);
  m.setIndices(flip(geo.indices), null, false);
  m.material = material;
  m.isPickable = false;
  m.receiveShadows = true;
  return m;
}
