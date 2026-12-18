import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { FresnelParameters } from "@babylonjs/core/Materials/fresnelParameters.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Mesh as GeoMesh } from "@minik/geo";
import { selectionPulse } from "../ghost/ghost-style";
import { applyNodeTransform, setGeo } from "../objects/babylon-mesh";
import type { TransformU } from "../objects/coords";
import type { ShadowCasters } from "../objects/shadow-casters";

/**
 * Selection highlight: the selected object is hidden in the merged chunk mesh and drawn as a single
 * "live object" mesh (docs/37 §3.3), with a gently pulsing rim light (fresnel). When the selection
 * clears, the light fades out in 0.2 s, then the mesh is removed and the object reappears in the chunk
 * (`onReleased`); since the geometry is identical, there is no gap during the transition.
 */

const RIM = Color3.FromHexString("#FFF6E0");
const FADE_S = 0.2;

export class SelectionView {
  private readonly mesh: Mesh;
  private readonly mat: StandardMaterial;
  private geo: GeoMesh | null = null;
  private uid: number | null = null;
  private fading = 0;
  private clock = 0;
  reducedMotion = false;
  /** The live mesh was removed: the caller must show the object in the chunk again. */
  onReleased: (uid: number) => void = () => {};

  constructor(
    scene: Scene,
    palette: BaseTexture | null,
    private readonly casters: ShadowCasters | null = null,
  ) {
    this.mat = new StandardMaterial("selection", scene);
    this.mat.diffuseTexture = palette;
    this.mat.specularColor = Color3.Black();
    this.mat.ambientColor = new Color3(0.35, 0.33, 0.38);
    this.mat.emissiveFresnelParameters = new FresnelParameters({ leftColor: RIM.clone(), rightColor: Color3.Black(), bias: 0.15, power: 2.2 });
    this.mesh = new Mesh("selection", scene);
    this.mesh.material = this.mat;
    this.mesh.isPickable = false;
    this.mesh.receiveShadows = true;
    this.mesh.setEnabled(false);
  }

  get selected(): number | null {
    return this.fading > 0 ? null : this.uid;
  }

  show(uid: number, geo: GeoMesh, t: TransformU): void {
    if (this.uid !== null && this.uid !== uid) this.release();
    if (geo !== this.geo) {
      setGeo(this.mesh, geo);
      this.geo = geo;
    }
    this.uid = uid;
    this.fading = 0;
    applyNodeTransform(this.mesh, t);
    this.mesh.setEnabled(true);
    this.casters?.add(this.mesh);
    this.casters?.invalidate();
  }

  /** Update the transform if the selected object was moved some other way (undo). */
  setTransform(t: TransformU): void {
    applyNodeTransform(this.mesh, t);
    this.casters?.invalidate();
  }

  /** Clear the selection: the rim light fades out, then the live mesh is removed. */
  hide(immediate = false): void {
    if (this.uid === null) return;
    if (immediate || this.reducedMotion) {
      this.release();
      return;
    }
    if (this.fading === 0) this.fading = FADE_S;
  }

  private release(): void {
    const uid = this.uid;
    this.uid = null;
    this.fading = 0;
    this.mesh.setEnabled(false);
    this.casters?.remove(this.mesh);
    if (uid !== null) this.onReleased(uid);
  }

  update(dt: number): void {
    if (this.uid === null) return;
    this.clock += dt;
    let k = selectionPulse(this.clock, this.reducedMotion);
    if (this.fading > 0) {
      this.fading -= dt;
      if (this.fading <= 0) {
        this.release();
        return;
      }
      k *= this.fading / FADE_S;
    }
    const fp = this.mat.emissiveFresnelParameters!;
    fp.leftColor.copyFromFloats(RIM.r * k, RIM.g * k, RIM.b * k);
  }

  dispose(): void {
    this.mesh.dispose();
    this.mat.dispose();
  }
}
