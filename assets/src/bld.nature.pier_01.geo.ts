import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  arched,
  bench,
  box,
  crate,
  finish,
  gableRoof,
  hipRoof,
  lv,
  pathStones,
  pt,
  rod,
  roundWindow,
  windowPane,
  type C,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.nature.pier_01";

/** Güverte üstü (m); su yüzeyi y = 0. */
const DY = 0.32;

/** Torna dilimi: LOD0'da n, uzakta %40'ı (açık dilimli tornalar ayrıntıyla kendiliğinden azalmaz). */
const seg = (g: BuildCtx, n: number) => (g.detail === 0 ? n : Math.max(4, Math.round(n * 0.4)));

/** Torna parçası: profil y ekseninde döner, taban pos.y'de. */
function turn(g: BuildCtx, nodes: readonly PNode[], n: number, c: C | null, pos: Vec3, rot?: Vec3): Mesh {
  const m = g.lathe(nodes, { segments: seg(g, n) });
  return g.stand(c ? g.paint(m, c) : m, pos, rot);
}

/** Kazık: sudan (y = 0) yükselen yuvarlak direk. */
function piling(g: BuildCtx, r: number, h: number, c: C, x: number, z: number): Mesh {
  return turn(g, [[0, 0], [r, 0], { p: [r, h - 0.03], smooth: true }, [0, h]], 6, c, [x, 0, z]);
}

/** Güverte parçası: tahta tabla, altında kiriş ve kazıklar (x0..x1, z0 > z1). */
function deck(g: BuildCtx, x0: number, x1: number, z0: number, z1: number, plank: C, beam: C): Mesh {
  const w = x1 - x0, d = z0 - z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const parts: Mesh[] = [box(g, [w, 0.1, d], plank, [cx, DY - 0.1, cz], g.P1)];
  const n = Math.max(2, Math.ceil(d / 1.0) + 1);
  for (let i = 0; i < n; i++) {
    const z = z0 - 0.12 - ((d - 0.24) * i) / (n - 1);
    parts.push(piling(g, 0.075, DY - 0.08, beam, x0 + 0.1, z), piling(g, 0.075, DY - 0.08, beam, x1 - 0.1, z));
  }
  // kenar tahtası: tablaya kalınlık ve çizgi verir
  if (g.lod(0)) parts.push(box(g, [0.08, 0.12, d], beam, [x1 - 0.04, DY - 0.14, cz], g.P1 / 2 + 0.02));
  return g.merge(...parts);
}

/** Baba (halat bağlama): göbekli demir döküm; taban pos.y'de. */
function bollard(g: BuildCtx, c: C, pos: Vec3): Mesh {
  return turn(g, [[0, 0], [0.12, 0], { p: [0.09, 0.12], smooth: true }, [0.1, 0.2], { p: [0.14, 0.24], smooth: true }, [0.12, 0.3], [0, 0.31]], 8, c, pos);
}

/** Şamandıra / ağ yüzdürücüsü: iki renkli yumurta; taban pos.y'de. */
function buoy(g: BuildCtx, r: number, a: C, b: C, pos: Vec3): Mesh {
  return turn(g, [{ p: [0, 0], c: a }, { p: [r * 0.9, r * 0.4], smooth: true }, { p: [r, r * 0.9], smooth: true, c: b }, { p: [r * 0.7, r * 1.55], smooth: true, c: a }, [0, r * 1.75]], 8, null, pos);
}

/** Küçük balık (akvaryum süsü): gövde + kuyruk. */
function fish(g: BuildCtx, s: number, c: C, pos: Vec3, yaw: number): Mesh {
  const body = g.scale(g.lathe([[0, -0.1], { p: [0.06, -0.04], smooth: true }, { p: [0.05, 0.05], smooth: true }, [0, 0.1]], { segments: seg(g, 6) }), [0.6, 1, 1]);
  const tail = g.at(g.lathe([[0, 0], [0.05, 0.06], [0, 0.07]], { segments: 4 }), [0, 0.08, 0]);
  return g.at(g.scale(g.paint(g.merge(body, tail), c), s), pos, [90, yaw, 0]);
}

