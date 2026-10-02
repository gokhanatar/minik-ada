import type { BuildCtx, Mesh, PaletteColor, PNode, Vec2, Vec3 } from "../../packages/geo/src/index";

/**
 * Bina reçetelerinin ortak parçaları (docs/10, docs/11, docs/35). Reçete değildir (`*.geo.ts`
 * değil); 16 bina reçetesi buradan çatı, pencere, kapı, avlu ve işaret yardımcılarını alır.
 *
 * Arsa çerçevesi: x doğu-batı, z ön-arka; ön (kapı kenarı) +z (docs/47 §2: z = güney; varsayılan
 * kamera ve küçük resim kamerası +x+z çeyreğinden bakar). Arsa merkezi orijindedir; avlu döşemesi
 * tüm arsayı kapladığı için pivot her seviyede arsa merkezinde kalır.
 */

export type C = PaletteColor;
export type Part = Mesh | null | undefined | false;

/** Avlu döşemesinin üstü (m); bina parçaları buraya oturur. */
export const Y0 = 0.1;

export interface LotInfo {
  /** Hücre (x). */
  readonly w: number;
  /** Hücre (z). */
  readonly d: number;
  /** Kapı hücresi: ön kenarda batıdan hücre sırası (docs/10 §4 `door.offset`). */
  readonly door: number;
  /** Kıyı binası (kara + su hücreleri). */
  readonly shore?: boolean;
}

/** docs/10 §3.10 arsa ölçüleri; kapı ön (+z) kenarda. */
export const LOTS = {
  "bld.home.house_01": { w: 4, d: 4, door: 1 },
  "bld.home.workshop_01": { w: 4, d: 3, door: 1 },
  "bld.home.storage_01": { w: 3, d: 3, door: 1 },
  "bld.home.master_hut_01": { w: 3, d: 3, door: 1 },
  "bld.nature.garden_01": { w: 4, d: 4, door: 1 },
  "bld.nature.grove_quarry_01": { w: 5, d: 4, door: 2 },
  "bld.nature.pet_corner_01": { w: 4, d: 4, door: 1 },
  "bld.nature.pier_01": { w: 2, d: 5, door: 0, shore: true },
  "bld.knowledge.library_01": { w: 4, d: 4, door: 1 },
  "bld.knowledge.lab_01": { w: 4, d: 3, door: 1 },
  "bld.knowledge.observatory_01": { w: 3, d: 3, door: 1 },
  "bld.art.music_studio_01": { w: 3, d: 3, door: 1 },
  "bld.motion.sports_field_01": { w: 6, d: 4, door: 2 },
  "bld.community.cafe_01": { w: 4, d: 3, door: 1 },
  "bld.community.market_01": { w: 4, d: 4, door: 1 },
  "bld.community.plaza_01": { w: 6, d: 6, door: 2 },
} as const satisfies Readonly<Record<string, LotInfo>>;

export type BuildingId = keyof typeof LOTS;

/** Kapı hücresinin merkezi (m, arsa çerçevesi). */
export function doorX(l: LotInfo): number {
  return -l.w / 2 + l.door + 0.5;
}

/** Bütün bina reçetelerinin parametreleri (docs/48 §3.3: `stage`, `spec`). */
export const BLD_PARAMS = {
  /** Seviye 1..5. */
  stage: { min: 1, max: 5, step: 1, default: 1 },
  /** 0 = seçilmemiş, 1 / 2 = L4 çifti (docs/11 §3.7). L1..L3'te yok sayılır; L4+ 0 iken A gösterilir. */
  spec: { min: 0, max: 2, step: 1, default: 0 },
  /** Avlu döşemesi; 0 yalnızca içerik üreteci içindir (çarpışma döşemesiz türetilir). */
  yard: { min: 0, max: 1, step: 1, default: 1 },
};

export interface Lv {
  /** Seviye 1..5. */
  readonly L: number;
  /** Etkin uzmanlık: L4 ve L5'te 1/2 (seçilmemişse 1 = A), altında 0. */
  readonly S: number;
}

