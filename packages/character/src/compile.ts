import { buildBack } from "./back";
import { buildBag } from "./bag";
import { buildBeard } from "./beard";
import { buildSkin } from "./body";
import { buildEarrings } from "./earring";
import { buildEffect } from "./effect";
import { buildBrows, buildFaceDetail, eyeStyleOf } from "./face";
import { MeshAcc, type FitSample } from "./builder";
import { buildGlasses, glassesCorridors, planGlasses } from "./glasses";
import { buildHair, hairGrid, makeHairModel } from "./hair";
import { buildHat, hatField, seatOf } from "./hat";
import { LAYER } from "./body-table";
import { buildNecklace, buildWatch } from "./jewelry";
import { buildMask, maskLensPush } from "./mask";
import { hashTyped, type V3 } from "./math";
import { OffsetField } from "./offset-field";
import { DEFAULT_HAIR, DEFAULT_SKIN, ixUv } from "./palette";
import type { Slot } from "./regions";
import { resolveOutfit, type Resolution } from "./resolve";
import { seg } from "./segments";
import { bottomGarment, buildGarment, jacketGarment, shoeGarment, topGarment, underwear, type Garment } from "./shell";
import { B } from "./skeleton";
import type { PartDef } from "./types";

/**
 * Giydirme derleyicisi (docs/13 §3.10): çöz -> ofset alanı -> kabuklar -> saç/şapka -> aksesuar ->
 * ten maskesi -> birleştir. Çıktı tek skinned mesh (konum, normal, uv, 2 kemik etkisi) + tek
 * materyal (palet atlası). Aynı girdi bayt düzeyinde aynı çıktıyı verir (belirleyici).
 */

export interface OutfitInput {
  readonly parts: Partial<Record<Slot, PartDef>>;
  readonly colors?: Partial<Record<Slot, readonly number[]>>;
  /** Ten rengi (ColorIx). */
  readonly skin?: number;
  readonly detail?: 0 | 1;
}

export type PieceKind = "skin" | "shell" | "free" | "rigid";

export interface Piece {
  readonly tag: string;
  readonly slot: Slot | "skin" | "underwear";
  readonly kind: PieceKind;
  readonly start: number;
  readonly end: number;
  readonly triStart: number;
  readonly triEnd: number;
  /** Rijit parçanın kemiği. */
  readonly bone?: number;
}

export interface Contact {
  readonly tag: string;
  /** Aksesuar temas noktası ve hedef (etkin yüzey) noktası, dinlenme. */
  readonly p: V3;
  readonly surface: V3;
  /** Her iki noktanın kemiği (rijit aksesuar için). */
  readonly bone: number;
}

export interface CharacterMesh {
  /** ab cinsinden (render 1/256 ile metreye iner). */
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  /** Köşe başına ColorIx. */
  readonly colors: Uint8Array;
  /** Köşe başına 2 kemik indeksi. */
  readonly boneIndices: Uint8Array;
  /** Köşe başına 2 ağırlık (toplam 1). */
  readonly boneWeights: Float32Array;
  readonly indices: Uint32Array;
  /** Ayakkabı tabanı kalınlığı: kök bu kadar yükselir. */
  readonly rootLift: number;
  readonly pieces: readonly Piece[];
  readonly samples: readonly FitSample[];
  readonly contacts: readonly Contact[];
  readonly resolution: Resolution;
  readonly field: OffsetField;
  readonly hash: string;
  readonly tris: number;
  readonly verts: number;
}

/** Birleşik karakter üçgen tavanı (docs/13 §3.12, LOD0). */
export const TRI_CAP = 6000;

/**
 * Tavanı aşan kombinasyonda saç, sonra şapka/gözlük/çanta bir ayrıntı kademesi düşürülerek
 * yeniden üretilir (görünüm korunur, üçgen azalır; docs/13 §3.12).
 */
export function compileOutfit(input: OutfitInput): CharacterMesh {
  const detail = input.detail ?? 0;
  let m = compileOnce(input, { hair: detail, acc: detail });
  if (m.tris > TRI_CAP && detail === 0) m = compileOnce(input, { hair: 1, acc: 0 });
  if (m.tris > TRI_CAP && detail === 0) m = compileOnce(input, { hair: 1, acc: 1 });
  // son kademe: bütün kabuklar LOD1 çözünürlüğünde (en kalabalık 18 yuvalı kombinasyonlar)
  if (m.tris > TRI_CAP && detail === 0) m = compileOnce({ ...input, detail: 1 }, { hair: 1, acc: 1 });
  return m;
}