/** Direk feneri: kalın direk, ışıklı fener kutusu, sivri başlık; ışık işareti. pos: taban. */
function lanternPost(g: BuildCtx, h: number, post: C, cap: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  return g.markLight(
    g.merge(
      box(g, [0.3, 0.12, 0.3], cap, pos, g.P1),
      box(g, [0.18, h, 0.18], post, pos, g.P1),
      box(g, [0.36, 0.42, 0.36], glow, [x, y + h, z], g.P1),
      hipRoof(g, 0.46, 0.46, 0.3, cap, [x, y + h + 0.4, z]),
      g.lod(0) && rod(g, [x + 0.02, y + h - 0.35, z], [x + 0.32, y + h - 0.35, z], 0.03, post),
    ),
    id,
    [x, y + h + 0.21, z],
  );
}

/** Kayık: basık yumurta gövde, iç oturak, kürek. pos: taban ortası, z boyunca uzanır. */
function boat(g: BuildCtx, hull: C, rim: C, seat: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const top = 0.1;
  let m = g.scale(g.sphere(0.24), [1.2, 0.95, 3.0]);
  m = g.warp(m, ([px, py, pz]) => [px, Math.min(py, top), pz]);
  return g.merge(
    g.stand(g.paint(m, hull), pos),
    box(g, [0.46, 0.08, 1.5], rim, [x, y + 0.3, z], g.P1),
    box(g, [0.5, 0.07, 0.18], seat, [x, y + 0.3, z - 0.1], g.P1 / 2 + 0.02),
    g.lod(0) && rod(g, [x - 0.12, y + 0.42, z + 0.45], [x + 0.18, y + 0.38, z - 0.55], 0.03, seat),
  );
}