export function lv(p: { readonly stage: number; readonly spec: number }): Lv {
  // L4'e uzmanlık seçmeden çıkılmaz (docs/11 §3.6); seçilmemiş tanım A silüetini gösterir
  return { L: p.stage, S: p.stage >= 4 ? p.spec || 1 : 0 };
}

/** Etkileşim noktası türleri (docs/10 §3.5); içerik üreteci şema türlerine eşler. */
export type Role = "work" | "sit" | "look" | "gather" | "queue" | "resident" | "pet";

export interface Pt {
  readonly id: string;
  readonly role: Role;
  readonly pos: Vec3;
  readonly yaw: number;
}

export const pt = (id: string, role: Role, pos: Vec3, yaw = 0): Pt => ({ id, role, pos, yaw });

/**
 * Arsayı kaplayan avlu döşemesi (docs/10 §3.4 "binanın kendi avlu döşemesi"). Arsadan 2 cm
 * içeride; diğer parçalar bu sınırı aşmamalı ki pivot (sınır kutusu merkezi) arsa merkezi kalsın.
 */
export function yardSlab(g: BuildCtx, l: LotInfo, c: C): Mesh {
  return g.stand(g.paint(g.roundedBox([l.w - 0.04, Y0, l.d - 0.04], g.P1), c), [0, 0, 0]);
}

/**
 * Parçaları birleştirir, avluyu (p.yard) ekler, kapı ve etkileşim noktası işaretlerini koyar.
 * Kapı işareti ön kenarda kapı hücresinin ortasında, dışa (+z, yaw 0) bakar; L1..L5 aynıdır.
 */
export function finish(g: BuildCtx, id: BuildingId, p: { readonly yard: number }, yard: Part, parts: readonly Part[], pts: readonly Pt[]): Mesh {
  const l: LotInfo = LOTS[id];
  let m = g.merge(p.yard ? yard : null, ...parts);
  m = g.markInteraction(m, "door", "door", [doorX(l), 0, l.d / 2], 0);
  for (const q of pts) m = g.markInteraction(m, q.id, q.role, q.pos, q.yaw);
  return m;
}

// --- temel boyalı ilkel şekiller -------------------------------------------------------------

/** Boyalı pahlı kutu; tabanı pos.y'ye, x/z merkezi pos'a oturur. */
export function box(g: BuildCtx, size: Vec3, c: C, pos: Vec3, r?: number, rot?: Vec3): Mesh {
  const m = g.paint(g.roundedBox(size, r ?? g.familyBevel(Math.min(size[0], size[1], size[2]))), c);
  return rot ? g.stand(m, pos, rot) : g.stand(m, pos);
}

/** Boyalı silindir / kesik koni; tabanı pos.y'de. */
export function cyl(g: BuildCtx, rTop: number, rBot: number, h: number, c: C, pos: Vec3, rot?: Vec3, bevel?: number): Mesh {
  const m = g.paint(g.cylinder(rTop, rBot, h, bevel), c);
  return rot ? g.stand(m, pos, rot) : g.stand(m, pos);
}

/** Merkezi pos'ta boyalı küre. */
export function ball(g: BuildCtx, r: number, c: C, pos: Vec3, squash: Vec3 = [1, 1, 1]): Mesh {
  return g.at(g.paint(g.scale(g.sphere(r), squash), c), pos);
}

/** İki uç arasında boyalı kapsül çubuk (direk, kol, halat). */
export function rod(g: BuildCtx, a: Vec3, b: Vec3, r: number, c: C): Mesh {
  const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  const pitch = (Math.acos(Math.max(-1, Math.min(1, d[1] / len))) * 180) / Math.PI;
  const yaw = (Math.atan2(d[0], d[2]) * 180) / Math.PI;
  const m = g.paint(g.capsule(r, len + 2 * r), c);
  return g.at(m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [pitch, yaw, 0]);
}

// --- çatılar ---------------------------------------------------------------------------------

/**
 * Beşik çatı: dolu üçgen prizma (oyuncak blok çatı), saçak kalınlığı `eave`. `len` mahya boyu,
 * `span` saçaklar arası. axis "x": mahya x boyunca (saçak öne bakar); "z": üçgen alın öne bakar.
 */
