import {
  type AbstractEngine,
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  HemisphericLight,
  Material,
  Mesh,
  RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import { ATLAS_PX, buildEmissiveAtlas, buildPaletteAtlas, type Mesh as GeoMesh } from "@minik/geo";

export const hex = (h: string): Color3 => Color3.FromHexString(h);

/** docs/35 §3.3-3.4 daylight: sun azimuth 315, elevation 50; hemispheric ambient 0.55. */
export interface StudioLights {
  readonly sun: DirectionalLight;
  readonly hemi: HemisphericLight;
  readonly shadows: ShadowGenerator;
}

export function createStudioScene(engine: AbstractEngine): { scene: Scene; lights: StudioLights; material: StandardMaterial } {
  const scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = Color4.FromColor3(hex("#EAF4FB"), 1);
  scene.ambientColor = new Color3(1, 1, 1);

  const hemi = new HemisphericLight("hemi", new Vector3(0, 1, 0), scene);
  hemi.diffuse = hex("#9CCBF5").scale(0.35).add(new Color3(0.65, 0.65, 0.65));
  hemi.groundColor = hex("#DCE8D2").scale(0.6);
  hemi.specular = Color3.Black();
  hemi.intensity = 0.55;

  const az = (315 * Math.PI) / 180;
  const el = (50 * Math.PI) / 180;
  // +Z north, +X east; light from the sun toward the object
  const dir = new Vector3(-Math.cos(el) * Math.sin(az), -Math.sin(el), -Math.cos(el) * Math.cos(az));
  const sun = new DirectionalLight("sun", dir, scene);
  sun.position = dir.scale(-12);
  sun.diffuse = hex("#FFF6E6");
  sun.specular = Color3.Black();
  sun.intensity = 0.95;

  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_HIGH;
  shadows.bias = 0.0008;
  shadows.normalBias = 0.01;
  shadows.darkness = 0.45;
  sun.autoUpdateExtends = true;
  sun.shadowMinZ = 0.1;
  sun.shadowMaxZ = 40;

  const atlas = RawTexture.CreateRGBATexture(buildPaletteAtlas(), ATLAS_PX, ATLAS_PX, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE);
  atlas.wrapU = RawTexture.CLAMP_ADDRESSMODE;
  atlas.wrapV = RawTexture.CLAMP_ADDRESSMODE;
  const emissive = RawTexture.CreateRGBATexture(buildEmissiveAtlas(), ATLAS_PX, ATLAS_PX, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE);
  const material = new StandardMaterial("palette", scene);
  material.diffuseTexture = atlas;
  material.emissiveTexture = emissive;
  material.specularColor = Color3.Black();
  material.ambientColor = new Color3(0, 0, 0);
  material.backFaceCulling = true;
  // kit winding: counterclockwise seen from outside (right-handed system)
  material.sideOrientation = Material.CounterClockWiseSideOrientation;

  return { scene, lights: { sun, hemi, shadows }, material };
}

/** Transfers kit buffers into a Babylon mesh (without copying). */
export function toBabylon(name: string, g: GeoMesh, scene: Scene, material: StandardMaterial): Mesh {
  const m = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = g.positions;
  vd.normals = g.normals;
  vd.uvs = g.uvs;
  vd.indices = g.indices;
  vd.applyToMesh(m, false);
  m.material = material;
  return m;
}
