import { worldShape } from "@minik/core";
import type { Spatial } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { CameraRig, type Pose } from "../camera/rig";
import { MIN_PICK_SIZE, obbFromLocalAabb, pickObject, PICK_TOLERANCE, rayObb, targetFrom, type PickTarget } from "./pick";
import { PoseProjector } from "./projector";

const spatial = (half = 8, h = 16, pad = 2): Spatial => ({
  footprint: { w: 1, d: 1 },
  collision: [{ min: [-half, 0, -half], size: [2 * half, h, 2 * half] }],
  visualBounds: { min: [-half - pad, 0, -half - pad], size: [2 * half + 2 * pad, h + pad, 2 * half + 2 * pad] },
  height: h,
  placementRule: "ground",
  layer: 2,
  rotation: { step: 15, axes: "yaw" },
  scaleClass: "FIXED",
  overlapClass: "deco",
  cost: 1,
});

const target = (uid: number, x: number, z: number, yaw = 0, sp = spatial()): PickTarget => {
  const t = { pos: [x, 0, z] as [number, number, number], yaw, scale: [4, 4, 4] as [number, number, number] };
  return targetFrom(uid, worldShape(sp, t), sp, t);
};

const down = (x: number, z: number) => ({ o: { x, y: 10, z }, d: { x: 0, y: -1, z: 0 } });

describe("ışın - yaw-OBB", () => {
  it("eksen hizalı kutu: isabet uzaklığı ve ıska", () => {
    const b = obbFromLocalAabb([-16, 0, -16], [32, 32, 32], { pos: [0, 0, 0], yaw: 0, scale: [4, 4, 4] });
    expect(rayObb(down(0, 0), b)).toBeCloseTo(8);
    expect(rayObb(down(1.2, 0), b)).toBeNull();
    expect(rayObb({ o: { x: 0, y: 1, z: 0 }, d: { x: 1, y: 0, z: 0 } }, b)).toBe(0); // from inside
  });

  it("45 derece dönmüş ince kutu: AABB köşesine düşen ışın ıskalar, köşegene düşen isabet eder", () => {
    const b = obbFromLocalAabb([-32, 0, -4], [64, 16, 8], { pos: [0, 0, 0], yaw: 45, scale: [4, 4, 4] });
    // yaw 45: local +x -> (cos45, -sin45)
    expect(rayObb(down(1, -1), b)).not.toBeNull();
    expect(rayObb(down(1, 1), b)).toBeNull();
  });
});

describe("izdüşüm", () => {
  it("PoseProjector ışını CameraRig.screenRay ile aynı; izdüşüm ışını geri çevirir", () => {
    const rig = new CameraRig();
    rig.viewport = { width: 390, height: 844 };
    const pose: Pose = { tx: 2, ty: 0, tz: -3, yaw: 70, tilt: 38, dist: 21 };
    const p = new PoseProjector(pose, rig.viewport);
    for (const [px, py] of [[0, 0], [195, 422], [390, 844], [100, 700]] as const) {
      const a = rig.screenRay(px, py, pose);
      const b = p.ray(px, py);
      expect(b.d.x).toBeCloseTo(a.d.x, 9);
      expect(b.d.y).toBeCloseTo(a.d.y, 9);
      expect(b.d.z).toBeCloseTo(a.d.z, 9);
      const w = { x: b.o.x + b.d.x * 13, y: b.o.y + b.d.y * 13, z: b.o.z + b.d.z * 13 };
      const s = p.project(w.x, w.y, w.z)!;
      expect(s.x).toBeCloseTo(px, 6);
      expect(s.y).toBeCloseTo(py, 6);
    }
  });
});

describe("seçme", () => {
  const pose: Pose = { tx: 0, ty: 0, tz: 0, yaw: 45, tilt: 40, dist: 18 };
  const vp = { width: 390, height: 844 };
  const proj = new PoseProjector(pose, vp);
  const opts = { tolerancePx: PICK_TOLERANCE, minSizePx: MIN_PICK_SIZE };
  const at = (x: number, y: number, z: number) => proj.project(x, y, z)!;

  it("aynı ışında kameraya en yakın çarpışma kutusu kazanır", () => {
    // Camera yaw 45: the camera is on the (+x,+z) side. The object behind (-) and the one in front (+) are on the same line.
    const front = target(1, 16, 16, 0, spatial(8, 64));
    const back = target(2, -16, -16, 0, spatial(8, 64));
    const s = at(-1, 1, -1);
    const hit = pickObject(proj.ray(s.x, s.y), [back, front], opts, proj, s);
    expect(hit?.uid).toBe(1);
    expect(hit?.kind).toBe("collision");
  });

  it("çarpışmayı ıskalayan ama görsel kutuya düşen dokunuş görsel isabettir", () => {
    const t = target(3, 0, 0);
    const hit = pickObject(down(0.56, 0), [t], opts, proj, undefined);
    expect(hit).toEqual({ uid: 3, kind: "visual", score: expect.any(Number) });
  });

  it("ıskalanınca tolerans içindeki en yakın nesne; tolerans dışı null", () => {
    const t = target(4, 0, 0, 0, spatial(16, 32));
    const c = at(0, 1, 0);
    const r = proj.project(1.2, 0, 0)!; // just outside the box edge (1.125 m)
    const near = pickObject(proj.ray(r.x + 3, r.y), [t], opts, proj, { x: r.x + 3, y: r.y });
    expect(near?.uid).toBe(4);
    expect(near?.kind).toBe("near");
    const far = { x: c.x + 260, y: c.y };
    expect(pickObject(proj.ray(far.x, far.y), [t], opts, proj, far)).toBeNull();
  });

  it("küçük görünen nesnenin seçme alanı MIN_PICK_SIZE'a büyür", () => {
    const tiny = target(5, 0, 0, 0, spatial(1, 2, 0)); // 12.5 cm box
    const c = at(0, 0.06, 0);
    // Well outside the visible size but inside the 44 px square (18 px from the center).
    const p = { x: c.x + 18, y: c.y };
    const hit = pickObject(proj.ray(p.x, p.y), [tiny], { tolerancePx: 0, minSizePx: MIN_PICK_SIZE }, proj, p);
    expect(hit?.uid).toBe(5);
    const big = { x: c.x + 30, y: c.y };
    expect(pickObject(proj.ray(big.x, big.y), [tiny], { tolerancePx: 0, minSizePx: MIN_PICK_SIZE }, proj, big)).toBeNull();
  });

  it("atlanan (soluk) nesne seçilmez", () => {
    const t = target(6, 0, 0);
    expect(pickObject(down(0, 0), [t], { ...opts, skip: (u) => u === 6 })).toBeNull();
  });
});
