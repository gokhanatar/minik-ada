import { mergeBoxes, type FlatCreation, type FlatMotion, type FlatPart } from "@minik/core";
import { buildPrintAtlas, OverlayCollector, overlayBuffers, partOverlays, setTris, type OverlaySet } from "./overlay";
import { bounds, cullInterior, paint, roundedBox, runRecipe, stand, toneColor, TONES, uvToCell, type Bounds, type Detail, type Mesh as GeoMesh, type Recipe } from "@minik/geo";

/**
 * Yaratım pişirme (plan §4.9, docs/14 §3.17.2): core `flattenCreation` çıktısı parça
 * reçeteleriyle mesh'e çevrilir, statik parçalar tek pişmiş mesh'te birleşir (palet atlası tek
 * materyal olduğundan "materyal başına" = tek küme), iç yüzeyler ayıklanır; LOD1 ve gölge vekili
 * üretilir. Hareketli (Canlandır) parçalar ayrı düğüm olarak kalır, LOD1'de statiğe gömülür.
 *
 * Saf ve belirleyicidir (Babylon yok): Web Worker'da da ana iş parçacığında da aynı çıktıyı verir.
 * Çıktı geo sarımındadır (sağ el); sahneye yüklerken `flippedIndices` kullanılır (bkz. merge.ts).
 */

export const BAKER_VERSION = 2;

/** Core tamsayı uzayı: 1 hücre = 16 U = 1 m (objects/coords ile aynı; worker paketi küçük kalsın diye kopya). */
const M_PER_U = 1 / 16;
const DEG = Math.PI / 180;
/** LOD1'de atılan küçük parça: sınır küresi yarıçapı < 3 U. */
const LOD1_MIN_RADIUS_M = 3 * M_PER_U;
const SHADOW_BOX_MAX = 24;

export interface PartRecipes {
  recipe(id: string): Recipe | undefined;
}

export interface MovingNode {
  /** Üst yaratımdan yaprağa pid yolu (FlatPart.path). */
  path: number[];
  /** Düğüm pivotu (m, yaratım pivotuna göre). */
  pos: [number, number, number];
  /** Düğüm yaw'ı (derece, core yönü). */
  yaw: number;
  /** Düğüm yerel mesh'i: ölçek + tilt uygulanmış, yaw/öteleme uygulanmamış. */
  mesh: GeoMesh;
  /** Canlandır davranışları (render animasyonu; düğüm başına en çok 2). */
  motion: FlatMotion[];
  /** Düğüm yerel kutusu: [merkez x, taban y, merkez z, orta y] (m). */
  pivot: [number, number, number, number];
  /** Aç/kapa menteşesi: düğüm yerelinde dikey eksenin (x, z) konumu (m). */
  hinge: [number, number];
  /** Düğümün baskı/desen bindirmeleri (düğüm yerelinde). */
  overlay: OverlaySet;
}

export interface BakedCreation {
  key: string;
  /** Statik küme, LOD0, iç yüzeyleri ayıklanmış. */
  lod0: GeoMesh;
  /** Statik + hareketli (dinlenme hâli), LOD1 reçeteleri, küçük parçalar atılmış. */
  lod1: GeoMesh;
  /** Gölge vekili: <= 24 kutu. */
  shadow: GeoMesh;
  moving: MovingNode[];
  /** Statik kümenin baskı/desen bindirmeleri (LOD0'da çizilir). */
  overlay: OverlaySet;
  /** Baskı atlası (256x256 RGBA); baskı yoksa null. */
  atlas: Uint8Array | null;
  tris: { lod0: number; lod1: number; shadow: number; moving: number; culled: number; overlay: number };
  /** LOD0 statik + hareketli birleşik sınır kutusu (m). Parça yoksa sıfır kutu. */
  bounds: Bounds;
}

export interface BakeOptions {
  /** Parça reçetesinin varsayılan renk indeksleri (yeniden renklendirmenin kaynağı). */
  defaults?: (recipeId: string) => readonly number[] | undefined;
  /** İç yüzey ayıklama (varsayılan açık). */
  cull?: boolean;
}

const EMPTY: GeoMesh = { positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), indices: new Uint32Array(0), marks: [], bevelMin: Infinity };

const triCount = (m: GeoMesh) => m.indices.length / 3;

