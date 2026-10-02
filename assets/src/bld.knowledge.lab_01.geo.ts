import { defineRecipe, type BuildCtx, type Mesh, type PNode, type Vec2, type Vec3 } from "../../packages/geo/src/index";
import {
  BLD_PARAMS,
  Y0,
  ball,
  box,
  bush,
  cyl,
  dome,
  finish,
  lv,
  pathStones,
  pt,
  rod,
  roundWindow,
  shedRoof,
  windowPane,
  yardSlab,
  LOTS,
  type C,
  type Face,
  type Part,
  type Pt,
} from "./bld._parts";

const ID = "bld.knowledge.lab_01";

/** Az dilimli yuvarlak gövde (kasnak, kule, kazan); taban pos.y'de. */
function drum(g: BuildCtx, r: number, h: number, c: C, pos: Vec3, segs = 8): Mesh {
  const m = g.lathe([[0, 0], { p: [r, 0], r: g.P1 }, { p: [r, h], r: g.P1 }, [0, h]], { segments: g.detail === 0 ? segs : Math.max(4, segs / 2) });
  return g.stand(g.paint(m, c), pos);
}

/** Tek parça baca: gövde ve geniş başlık aynı tornada (iki ayrı silindirden ucuz). Taban pos.y'de. */
function stack(g: BuildCtx, r: number, h: number, c: C, pos: Vec3): Mesh {
  const m = g.lathe(
    [[0, 0], { p: [r + 0.02, 0], r: g.P1 }, [r, h - 0.16], { p: [r + 0.07, h - 0.16], r: g.P1 }, { p: [r + 0.07, h], r: g.P1 }, [0, h]],
    { segments: g.detail === 0 ? 8 : 4 },
  );
  return g.stand(g.paint(m, c), pos);
}

/** Sabit dilimli yay düğümleri (kemerli kapı için az dilim). */
function arcN(g: BuildCtx, c: Vec2, r: number, a0: number, a1: number, segs: number): PNode[] {
  const n = g.detail === 0 ? segs : Math.max(2, Math.ceil(segs / 2));
  const out: PNode[] = [];
  for (let k = 0; k <= n; k++) {
    const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180;
    const dir: Vec2 = [Math.cos(a), Math.sin(a)];
    out.push({ p: [c[0] + dir[0] * r, c[1] + dir[1] * r], n: a1 > a0 ? dir : [-dir[0], -dir[1]] });
  }
  return out;
}

/** Kemerli levha (kapı); pos: alt orta, cephe düzleminde. */
function archPlate(g: BuildCtx, w: number, h: number, c: C, pos: Vec3, face: Face = 0, depth = 0.1): Mesh {
  const r = w / 2;
  const outline: PNode[] = [{ p: [-r, 0], r: 0.05 }, { p: [r, 0], r: 0.05 }, ...arcN(g, [0, h - r], r, 0, 180, 6)];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1 }), c), pos, [0, face, 0]);
}

/** Konik deney şişesi: altta parlayan sıvı, üstte cam boyun. Taban pos.y'de. */
function erlen(g: BuildCtx, r: number, h: number, glass: C, liquid: C, pos: Vec3): Mesh {
  const m = g.lathe(
    [
      { p: [0, 0], c: liquid },
      { p: [r, 0], r: g.P1 },
      { p: [r * 0.66, h * 0.4], c: glass },
      { p: [r * 0.32, h * 0.72], r: g.P1 },
      { p: [r * 0.32, h], r: g.P1 },
      [0, h],
    ],
    { segments: g.detail === 0 ? 8 : 5 },
  );
  return g.stand(m, pos);
}

/** Balon şişe: yuvarlak gövde sıvıyla dolu, uzun cam boyun. Taban pos.y'de. */
function roundFlask(g: BuildCtx, r: number, glass: C, liquid: C, pos: Vec3, segs = 8): Mesh {
  const m = g.lathe(
    [
      { p: [0, 0], c: liquid },
      { p: [r * 0.55, 0], r: g.P1 },
      { p: [r, r * 0.8], smooth: true },
      { p: [r * 0.72, r * 1.5], smooth: true, c: glass },
      { p: [r * 0.3, r * 1.78], r: g.P1 },
      { p: [r * 0.3, r * 2.5], r: g.P1 },
      [0, r * 2.5],
    ],
    { segments: g.detail === 0 ? segs : Math.max(5, segs / 2) },
  );
  return g.stand(m, pos);
}

