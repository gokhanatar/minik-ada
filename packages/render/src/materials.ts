import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ATLAS_PX, buildPaletteAtlas } from "@minik/geo";

/**
 * Palette atlas as a single material (docs/35 §3.2, K13): every object looks up its color via UV only,
 * so recoloring is free and draw calls can be merged.
 */
export function createPaletteMaterial(scene: Scene): StandardMaterial {
  const tex = RawTexture.CreateRGBATexture(buildPaletteAtlas(), ATLAS_PX, ATLAS_PX, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE);
  tex.wrapU = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  tex.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  const mat = new StandardMaterial("palette", scene);
  mat.diffuseTexture = tex;
  mat.specularColor = Color3.Black();
  mat.ambientColor = new Color3(0.35, 0.33, 0.38);
  return mat;
}