/** Palet indeksi (docs/14 §3.7: 12 ton x 4 değer; indeks = ton*4 + değer-1) -> atlas hücresi. */
export function paletteIndexCell(ix: number): { cx: number; cy: number } | null {
  if (!Number.isInteger(ix) || ix < 0 || ix >= TONES.length * 4) return null;
  return toneColor(TONES[Math.floor(ix / 4)]!, ((ix % 4) + 1) as 1 | 2 | 3 | 4);
}

const BAND_ROWS = [0, 4, 12];

/**
 * Kanal yeniden renklendirme: reçetenin varsayılan kanal rengi (A/B/D bandı) oyuncunun rengine
 * taşınır; UV yalnızca palet hücresi değiştirir (doku/materyal üretilmez, K13).
 */
export function recolorMesh(m: GeoMesh, from: readonly number[], to: readonly number[]): GeoMesh {
  const map = new Map<number, [number, number]>();
  for (let k = 0; k < Math.min(from.length, to.length); k++) {
    if (from[k] === to[k]) continue;
    const a = paletteIndexCell(from[k]!);
    const b = paletteIndexCell(to[k]!);
    if (!a || !b) continue;
    for (const row of BAND_ROWS) {
      const key = a.cx * 16 + a.cy + row;
      if (!map.has(key)) map.set(key, [(b.cx + 0.5) / 16, (b.cy + row + 0.5) / 16]);
    }
  }
  if (map.size === 0) return m;
  const uvs = m.uvs.slice();
  let changed = false;
  for (let i = 0; i < uvs.length; i += 2) {
    const cell = uvToCell(uvs[i]!, uvs[i + 1]!);
    if (!cell) continue;
    const dst = map.get(cell.cx * 16 + cell.cy);
    if (!dst) continue;
    uvs[i] = dst[0];
    uvs[i + 1] = dst[1];
    changed = true;
  }
  return changed ? { ...m, uvs } : m;
}

/** Core tilt'i eksen permütasyonudur (geom.ts `tiltV`); hepsi dönmedir (sarım korunur). */
function tiltV(t: number, x: number, y: number, z: number): [number, number, number] {
  switch (t) {
    case 1:
      return [x, -y, -z];
    case 2:
      return [-y, x, z];
    case 3:
      return [y, -x, z];
    case 4:
      return [x, z, -y];
    case 5:
      return [x, -z, y];
    default:
      return [x, y, z];
  }
}

/** Ölçek (çeyrek; reçete parametresi değilse) + tilt; tilt sonrası taban eski tabana oturtulur. */
function localXf(m: GeoMesh, s: readonly [number, number, number], tilt: number): GeoMesh {
  const uniform = s[0] === s[1] && s[1] === s[2];
  if (s[0] === 1 && uniform && tilt === 0) return m;
  const P = m.positions;
  const N = m.normals;
  const pos = new Float32Array(P.length);
  const nrm = new Float32Array(N.length);
  let y0 = Infinity;
  let y1 = Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i]! * s[0];
    const y = P[i + 1]! * s[1];
    const z = P[i + 2]! * s[2];
    y0 = Math.min(y0, y);
    const [tx, ty, tz] = tiltV(tilt, x, y, z);
    y1 = Math.min(y1, ty);
    pos[i] = tx;
    pos[i + 1] = ty;
    pos[i + 2] = tz;
    let nx = N[i]!;
    let ny = N[i + 1]!;
    let nz = N[i + 2]!;
    if (!uniform) {
      nx /= s[0];
      ny /= s[1];
      nz /= s[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
    }
    const [mx, my, mz] = tiltV(tilt, nx, ny, nz);
    nrm[i] = mx;
    nrm[i + 1] = my;
    nrm[i + 2] = mz;
  }
  if (tilt !== 0 && Number.isFinite(y0)) {
    const dy = y0 - y1;
    for (let i = 1; i < pos.length; i += 3) pos[i] = pos[i]! + dy;
  }
  return { ...m, positions: pos, normals: nrm };
}