export function gableRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, axis: "x" | "z" = "x", eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [[-h, 0], [h, 0], [h, eave], [0, rise], [-h, eave]];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.12 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Tek eğimli (sundurma) çatı: arka (-z) yüksek, ön alçak. `len` x boyu, `span` z boyu. */
export function shedRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [[-h, 0], [h, 0], [h, eave], [-h, eave + rise]];
  const m = g.rotate(g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.1 }), c), [0, -90, 0]);
  return g.stand(m, pos);
}

/** Ambar (mansart) çatı: iki kırıklı beşik. */
export function gambrelRoof(g: BuildCtx, len: number, span: number, rise: number, c: C, pos: Vec3, axis: "x" | "z" = "z", eave = 0.12): Mesh {
  const h = span / 2;
  const outline: Vec2[] = [
    [-h, 0],
    [h, 0],
    [h, eave],
    [h * 0.66, rise * 0.62],
    [0, rise],
    [-h * 0.66, rise * 0.62],
    [-h, eave],
  ];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2, round: 0.12 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Beşik tonoz (yarım silindir) çatı; axis "x": tonoz ekseni x boyunca. */
export function barrelRoof(g: BuildCtx, len: number, span: number, c: C, pos: Vec3, axis: "x" | "z" = "x", eave = 0.1): Mesh {
  const h = span / 2;
  const outline: PNode[] = [{ p: [-h, 0], r: 0.06 }, { p: [h, 0], r: 0.06 }, ...g.arc([0, eave], h, 0, 180)];
  let m = g.paint(g.extrude(outline, len, { bevel: g.P2 }), c);
  if (axis === "x") m = g.rotate(m, [0, 90, 0]);
  return g.stand(m, pos);
}

/** Yumuşak piramit (4 dilimli torna) çatı, w x d tabanlı; tepede top. */
export function hipRoof(g: BuildCtx, w: number, d: number, h: number, c: C, pos: Vec3, finial?: C): Mesh {
  const s = Math.max(w, d);
  const R = (s / 2) * Math.SQRT2;
  const m = g.lathe(
    [
      [0, 0],
      { p: [R, 0], r: g.P1 },
      { p: [R, 0.1], r: g.P1 },
      [0, h],
    ],
    { segments: 4, startDeg: 45 },
  );
  const roof = g.stand(g.scale(g.paint(m, c), [w / s, 1, d / s]), pos);
  return g.merge(roof, finial && ball(g, 0.09, finial, [pos[0], pos[1] + h - 0.02, pos[2]]));
}

/** Koni çatı (kule, çadır); tepede top. */
export function coneRoof(g: BuildCtx, r: number, h: number, c: C, pos: Vec3, finial?: C, segments?: number): Mesh {
  const nodes: PNode[] = [[0, 0], { p: [r, 0], r: g.P1 }, { p: [r, 0.08], r: g.P1 }, [0, h]];
  const m = g.paint(segments ? g.lathe(nodes, { segments }) : g.lathe(nodes), c);
  return g.merge(g.stand(m, pos), finial && ball(g, Math.min(0.1, r * 0.2), finial, [pos[0], pos[1] + h - 0.02, pos[2]]));
}

/** Kubbe (yarım küre, `squash` ile basık); taban pos.y'de. */
export function dome(g: BuildCtx, r: number, c: C, pos: Vec3, squash = 1): Mesh {
  const m = g.paint(g.lathe([[0, 0], ...g.arc([0, 0], r, 0, 90)]), c);
  return g.stand(squash === 1 ? m : g.scale(m, [1, squash, 1]), pos);
}

// --- cephe -----------------------------------------------------------------------------------

/** Yön: ön cephe +z (yaw 0), sağ +x (90), arka -z (180), sol -x (270). */
export type Face = 0 | 90 | 180 | 270;

/** Cephe yüzeyine oturan pencere camı (+ isteğe bağlı denizlik). pos: cephe düzleminde alt orta. */
export function windowPane(g: BuildCtx, w: number, h: number, pane: C, pos: Vec3, face: Face = 0, sill?: C): Mesh {
  const glass = g.stand(g.paint(g.roundedBox([w, h, 0.1], g.P1), pane), pos, [0, face, 0]);
  if (!sill || !g.lod(0)) return glass;
  const off = 0.06;
  const dx = Math.sin((face * Math.PI) / 180) * off;
  const dz = Math.cos((face * Math.PI) / 180) * off;
  const s = g.stand(g.paint(g.roundedBox([w + 0.12, 0.07, 0.12], g.P1), sill), [pos[0] + dx, pos[1] - 0.06, pos[2] + dz], [0, face, 0]);
  return g.merge(glass, s);
}

/** Kemerli pencere / kapı levhası (dikdörtgen + yarım daire tepe). pos: alt orta, cephe düzleminde. */
export function arched(g: BuildCtx, w: number, h: number, c: C, pos: Vec3, face: Face = 0, depth = 0.1): Mesh {
  const r = w / 2;
  const outline: PNode[] = [{ p: [-r, 0], r: 0.05 }, { p: [r, 0], r: 0.05 }, ...g.arc([0, h - r], r, 0, 180)];
  return g.stand(g.paint(g.extrude(outline, depth, { bevel: g.P1 }), c), pos, [0, face, 0]);
}

/** Yuvarlak pencere (göz); merkez pos, cepheye dik. */
export function roundWindow(g: BuildCtx, r: number, pane: C, pos: Vec3, face: Face = 0, frame?: C): Mesh {
  const glass = g.at(g.paint(g.cylinder(r, r, 0.1, g.P1), pane), pos, [90, face, 0]);
  if (!frame || !g.lod(0)) return glass;
  return g.merge(glass, g.at(g.paint(g.torus(r + 0.02, 0.04), frame), pos, [90, face, 0]));
}

/** Tuğla / taş baca. */
export function chimney(g: BuildCtx, w: number, h: number, c: C, cap: C, pos: Vec3): Mesh {
  return g.merge(box(g, [w, h, w], c, pos, g.P1), box(g, [w + 0.1, 0.1, w + 0.1], cap, [pos[0], pos[1] + h - 0.04, pos[2]], g.P1));
}

// --- avlu ve süs -----------------------------------------------------------------------------

/** Yumrulu çalı (organik asimetri serbest); taban pos.y'de. */
export function bush(g: BuildCtx, r: number, c: C, pos: Vec3, stretch: Vec3 = [1, 0.8, 1]): Mesh {
  // 0.25 m altı küre 10 dilim (16 yerine): çalı başına ~80 üçgen; büyüğü ölçekle elde edilir
  const r0 = Math.min(r, 0.24);
  const k = r / r0;
  const s: Vec3 = [stretch[0] * k, stretch[1] * k, stretch[2] * k];
  const m = g.paint(g.flattenBase(g.asym(g.lumpy(g.scale(g.sphere(r0), s), r * 0.12, 3 / k)), -r * stretch[1] * 0.55), c);
  return g.stand(m, pos);
}

/** Yuvarlak ağaç: gövde + yumrulu taç. Taban pos.y'de. */
export function tree(g: BuildCtx, h: number, crown: number, leaf: C, bark: C, pos: Vec3): Mesh {
  const trunkH = h - crown * 1.4;
  const trunk = cyl(g, 0.07, 0.11, trunkH + 0.1, bark, pos, undefined, g.P1);
  const top = g.at(g.paint(g.asym(g.lumpy(g.scale(g.sphere(crown), [1, 0.9, 1]), crown * 0.09, 2.4)), leaf), [pos[0], pos[1] + h - crown * 0.9, pos[2]]);
  return g.merge(trunk, top);
}

/** Çam: iki koni kat + tepe. Taban pos.y'de. */
export function pine(g: BuildCtx, h: number, r: number, leaf: C, leaf2: C, bark: C, pos: Vec3): Mesh {
  const trunk = cyl(g, 0.06, 0.08, h * 0.25, bark, pos, undefined, g.P1);
  const tier = (rr: number, hh: number, y: number, c: C, yaw: number) =>
    g.at(g.paint(g.lathe([[0, 0], { p: [rr, 0], r: g.P2 }, { p: [0.04, hh], r: g.P1 }, [0, hh]], { segments: g.detail === 0 ? 10 : 5 }), c), [pos[0], pos[1] + y, pos[2]], [0, yaw, 0]);
  return g.merge(trunk, tier(r, h * 0.5, h * 0.2, leaf, 0), tier(r * 0.72, h * 0.45, h * 0.52, leaf2, 20));
}

/** Direkli fener; ışık işareti ekler. Taban pos.y'de. */
export function lampPost(g: BuildCtx, h: number, post: C, glow: C, pos: Vec3, id: string): Mesh {
  const [x, y, z] = pos;
  const stem = g.stand(g.paint(g.capsule(0.05, h + 0.05), post), pos);
  const head = box(g, [0.18, 0.2, 0.18], glow, [x, y + h - 0.02, z], g.P1);
  const cap = coneRoof(g, 0.16, 0.16, post, [x, y + h + 0.16, z], undefined, 4);
  return g.markLight(g.merge(stem, head, cap), id, [x, y + h + 0.08, z]);
}

/** Pahlı tahta bank (oturak + iki ayak); yaw ile döner, taban pos.y'de. */
export function bench(g: BuildCtx, len: number, seat: C, leg: C, pos: Vec3, yaw = 0): Mesh {
  const parts = g.merge(
    g.stand(g.paint(g.roundedBox([len, 0.08, 0.38], g.P1), seat), [0, 0.27, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.28, 0.3], g.P1), leg), [-len / 2 + 0.14, 0, 0]),
    g.stand(g.paint(g.roundedBox([0.1, 0.28, 0.3], g.P1), leg), [len / 2 - 0.14, 0, 0]),
  );
  return g.at(parts, pos, [0, yaw, 0]);
}

