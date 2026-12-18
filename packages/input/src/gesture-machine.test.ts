import { describe, expect, it } from "vitest";
import { GestureMachine, THRESHOLDS_EASY, type GestureContext, type Intent } from "./gesture-machine";

const ctx: GestureContext = { lassoTool: false, carryMode: false, longPressPickup: true };
const types = (xs: Intent[]) => xs.map((i) => i.type);
const P = (x: number, y: number) => ({ x, y });

describe("jest durum makinesi", () => {
  it("Kural 1: seçilmemiş nesnede sürükleme her zaman kameradır", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(100, 100), 0, "object");
    expect(types(g.move(1, P(115, 100), 50))).toEqual(["cam.pan.begin", "cam.pan"]);
    expect(g.state).toBe("CAM_PAN");
    expect(types(g.up(1, 100))).toEqual(["cam.pan.end"]);
  });

  it("Kural 2: seçili nesnede 8 dp + 120 ms sürükleme; daha hızlısı kamera", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "selected");
    expect(types(g.move(1, P(9, 0), 50))).toEqual(["cam.pan.begin", "cam.pan"]);
    g.up(1, 60);
    const h = new GestureMachine(ctx);
    h.down(1, P(0, 0), 0, "selected");
    expect(h.move(1, P(4, 0), 100)).toEqual([]);
    expect(types(h.move(1, P(9, 0), 130))).toEqual(["object.drag.begin", "haptic"]);
    expect(types(h.move(1, P(30, 0), 160))).toEqual(["object.drag"]);
    expect(types(h.up(1, 200))).toEqual(["object.drop"]);
  });

  it("Kural 3: ikinci parmak nesne jestini iptal eder, kameraya geçer; geri dönülmez", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "selected");
    g.move(1, P(20, 0), 200);
    expect(g.state).toBe("OBJ_DRAG");
    expect(types(g.down(2, P(100, 0), 250, "ground"))).toEqual(["object.drag.cancel", "haptic"]);
    expect(g.state).toBe("TWO_PENDING");
    g.move(2, P(140, 0), 260);
    expect(g.state).toBe("TWO_FREE");
    expect(types(g.up(2, 300))).toEqual(["cam.two.end", "cam.pan.begin"]);
    expect(g.state).toBe("CAM_PAN");
  });

  it("Kural 4: uzun basış (350 ms) nesneyi alır; zeminde kement yalnızca araç açıkken", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "object");
    expect(g.tick(300)).toEqual([]);
    expect(types(g.tick(360))).toEqual(["object.pickup", "haptic"]);
    expect(g.state).toBe("OBJ_DRAG");
    const z = new GestureMachine(ctx);
    z.down(1, P(0, 0), 0, "ground");
    expect(z.tick(500)).toEqual([]);
    expect(types(z.up(1, 600))).toEqual(["tap"]); // it is a tap however long it is held (ages 4-6, rule 3)
    const l = new GestureMachine({ ...ctx, lassoTool: true });
    l.down(1, P(0, 0), 0, "ground");
    expect(types(l.tick(400))).toEqual(["lasso.begin", "haptic"]);
  });

  it("dokunuş anında seçer; 300 ms içinde ikinci dokunuş ayrıca odaklama", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(50, 50), 0, "object");
    const a = g.up(1, 80);
    expect(a[0]).toMatchObject({ type: "tap", double: false, target: "object" });
    g.down(1, P(52, 51), 200, "selected");
    expect(g.up(1, 260)[0]).toMatchObject({ type: "tap", double: true });
  });

  it("30 ms'den kısa temas yok sayılır (ıslak parmak)", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "ground");
    expect(g.up(1, 10)).toEqual([]);
  });

  it("çimdik zoom üretir, burma eşiği aşılmadan yaw yok; iki parmak dikey eğimdir", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(100, 300), 0, "ground");
    g.down(2, P(200, 300), 10, "ground");
    expect(types(g.move(2, P(230, 300), 30))).toEqual(["cam.two.begin"]);
    const z = g.move(2, P(260, 301), 50);
    expect(types(z)).toContain("cam.zoom");
    expect(types(z)).not.toContain("cam.yaw");

    const t = new GestureMachine(ctx);
    t.down(1, P(100, 300), 0, "ground");
    t.down(2, P(200, 300), 10, "ground");
    expect(types(t.moveMany([[1, P(100, 285)], [2, P(200, 285)]], 30))).toEqual(["cam.tilt.begin"]);
    expect(types(t.moveMany([[1, P(100, 270)], [2, P(200, 270)]], 40))).toEqual(["cam.tilt"]);
  });

  it("arayüzde inen parmak dünyaya geçmez", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "ui");
    expect(g.move(1, P(100, 0), 50)).toEqual([]);
    expect(g.up(1, 100)).toEqual([]);
  });

  it("dokun-al kipi: dokunuş bırakır; kamera jesti taşımayı bozmaz; iptal geri koyar", () => {
    const g = new GestureMachine({ ...ctx, carryMode: true });
    expect(types(g.beginCarry(P(0, 0)))).toEqual(["object.pickup"]);
    g.down(1, P(10, 10), 0, "ground");
    g.move(1, P(40, 10), 30);
    expect(types(g.up(1, 60))).toEqual(["cam.pan.end"]);
    expect(g.state).toBe("CARRY");
    g.down(1, P(80, 80), 100, "ground");
    expect(types(g.up(1, 160))).toEqual(["object.drop"]);
    expect(g.state).toBe("IDLE");
    g.beginCarry(P(0, 0));
    expect(types(g.cancelCarry())).toEqual(["object.drag.cancel"]);
  });

  it("pointercancel etkin jesti iptal eder", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "selected");
    g.move(1, P(20, 0), 200);
    expect(types(g.cancel())).toEqual(["object.drag.cancel"]);
    expect(g.state).toBe("IDLE");
  });

  it("üçüncü parmak yok sayılır; kolay eşikler daha toleranslı", () => {
    const g = new GestureMachine(ctx);
    g.down(1, P(0, 0), 0, "ground");
    g.down(2, P(50, 0), 0, "ground");
    expect(g.down(3, P(90, 0), 0, "ground")).toEqual([]);
    const e = new GestureMachine(ctx, THRESHOLDS_EASY);
    e.down(1, P(0, 0), 0, "object");
    expect(e.move(1, P(14, 0), 30)).toEqual([]);
    expect(types(e.up(1, 80))).toEqual(["tap"]);
  });
});