/** Dişli çark: dişler düz düğümlerle (yuvarlatmasız, ucuz), göbek ayrı. Merkez pos, cepheye dik. */
function gear(g: BuildCtx, R: number, teeth: number, c: C, hub: C, pos: Vec3, face: Face = 0, spin = 0): Mesh {
  // uzak görünümde dişsiz disk yeter
  if (!g.lod(0)) return g.at(drum(g, R - 0.06, 0.12, c, [0, -0.06, 0], 6), pos, [90, face, 0]);
  const out: PNode[] = [];
  const t = 0.13;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const da = Math.PI / teeth;
    for (const [rr, aa] of [[R - t, a - da * 0.55], [R, a - da * 0.3], [R, a + da * 0.3], [R - t, a + da * 0.55]] as const) {
      const dir: Vec2 = [Math.cos(aa), Math.sin(aa)];
      out.push({ p: [dir[0] * rr, dir[1] * rr], n: dir });
    }
  }
  const disc = g.paint(g.extrude(out, 0.12, { bevel: g.P1 }), c);
  const cap = g.at(drum(g, R * 0.32, 0.2, hub, [0, -0.1, 0], 6), [0, 0, 0], [90, 0, 0]);
  return g.at(g.merge(g.rotate(disc, [0, 0, spin]), cap), pos, [0, face, 0]);
}

/** İmbik: ocak üstünde göbekli kazan, başlık ve eğik oluk; ucunda toplama şişesi. pos: ocak tabanı. */
function alembic(g: BuildCtx, stove: C, copper: C, glass: C, liquid: C, glow: C, pos: Vec3, dir = -1): Mesh {
  const [x, y, z] = pos;
  const pot = g.lathe(
    [
      [0, 0],
      { p: [0.18, 0], r: g.P1 },
      { p: [0.27, 0.16], smooth: true },
      { p: [0.2, 0.34], smooth: true },
      { p: [0.08, 0.4], r: g.P1 },
      { p: [0.08, 0.5], r: g.P1 },
      [0, 0.5],
    ],
    { segments: g.detail === 0 ? 10 : 5 },
  );
  return g.merge(
    box(g, [0.62, 0.5, 0.56], stove, pos, g.P2),
    box(g, [0.3, 0.16, 0.06], glow, [x, y + 0.1, z + 0.27], g.P1),
    g.stand(g.paint(pot, copper), [x, y + 0.48, z]),
    ball(g, 0.11, copper, [x, y + 1.04, z], [1, 0.8, 1]),
    rod(g, [x + dir * 0.08, y + 1.04, z], [x + dir * 0.55, y + 0.86, z + 0.05], 0.035, copper),
    erlen(g, 0.14, 0.32, glass, liquid, [x + dir * 0.6, y + 0.5, z + 0.05]),
  );
}