/** Yuvarlak masa (tabla + ayak); taban pos.y'de. */
export function roundTable(g: BuildCtx, r: number, top: C, leg: C, pos: Vec3): Mesh {
  return g.merge(cyl(g, r, r, 0.07, top, [pos[0], pos[1] + 0.48, pos[2]], undefined, g.P1), cyl(g, 0.05, 0.12, 0.5, leg, pos, undefined, g.P1));
}

/** Tabure; taban pos.y'de. */
export function stool(g: BuildCtx, c: C, pos: Vec3): Mesh {
  return cyl(g, 0.15, 0.13, 0.34, c, pos, undefined, g.P1);
}

/** Sandık. */
export function crate(g: BuildCtx, s: number, c: C, band: C | null, pos: Vec3, yaw = 0): Mesh {
  const body = g.stand(g.paint(g.roundedBox([s, s, s], g.P1), c), pos, [0, yaw, 0]);
  if (!band || !g.lod(0)) return body;
  return g.merge(body, g.stand(g.paint(g.roundedBox([s + 0.03, s * 0.2, s + 0.03], g.P1), band), [pos[0], pos[1] + s * 0.4, pos[2]], [0, yaw, 0]));
}

/** Göbekli fıçı. */
export function barrel(g: BuildCtx, r: number, h: number, c: C, hoop: C, pos: Vec3): Mesh {
  const m = g.lathe([
    { p: [0, 0], c },
    { p: [r * 0.86, 0], r: g.P1 },
    { p: [r * 0.93, h * 0.12], smooth: true, c: hoop },
    { p: [r, h * 0.24], smooth: true, c },
    { p: [r, h * 0.76], smooth: true, c: hoop },
    { p: [r * 0.93, h * 0.88], smooth: true, c },
    { p: [r * 0.86, h], r: g.P1 },
    [0, h],
  ]);
  return g.stand(m, pos);
}

