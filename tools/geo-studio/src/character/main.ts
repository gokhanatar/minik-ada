import { ArcRotateCamera, CreateGround, Engine, Mesh, StandardMaterial, Color3, Vector3, VertexData } from "@babylonjs/core";
import { AB_PER_M, buildSkin, DEFAULT_SKIN, ixUv, MeshAcc } from "@minik/character";
import { createStudioScene, hex } from "../scene";

const canvas = document.getElementById("viewport") as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
const { scene, lights, material } = createStudioScene(engine);
const ground = CreateGround("ground", { width: 6, height: 6 }, scene);
const gm = new StandardMaterial("gm", scene);
gm.diffuseColor = hex("#FBF5EA");
gm.specularColor = Color3.Black();
ground.material = gm;
ground.receiveShadows = true;
const cam = new ArcRotateCamera("cam", Math.PI / 2, 1.35, 3.2, new Vector3(0, 0.6, 0), scene);
cam.fov = 0.5;
cam.minZ = 0.05;
cam.attachControl(canvas, true);
cam.wheelPrecision = 120;

function show(acc: MeshAcc): Mesh {
  const m = new Mesh("char", scene);
  const vd = new VertexData();
  const n = acc.count;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = acc.pos[i]! / AB_PER_M;
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const [a, b] = ixUv(acc.col[i]!);
    uv[i * 2] = a;
    uv[i * 2 + 1] = b;
  }
  vd.positions = pos;
  vd.normals = new Float32Array(acc.nrm);
  vd.uvs = uv;
  vd.indices = new Uint32Array(acc.idx);
  vd.applyToMesh(m);
  m.material = material;
  lights.shadows.getShadowMap()!.renderList = [m];
  return m;
}

const acc = new MeshAcc();
buildSkin({ skin: DEFAULT_SKIN, detail: 0 }, acc);
acc.smoothNormals();
show(acc);
document.getElementById("stats")!.textContent = `${acc.tris} üçgen, ${acc.count} köşe`;
Object.assign(window, { cam, scene });
engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());