describe("iki parmak burma: seçili nesne döndür, aksi halde kamera (plan §5.2 kural 3)", () => {
  const tw = { ...ctx, objectTwist: true };
  const rot = (cx: number, cy: number, r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return [P(cx - r * Math.cos(a), cy - r * Math.sin(a)), P(cx + r * Math.cos(a), cy + r * Math.sin(a))] as const;
  };

  it("parmaklardan biri seçili nesnedeyse burma nesneyi döndürür; açı farkı birikir, kalkınca tek bitiş", () => {
    const g = new GestureMachine(tw);
    g.down(1, P(50, 100), 0, "selected");
    g.down(2, P(150, 100), 10, "ground");
    expect(g.state).toBe("TWO_PENDING");
    const [a1, b1] = rot(100, 100, 50, 12);
    const out = g.moveMany([[1, a1], [2, b1]], 20);
    expect(types(out)).toEqual(["object.rotate.begin", "object.rotate"]);
    expect(g.state).toBe("TWO_OBJ");
    const [a2, b2] = rot(100, 100, 50, 30);
    const more = g.moveMany([[1, a2], [2, b2]], 30);
    expect(types(more)).toEqual(["object.rotate"]);
    const sum = [...out, ...more].reduce((s, i) => s + (i.type === "object.rotate" ? i.radians : 0), 0);
    expect((sum * 180) / Math.PI).toBeCloseTo(30, 5);
    // No camera intent is ever emitted.
    expect([...out, ...more].some((i) => i.type.startsWith("cam."))).toBe(false);
    expect(types(g.up(2, 40))).toEqual(["object.rotate.end", "cam.pan.begin"]);
  });

  it("seçili nesne dışında burma kameradır (yaw)", () => {
    const g = new GestureMachine(tw);
    g.down(1, P(50, 100), 0, "ground");
    g.down(2, P(150, 100), 10, "ground");
    const [a1, b1] = rot(100, 100, 50, 12);
    expect(types(g.moveMany([[1, a1], [2, b1]], 20))).toEqual(["cam.two.begin"]);
    expect(g.state).toBe("TWO_FREE");
  });

  it("seçili nesnede önce çimdik gelirse kamera; bayrak kapalıyken burma da kamera", () => {
    const g = new GestureMachine(tw);
    g.down(1, P(50, 100), 0, "selected");
    g.down(2, P(150, 100), 10, "ground");
    expect(types(g.moveMany([[1, P(30, 100)], [2, P(170, 100)]], 20))).toEqual(["cam.two.begin"]);
    const off = new GestureMachine(ctx);
    off.down(1, P(50, 100), 0, "selected");
    off.down(2, P(150, 100), 10, "ground");
    const [a1, b1] = rot(100, 100, 50, 12);
    expect(types(off.moveMany([[1, a1], [2, b1]], 20))).toEqual(["cam.two.begin"]);
  });

  it("sürükleme sırasında ikinci parmak: sürükleme iptal (nesne eski yerine), ardından burma nesneyi döndürür", () => {
    const g = new GestureMachine(tw);
    g.down(1, P(50, 100), 0, "selected");
    g.move(1, P(60, 100), 200);
    expect(g.state).toBe("OBJ_DRAG");
    expect(types(g.down(2, P(160, 100), 250, "ground"))).toEqual(["object.drag.cancel", "haptic"]);
    const [a1, b1] = rot(110, 100, 50, 15);
    expect(types(g.moveMany([[1, a1], [2, b1]], 260))).toEqual(["object.rotate.begin", "object.rotate"]);
    expect(types(g.cancel())).toEqual(["object.rotate.cancel"]);
    expect(g.state).toBe("IDLE");
  });
});
