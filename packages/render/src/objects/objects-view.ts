import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ContentLookup, DomainEvent } from "@minik/core";
import { colorSwaps, recolorMesh, type Detail, type Mesh as GeoMesh } from "@minik/geo";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { JoinGrid, type JoinPiece } from "./autojoin";
import { ChunkIndex } from "./chunk-index";
import { chunkCenter, chunkOfU, M_PER_U, tupleTransform, xformOf, type ObjectXform, type TransformU } from "./coords";
import { FarLayer } from "./far-layer";
import { chooseLod, DEFAULT_LOD, type LodOptions } from "./lod";
import { maskRanges } from "./merge";
import { packJob, rangesToMap, type MergeResult } from "./merge-core";
import { SyncMerger, type MergeBackend } from "./merger";
import type { ShadowCasters } from "./shadow-casters";
import { aabbVisible } from "../perf/frustum";
import { BUDGET_MID, farTrisPerChunk, LodScaleController, planLodScale, scaledLod, type Budget } from "../perf/lod-budget";
import { VisualLibrary, tupleRef, type BuildingLook, type RecipeSource } from "./visual";
import { CreationLayer } from "../creation/creation-layer";
import type { CreationLibrary } from "../creation/library";
import { ObjectPrints } from "./object-prints";

/**
 * Ada nesneleri görünümü (docs/37 §3.3, ADR 0001; docs/00 §7.7): durumdaki nesneler parsel
 * (8x8 hücre) = chunk başına birleşik mesh'e dönüşür. Üç temsil katmanı:
 *  - LOD0 (yakın) ve LOD1 (orta): chunk başına mesh, yalnızca görüş alanındaki chunk'lar kurulur;
 *  - uzak katman: chunk'ın pişmiş, köşe kümelemeyle sadeleştirilmiş parçası; `FarLayer` parçaları
 *    en çok 36 bölge mesh'inde toplar (ada ne kadar büyürse büyüsün genel bakış <= 36 çizim).
 * LOD eşikleri üçgen/çizim bütçesine göre dinamik daraltılır (`planLodScale`). Birleştirme işi
 * Web Worker'a (ya da eşzamanlı yedeğe) gider; toplama ve sonuç uygulama kare bütçesine yayılır.
 * Gölgeyi yalnızca görüş alanındaki LOD0 chunk'lar düşürür. Store olayları yalnızca etkilenen
 * chunk'ı kirletir; yeni mesh hazır olana kadar eski mesh ekranda kalır; kaldırılan/taşınan nesne
 * eski mesh'te indeks aralığı dejenere edilerek anında gizlenir.
 */

export interface ObjectsViewOptions {
  recipes: RecipeSource;
  content: ContentLookup;
  casters?: ShadowCasters | null;
  /** Kare başına en çok uygulanacak birleştirme sonucu (mesh kurulumu). */
  rebuildPerFrame?: number;
  /** Kare başına ana iş parçacığı bütçesi (ms): item toplama + sonuç uygulama. */
  frameBudgetMs?: number;
  lod?: LodOptions;
  islandIx?: number;
  /** Birleştirme arka ucu (Worker); verilmezse eşzamanlı. */
  merger?: MergeBackend;
  /** Uzak katman (arazi ile paylaşılır); verilmezse görünüm kendisi kurar. */
  far?: FarLayer;
  /** Üçgen/çizim bütçesi (cihaz katmanı). */
  budget?: Budget;
}

/** Arazi eşi: parsel başına mesh; yakın/uzak seçimini nesne görünümü yönetir. */
export interface TerrainLod {
  keys(): readonly number[];
  trisOf(key: number): number;
  setNear(near: ReadonlySet<number>): void;
}

interface Variant {
  mesh: Mesh | null;
  version: number;
  indices: Uint32Array;
  ranges: Map<number, [number, number]>;
  tris: number;
  /** Olayla kaldırılan/taşınan, henüz yeniden birleştirilmemiş nesneler. */
  masked: Set<number>;
  usedFrame: number;
}

interface FarPiece {
  version: number;
  tris: number;
}

interface Chunk {
  key: number;
  version: number;
  want: Detail;
  shown: Detail | null;
  /** Yalnızca LOD0/LOD1; LOD2 = uzak katman parçası (`far`). */
  variants: [Variant | null, Variant | null];
  far: FarPiece | null;
  maxY: number;
  visible: boolean;
  dist: number;
}

interface Collect {
  c: Chunk;
  lod: Detail;
  version: number;
  uids: number[];
  i: number;
  items: Array<{ uid: number; meshId: number; xf: ObjectXform }>;
}

/** Uzak parça sadeleştirme hücresi (m): LOD2 mesh'inin köşeleri bu ızgarada kümelenir. */
export const FAR_CELL_M = 0.45;
/** Nesne başına varsayılan üçgen tahmini (ilk ölçümden önce): LOD0, LOD1, uzak. */
const TRIS_PER_OBJECT_GUESS: [number, number, number] = [160, 60, 8];
/** Görüş kutusu varsayılan yüksekliği (m) ve payı. */
const DEFAULT_MAX_Y = 12;
const CULL_MARGIN = 3;
/** LOD planı kaç karede bir yenilenir. */
const PLAN_EVERY = 8;
/** Boşta ön ısıtma: kaç karede bir bir mesh. */
const WARM_EVERY = 4;
/** Gösterilmeyen LOD0/LOD1 varyantı bu kadar kare kullanılmazsa bellekten atılır. */
const EVICT_AFTER_FRAMES = 600;

interface StoreLike {
  getRoot(): SaveRoot;
  events: { subscribe(fn: (e: DomainEvent, origin: string) => void): () => void };
}