/** Yaw (derece, core yönü: x' = x cos + z sin, z' = z cos - x sin) + öteleme (m). */
function placeInto(dst: { p: Float32Array; n: Float32Array; uv: Float32Array; ix: Uint32Array; v: number; i: number }, m: GeoMesh, pos: readonly [number, number, number], yawDeg: number): void {
  const c = Math.cos(yawDeg * DEG);
  const s = Math.sin(yawDeg * DEG);
  const P = m.positions;
  const N = m.normals;
  const count = P.length / 3;
  for (let k = 0; k < count; k++) {
    const a = k * 3;
    const d = (dst.v + k) * 3;
    const x = P[a]!;
    const z = P[a + 2]!;
    dst.p[d] = pos[0] + x * c + z * s;
    dst.p[d + 1] = pos[1] + P[a + 1]!;
    dst.p[d + 2] = pos[2] + z * c - x * s;
    const nx = N[a]!;
    const nz = N[a + 2]!;
    dst.n[d] = nx * c + nz * s;
    dst.n[d + 1] = N[a + 1]!;
    dst.n[d + 2] = nz * c - nx * s;
  }
  dst.uv.set(m.uvs, dst.v * 2);
  const I = m.indices;
  for (let t = 0; t < I.length; t++) dst.ix[dst.i + t] = I[t]! + dst.v;
  dst.v += count;
  dst.i += I.length;
}

interface Placed {
  mesh: GeoMesh;
  pos: [number, number, number];
  yaw: number;
}

/** Yerleştirilmiş parçaları tek mesh'e birleştirir (geo sarımı korunur). */
export function mergePlaced(list: readonly Placed[]): GeoMesh {
  let nv = 0;
  let ni = 0;
  let bevelMin = Infinity;
  for (const it of list) {
    nv += it.mesh.positions.length / 3;
    ni += it.mesh.indices.length;
    bevelMin = Math.min(bevelMin, it.mesh.bevelMin);
  }
  if (ni === 0) return EMPTY;
  const dst = { p: new Float32Array(nv * 3), n: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), ix: new Uint32Array(ni), v: 0, i: 0 };
  for (const it of list) placeInto(dst, it.mesh, it.pos, it.yaw);
  return { positions: dst.p, normals: dst.n, uvs: dst.uv, indices: dst.ix, marks: [], bevelMin };
}

/** Reçetesi olmayan / yer tutucu parça: gri yumuşak kutu (sessiz silme yok, plan §4.9). */
function placeholderPart(): GeoMesh {
  return stand(paint(roundedBox([1, 1, 1], 0.12, { detail: 2 }), toneColor("pebble", 2)), [0, 0, 0]);
}

