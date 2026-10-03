import { describe, expect, it } from "vitest";
import { classifyPress, defOfKey, isVisitorKey, pickTarget, seaDirection, viewRectFrom } from "./logic";

describe("actors mantığı", () => {
  it("görüş dikdörtgeni köşelerden; ufuk görünüyorsa odak çevresi", () => {
    expect(viewRectFrom([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 0, z: 8 }, { x: 10, z: 8 }], { x: 5, z: 4 }, 12)).toEqual({ x0: -2, z0: -2, x1: 12, z1: 10 });
    expect(viewRectFrom([null, { x: 1, z: 1 }], { x: 0, z: 0 }, 10)).toEqual({ x0: -10, z0: -10, x1: 10, z1: 10 });
  });

  it("basış: kısa dokunuş, basılı tutma, sürükleme", () => {
    expect(classifyPress(120, 3)).toBe("tap");
    expect(classifyPress(800, 4)).toBe("hold");
    expect(classifyPress(200, 60)).toBe("none");
  });

  it("dokunuş hedefi: yarıçap içinde, balon öncelikli", () => {
    const t = [
      { kind: "npc" as const, key: "a", x: 100, y: 100, r: 30 },
      { kind: "bubble" as const, key: "a", x: 110, y: 90, r: 40 },
    ];
    expect(pickTarget(t, 102, 98)?.kind).toBe("bubble");
    expect(pickTarget(t, 400, 400)).toBeNull();
  });

  it("ziyaretçi anahtarı ve deniz yönü", () => {
    expect(isVisitorKey("npc.visitor.traveler_01#12")).toBe(true);
    expect(defOfKey("npc.visitor.traveler_01#12")).toBe("npc.visitor.traveler_01");
    const d = seaDirection({ x: 0, z: -8 }, { x: 0, z: 0 });
    expect(d.z).toBeCloseTo(-1);
  });
});
