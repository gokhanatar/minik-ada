import { describe, expect, it } from "vitest";
import { CameraRig, cameraPosition, smooth } from "./rig";

const settle = (rig: CameraRig, seconds = 2) => {
  for (let t = 0; t < seconds; t += 1 / 60) rig.update(1 / 60);
};

describe("kamera düzeneği", () => {
  it("yay kare hızından bağımsız yakınsar", () => {
    const run = (fps: number) => {
      let x = 0;
      let v = 0;
      for (let i = 0; i < fps; i++) [x, v] = smooth(x, v, 10, 0.12, 1 / fps);
      return x;
    };
    expect(Math.abs(run(30) - run(120))).toBeLessThan(1e-3);
    expect(run(60)).toBeCloseTo(10, 3);
  });

  it("kaydırmada parmağın altındaki zemin noktası parmakla kalır", () => {
    const rig = new CameraRig();
    rig.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50, radius: 60 };
    const before = rig.groundPoint(200, 500)!;
    rig.beginGesture();
    rig.pan(200, 500, 260, 430);
    const after = rig.groundPoint(260, 430)!;
    expect(after.x).toBeCloseTo(before.x, 3);
    expect(after.z).toBeCloseTo(before.z, 3);
  });

  it("çimdikte orta noktanın altındaki zemin noktası sabit kalır", () => {
    const rig = new CameraRig();
    rig.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50, radius: 60 };
    const before = rig.groundPoint(120, 600)!;
    rig.zoom(1.5, 120, 600);
    const after = rig.groundPoint(120, 600)!;
    expect(rig.desired.dist).toBeCloseTo(12, 5);
    expect(after.x).toBeCloseTo(before.x, 3);
    expect(after.z).toBeCloseTo(before.z, 3);
  });

  it("sınırlar: mesafe [3, D_MAX], eğim [15, 80], hedef ada + 2 m", () => {
    const rig = new CameraRig();
    rig.zoom(1000, 195, 422);
    expect(rig.desired.dist).toBe(3);
    rig.zoom(0.0001, 195, 422);
    expect(rig.desired.dist).toBeCloseTo(rig.dMax(), 5);
    rig.desired.dist = 18;
    rig.tilt(-10000);
    expect(rig.desired.tilt).toBe(80);
    rig.tilt(10000);
    expect(rig.desired.tilt).toBe(15);
    for (let i = 0; i < 100; i++) rig.pan(195, 422, 195, 100);
    expect(Math.abs(rig.desired.tx)).toBeLessThanOrEqual(10.0001);
    expect(Math.abs(rig.desired.tz)).toBeLessThanOrEqual(10.0001);
  });

  it("D_MAX: 16x16 ada dikey telefonda ~135 m, en az 12 m", () => {
    const rig = new CameraRig();
    rig.viewport = { width: 390, height: 845 };
    rig.bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, radius: 12 };
    expect(rig.dMax()).toBeGreaterThan(120);
    expect(rig.dMax()).toBeLessThan(150);
    rig.bounds = { ...rig.bounds, radius: 0.1 };
    expect(rig.dMax()).toBe(12);
  });

  it("zemin koruması kamerayı arazinin üstünde tutar", () => {
    const rig = new CameraRig({ terrainHeight: (x) => (x > 5 ? 8 : 0) });
    rig.desired.tilt = 15;
    rig.desired.yaw = 90;
    rig.desired.dist = 30;
    settle(rig);
    const p = cameraPosition(rig.current, { x: 0, y: 0, z: 0 });
    expect(p.y).toBeGreaterThanOrEqual(8.5 - 1e-6);
  });

  it("bozuk değer varsayılana döner; genel bakış anahtarı geri döner", () => {
    const rig = new CameraRig();
    rig.current.dist = Number.NaN;
    rig.update(1 / 60);
    expect(Number.isFinite(rig.current.dist)).toBe(true);
    rig.desired.dist = 10;
    settle(rig);
    rig.toggleOverview();
    settle(rig, 1.5);
    expect(rig.current.dist).toBeCloseTo(rig.dMax(), 0);
    rig.toggleOverview();
    settle(rig, 1.5);
    expect(rig.current.dist).toBeCloseTo(10, 1);
  });

  it("odaklama asla uzaklaştırmaz ve 3 m'den yakına gitmez", () => {
    const rig = new CameraRig();
    rig.focus(2, 0, 2, 100);
    settle(rig);
    expect(rig.current.dist).toBeLessThanOrEqual(18 + 1e-6);
    rig.focus(2, 0, 2, 0.01);
    settle(rig);
    expect(rig.current.dist).toBeGreaterThanOrEqual(3 - 1e-6);
  });

  it("izdüşüm ekran ışınının tersidir", () => {
    const rig = new CameraRig();
    rig.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50, radius: 60 };
    const g = rig.groundPoint(120, 640)!;
    const p = rig.project(g.x, 0, g.z)!;
    expect(p.x).toBeCloseTo(120, 2);
    expect(p.y).toBeCloseTo(640, 2);
  });

  it("takip özneyi rahat kutuya geri getirir, elle oynatınca durur", () => {
    const rig = new CameraRig();
    rig.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50, radius: 60 };
    const g = rig.groundPoint(380, 400)!;
    for (let i = 0; i < 120; i++) rig.follow(g.x, 0, g.z, 1 / 60);
    const s = rig.project(g.x, 0, g.z)!;
    expect(s.x).toBeLessThanOrEqual(0.8 * rig.viewport.width + 2);
    rig.beginGesture();
    rig.endGesture();
    const tx = rig.desired.tx;
    rig.follow(g.x + 20, 0, g.z, 1 / 60);
    expect(rig.desired.tx).toBe(tx);
    rig.resumeFollow();
    rig.follow(g.x + 20, 0, g.z, 1 / 60);
    expect(rig.desired.tx).not.toBe(tx);
  });
});