/** Çeyrek ölçekli kutu (12 üçgen, dışa normalli; gölge vekili için). */
function boxMesh(min: readonly number[], max: readonly number[]): GeoMesh {
  const p: number[] = [];
  const n: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  const faces: Array<[number, number, number, number[][]]> = [
    [1, 0, 0, [[max[0]!, min[1]!, min[2]!], [max[0]!, max[1]!, min[2]!], [max[0]!, max[1]!, max[2]!], [max[0]!, min[1]!, max[2]!]]],
    [-1, 0, 0, [[min[0]!, min[1]!, max[2]!], [min[0]!, max[1]!, max[2]!], [min[0]!, max[1]!, min[2]!], [min[0]!, min[1]!, min[2]!]]],
    [0, 1, 0, [[min[0]!, max[1]!, min[2]!], [min[0]!, max[1]!, max[2]!], [max[0]!, max[1]!, max[2]!], [max[0]!, max[1]!, min[2]!]]],
    [0, -1, 0, [[min[0]!, min[1]!, max[2]!], [min[0]!, min[1]!, min[2]!], [max[0]!, min[1]!, min[2]!], [max[0]!, min[1]!, max[2]!]]],
    [0, 0, 1, [[max[0]!, min[1]!, max[2]!], [max[0]!, max[1]!, max[2]!], [min[0]!, max[1]!, max[2]!], [min[0]!, min[1]!, max[2]!]]],
    [0, 0, -1, [[min[0]!, min[1]!, min[2]!], [min[0]!, max[1]!, min[2]!], [max[0]!, max[1]!, min[2]!], [max[0]!, min[1]!, min[2]!]]],
  ];
  for (const [nx, ny, nz, q] of faces) {
    const b = p.length / 3;
    for (const v of q) {
      p.push(v[0]!, v[1]!, v[2]!);
      n.push(nx, ny, nz);
      uv.push(-1, -1);
    }
    // Dıştan bakışta saat yönü tersi (geo sarımı): normal ile çapraz çarpım aynı yönde olsun.
    const e1 = [q[1]![0]! - q[0]![0]!, q[1]![1]! - q[0]![1]!, q[1]![2]! - q[0]![2]!];
    const e2 = [q[2]![0]! - q[0]![0]!, q[2]![1]! - q[0]![1]!, q[2]![2]! - q[0]![2]!];
    const cr = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
    if (cr[0]! * nx + cr[1]! * ny + cr[2]! * nz >= 0) ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    else ix.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  return { positions: new Float32Array(p), normals: new Float32Array(n), uvs: new Float32Array(uv), indices: new Uint32Array(ix), marks: [], bevelMin: Infinity };
}

const cloneMesh = (m: GeoMesh): GeoMesh => ({ ...m, positions: m.positions.slice(), normals: m.normals.slice(), uvs: m.uvs.slice(), indices: m.indices.slice() });

function concat(meshes: readonly GeoMesh[]): GeoMesh {
  return mergePlaced(meshes.map((mesh) => ({ mesh, pos: [0, 0, 0] as [number, number, number], yaw: 0 })));
}

const Q_PARAMS = ["qx", "qy", "qz"] as const;

/**
 * Pişirici: parça geometri önbelleği (anahtar reçete, parametre, ölçek, tilt, renk, ayrıntı)
 * yaratımlar arasında paylaşılır; aynı parça yüz kez kullanılsa da reçete bir kez çalışır.
 */
export class CreationBaker {
  private readonly parts = new Map<string, GeoMesh>();
  partHits = 0;
  partMisses = 0;

  constructor(
    private readonly recipes: PartRecipes,
    private readonly maxParts = 2048,
  ) {}

  /** Parçanın yerel mesh'i (ölçek + tilt + renk; yaw/öteleme yok). */
  partMesh(part: FlatPart, detail: Detail, defaults?: readonly number[]): GeoMesh {
    const { scale, tilt } = part.transform;
    const key = `${part.placeholder ? "~" : part.recipeId}|${Object.entries(part.params).map(([k, v]) => `${k}=${v}`).join(",")}|${scale.join(",")}|${tilt}|${part.colors.join(",")}|${(defaults ?? []).join(",")}|${detail}`;
    const hit = this.parts.get(key);
    if (hit) {
      this.partHits++;
      this.parts.delete(key);
      this.parts.set(key, hit);
      return hit;
    }
    this.partMisses++;
    const made = this.makePart(part, detail, defaults);
    this.parts.set(key, made);
    if (this.parts.size > this.maxParts) {
      const oldest = this.parts.keys().next().value;
      if (oldest !== undefined) this.parts.delete(oldest);
    }
    return made;
  }

  private makePart(part: FlatPart, detail: Detail, defaults?: readonly number[]): GeoMesh {
    const recipe = part.placeholder ? undefined : this.recipes.recipe(part.recipeId);
    const s = part.transform.scale;
    let sx = s[0] / 4;
    let sy = s[1] / 4;
    let sz = s[2] / 4;
    let m: GeoMesh;
    if (!recipe) m = placeholderPart();
    else {
      const given: Record<string, number> = {};
      for (const [k, v] of Object.entries(part.params)) if (k in recipe.params) given[k] = v;
      // Eksen ölçeği reçete parametresiyse (FREE parçalar) pah gerilmez, yeniden üretilir.
      if (Q_PARAMS.every((q) => q in recipe.params)) {
        given["qx"] = s[0];
        given["qy"] = s[1];
        given["qz"] = s[2];
        sx = sy = sz = 1;
      }
      try {
        m = runRecipe(recipe, given, detail).mesh;
      } catch {
        m = placeholderPart();
      }
      if (defaults && defaults.length > 0) m = recolorMesh(m, defaults, part.colors);
    }
    return localXf(m, [sx, sy, sz], part.transform.tilt);
  }

  private placed(part: FlatPart, detail: Detail, opts: BakeOptions): Placed {
    const t = part.transform;
    return {
      mesh: this.partMesh(part, detail, opts.defaults?.(part.recipeId)),
      pos: [t.pos[0] * M_PER_U, t.pos[1] * M_PER_U, t.pos[2] * M_PER_U],
      yaw: t.yaw,
    };
  }

  bake(flat: FlatCreation, key: string, opts: BakeOptions = {}): BakedCreation {
    const cull = opts.cull ?? true;
    const stat: Placed[] = [];
    const moving: MovingNode[] = [];
    const atlas = buildPrintAtlas(flat.parts.flatMap((p) => (p.drawing !== undefined ? [p.drawing] : [])));
    const statOverlay = new OverlayCollector();
    for (const p of flat.parts) {
      const pl = this.placed(p, 0, opts);
      const ov = partOverlays(p, pl.mesh, atlas, p.colors.length);
      // Düğüm mesh'i kopyalanır: worker aktarımı tamponları devreder, parça önbelleği bozulmasın.
      if (p.moving) {
        const col = new OverlayCollector();
        col.add(ov, [0, 0, 0], 0);
        const b = bounds(pl.mesh);
        moving.push({ path: p.path, pos: pl.pos, yaw: pl.yaw, mesh: cloneMesh(pl.mesh), motion: p.motion ?? [], pivot: [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2, (b.min[1] + b.max[1]) / 2], hinge: [b.min[0], (b.min[2] + b.max[2]) / 2], overlay: col.build() });
      } else {
        stat.push(pl);
        statOverlay.add(ov, pl.pos, pl.yaw);
      }
    }
    const overlay = statOverlay.build();
    const merged0 = mergePlaced(stat);
    const lod0 = cull ? cullInterior(merged0) : merged0;

    // LOD1: hareketli düğümler statiğe gömülür (uzakta animasyon yok), küçük parçalar atılır.
    const l1: Placed[] = [];
    for (const p of flat.parts) {
      const pl = this.placed(p, 1, opts);
      const b = bounds(pl.mesh);
      const r = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2;
      if (r < LOD1_MIN_RADIUS_M && flat.parts.length > 1) continue;
      l1.push(pl);
    }
    const merged1 = mergePlaced(l1);
    const lod1 = cull ? cullInterior(merged1) : merged1;

    // Gölge vekili: parça kutuları (U, dışa yuvarlanmış) açgözlü birleştirmeyle <= 24 kutu.
    const boxes: Array<[number, number, number, number, number, number]> = [];
    for (const p of flat.parts) {
      const one = mergePlaced([this.placed(p, 2, opts)]);
      if (one.indices.length === 0) continue;
      const b = bounds(one);
      const u = (v: number) => v / M_PER_U;
      boxes.push([Math.floor(u(b.min[0])), Math.floor(u(b.min[1])), Math.floor(u(b.min[2])), Math.ceil(u(b.max[0])), Math.ceil(u(b.max[1])), Math.ceil(u(b.max[2]))]);
    }
    const shadow = concat(mergeBoxes(boxes, SHADOW_BOX_MAX).map((b) => boxMesh([b[0] * M_PER_U, b[1] * M_PER_U, b[2] * M_PER_U], [b[3] * M_PER_U, b[4] * M_PER_U, b[5] * M_PER_U])));

    const rest = concat([lod0, ...moving.map((n) => mergePlaced([n]))]);
    const bb = rest.indices.length > 0 ? bounds(rest) : { min: [0, 0, 0] as const, max: [0, 0, 0] as const };
    return {
      key,
      lod0,
      lod1,
      shadow,
      moving,
      overlay,
      atlas: atlas?.rgba ?? null,
      tris: {
        lod0: triCount(lod0),
        lod1: triCount(lod1),
        shadow: triCount(shadow),
        moving: moving.reduce((n, m) => n + triCount(m.mesh), 0),
        culled: triCount(merged0) - triCount(lod0),
        overlay: setTris(overlay) + moving.reduce((n, m) => n + setTris(m.overlay), 0),
      },
      bounds: { min: [bb.min[0], bb.min[1], bb.min[2]], max: [bb.max[0], bb.max[1], bb.max[2]] },
    };
  }
}

/** Statik küme + hareketli düğümler dinlenme hâlinde tek mesh (hayalet, seçim, küçük resim). */
export function restMesh(b: BakedCreation): GeoMesh {
  if (b.moving.length === 0) return b.lod0;
  return concat([b.lod0, ...b.moving.map((n) => mergePlaced([n]))]);
}

/** Yapılandırılmış klonla gelen (worker) pişmiş yaratımın aktarılabilir tamponları. */
export function bakedTransfer(b: BakedCreation): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>();
  const add = (m: GeoMesh) => {
    for (const a of [m.positions, m.normals, m.uvs, m.indices]) if (a.buffer instanceof ArrayBuffer && a.byteLength > 0) out.add(a.buffer);
  };
  add(b.lod0);
  add(b.lod1);
  add(b.shadow);
  for (const n of b.moving) add(n.mesh);
  const set = new Set<ArrayBuffer>(out);
  for (const buf of overlayBuffers(b.overlay)) set.add(buf);
  for (const n of b.moving) for (const buf of overlayBuffers(n.overlay)) set.add(buf);
  if (b.atlas && b.atlas.buffer instanceof ArrayBuffer) set.add(b.atlas.buffer);
  return [...set];
}