/** Dilimli iki renkli şemsiye (direk + kubbe + tepe topu). Taban pos.y'de. */
export function umbrella(g: BuildCtx, R: number, h: number, a: C, b: C, pole: C, pos: Vec3): Mesh {
  const [x, y, z] = pos;
  const stem = cyl(g, 0.035, 0.035, h, pole, pos, undefined, g.P1);
  const nodes: PNode[] = [[0, 0.3], { p: [R * 0.55, 0.17], smooth: true }, { p: [R, 0], r: g.P1 }, { p: [R, 0.04], r: g.P1 }, { p: [R * 0.55, 0.24], smooth: true }, [0, 0.36]];
  const canopy = g.lod(1) ? g.lathe(nodes, { sectors: { count: 8, colors: [a, b] } }) : g.paint(g.lathe(nodes), a);
  return g.merge(stem, g.at(canopy, [x, y + h - 0.3, z]), ball(g, 0.05, pole, [x, y + h + 0.07, z]));
}

/**
 * Çizgili tente: `n` şerit, arka kenar pos.y'de duvara dayanır, öne `drop` kadar eğilir.
 * Genişlik x boyunca, derinlik +z'ye doğru. pos: arka kenarın ortası.
 */
export function stripedAwning(g: BuildCtx, w: number, depth: number, drop: number, a: C, b: C, n: number, pos: Vec3): Mesh {
  const tilt = (Math.atan2(drop, depth) * 180) / Math.PI;
  const len = Math.hypot(depth, drop);
  const sw = w / n;
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const strip = g.paint(g.roundedBox([sw + 0.01, 0.06, len], g.P1), i % 2 ? b : a);
    parts.push(g.at(strip, [pos[0] - w / 2 + sw * (i + 0.5), pos[1] - drop / 2, pos[2] + depth / 2], [tilt, 0, 0]));
  }
  // ön saçak: yuvarlak uçlu kısa perde
  const valance = g.lod(1) && g.at(g.paint(g.roundedBox([w + 0.02, 0.14, 0.06], g.P1), a), [pos[0], pos[1] - drop - 0.05, pos[2] + depth + 0.01]);
  return g.merge(...parts, valance);
}

