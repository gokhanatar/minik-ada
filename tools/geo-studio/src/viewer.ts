import {
  ArcRotateCamera,
  Color3,
  Color4,
  CreateCapsule,
  CreateGround,
  CreateLineSystem,
  CreateSphere,
  Engine,
  type LinesMesh,
  type Mesh,
  type Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import { U_PER_M, type BoxU, type Derived, type Mesh as GeoMesh } from "@minik/geo";
import { createStudioScene, hex, toBabylon, type StudioLights } from "./scene";

export interface OverlayFlags {
  collision: boolean;
  footprint: boolean;
  sockets: boolean;
  scale: boolean;
  wire: boolean;
}

const u = (v: number) => v / U_PER_M;
const c4 = (h: string) => Color4.FromColor3(hex(h), 1);

const SOCKET_COLORS: Record<string, string> = {
  flat: "#4FB86A",
  rail: "#5B95D6",
  edge: "#8678CF",
  peg: "#E8975A",
  hole: "#9A7A3A",
};

function boxLines(b: BoxU): Vector3[][] {
  const [x0, y0, z0] = b.min.map(u) as [number, number, number];
  const [x1, y1, z1] = b.max.map(u) as [number, number, number];
  const c = [
    new Vector3(x0, y0, z0), new Vector3(x1, y0, z0), new Vector3(x1, y0, z1), new Vector3(x0, y0, z1),
    new Vector3(x0, y1, z0), new Vector3(x1, y1, z0), new Vector3(x1, y1, z1), new Vector3(x0, y1, z1),
  ];
  const e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  return e.map(([a, bb]) => [c[a!]!, c[bb!]!]);
}

const AXIS: Record<string, Vector3> = {
  "+x": new Vector3(1, 0, 0),
  "-x": new Vector3(-1, 0, 0),
  "+y": new Vector3(0, 1, 0),
  "-y": new Vector3(0, -1, 0),
  "+z": new Vector3(0, 0, 1),
  "-z": new Vector3(0, 0, -1),
};

export class Viewer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  private readonly lights: StudioLights;
  private readonly material: StandardMaterial;
  private readonly overlayMat: StandardMaterial;
  private readonly footprintMat: StandardMaterial;
  private readonly refMat: StandardMaterial;
  private object: Mesh | null = null;
  private overlays: TransformNode;
  private reference: TransformNode;
  private lastRadius = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true);
    const { scene, lights, material } = createStudioScene(this.engine);
    this.scene = scene;
    this.lights = lights;
    this.material = material;
    this.overlays = new TransformNode("overlays", scene);

    const cam = new ArcRotateCamera("cam", Math.PI / 4, (55 * Math.PI) / 180, 5, new Vector3(0, 0.5, 0), scene);
    cam.fov = (25 * Math.PI) / 180;
    cam.minZ = 0.05;
    cam.maxZ = 200;
    cam.lowerRadiusLimit = 0.5;
    cam.upperRadiusLimit = 60;
    cam.wheelDeltaPercentage = 0.02;
    cam.pinchDeltaPercentage = 0.004;
    cam.panningSensibility = 600;
    cam.lowerBetaLimit = 0.05;
    cam.upperBetaLimit = Math.PI / 2 + 0.25;
    cam.attachControl(canvas, true);
    this.camera = cam;

    const ground = CreateGround("ground", { width: 40, height: 40 }, scene);
    const gm = new StandardMaterial("groundMat", scene);
    gm.diffuseColor = hex("#F3E9D8").scale(0.86);
    gm.specularColor = Color3.Black();
    ground.material = gm;
    ground.receiveShadows = true;
    ground.position.y = -0.001;
    ground.isPickable = false;

    const lines: Vector3[][] = [];
    for (let i = -6; i <= 6; i++) {
      lines.push([new Vector3(i, 0, -6), new Vector3(i, 0, 6)], [new Vector3(-6, 0, i), new Vector3(6, 0, i)]);
    }
    const grid = CreateLineSystem("grid", { lines }, scene);
    grid.color = hex("#D9C9AE");
    grid.alpha = 0.7;
    grid.isPickable = false;

    this.overlayMat = new StandardMaterial("ovl", scene);
    this.overlayMat.disableLighting = true;
    this.overlayMat.emissiveColor = hex("#E2705F");
    this.footprintMat = new StandardMaterial("fp", scene);
    this.footprintMat.disableLighting = true;
    this.footprintMat.emissiveColor = hex("#E2705F");
    this.footprintMat.alpha = 0.22;
    this.refMat = new StandardMaterial("ref", scene);
    this.refMat.diffuseColor = hex("#9A938A");
    this.refMat.specularColor = Color3.Black();
    this.refMat.alpha = 0.35;

    this.reference = this.buildReference();

    this.engine.runRenderLoop(() => scene.render());
    window.addEventListener("resize", () => this.engine.resize());
  }

  /** Character silhouette (1.2 m, 2.5 heads) and the door height line (1.6 m). */
  private buildReference(): TransformNode {
    const root = new TransformNode("reference", this.scene);
    const body = CreateCapsule("refBody", { radius: 0.2, height: 0.78, tessellation: 12, subdivisions: 1 }, this.scene);
    body.position.y = 0.39;
    const head = CreateSphere("refHead", { diameter: 0.46, segments: 10 }, this.scene);
    head.position.y = 0.97;
    for (const m of [body, head]) {
      m.material = this.refMat;
      m.parent = root;
      m.isPickable = false;
    }
    const door = CreateLineSystem("refDoor", { lines: [[new Vector3(-0.3, 1.6, 0), new Vector3(0.3, 1.6, 0)]] }, this.scene);
    door.color = hex("#8C7F77");
    door.parent = root;
    return root;
  }

  show(mesh: GeoMesh, meta: Derived, flags: OverlayFlags, refit: boolean): void {
    this.object?.dispose();
    const obj = toBabylon("object", mesh, this.scene, this.material);
    obj.receiveShadows = true;
    this.lights.shadows.getShadowMap()!.renderList = [obj];
    this.object = obj;
    this.material.wireframe = flags.wire;
    this.rebuildOverlays(meta, flags);

    const vb = meta.visualBounds;
    const w = u(vb.max[0] - vb.min[0]), h = u(vb.max[1] - vb.min[1]), d = u(vb.max[2] - vb.min[2]);
    this.reference.position.set(u(vb.min[0]) - 0.45, 0, 0);
    this.reference.setEnabled(flags.scale);
    const fitW = w + (flags.scale ? 0.9 : 0);
    const fitH = Math.max(h, flags.scale ? 1.2 : 0);
    const radius = Math.max(0.3, 0.5 * Math.hypot(fitW, fitH, d));
    if (refit || Math.abs(radius - this.lastRadius) > radius * 0.25) {
      const cx = flags.scale ? (u(vb.min[0]) - 0.65 + u(vb.max[0])) / 2 : (u(vb.min[0]) + u(vb.max[0])) / 2;
      this.camera.target = new Vector3(cx, fitH / 2, 0);
      this.camera.radius = (radius / Math.sin(this.camera.fov / 2)) * 1.12;
      this.lastRadius = radius;
    }
  }

  private rebuildOverlays(meta: Derived, flags: OverlayFlags): void {
    this.overlays.dispose();
    this.overlays = new TransformNode("overlays", this.scene);
    const parent = this.overlays;
    const add = (m: Mesh | LinesMesh) => {
      m.parent = parent;
      m.isPickable = false;
    };
    if (flags.collision && meta.collision.length) {
      const ls = CreateLineSystem("coll", { lines: meta.collision.flatMap(boxLines) }, this.scene);
      ls.color = hex("#D9483F");
      add(ls);
    }
    if (flags.footprint) {
      const f = meta.footprint;
      for (let z = 0; z < f.d; z++) {
        for (let x = 0; x < f.w; x++) {
          if (!f.mask[x + z * f.w]) continue;
          const cell = CreateGround("cell", { width: 0.94, height: 0.94 }, this.scene);
          cell.position.set(u(f.origin[0] + x * 16 + 8), 0.004, u(f.origin[1] + z * 16 + 8));
          cell.material = this.footprintMat;
          add(cell);
        }
      }
    }
    if (flags.sockets) {
      const lines: Vector3[][] = [];
      const colors: Color4[][] = [];
      for (const s of meta.sockets) {
        const p = new Vector3(u(s.pos[0]), u(s.pos[1]), u(s.pos[2]));
        const ball = CreateSphere("sock", { diameter: 0.05, segments: 6 }, this.scene);
        const mat = new StandardMaterial("sockMat", this.scene);
        mat.disableLighting = true;
        mat.emissiveColor = hex(SOCKET_COLORS[s.type] ?? "#4A3F3A");
        ball.material = mat;
        ball.position = p;
        add(ball);
        lines.push([p, p.add((AXIS[s.normal] ?? Vector3.Up()).scale(0.18))]);
        const c = c4(SOCKET_COLORS[s.type] ?? "#4A3F3A");
        colors.push([c, c]);
      }
      for (const k of meta.marks) {
        const p = new Vector3(u(k.pos[0]), u(k.pos[1]), u(k.pos[2]));
        const ball = CreateSphere("mark", { diameter: 0.07, segments: 6 }, this.scene);
        const mat = new StandardMaterial("markMat", this.scene);
        mat.disableLighting = true;
        mat.emissiveColor = hex(k.kind === "interaction" ? "#F2B632" : k.kind === "light" ? "#FFE9A8" : "#8E63D9");
        ball.material = mat;
        ball.position = p;
        add(ball);
        if (k.kind === "interaction") {
          const yaw = (Number(k.data?.["yaw"] ?? 0) * Math.PI) / 180;
          const q = p.add(new Vector3(Math.sin(yaw), 0, Math.cos(yaw)).scale(0.3));
          lines.push([p, q]);
          colors.push([c4("#F2B632"), c4("#F2B632")]);
        }
        if (k.kind === "surface") {
          const w = Number(k.data?.["w"] ?? 0) / 2, d = Number(k.data?.["d"] ?? 0) / 2;
          const y = p.y + 0.003;
          const c = [new Vector3(p.x - w, y, p.z - d), new Vector3(p.x + w, y, p.z - d), new Vector3(p.x + w, y, p.z + d), new Vector3(p.x - w, y, p.z + d)];
          for (let i = 0; i < 4; i++) {
            lines.push([c[i]!, c[(i + 1) % 4]!]);
            colors.push([c4("#8E63D9"), c4("#8E63D9")]);
          }
        }
      }
      if (lines.length) {
        const ls = CreateLineSystem("sockLines", { lines, colors }, this.scene);
        add(ls);
      }
    }
  }

  setWire(on: boolean): void {
    this.material.wireframe = on;
  }
}