const OBJECT_EVENTS = new Set(["island.objectPlaced", "island.objectsRemoved", "island.objectsMoved"]);
/** Bina seviyesi/uzmanlığı değişince silüet değişir: ilgili chunk yeniden çizilir. */
/** Renk değişimi: yalnızca chunk yeniden çizilir (nesne gizlenmez, yer değişmez). */
const COLOR_EVENT = "island.colorSet";
const LOOK_EVENTS = new Set(["building.upgraded", "building.specialized"]);

export interface ObjectsStats {
  objects: number;
  chunks: number;
  shownMeshes: number;
  tris: number;
  pending: number;
  lastRebuildMs: number;
  maxRebuildMs: number;
  rebuilds: number;
  cache: number;
  /** LOD ölçeği (bütçe denetleyicisi; 1 = tam). */
  lodScale: number;
  /** Uzak katman bölge sayısı ve üçgeni. */
  farRegions: number;
  farTris: number;
  /** Görüş alanındaki chunk sayısı. */
  visibleChunks: number;
  /** Uçuştaki + sıradaki birleştirme işi. */
  inflight: number;
  offThread: boolean;
  /** En uzun ana iş parçacığı dilimleri (ms): item toplama, sonuç uygulama, uzak katman güncelleme. */
  maxCollectMs: number;
  maxApplyMs: number;
  maxFarMs: number;
}