/** Direkte üçgen flama. Taban pos.y'de. */
export function flag(g: BuildCtx, h: number, pole: C, cloth: C, pos: Vec3, yaw = 0): Mesh {
  const [x, y, z] = pos;
  const stem = cyl(g, 0.035, 0.04, h, pole, pos, undefined, g.P1);
  const tri: PNode[] = [{ p: [0, 0], r: 0.03 }, { p: [0.5, 0.17], r: 0.03 }, { p: [0, 0.34], r: 0.03 }];
  const cl = g.paint(g.extrude(tri, 0.04, { bevel: g.P1 / 2 + 0.02, round: 0.05 }), cloth);
  return g.merge(stem, g.at(cl, [x + 0.03, y + h - 0.4, z], [0, yaw, 0]), ball(g, 0.055, pole, [x, y + h + 0.03, z]));
}

/** Basamak taşları: kapı hücresinden binaya giden yol. */
export function pathStones(g: BuildCtx, c: C, x: number, z0: number, z1: number, n: number): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const z = z0 + (z1 - z0) * t;
    parts.push(g.stand(g.paint(g.roundedBox([0.46, 0.06, 0.34], 0.03 + 0.01), c), [x + (i % 2 ? 0.05 : -0.05), Y0 - 0.03, z], [0, i % 2 ? 8 : -6, 0]));
  }
  return g.merge(...parts);
}

/**
 * Işık zinciri: iki direk arasında sarkan kablo ve ışıklı ampuller (yalnız LOD0'da ampul).
 */
export function stringLights(g: BuildCtx, a: Vec3, b: Vec3, sag: number, wire: C, bulb: C, n: number): Mesh {
  const pts: Vec3[] = [];
  const seg = 6;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]);
  }
  const cable = g.paint(g.sweep(g.ngon(4, 0.025, 45), pts), wire);
  if (!g.lod(0)) return cable;
  const bulbs: Mesh[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    bulbs.push(ball(g, 0.05, bulb, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) - 0.06, a[2] + (b[2] - a[2]) * t]));
  }
  return g.merge(cable, ...bulbs);
}

/** Aynı parçayı x boyunca dizer (pencere sırası vb.). */
export function rowX(g: BuildCtx, make: (x: number) => Part, xs: readonly number[]): Mesh {
  return g.merge(...xs.map(make));
}