// İskele (docs/11 §3.7): L1 kısa tahta iskele, bir baba -> L2 ucunda küçük kulübe -> L3 uzun iskele,
// direk feneri -> L4 A kayıklı, ağ kurutmalı barınak / B dalış platformu, merdiven -> L5 akvaryum
// havuzlu büyük iskele. Arsa 2x5: ön sıra (z 1.5..2.5) kara, arkası su.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "nature", "pier", "fishing"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const sand = g.color("clay", 1);
    const plank = g.color("clay", 2);
    const beam = g.color("clay", 3);
    const dark = g.color("clay", 4);
    const stoneLt = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const iron = g.color("pebble", 3);
    const red = g.color("coral", 2);
    const redDk = g.color("coral", 3);
    const pink = g.color("coral", 1);
    const wall = g.color("sky", 1);
    const glass = g.color("sky", 2);
    const sea = g.color("sky", 3);
    const fine = g.lod(1);
    const DX = -0.5;
    const XC = -0.3;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    const boatSpec = S === 1;
    const dive = S === 2;
    const big = L >= 5;

    // --- kara ucu: taş ayak, basamak; L1-L2'de kasa ve kova
    parts.push(
      box(g, [1.3, DY, 0.42], stone, [XC, 0, 1.68], g.P1),
      box(g, [0.7, DY - 0.1, 0.24], stoneLt, [DX, 0, 2.0], g.P1),
      crate(g, 0.36, plank, beam, [0.55, Y0, 2.05], 12),
      turn(g, [{ p: [0, 0], c: iron }, [0.13, 0], [0.16, 0.26], { p: [0.14, 0.26], c: sea }, [0, 0.22]], 10, null, [0.55, Y0 + 0.36, 2.05]),
      // uzak su köşelerinde eski bağlama kazıkları (sınır kutusu arsa merkezinde kalsın)
      piling(g, 0.1, 0.62, beam, -0.88, -2.38),
      piling(g, 0.1, 0.48, beam, 0.88, -2.38),
      g.lod(0) && turn(g, [[0, 0], [0.12, 0], [0.12, 0.06], [0, 0.06]], 8, sand, [-0.88, 0.42, -2.38]),
    );

    // --- güverte: L1 kısa, L2 kulübeye kadar, L3+ uzun ve uçta platform
    const end = L === 1 ? 0.1 : L === 2 ? -1.45 : -2.35;
    parts.push(deck(g, XC - 0.55, XC + 0.55, 1.62, end, plank, beam));
    if (L >= 3) parts.push(deck(g, XC + 0.55, 0.85, -1.6, -2.35, plank, beam));
    if (L === 1) {
      parts.push(bollard(g, iron, [XC + 0.38, DY, 0.25]), g.lod(0) && rod(g, [XC + 0.38, DY + 0.2, 0.25], [XC + 0.5, DY + 0.05, 0.05], 0.03, sand));
      pts.push(pt("work_1", "work", [XC, DY, 0.3], 180));
    } else {
      parts.push(bollard(g, iron, [XC + 0.4, DY, 0.6]));
      pts.push(pt("work_1", "work", [XC + 0.3, DY, 0.15], 90));
    }

    // --- L2+: uçta kulübe (alın karaya bakar), yanında bank
    const hutW = big ? 1.3 : 1.0, hutD = 1.0, hutH = big ? 2.6 : 1.6;
    const hx = big ? -0.35 : XC - 0.05, hz = -0.95;
    if (L >= 2) {
      const fz = hz + hutD / 2;
      parts.push(
        box(g, [hutW, hutH, hutD], wall, [hx, DY, hz], g.P2),
        box(g, [hutW + 0.06, 0.1, hutD + 0.06], stoneLt, [hx, DY + 1.0, hz], g.P1),
        gableRoof(g, hutD + 0.3, hutW + 0.3, 0.7, red, [hx, DY + hutH - 0.06, hz], "z"),
        arched(g, 0.62, 1.3, beam, [hx - 0.12, DY, fz]),
        roundWindow(g, 0.16, glass, [hx + hutW / 2, DY + 1.25, hz], 90, stoneLt),
        bench(g, 0.62, plank, beam, [XC + 0.28, DY, -0.18], 270),
      );
      pts.push(pt("sit_1", "sit", [XC + 0.3, DY + 0.35, -0.18], 270));
      if (big) parts.push(windowPane(g, 0.5, 0.6, glass, [hx + 0.3, DY + 1.6, fz]), windowPane(g, 0.42, 0.5, glass, [hx + hutW / 2, DY + 1.85, hz + 0.2], 90));
    }

    // --- L3+: uç platformda direk feneri, sudaki şamandıralar
    if (L >= 3) {
      parts.push(lanternPost(g, big ? 3.4 : 3.0, beam, redDk, g.emit("warm"), [0.62, DY, -2.1], "lamp_end"), buoy(g, 0.13, red, stoneLt, [0.62, 0, 1.0]), fine && buoy(g, 0.11, red, stoneLt, [-0.85, 0, -1.7]));
      pts.push(pt("look_1", "look", [XC + 0.2, DY, -2.05], 180));
    }

    // --- L4-A: kayık ve ağ kurutma iskelesi (karada)
    if (boatSpec) {
      parts.push(
        boat(g, red, stoneLt, plank, [0.6, 0, -0.35]),
        rod(g, [0.36, DY, -0.35], [0.5, DY - 0.05, -0.35], 0.03, sand),
        // ağ kurutma: iki direk, üst kiriş, sarkan ağ ve yüzdürücüler
        box(g, [0.1, 1.75, 0.1], beam, [-0.88, Y0, 2.25], g.P1),
        box(g, [0.1, 1.75, 0.1], beam, [0.88, Y0, 2.25], g.P1),
        box(g, [1.86, 0.1, 0.12], beam, [0, Y0 + 1.72, 2.25], g.P1),
        box(g, [1.6, 0.85, 0.08], stoneLt, [0, Y0 + 0.86, 2.25], g.P1),
        ...[-0.55, 0, 0.55].map((x) => buoy(g, 0.08, red, pink, [x, Y0 + 1.58, 2.31])),
      );
      pts.push(pt("work_2", "work", [0.6, Y0, 1.75], 0));
    }

    // --- L4-B: dalış kulesi (uçta), suya inen merdiven
    if (dive) {
      const tx = XC - 0.12, tz = -2.0, H = big ? 3.4 : 2.8;
      parts.push(
        box(g, [0.5, H, 0.5], plank, [tx, DY, tz], g.P2),
        box(g, [0.92, 0.12, 0.92], beam, [tx, DY + H, tz], g.P1),
        box(g, [0.92, 0.5, 0.08], red, [tx, DY + H + 0.1, tz - 0.42], g.P1),
        box(g, [0.08, 0.5, 0.84], stoneLt, [tx - 0.42, DY + H + 0.1, tz], g.P1),
        box(g, [0.3, 0.07, 0.8], stoneLt, [tx, DY + H - 0.02, tz + 0.75], g.P1),
        // tırmanma merdiveni (kulenin sağı), suya inen merdiven (güverte kenarı)
        rod(g, [tx + 0.32, DY, tz - 0.12], [tx + 0.32, DY + H, tz - 0.12], 0.03, iron),
        rod(g, [tx + 0.32, DY, tz + 0.12], [tx + 0.32, DY + H, tz + 0.12], 0.03, iron),
        ...[0.5, 1.1, 1.7, 2.3].filter((v) => v < H).map((v) => box(g, [0.06, 0.06, 0.3], iron, [tx + 0.32, DY + v, tz], g.P1 / 2 + 0.02)),
        rod(g, [XC + 0.6, DY + 0.5, -1.2], [XC + 0.6, 0.06, -1.2], 0.03, iron),
        rod(g, [XC + 0.6, DY + 0.5, -0.9], [XC + 0.6, 0.06, -0.9], 0.03, iron),
      );
      pts.push(pt("work_2", "work", [tx, DY + H + 0.12, tz + 0.1], 0));
    }

    // --- L5: akvaryum havuzu (cam duvarlı, içinde balıklar), bayrak
    if (big) {
      const ax = XC, az = 0.55, aw = 1.05, ad = 0.9, ah = 0.75;
      parts.push(
        box(g, [aw + 0.14, 0.12, ad + 0.14], stone, [ax, DY, az], g.P1),
        box(g, [aw, ah, ad], glass, [ax, DY + 0.12, az], g.P1),
        box(g, [aw + 0.1, 0.1, ad + 0.1], stoneLt, [ax, DY + 0.12 + ah, az], g.P1),
        box(g, [aw - 0.12, 0.06, ad - 0.12], sea, [ax, DY + 0.14 + ah, az], g.P1 / 2 + 0.02),
        fish(g, 1.2, red, [ax - 0.2, DY + 0.5, az + ad / 2 + 0.03], 90),
        fish(g, 1.0, pink, [ax + 0.25, DY + 0.35, az + ad / 2 + 0.03], 270),
        g.lod(0) && fish(g, 0.9, redDk, [ax + aw / 2 + 0.03, DY + 0.55, az - 0.1], 0),
        rod(g, [hx - hutW / 2 + 0.15, DY + hutH + 0.3, hz], [hx - hutW / 2 + 0.15, DY + hutH + 1.4, hz], 0.035, beam),
        box(g, [0.5, 0.32, 0.06], red, [hx - hutW / 2 + 0.42, DY + hutH + 1.0, hz], g.P1 / 2 + 0.02),
      );
      pts.push(pt("look_2", "look", [ax + 0.1, DY, az + ad / 2 + 0.55], 180), pt("resident_1", "resident", [XC - 0.2, DY, -0.25], 180));
    }

    // kara döşemesi yalnızca kara hücrelerinde; basamak taşları kapıdan iskeleye
    const yard = g.merge(g.stand(g.paint(g.roundedBox([1.96, Y0, 0.98], g.P1), sand), [0, 0, 2.0 - 0.01]), pathStones(g, stoneLt, DX, 2.35, 2.35, 1));
    if ((globalThis as any).__DBG) (globalThis as any).__DBG(parts);
    return finish(g, ID, p, yard, parts, pts);
  },
});