function compileOnce(input: OutfitInput, dl: { hair: 0 | 1; acc: 0 | 1 }): CharacterMesh {
  const detail = input.detail ?? 0;
  const res = resolveOutfit(input.parts);
  const P = res.parts;
  const col = (s: Slot) => input.colors?.[s];
  const skin = input.skin ?? DEFAULT_SKIN;
  const retract = !!P.wrist;

  // 1) kabuk katmanları
  const shoes = P.shoes ? shoeGarment(P.shoes, col("shoes")) : null;
  const garments: { g: Garment; slot: Slot | "underwear" }[] = [{ g: underwear(), slot: "underwear" }];
  if (P.bottom) garments.push({ g: bottomGarment(P.bottom, col("bottom"), shoes ? shoes.shaft : null), slot: "bottom" });
  if (P.top) garments.push({ g: topGarment(P.top, col("top"), { retract }), slot: "top" });
  if (shoes) garments.push({ g: shoes, slot: "shoes" });
  if (P.jacket) garments.push({ g: jacketGarment(P.jacket, col("jacket"), { retract }), slot: "jacket" });
  const field = new OffsetField(
    garments.map((x) => x.g.layer),
    detail,
  );

  // 2) şapka/gözlük planı -> saç modeli (kırpma + koridor)
  const seat = P.hat ? seatOf(P.hat) : null;
  const gplan = P.glasses ? planGlasses(P.glasses, maskLensPush(P.mask)) : null;
  const hair = makeHairModel(P.hair ?? null, seat, gplan ? glassesCorridors(gplan) : []);
  const hatF = seat ? hatField(seat) : null;

  const acc = new MeshAcc();
  const pieces: Piece[] = [];
  const contacts: Contact[] = [];
  const piece = (tag: string, slot: Piece["slot"], kind: PieceKind, fn: () => void, bone?: number) => {
    const s0 = acc.count, t0 = acc.tris;
    fn();
    if (kind === "shell" || kind === "skin") acc.smoothNormals(s0);
    pieces.push({ tag, slot, kind, start: s0, end: acc.count, triStart: t0, triEnd: acc.tris, ...(bone !== undefined ? { bone } : {}) });
  };

  // 3) ten (örtülü hücreler maskelenir)
  const head = seg("head");
  const hg = hairGrid(detail);
  void hg;
  piece("skin", "skin", "skin", () =>
    buildSkin(
      {
        skin,
        detail,
        hideEars: !!hair.style?.coverEars,
        ...(P.eyes ? { eyes: eyeStyleOf(P.eyes) } : {}),
        covered: (s, r, c) => {
          if (field.covered(s.id, r, c, 0)) return true;
          if (s !== head) return false;
          const g = field.grid("head");
          const u0 = g.rows[r]!, u1 = g.rows[r + 1]!;
          for (const fu of [0, 0.5, 1]) {
            for (const fv of [0, 0.5, 1]) {
              const u = u0 + (u1 - u0) * fu, v = ((c + fv) / g.cols) % 1;
              const p = head.point(u, v);
              const hairCov = hair.style ? hair.field(u, v, p) : -1e9;
              const hatCov = hatF ? hatF(u, v, p) : -1e9;
              if (Math.max(hairCov, hatCov) < LAYER.maskOverlap) return false;
            }
          }
          return true;
        },
      },
      acc,
    ),
  );

  // 4) giysiler
  for (const { g, slot } of garments) {
    piece(g.part, slot, "shell", () => buildGarment(g, field, acc));
    if (g.extras) piece(`${g.part}:extra`, slot, "free", () => g.extras!({ field, detail }, acc));
  }

  // 5) yüz yuvaları, sakal, saç, şapka, gözlük
  const hairColor = col("hair")?.[0] ?? P.hair?.defaultColors[0] ?? DEFAULT_HAIR;
  // kaş ve sakal varsayılan olarak saç rengini izler ("bağlı renk", docs/13 §3.9)
  if (P.brow) piece(P.brow.id, "brow", "free", () => buildBrows(P.brow!, col("brow")?.[0] ?? (P.hair ? hairColor : (P.brow!.defaultColors[0] ?? DEFAULT_HAIR)), dl.acc, acc));
  if (P.face) piece(P.face.id, "face", "free", () => buildFaceDetail(P.face!, col("face"), detail, acc));
  if (P.beard) piece(P.beard.id, "beard", "shell", () => buildBeard(P.beard!, col("beard")?.[0] ?? (P.hair ? hairColor : (P.beard!.defaultColors[0] ?? DEFAULT_HAIR)), dl.hair, acc));
  if (P.hair) piece(P.hair.id, "hair", "shell", () => buildHair(hair, { color: hairColor, detail: dl.hair, field, underHat: hatF }, acc));
  let hatTop = 0;
  if (P.hat) piece(P.hat.id, "hat", "rigid", () => (hatTop = buildHat(P.hat!, col("hat"), hair, dl.acc, acc).topY), B.head);
  if (P.mask) piece(P.mask.id, "mask", "rigid", () => buildMask(P.mask!, col("mask"), dl.acc, acc), B.head);
  if (P.earring) {
    piece(P.earring.id, "earring", "rigid", () => {
      for (const c of buildEarrings(P.earring!, col("earring"), dl.acc, acc)) contacts.push({ tag: P.earring!.id, ...c });
    }, B.head);
  }
  if (P.glasses && gplan) {
    piece(P.glasses.id, "glasses", "rigid", () => buildGlasses(P.glasses!, col("glasses"), gplan, dl.acc, acc), B.head);
    for (const c of gplan.contacts) contacts.push({ tag: P.glasses.id, p: c.p, surface: c.surface, bone: B.head });
  }

  // 6) aksesuarlar (etkin yüzeye)
  if (P.necklace) piece(P.necklace.id, "necklace", "free", () => buildNecklace(P.necklace!, col("necklace"), field, dl.acc, acc));
  if (P.wrist) {
    piece(P.wrist.id, "wrist", "rigid", () => {
      for (const c of buildWatch(P.wrist!, col("wrist"), field, dl.acc, acc)) contacts.push({ tag: P.wrist!.id, ...c });
    });
  }
  if (P.bag) {
    const s0 = acc.count, t0 = acc.tris;
    const r = buildBag(P.bag, col("bag"), field, dl.acc, acc);
    pieces.push({ tag: `${P.bag.id}:strap`, slot: "bag", kind: "free", start: s0, end: r.pouch.start, triStart: t0, triEnd: r.pouch.triStart });
    pieces.push({ tag: P.bag.id, slot: "bag", kind: "rigid", start: r.pouch.start, end: r.pouch.end, triStart: r.pouch.triStart, triEnd: acc.tris, bone: r.pouch.bone });
    for (const c of r.contacts) contacts.push({ tag: P.bag.id, p: c.p, surface: c.surface, bone: r.pouch.bone });
  }

  if (P.back) {
    const r = buildBack(P.back, col("back"), field, dl.acc, acc);
    if (r.free) pieces.push({ tag: `${P.back.id}:free`, slot: "back", kind: "free", ...r.free, triEnd: r.body ? r.body.triStart : acc.tris });
    if (r.body) pieces.push({ tag: P.back.id, slot: "back", kind: "rigid", start: r.body.start, end: r.body.end, triStart: r.body.triStart, triEnd: acc.tris, bone: r.body.bone });
    for (const c of r.contacts) contacts.push({ tag: P.back.id, p: c.p, surface: c.surface, bone: B.chest });
  }
  if (P.effect) piece(P.effect.id, "effect", "free", () => buildEffect(P.effect!, col("effect"), dl.acc, acc, hatTop));

  // 7) birleştir
  const n = acc.count;
  const positions = new Float32Array(acc.pos);
  const normals = new Float32Array(acc.nrm);
  const uvs = new Float32Array(n * 2);
  const colors = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const ix = acc.col[i]!;
    colors[i] = ix;
    const [a, b] = ixUv(ix);
    uvs[i * 2] = a;
    uvs[i * 2 + 1] = b;
  }
  const boneIndices = new Uint8Array(acc.bi);
  const boneWeights = new Float32Array(acc.bw);
  const indices = new Uint32Array(acc.idx);
  const hash = hashTyped([positions, normals, uvs, boneIndices, boneWeights, indices]);
  return {
    positions,
    normals,
    uvs,
    colors,
    boneIndices,
    boneWeights,
    indices,
    rootLift: shoes ? shoes.soleT : 0,
    pieces,
    samples: acc.samples,
    contacts,
    resolution: res,
    field,
    hash,
    tris: indices.length / 3,
    verts: n,
  };
}