// Laboratuvar (docs/11 §3.7): L1 açık hava deney tezgâhı, imbik ocağı, küçük baca -> L2 cam kubbeli
// küçük laboratuvar -> L3 borulu, çift bacalı yapı -> L4 A simya evi (kazan, renkli şişeler, dev balon)
// / B mekanik atölye (dişliler, anten kolu) -> L5 iki katlı, gözlem kuleli enstitü, ışıklı pencereler.
export default defineRecipe({
  id: ID,
  kitVer: 1,
  sizeClass: "building",
  interactive: true,
  tags: ["building", "knowledge", "lab"],
  params: BLD_PARAMS,
  build(g, p) {
    const { L, S } = lv(p);
    const wall = g.color("mint", 1);
    const wall2 = g.color("mint", 2);
    const trim = g.color("mint", 3);
    const stoneLt = g.color("pebble", 1);
    const stone = g.color("pebble", 2);
    const stoneDk = g.color("pebble", 3);
    const iron = g.color("pebble", 4);
    const glass = g.color("lagoon", 1);
    const glass2 = g.color("lagoon", 2);
    const lagDk = g.color("lagoon", 3);
    const wood = g.color("clay", 3);
    const woodLt = g.color("clay", 2);
    const copper = g.color("clay", 2);
    const woodDk = g.color("clay", 4);
    const green = g.emit("green");
    const pink = g.emit("pink");
    const pane = L >= 5 ? g.emit("warm") : lagDk;
    const fine = g.lod(1);
    const DX = -0.5;
    const parts: Part[] = [];
    const pts: Pt[] = [];
    let path: Part = null;
    // deney tezgâhı (tezgâh 0.65 m): dolap gövde, tabla, üstünde şişeler
    const workbench = (x: number, z: number, len: number) => {
      parts.push(
        box(g, [len - 0.1, 0.55, 0.46], wood, [x, Y0, z], g.P2),
        box(g, [len, 0.1, 0.56], woodLt, [x, Y0 + 0.55, z], g.P1),
        erlen(g, 0.13, 0.3, glass, green, [x - len / 2 + 0.22, Y0 + 0.65, z - 0.05]),
        roundFlask(g, 0.12, glass, pink, [x - len / 2 + 0.5, Y0 + 0.65, z + 0.02]),
        fine && cyl(g, 0.05, 0.05, 0.22, green, [x + len / 2 - 0.2, Y0 + 0.65, z - 0.1], undefined, g.P1 / 2 + 0.02),
      );
    };

    if (L === 1) {
      // açık hava: arkada raf panosu, önünde tezgâh; sağda ocak üstünde imbik ve küçük baca
      const bx = -0.35, bz = -0.75;
      workbench(bx, bz, 1.5);
      parts.push(
        box(g, [1.6, 1.1, 0.12], wood, [bx, Y0 + 0.65, bz - 0.36], g.P1),
        box(g, [1.6, 0.08, 0.26], woodLt, [bx, Y0 + 1.35, bz - 0.26], g.P1),
        erlen(g, 0.12, 0.28, glass, pink, [bx - 0.5, Y0 + 1.43, bz - 0.26]),
        roundFlask(g, 0.11, glass, green, [bx - 0.15, Y0 + 1.43, bz - 0.26]),
        fine && cyl(g, 0.06, 0.06, 0.24, glass2, [bx + 0.3, Y0 + 1.43, bz - 0.26], undefined, g.P1 / 2 + 0.02),
        alembic(g, stone, copper, glass, green, pink, [1.25, Y0, -0.75], -1),
        stack(g, 0.14, 2.1, stoneDk, [1.42, Y0 + 0.4, -0.95]),
        box(g, [0.5, 0.36, 0.5], wood, [-1.5, Y0, 0.3], g.P1),
        fine && ball(g, 0.1, glass2, [-1.58, Y0 + 0.44, 0.25], [1, 1.4, 1]),
        fine && ball(g, 0.08, pink, [-1.42, Y0 + 0.42, 0.36], [1, 1.4, 1]),
        fine && bush(g, 0.28, trim, [1.6, Y0, 1.1]),
      );
      path = pathStones(g, stoneLt, DX, 1.25, 0.25, 3);
      pts.push(pt("work_1", "work", [bx, Y0, -0.1], 180), pt("look_1", "look", [1.15, Y0, 0.0], 180));
    } else {
      // L2+: nane rengi gövde (L2 küçük, L3+ geniş; L5 iki kat), cam kubbe
      const cx = -0.4, cz = -0.6, d = 1.6;
      const w = L >= 3 ? 2.6 : 2.2;
      const h = L >= 5 ? 3.9 : L >= 3 ? 2.4 : 2.0;
      const fz = cz + d / 2;
      const right = cx + w / 2;
      const top = Y0 + h;
      const domeR = L >= 3 ? 0.7 : 0.78;
      const dx = L >= 3 ? cx - 0.15 : cx;
      parts.push(
        box(g, [w, h, d], wall, [cx, Y0, cz], g.P3),
        box(g, [w + 0.1, 0.22, d + 0.1], stone, [cx, Y0, cz], g.P1),
        box(g, [w + 0.16, 0.18, d + 0.12], trim, [cx, top - 0.06, cz], g.P1),
        archPlate(g, 1.0, 1.74, trim, [DX, Y0 + 0.1, fz], 0, 0.14),
        archPlate(g, 0.8, 1.62, woodDk, [DX, Y0 + 0.12, fz + 0.05]),
        roundWindow(g, 0.24, pane, [0.35, Y0 + 1.15, fz], 0),
        windowPane(g, 0.5, 0.6, pane, [right, Y0 + 0.9, cz], 90),
        drum(g, domeR - 0.05, 0.24, trim, [dx, top + 0.1, cz], 10),
        dome(g, domeR, glass2, [dx, top + 0.32, cz]),
        ball(g, 0.1, pink, [dx, top + 0.36 + domeR, cz]),
      );
      if (L >= 3) {
        // iki baca, cephede boru tesisatı
        const chimH = L >= 5 ? 1.6 : 1.5;
        parts.push(
          // L5-B'de sol baca yerini gözlem kulesine bırakır
          ...(L >= 5 && S === 2 ? [0.65] : [-1.45, 0.65]).map((x) => stack(g, 0.16, chimH + 0.1, stoneDk, [x, top, -1.1])),
          rod(g, [0.82, Y0 + 0.35, fz + 0.12], [0.82, top - 0.1, fz + 0.12], 0.06, copper),
          rod(g, [-1.0, top - 0.32, fz + 0.12], [0.82, top - 0.32, fz + 0.12], 0.06, copper),
        );
      }
      if (L >= 5) {
        // ikinci kat: kat kuşağı, ışıklı pencere sırası, çatı terasında teleskop
        parts.push(
          box(g, [w + 0.08, 0.12, d + 0.08], trim, [cx, Y0 + 2.2, cz], g.P1),
          ...[-1.2, 0.35].map((x) => windowPane(g, 0.46, 0.62, pane, [x, Y0 + 2.75, fz])),
          windowPane(g, 0.5, 0.6, pane, [right, Y0 + 2.75, cz], 90),
          box(g, [0.36, 0.3, 0.36], iron, [0.45, top + 0.12, -0.05], g.P1),
          rod(g, [0.45, top + 0.48, -0.05], [0.7, top + 1.05, -0.35], 0.08, copper),
        );
        pts.push(pt("work_3", "work", [0.05, top + 0.12, 0.1], 90));
      }
      // sol önde deney tezgâhı
      workbench(-1.35, 0.9, 1.0);
      pts.push(pt("work_1", "work", [-1.35, Y0, 1.42], 180));
      path = pathStones(g, stoneLt, DX, 1.25, fz + 0.35, 2);
      if (L <= 3) {
        // sağda imbik ocağı (L4'te yerine kanat gelir)
        parts.push(alembic(g, stone, copper, glass, green, pink, [1.45, Y0, -0.7], -1), fine && bush(g, 0.28, trim, [1.6, Y0, 1.1]));
        pts.push(pt("look_1", "look", [1.35, Y0, 0.0], 180));
      }
      if (L >= 3) {
        // cam fırını: ağzı parlayan taş ocak
        parts.push(box(g, [0.56, 0.62, 0.5], stone, [0.35, Y0, 0.85], g.P2), box(g, [0.3, 0.2, 0.06], pink, [0.35, Y0 + 0.2, 1.1], g.P1), cyl(g, 0.09, 0.1, 0.4, stoneDk, [0.45, Y0 + 0.62, 0.75], undefined, g.P1));
        pts.push(pt("work_2", "work", [0.35, Y0, 1.42], 180));
      }
      if (L >= 4) pts.push(pt("resident_1", "resident", [-0.05, Y0, 0.5], 0));
      if (S >= 1) {
        // sağ kanat (her iki uzmanlık): taş taban, nane duvar
        const ax = 1.45, aw = 0.96, az = -0.6, ad = 1.7, ah = S === 2 ? 3.3 : 2.1;
        const afz = az + ad / 2;
        parts.push(
          box(g, [aw, ah, ad], S === 1 ? wall2 : wall, [ax, Y0, az], g.P3),
          box(g, [aw + 0.06, 0.2, ad + 0.06], stone, [ax, Y0, az], g.P1),
          rod(g, [0.95, Y0 + 1.9, afz - 0.3], [0.95, Y0 + 1.9, az - 0.6], 0.06, copper),
        );
        if (S === 1) {
          // simya evi: eğik çatı, cephede renkli şişe rafı, önde kazan, çatıda dev balon şişe
          parts.push(
            shedRoof(g, aw + 0.04, ad + 0.06, 0.3, trim, [ax, Y0 + ah - 0.04, az], 0.14),
            box(g, [0.8, 0.08, 0.22], woodLt, [ax, Y0 + 1.25, afz + 0.08], g.P1),
            erlen(g, 0.11, 0.26, glass, pink, [ax - 0.2, Y0 + 1.33, afz + 0.08]),
            roundFlask(g, 0.1, glass, green, [ax + 0.18, Y0 + 1.33, afz + 0.08]),
            windowPane(g, 0.5, 0.5, pane, [ax, Y0 + 0.5, afz]),
            // kazan: taş halka, göbekli kara kazan, yüzeyi parlayan iksir
            cyl(g, 0.5, 0.52, 0.16, stoneDk, [ax - 0.05, Y0, 0.85], undefined, g.P1),
            g.stand(
              g.lathe(
                [
                  { p: [0, 0], c: iron },
                  { p: [0.3, 0], r: g.P1 },
                  { p: [0.44, 0.24], smooth: true },
                  { p: [0.38, 0.5], r: g.P1 },
                  { p: [0.33, 0.5], c: green },
                  [0, 0.46],
                ],
                { segments: g.detail === 0 ? 12 : 6 },
              ),
              [ax - 0.05, Y0 + 0.14, 0.85],
            ),
            fine && ball(g, 0.08, green, [ax + 0.05, Y0 + 0.74, 0.8]),
            roundFlask(g, 0.36, glass, pink, [ax, Y0 + ah + 0.2, az + 0.25], 10),
            stack(g, 0.14, 1.5, stoneDk, [ax + 0.25, Y0 + ah, az - 0.5]),
          );
          pts.push(pt("look_1", "look", [1.4, Y0, 1.45], 180));
        } else {
          // mekanik atölye: düz çatı, cephede iki dişli, çatıda kollu anten, önde dişli pres
          parts.push(
            box(g, [aw + 0.06, 0.18, ad + 0.06], trim, [ax, Y0 + ah - 0.06, az], g.P1),
            gear(g, 0.42, 6, copper, iron, [ax - 0.12, Y0 + 1.45, afz + 0.08], 0, 8),
            gear(g, 0.28, 5, trim, iron, [ax + 0.24, Y0 + 0.84, afz + 0.08], 0, 22),
            // anten: direk, iki kol, uçlarda toplar
            rod(g, [ax, Y0 + ah + 0.1, az - 0.2], [ax, Y0 + ah + 2.0, az - 0.2], 0.05, iron),
            rod(g, [ax - 0.4, Y0 + ah + 1.4, az - 0.2], [ax + 0.4, Y0 + ah + 1.4, az - 0.2], 0.04, iron),
            rod(g, [ax - 0.28, Y0 + ah + 1.85, az - 0.2], [ax + 0.28, Y0 + ah + 1.85, az - 0.2], 0.04, iron),
            ball(g, 0.08, pink, [ax - 0.42, Y0 + ah + 1.4, az - 0.2]),
            ball(g, 0.08, green, [ax + 0.42, Y0 + ah + 1.4, az - 0.2]),
            ball(g, 0.1, copper, [ax, Y0 + ah + 2.1, az - 0.2]),
            // dişli pres: gövde, kol, büyük el çarkı
            box(g, [0.6, 0.7, 0.5], stoneDk, [ax - 0.05, Y0, 0.85], g.P2),
            gear(g, 0.26, 5, copper, iron, [ax - 0.05, Y0 + 0.95, 0.85], 0, 0),
            rod(g, [ax + 0.25, Y0 + 0.7, 0.85], [ax + 0.45, Y0 + 1.1, 0.85], 0.04, iron),
          );
          pts.push(pt("look_1", "look", [1.4, Y0, 1.45], 180));
        }
      }
      if (L >= 5) {
        // gözlem kulesi: kanadın arkasından yükselir; cam kubbe, kubbeden çıkan dürbün
        // A: kanadın arkasında; B: anten kanadı dolu olduğundan sol arkada
        const tx = S === 2 ? -1.52 : 1.45, tz = -1.02, tr = 0.42, th = 5.2;
        parts.push(
          drum(g, tr, th, stone, [tx, Y0, tz], 12),
          windowPane(g, 0.3, 0.42, pane, [tx, Y0 + 4.2, tz + tr - 0.04]),
          dome(g, tr + 0.02, glass2, [tx, Y0 + th + 0.06, tz]),
          rod(g, [tx, Y0 + th + 0.3, tz], [tx - 0.3, Y0 + th + 0.75, tz + 0.25], 0.07, copper),
        );
      }
    }
    return finish(g, ID, p, g.merge(yardSlab(g, LOTS[ID], stoneLt), path), parts, pts);
  },
});