export class ObjectsView {
  readonly lib: VisualLibrary;
  private readonly index = new ChunkIndex();
  private readonly chunks = new Map<number, Chunk>();
  private readonly hidden = new Set<number>();
  private pinnedChunk: number | null = null;
  private source: () => SaveRoot | null = () => null;
  private lastObjects: readonly IslandObjectTuple[] | null = null;
  private unsub: Array<() => void> = [];
  private readonly perFrame: number;
  private readonly lodOpts: LodOptions;
  private readonly islandIx: number;
  private readonly casters: ShadowCasters | null;
  private readonly timing = { last: 0, max: 0, count: 0, collectMax: 0, applyMax: 0, farMax: 0 };
  private readonly frameBudgetMs: number;
  private readonly perFrameApply: number;
  private merger: MergeBackend;
  private readonly syncMerger = new SyncMerger();
  readonly far: FarLayer;
  private readonly ownFar: boolean;
  private terrain: TerrainLod | null = null;
  private terrainLod = new Map<number, Detail>();
  private nearTerrain = new Set<number>();
  private nearObjs = new Set<number>();
  private readonly meshIds = new WeakMap<GeoMesh, number>();
  private meshSeq = 0;
  private jobSeq = 0;
  private verSeq = 0;
  private readonly inflight = new Map<string, number>();
  private col: Collect | null = null;
  private readyQueue: MergeResult[] = [];
  private readonly scaler = new LodScaleController();
  private budget: Budget;
  private qualityCap = 1;
  private frame = 0;
  private visibleCount = 0;
  private perObj: [number, number, number] = [...TRIS_PER_OBJECT_GUESS];
  private cands: Array<{ d: number; visible: boolean; tris: [number, number, number]; extraDraws: number; extraTris: number }> = [];
  private readonly sent = new Set<number>();
  private warmQueue: Array<[string, Detail]> | null = null;
  private warmRev = -1;
  private readonly nextNearObjs = new Set<number>();
  private readonly terrainSet = new Set<number>();
  private readonly terrainVisible = new Set<number>();
  private readonly lastCam: [number, number, number] = [0, 0, 0];
  private readonly content: ContentLookup;
  private readonly channelsOf = new Map<string, readonly number[]>();
  private readonly linearOf = new Map<string, { family: string; halfM: number } | null>();
  private join: { objects: readonly IslandObjectTuple[]; grid: JoinGrid } | null = null;
  /** Yaratımlar chunk birleşimine girmez: türü başına instanced katman (render/creation). */
  private creationLayer: CreationLayer | null = null;
  /** Nesne düzeyi baskı levhaları (`island.setPrint`). */
  private readonly prints: ObjectPrints;
  private hiddenRev = 0;
  private looks: { src: SaveRoot["buildings"]; byUid: Map<number, BuildingLook>; byRef: Map<string, BuildingLook> } | null = null;
  enabled = true;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    opts: ObjectsViewOptions,
  ) {
    this.lib = new VisualLibrary(opts.content, opts.recipes);
    this.content = opts.content;
    this.perFrame = Math.max(1, opts.rebuildPerFrame ?? 2);
    this.perFrameApply = Math.max(1, opts.rebuildPerFrame ?? 2) * 2;
    this.frameBudgetMs = opts.frameBudgetMs ?? 3;
    this.merger = opts.merger ?? this.syncMerger;
    this.ownFar = !opts.far;
    this.far = opts.far ?? new FarLayer(scene, material);
    this.budget = opts.budget ?? BUDGET_MID;
    this.lodOpts = opts.lod ?? DEFAULT_LOD;
    this.islandIx = opts.islandIx ?? 0;
    this.casters = opts.casters ?? null;
    this.prints = new ObjectPrints(scene, opts.content, this.islandIx);
  }

  /** Yaratım kaynağı: `-<id>` ref'leri pişmiş mesh'e çözülür, kopyalar instanced çizilir. null kapatır. */
  setCreations(lib: CreationLibrary | null): CreationLayer | null {
    this.creationLayer?.dispose();
    this.creationLayer = lib ? new CreationLayer(this.scene, this.material, lib, this.casters, this.lodOpts) : null;
    this.lib.setCreations(lib);
    return this.creationLayer;
  }

  get creations(): CreationLayer | null {
    return this.creationLayer;
  }

  /** Gösterilen kök (durum, ziyaret ya da kıyas). */
  root(): SaveRoot | null {
    return this.source();
  }

  /** Store'a bağlan: olaylar etkilenen chunk'ı kirletir; olaysız değişim (yükleme) karede yakalanır. */
  attach(store: StoreLike): () => void {
    this.detach();
    this.source = () => store.getRoot();
    this.unsub.push(store.events.subscribe((e) => this.onEvent(e)));
    this.rebuildAll();
    return () => this.detach();
  }

  /** Geliştirici kıyası: durumdan bağımsız bir kök göster (store'a yazmadan). */
  showRoot(getRoot: () => SaveRoot): void {
    this.source = getRoot;
    this.rebuildAll();
  }

  detach(): void {
    for (const u of this.unsub) u();
    this.unsub = [];
  }

  private objects(): readonly IslandObjectTuple[] {
    return this.source()?.islands[this.islandIx]?.objects ?? [];
  }

  /** Bina durumundan görünüm (seviye + uzmanlık); `buildings` dizisi kimliğiyle önbellekli. */
  private lookTable(root: SaveRoot): { byUid: Map<number, BuildingLook>; byRef: Map<string, BuildingLook> } {
    if (this.looks?.src !== root.buildings) {
      const byUid = new Map<number, BuildingLook>();
      const byRef = new Map<string, BuildingLook>();
      for (const b of root.buildings) {
        const look: BuildingLook = { level: b.level, spec: typeof b.spec === "string" ? b.spec : undefined };
        byUid.set(b.objectUid, look);
        const ref = root.idTable[b.defIx];
        if (ref) byRef.set(ref, look);
      }
      this.looks = { src: root.buildings, byUid, byRef };
    }
    return this.looks;
  }

  private onLookEvent(e: DomainEvent): void {
    const root = this.source();
    const id = (e.data as { id?: string }).id;
    if (!root || !id) return;
    const ix = root.idTable.indexOf(id);
    const st = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
    const rec = st ? this.index.recs.get(st.objectUid) : undefined;
    if (rec) this.markDirty([rec.chunk]);
  }

  private onColorEvent(e: DomainEvent): void {
    const d = e.data as { uid?: number; island?: number };
    if ((d.island ?? 0) !== this.islandIx || d.uid === undefined) return;
    this.markDirty(this.index.syncUids(this.objects(), [d.uid]));
    this.lastObjects = this.objects();
  }

  /** Mesh'in pişirildiği kanal tonları: `bakedColors` (renkli varyant) yoksa `defaultColors`; kanalsız tanım (bina, yer tutucu) boş. */
  private defaultColors(ref: string): readonly number[] {
    let v = this.channelsOf.get(ref);
    if (v === undefined) {
      const d = this.content.get<{ defaultColors?: number[]; bakedColors?: number[] }>(ref);
      const dc = d?.bakedColors ?? d?.defaultColors;
      v = Array.isArray(dc) ? dc : [];
      this.channelsOf.set(ref, v);
    }
    return v;
  }

  /** Nesnenin oyuncu renkleri uygulanmış mesh'i (kanal tonu değişmediyse özgün mesh). */
  private tinted(ref: string, tuple: IslandObjectTuple, mesh: GeoMesh): GeoMesh {
    const dc = this.defaultColors(ref);
    if (dc.length === 0) return mesh;
    const sw = colorSwaps(dc, [tuple[10]!, tuple[11]!, tuple[12]!]);
    return sw ? recolorMesh(mesh, sw) : mesh;
  }

  private onEvent(e: DomainEvent): void {
    if (LOOK_EVENTS.has(e.type)) return this.onLookEvent(e);
    if (e.type === COLOR_EVENT) return this.onColorEvent(e);
    if (!OBJECT_EVENTS.has(e.type)) return;
    const d = e.data as { uid?: number; uids?: number[]; island?: number };
    if ((d.island ?? 0) !== this.islandIx) return;
    const uids = d.uids ?? (d.uid !== undefined ? [d.uid] : []);
    const objects = this.objects();
    // Eski chunk'larında hemen gizle (taşınan/kaldırılan), sonra farkı kirlet.
    const joinTouched: IslandObjectTuple[] = [];
    for (const uid of uids) {
      const old = this.index.recs.get(uid);
      if (old) {
        this.maskInChunk(old.chunk, uid);
        joinTouched.push(old.tuple);
      }
    }
    this.markDirty(this.index.syncUids(objects, uids));
    for (const uid of uids) {
      const rec = this.index.recs.get(uid);
      if (rec) joinTouched.push(rec.tuple);
    }
    // Birleşen parça değişince komşu hücrelerin chunk'ı da yeniden çizilir (köşe/uç değişir).
    this.markDirty(this.joinNeighbourChunks(joinTouched, this.source()));
    this.lastObjects = objects;
  }

  /** Tanımın birleşim ailesi (`linear.autoCorner`) ve yarım parça boyu (m); birleşmeyen null. */
  private linear(ref: string): { family: string; halfM: number } | null {
    let v = this.linearOf.get(ref);
    if (v === undefined) {
      const lin = this.content.get<{ linear?: { kind: string; autoCorner: boolean; pieceLenU: number } }>(ref)?.linear;
      v = lin?.autoCorner ? { family: lin.kind, halfM: (lin.pieceLenU / 2) * M_PER_U } : null;
      this.linearOf.set(ref, v);
    }
    return v;
  }

  private joinPiece(t: IslandObjectTuple, root: SaveRoot): (JoinPiece & { halfM: number }) | null {
    const ref = root.idTable[t[1]];
    const lin = ref ? this.linear(ref) : null;
    return lin ? { family: lin.family, halfM: lin.halfM, x: t[2], y: t[3], z: t[4], yaw: t[5] } : null;
  }

  private joinGrid(root: SaveRoot): JoinGrid {
    const objects = root.islands[this.islandIx]?.objects ?? [];
    if (this.join?.objects !== objects) {
      const grid = new JoinGrid();
      for (const t of objects) {
        const p = this.joinPiece(t, root);
        if (p) grid.add(p);
      }
      this.join = { objects, grid };
    }
    return this.join.grid;
  }

  private joinNeighbourChunks(tuples: readonly IslandObjectTuple[], root: SaveRoot | null): number[] {
    if (!root) return [];
    const out = new Set<number>();
    for (const t of tuples) {
      if (!this.joinPiece(t, root)) continue;
      for (const [dx, dz] of [[16, 0], [-16, 0], [0, 16], [0, -16]] as const) {
        const k = chunkOfU(t[2] + dx, t[4] + dz);
        if (this.index.members.has(k)) out.add(k);
      }
    }
    return [...out];
  }

  /** Tam kurulum: yükleme sonrası, bağlam kaybı sonrası, kaynak değişince. */
  rebuildAll(): void {
    for (const c of this.chunks.values()) for (const v of c.variants) v?.mesh?.dispose();
    this.chunks.clear();
    this.far.clear(0);
    this.nearObjs = new Set();
    this.inflight.clear();
    this.readyQueue = [];
    this.col = null;
    this.index.clear();
    this.creationLayer?.reset();
    const objects = this.objects();
    this.markDirty(this.index.diffAll(objects));
    this.lastObjects = objects;
  }

  private markDirty(keys: Iterable<number>): void {
    for (const k of keys) {
      let c = this.chunks.get(k);
      if (!c) {
        c = { key: k, version: 0, want: 0, shown: null, variants: [null, null], far: null, maxY: DEFAULT_MAX_Y, visible: true, dist: 0 };
        this.chunks.set(k, c);
      }
      c.version = ++this.verSeq;
    }
  }

  private maskInChunk(key: number, uid: number): void {
    const c = this.chunks.get(key);
    if (!c) return;
    for (const v of c.variants) {
      if (!v?.mesh || !v.ranges.has(uid) || v.masked.has(uid)) continue;
      v.masked.add(uid);
      this.uploadMask(v);
    }
  }

  private uploadMask(v: Variant): void {
    if (!v.mesh) return;
    const hide: number[] = [...v.masked];
    for (const uid of this.hidden) if (v.ranges.has(uid)) hide.push(uid);
    v.mesh.updateIndices(hide.length ? maskRanges(v.indices, v.ranges, hide) : v.indices);
  }

  /** Canlı nesne: seçili/taşınan nesne birleşik mesh'te gizlenir, tekil mesh olarak çizilir. */
  setHidden(uid: number, hidden: boolean): void {
    if (hidden === this.hidden.has(uid)) return;
    if (hidden) this.hidden.add(uid);
    else this.hidden.delete(uid);
    this.hiddenRev++;
    const rec = this.index.recs.get(uid);
    const c = rec ? this.chunks.get(rec.chunk) : undefined;
    if (!c) return;
    for (const v of c.variants) if (v?.mesh && v.ranges.has(uid)) this.uploadMask(v);
  }

  /** Seçili nesnenin chunk'ı her zaman yakın katmanda (docs/37 §3.3). */
  setPinned(uid: number | null): void {
    this.pinnedChunk = uid === null ? null : (this.index.recs.get(uid)?.chunk ?? null);
  }

  /** Tekil mesh için LOD0 (ghost, seçim, çakışma vurgusu). */
  meshFor(ref: string, detail: Detail = 0): GeoMesh {
    const root = this.source();
    return this.lib.mesh(ref, detail, undefined, root ? this.lookTable(root).byRef.get(ref) : undefined);
  }

  /** Yerleşik nesnenin birleşim dahil tekil görünümü (seçim vurgusu köşe parçayı düzleştirmesin). */
  visualOf(tuple: IslandObjectTuple): { geo: GeoMesh; t: TransformU } {
    const root = this.source();
    const ref = root ? tupleRef(root, tuple) : undefined;
    const t = tupleTransform(tuple);
    const jp = root ? this.joinPiece(tuple, root) : null;
    if (!root || !ref) return { geo: this.lib.mesh(ref ?? "", 0), t };
    if (!jp) return { geo: this.tinted(ref, tuple, this.lib.mesh(ref, 0, undefined, this.lookTable(root).byUid.get(tuple[0]))), t };
    const j = this.joinGrid(root).resolve(jp);
    return { geo: this.tinted(ref, tuple, this.lib.joinMesh(ref, 0, j.shape, jp.halfM)), t: { ...t, yaw: j.yaw } };
  }

  /**
   * Dizi hayaletlerinin görünümü: birleşen ailede parçalar birbirine ve adadaki komşulara göre
   * köşe/uç şeklini alır (kayıt yazılmadan önizleme).
   */
  lineVisuals(ref: string, pieces: ReadonlyArray<TransformU>): Array<{ geo: GeoMesh; t: TransformU }> {
    const lin = this.linear(ref);
    const root = this.source();
    if (!lin || !root) return pieces.map((t) => ({ geo: this.lib.mesh(ref, 0), t }));
    const base = root.islands[this.islandIx]?.objects ?? [];
    const grid = new JoinGrid();
    for (const o of base) {
      const p = this.joinPiece(o, root);
      if (p) grid.add(p);
    }
    const jps = pieces.map((t) => ({ family: lin.family, x: t.pos[0], y: t.pos[1], z: t.pos[2], yaw: t.yaw }));
    for (const p of jps) grid.add(p);
    return pieces.map((t, i) => {
      const j = grid.resolve(jps[i]!);
      return { geo: this.lib.joinMesh(ref, 0, j.shape, lin.halfM), t: { ...t, yaw: j.yaw } };
    });
  }

  /** Arazi eşi: yakın/uzak parsel seçimi bu görünümün LOD planına bağlanır. */
  setTerrain(t: TerrainLod | null): void {
    this.terrain = t;
    this.terrainLod.clear();
    this.terrainSet.clear();
    this.nearTerrain = new Set();
  }

  /** Cihaz katmanı bütçesi (docs/00 §7.6). */
  setBudget(b: Budget): void {
    this.budget = b;
  }

  /** Uyarlamalı kalite tavanı (LOD ölçeği üst sınırı, 0..1). */
  setQualityCap(cap: number): void {
    this.qualityCap = Math.min(1, Math.max(0.1, cap));
  }

  /** Birleştirme arka ucunu değiştir (ör. Worker kurulunca); uçuştaki işler atılır, chunk'lar yeniden istenir. */
  setMerger(m: MergeBackend): void {
    if (m === this.merger) return;
    if (this.merger !== this.syncMerger) this.merger.dispose();
    this.merger = m;
    this.inflight.clear();
    this.readyQueue = [];
    this.col = null;
    this.sent.clear();
  }

  get lodScale(): number {
    return this.scaler.scale;
  }

  private idOf(m: GeoMesh): number {
    let id = this.meshIds.get(m);
    if (id === undefined) {
      id = ++this.meshSeq;
      this.meshIds.set(m, id);
    }
    if (!this.sent.has(id)) {
      this.sent.add(id);
      this.merger.register(id, m);
      if (this.merger !== this.syncMerger) this.syncMerger.register(id, m);
    }
    return id;
  }

  private triEst(c: Chunk | undefined, members: number, lod: 0 | 1 | 2): number {
    if (c) {
      if (lod === 2) {
        if (c.far) return c.far.tris;
      } else {
        const v = c.variants[lod];
        if (v) return v.tris;
      }
    }
    return this.perObj[lod] * members;
  }

  /**
   * Kare güncellemesi: olaysız değişimi yakala, görüş/LOD seç, bütçeye göre LOD eşiklerini daralt,
   * biten birleştirmeleri uygula, yeni işleri başlat. `planes`: görüş düzlemleri (yoksa hepsi görünür).
   */
  update(camX: number, camY: number, camZ: number, overview: boolean, planes?: Float64Array | null): void {
    if (!this.enabled) return;
    this.frame++;
    const deadline = performance.now() + this.frameBudgetMs;
    const objects = this.objects();
    if (objects !== this.lastObjects) {
      this.markDirty(this.index.diffAll(objects));
      this.lastObjects = objects;
    }
    const root = this.source();
    this.drain(deadline);

    const opts = scaledLod(this.lodOpts, this.scaler.scale);
    this.visibleCount = 0;
    this.nextNearObjs.clear();
    for (const c of this.chunks.values()) {
      if (!this.index.members.has(c.key)) {
        this.dropChunk(c);
        continue;
      }
      const [cx, cz] = chunkCenter(c.key);
      c.dist = Math.hypot(cx - camX, camY, cz - camZ);
      const pinned = this.pinnedChunk === c.key;
      c.visible = pinned || !planes || aabbVisible(planes, cx - 4, -2, cz - 4, cx + 4, c.maxY, cz + 4, CULL_MARGIN);
      if (c.visible) this.visibleCount++;
      c.want = chooseLod(c.dist, c.shown, overview, pinned, opts);
      this.show(c);
    }
    this.updateTerrainLod(camX, camY, camZ, overview, planes ?? null, opts);
    if (this.frame % PLAN_EVERY === 1) this.plan();
    this.syncNear();

    if (root) {
      this.startWork(root, deadline);
      // Eşzamanlı arka uç işini bu karede çalıştırır; yeni gösterilen varyant aynı karede uzak parçayı gizler.
      this.drain(deadline);
      this.syncNear();
      if (this.frame % WARM_EVERY === 0 && !this.col && this.inflight.size === 0 && this.readyQueue.length === 0) this.warmOne(root);
    }
    const farT0 = performance.now();
    this.far.update(Math.max(0.5, deadline - farT0));
    this.timing.farMax = Math.max(this.timing.farMax, performance.now() - farT0);
    if (this.frame % 120 === 0) this.evict();
    this.creationLayer?.update(root, objects, this.hidden, this.hiddenRev, [camX, camY, camZ], overview);
    this.prints.update(root, objects, this.hidden, this.hiddenRev);
  }

  /** Bütçe planı: aday listesi (görünür chunk + arazi parseli) -> LOD ölçeği. */
  private plan(): void {
    const cands = this.cands;
    let n = 0;
    const put = (d: number, visible: boolean, t0: number, t1: number, t2: number, extraDraws: number, extraTris: number) => {
      let cand = cands[n];
      if (!cand) {
        cand = { d: 0, visible: false, tris: [0, 0, 0], extraDraws: 0, extraTris: 0 };
        cands[n] = cand;
      }
      n++;
      cand.d = d;
      cand.visible = visible;
      cand.tris[0] = t0;
      cand.tris[1] = t1;
      cand.tris[2] = t2;
      cand.extraDraws = extraDraws;
      cand.extraTris = extraTris;
    };
    const terrain = this.terrain;
    for (const c of this.chunks.values()) {
      const m = this.index.members.get(c.key)?.size ?? 0;
      const tt = terrain && this.terrainSet.has(c.key) ? terrain.trisOf(c.key) : 0;
      put(c.dist, c.visible, this.triEst(c, m, 0), this.triEst(c, m, 1), this.triEst(c, m, 2), tt > 0 ? 1 : 0, tt);
    }
    if (terrain) {
      for (const k of this.terrainSet) {
        if (this.chunks.has(k)) continue;
        const [cx, cz] = chunkCenter(k);
        put(Math.hypot(cx - this.lastCam[0], this.lastCam[1], cz - this.lastCam[2]), this.terrainVisible.has(k), 0, 0, 0, 1, terrain.trisOf(k));
      }
    }
    cands.length = n;
    const p = planLodScale(cands, this.budget, this.lodOpts, this.qualityCap);
    this.scaler.update(p.scale, this.qualityCap);
  }

  private updateTerrainLod(camX: number, camY: number, camZ: number, overview: boolean, planes: Float64Array | null, opts: LodOptions): void {
    this.lastCam[0] = camX;
    this.lastCam[1] = camY;
    this.lastCam[2] = camZ;
    const t = this.terrain;
    if (!t) return;
    const keys = t.keys();
    if (this.terrainSet.size !== keys.length) {
      this.terrainSet.clear();
      for (const k of keys) this.terrainSet.add(k);
    }
    const next = new Set<number>();
    this.terrainVisible.clear();
    for (const k of keys) {
      const [cx, cz] = chunkCenter(k);
      const d = Math.hypot(cx - camX, camY, cz - camZ);
      const pinned = this.pinnedChunk === k;
      const vis = pinned || !planes || aabbVisible(planes, cx - 4, -3, cz - 4, cx + 4, DEFAULT_MAX_Y, cz + 4, CULL_MARGIN);
      if (vis) this.terrainVisible.add(k);
      const lod = chooseLod(d, this.terrainLod.get(k) ?? null, overview, pinned, opts);
      this.terrainLod.set(k, lod);
      if (lod < 2 && vis) next.add(k);
    }
    let same = next.size === this.nearTerrain.size;
    if (same) {
      for (const k of next) {
        if (!this.nearTerrain.has(k)) {
          same = false;
          break;
        }
      }
    }
    if (!same) {
      this.nearTerrain = next;
      t.setNear(next);
    }
  }

  /** Uzak katmandan gizlenecek nesne parçaları: ayrıntılı gösterilen chunk'lar. */
  private syncNear(): void {
    const next = this.nextNearObjs;
    let same = next.size === this.nearObjs.size;
    if (same) {
      for (const id of next) {
        if (!this.nearObjs.has(id)) {
          same = false;
          break;
        }
      }
    }
    if (same) return;
    this.nearObjs = new Set(next);
    this.far.setNear(this.nearObjs, 0);
  }

  private dropChunk(c: Chunk): void {
    for (let i = 0; i < 2; i++) {
      c.variants[i]?.mesh?.dispose();
      c.variants[i] = null;
    }
    if (c.far) this.far.setPiece(c.key * 2, c.key, null);
    this.chunks.delete(c.key);
  }

  /** İstenen varyant tazeyse onu, değilse elde olanı (eski de olsa) göster: boş kare yok. */
  private show(c: Chunk): void {
    const fresh = (v: Variant | null): v is Variant => !!v && v.version === c.version;
    let pick: Detail | null = null;
    if (c.want < 2 && fresh(c.variants[c.want as 0 | 1])) pick = c.want;
    else if (c.want === 2 && c.far) pick = 2;
    else if (c.shown !== null && (c.shown === 2 ? !!c.far : !!c.variants[c.shown])) pick = c.shown;
    else if (c.variants[c.want === 2 ? 1 : c.want]) pick = (c.want === 2 ? 1 : c.want) as Detail;
    else if (c.far) pick = 2;
    else if (c.variants[0]) pick = 0;
    else if (c.variants[1]) pick = 1;
    for (let l = 0; l < 2; l++) {
      const v = c.variants[l];
      if (!v) continue;
      v.mesh?.setEnabled(l === pick);
      if (l === pick) v.usedFrame = this.frame;
      // Bayat ve gösterilmeyen varyant bellekte tutulmaz.
      if (l !== pick && v.version !== c.version) {
        v.mesh?.dispose();
        c.variants[l] = null;
      }
    }
    c.shown = pick;
    if (pick !== null && pick < 2 && c.variants[pick as 0 | 1]?.mesh) this.nextNearObjs.add(c.key * 2);
  }

  /**
   * Boş karelerde tür başına LOD0/LOD1 mesh'ini önceden üretir (ilk reçete çalıştırma pahalıdır):
   * kamera yeni bölgeye geçince ilk kez gereken ayrıntı karede takılma yapmasın. Karede en çok bir mesh.
   */
  private warmOne(root: SaveRoot): void {
    if (this.warmRev !== this.verSeq || this.warmQueue === null) {
      if (this.warmQueue !== null && this.warmQueue.length === 0 && this.warmRev === this.verSeq) return;
      const refs = new Set<number>();
      for (const rec of this.index.recs.values()) if (rec.tuple[1] >= 0) refs.add(rec.tuple[1]);
      const q: Array<[string, Detail]> = [];
      for (const ix of [...refs].slice(0, 400)) {
        const ref = root.idTable[ix];
        if (!ref) continue;
        q.push([ref, 1], [ref, 0]);
      }
      this.warmQueue = q;
      this.warmRev = this.verSeq;
    }
    const next = this.warmQueue.pop();
    if (next) this.lib.mesh(next[0], next[1]);
  }

  /** Uzun süre gösterilmeyen LOD0/LOD1 varyantlarını bellekten at (bellek tavanı). */
  private evict(): void {
    for (const c of this.chunks.values()) {
      for (let l = 0; l < 2; l++) {
        const v = c.variants[l];
        if (v && c.shown !== l && this.frame - v.usedFrame > EVICT_AFTER_FRAMES) {
          v.mesh?.dispose();
          c.variants[l] = null;
        }
      }
    }
  }

  /** Biten birleştirmeleri al ve kare bütçesi içinde uygula. */
  private drain(deadline: number): void {
    const fresh = this.merger.poll(Math.max(0.5, (deadline - performance.now()) * 0.5));
    if (fresh.length) this.readyQueue.push(...fresh);
    let applied = 0;
    while (this.readyQueue.length > 0 && applied < this.perFrameApply) {
      this.apply(this.readyQueue.shift()!);
      applied++;
      if (performance.now() >= deadline) break;
    }
  }

  /** Kare bütçesi yettiği sürece en öncelikli işleri seç, item'larını topla ve arka uca gönder. */
  private startWork(root: SaveRoot, deadline: number): void {
    const cap = this.merger.offThread ? 6 : 1;
    for (let guard = 0; guard < 64; guard++) {
      if (!this.col) {
        if (this.merger.pending() + this.readyQueue.length >= cap) return;
        const task = this.pickTask();
        if (!task) return;
        const members = this.index.members.get(task.c.key);
        this.col = { c: task.c, lod: task.lod, version: task.c.version, uids: members ? [...members] : [], i: 0, items: [] };
      }
      const col = this.col;
      if (col.c.version !== col.version || !this.index.members.has(col.c.key)) {
        this.col = null;
        continue;
      }
      if (!this.collect(col, root, deadline)) return;
      this.col = null;
      this.submitCollected(col);
      if (performance.now() >= deadline) return;
    }
  }

  /** Item toplamayı sürdürür; bitti mi (true) ya da bütçe bitti mi (false). */
  private collect(col: Collect, root: SaveRoot, deadline: number): boolean {
    const t0 = performance.now();
    const grid = this.joinGrid(root);
    const looks = this.lookTable(root);
    while (col.i < col.uids.length) {
      const uid = col.uids[col.i++]!;
      const rec = this.index.recs.get(uid);
      // Yaratım kopyaları (ref < 0) CreationLayer'da instanced çizilir.
      const ref = rec && rec.tuple[1] >= 0 ? root.idTable[rec.tuple[1]] : undefined;
      if (!rec || !ref) continue;
      const t = tupleTransform(rec.tuple);
      const jp = this.joinPiece(rec.tuple, root);
      if (jp) {
        const j = grid.resolve(jp);
        col.items.push({ uid, meshId: this.idOf(this.tinted(ref, rec.tuple, this.lib.joinMesh(ref, col.lod, j.shape, jp.halfM))), xf: xformOf({ ...t, yaw: j.yaw }) });
      } else col.items.push({ uid, meshId: this.idOf(this.tinted(ref, rec.tuple, this.lib.mesh(ref, col.lod, undefined, looks.byUid.get(uid)))), xf: xformOf(t) });
      if (performance.now() >= deadline) break;
    }
    const ms = performance.now() - t0;
    this.timing.collectMax = Math.max(this.timing.collectMax, ms);
    this.noteTiming(ms);
    return col.i >= col.uids.length;
  }

  private submitCollected(col: Collect): void {
    const tag = { key: col.c.key, version: col.version, lod: col.lod };
    this.inflight.set(`${tag.key}:${tag.lod}`, tag.version);
    if (col.items.length === 0) {
      this.readyQueue.push({ id: ++this.jobSeq, tag, positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), indices: new Uint32Array(0), ranges: new Int32Array(0), tris: 0, maxY: 0, missing: 0 });
      return;
    }
    const far = col.lod === 2;
    this.merger.submit(packJob(++this.jobSeq, tag, col.items, far ? FAR_CELL_M : 0, far ? farTrisPerChunk(this.budget.farTris, this.chunks.size) : 0));
  }

  /**
   * Sıradaki iş: önce görünür chunk'ın istenen ayrıntısı (yakın olan önce, seçili olan en önce),
   * sonra uzak parçalar (görünür olan önce). Görünmeyen chunk'ın ayrıntılı varyantı kurulmaz.
   */
  private pickTask(): { c: Chunk; lod: Detail } | null {
    let best: { c: Chunk; lod: Detail } | null = null;
    let bestScore = Infinity;
    for (const c of this.chunks.values()) {
      const pinned = this.pinnedChunk === c.key;
      if (c.want < 2 && (c.visible || pinned)) {
        const v = c.variants[c.want as 0 | 1];
        if ((!v || v.version !== c.version) && this.inflight.get(`${c.key}:${c.want}`) !== c.version) {
          const score = pinned ? -1 : c.dist;
          if (score < bestScore) {
            bestScore = score;
            best = { c, lod: c.want };
          }
        }
      }
      if ((!c.far || c.far.version !== c.version) && this.inflight.get(`${c.key}:2`) !== c.version) {
        // Ayrıntılı iş yoksa uzak parça; görünmeyenler en sonda.
        const score = 1e6 + (c.visible ? 0 : 1e6) + c.dist;
        if (score < bestScore) {
          bestScore = score;
          best = { c, lod: 2 };
        }
      }
    }
    return best;
  }

  private apply(r: MergeResult): void {
    const key = `${r.tag.key}:${r.tag.lod}`;
    if (this.inflight.get(key) !== r.tag.version) return;
    this.inflight.delete(key);
    const c = this.chunks.get(r.tag.key);
    if (!c || c.version !== r.tag.version) return;
    const t0 = performance.now();
    if (r.tag.lod === 2) {
      c.far = { version: r.tag.version, tris: r.tris };
      this.far.setPiece(c.key * 2, c.key, r.tris > 0 ? { positions: r.positions, normals: r.normals, uvs: r.uvs, indices: r.indices } : null);
      this.notePerObj(c, 2, r.tris);
    } else {
      const lod = r.tag.lod as 0 | 1;
      c.variants[lod]?.mesh?.dispose();
      const v: Variant = { mesh: null, version: r.tag.version, indices: r.indices, ranges: rangesToMap(r.ranges), tris: r.tris, masked: new Set(), usedFrame: this.frame };
      if (r.tris > 0) {
        const mesh = new Mesh(`objs_${c.key}_l${lod}`, this.scene);
        mesh.setVerticesData(VertexBuffer.PositionKind, r.positions, false);
        mesh.setVerticesData(VertexBuffer.NormalKind, r.normals, false);
        mesh.setVerticesData(VertexBuffer.UVKind, r.uvs, false);
        const hide = [...this.hidden].filter((u) => v.ranges.has(u));
        mesh.setIndices(hide.length ? maskRanges(r.indices, v.ranges, hide) : r.indices, null, true);
        mesh.material = this.material;
        mesh.receiveShadows = true;
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
        mesh.doNotSyncBoundingInfo = true;
        mesh.setEnabled(false);
        if (lod === 0) this.casters?.add(mesh);
        v.mesh = mesh;
      }
      c.variants[lod] = v;
      c.maxY = Math.max(DEFAULT_MAX_Y * 0.5, r.maxY) + 1;
      this.notePerObj(c, lod, r.tris);
      this.casters?.invalidate();
    }
    const ms = performance.now() - t0;
    this.timing.applyMax = Math.max(this.timing.applyMax, ms);
    this.noteTiming(ms, true);
    this.show(c);
  }

  private notePerObj(c: Chunk, lod: 0 | 1 | 2, tris: number): void {
    const m = this.index.members.get(c.key)?.size ?? 0;
    if (m > 0 && tris > 0) this.perObj[lod] = this.perObj[lod] * 0.7 + (tris / m) * 0.3;
  }

  /** `ms`: ana iş parçacığı dilimi; `done`: biten bir birleştirme mi (sayaç yalnız bunları sayar). */
  private noteTiming(ms: number, done = false): void {
    this.timing.last = ms;
    this.timing.max = Math.max(this.timing.max, ms);
    if (done) this.timing.count++;
  }

  stats(): ObjectsStats {
    let shownMeshes = 0;
    let tris = 0;
    let pending = 0;
    for (const c of this.chunks.values()) {
      const v = c.shown !== null && c.shown < 2 ? c.variants[c.shown as 0 | 1] : null;
      if (v?.mesh) {
        shownMeshes++;
        tris += v.tris;
      }
      if (!c.far || c.far.version !== c.version) pending++;
      else if (c.want < 2 && (c.visible || this.pinnedChunk === c.key)) {
        const w = c.variants[c.want as 0 | 1];
        if (!w || w.version !== c.version) pending++;
      }
    }
    const fs = this.far.stats();
    return {
      objects: this.index.recs.size,
      chunks: this.chunks.size,
      shownMeshes,
      tris,
      pending: pending + (this.far.dirtyCount > 0 ? 1 : 0),
      lastRebuildMs: this.timing.last,
      maxRebuildMs: this.timing.max,
      rebuilds: this.timing.count,
      cache: this.lib.cache.size,
      lodScale: this.scaler.scale,
      farRegions: fs.regions,
      farTris: fs.tris,
      visibleChunks: this.visibleCount,
      inflight: this.inflight.size,
      offThread: this.merger.offThread,
      maxCollectMs: this.timing.collectMax,
      maxApplyMs: this.timing.applyMax,
      maxFarMs: this.timing.farMax,
    };
  }

  /** Bekleyen iş kalmayana kadar birleştir (kıyas ve açılış ölçümü için); eşzamanlı yoldan. */
  flushAll(camX: number, camY: number, camZ: number, overview: boolean): void {
    const saved = this.merger;
    this.merger = this.syncMerger;
    this.inflight.clear();
    this.readyQueue = [];
    this.col = null;
    this.sent.clear();
    try {
      for (let guard = 0; guard < 2000; guard++) {
        this.update(camX, camY, camZ, overview);
        if (this.stats().pending === 0) return;
      }
    } finally {
      this.merger = saved;
      this.sent.clear();
    }
  }

  resetTiming(): void {
    this.timing.last = 0;
    this.timing.max = 0;
    this.timing.count = 0;
    this.timing.collectMax = 0;
    this.timing.applyMax = 0;
    this.timing.farMax = 0;
  }

  dispose(): void {
    this.detach();
    this.creationLayer?.dispose();
    this.creationLayer = null;
    this.prints.dispose();
    for (const c of this.chunks.values()) for (const v of c.variants) v?.mesh?.dispose();
    this.chunks.clear();
    this.index.clear();
    this.far.clear(0);
    if (this.ownFar) this.far.dispose();
    if (this.merger !== this.syncMerger) this.merger.dispose();
  }
}
