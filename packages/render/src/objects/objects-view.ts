import { Mesh, VertexBuffer, type Material, type Scene } from "@babylonjs/core";
import type { ContentLookup, DomainEvent } from "@minik/core";
import { colorSwaps, recolorMesh, type Detail, type Mesh as GeoMesh } from "@minik/geo";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { JoinGrid, type JoinPiece } from "./autojoin";
import { ChunkIndex } from "./chunk-index";
import { chunkCenter, chunkOfU, M_PER_U, tupleTransform, xformOf, type TransformU } from "./coords";
import { chooseLod, DEFAULT_LOD, type LodOptions } from "./lod";
import { maskRanges, mergeItems, type MergeItem } from "./merge";
import type { ShadowCasters } from "./shadow-casters";
import { VisualLibrary, tupleRef, type BuildingLook, type RecipeSource } from "./visual";
import { CreationLayer } from "../creation/creation-layer";
import type { CreationLibrary } from "../creation/library";

/**
 * Ada nesneleri görünümü (docs/37 §3.3, ADR 0001): durumdaki nesneler parsel (8x8 hücre) =
 * chunk başına birleşik mesh'e dönüşür. Chunk başına mesafe LOD'u (LOD0/LOD1, genel bakışta
 * LOD2); gölgeyi yalnızca görüş alanındaki LOD0 chunk'lar düşürür. Store olayları yalnızca
 * etkilenen chunk'ı kirletir; yeniden birleştirme kare bütçesiyle (kare başına en çok N chunk).
 * Yeni mesh hazır olana kadar eski mesh ekranda kalır; kaldırılan/taşınan nesne eski mesh'te
 * indeks aralığı dejenere edilerek anında gizlenir.
 */

export interface ObjectsViewOptions {
  recipes: RecipeSource;
  content: ContentLookup;
  casters?: ShadowCasters | null;
  /** Kare başına en çok yeniden birleştirilecek chunk varyantı. */
  rebuildPerFrame?: number;
  lod?: LodOptions;
  islandIx?: number;
}

interface Variant {
  mesh: Mesh | null;
  version: number;
  indices: Uint32Array;
  ranges: Map<number, [number, number]>;
  tris: number;
  /** Olayla kaldırılan/taşınan, henüz yeniden birleştirilmemiş nesneler. */
  masked: Set<number>;
}

interface Chunk {
  key: number;
  version: number;
  want: Detail;
  shown: Detail | null;
  variants: [Variant | null, Variant | null, Variant | null];
}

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
  private readonly timing = { last: 0, max: 0, count: 0 };
  private readonly content: ContentLookup;
  private readonly channelsOf = new Map<string, readonly number[]>();
  private readonly linearOf = new Map<string, { family: string; halfM: number } | null>();
  private join: { objects: readonly IslandObjectTuple[]; grid: JoinGrid } | null = null;
  /** Yaratımlar chunk birleşimine girmez: türü başına instanced katman (render/creation). */
  private creationLayer: CreationLayer | null = null;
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
    this.lodOpts = opts.lod ?? DEFAULT_LOD;
    this.islandIx = opts.islandIx ?? 0;
    this.casters = opts.casters ?? null;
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
      v = lin?.autoCorner && this.lib.hasParam(ref, "join") ? { family: lin.kind, halfM: (lin.pieceLenU / 2) * M_PER_U } : null;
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
        c = { key: k, version: 0, want: 0, shown: null, variants: [null, null, null] };
        this.chunks.set(k, c);
      }
      c.version++;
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

  /** Kare güncellemesi: olaysız değişimi yakala, LOD seç, bütçe kadar yeniden birleştir. */
  update(camX: number, camY: number, camZ: number, overview: boolean): void {
    if (!this.enabled) return;
    const objects = this.objects();
    if (objects !== this.lastObjects) {
      this.markDirty(this.index.diffAll(objects));
      this.lastObjects = objects;
    }
    const queue: Array<{ c: Chunk; lod: Detail; d: number }> = [];
    for (const c of this.chunks.values()) {
      if (!this.index.members.has(c.key)) {
        for (let i = 0; i < 3; i++) {
          c.variants[i]?.mesh?.dispose();
          c.variants[i] = null;
        }
        this.chunks.delete(c.key);
        continue;
      }
      const [cx, cz] = chunkCenter(c.key);
      const d = Math.hypot(cx - camX, camY, cz - camZ);
      const pinned = this.pinnedChunk === c.key;
      c.want = chooseLod(d, c.shown, overview, pinned, this.lodOpts);
      const v = c.variants[c.want];
      if (!v || v.version !== c.version) queue.push({ c, lod: c.want, d: pinned ? -1 : d });
      this.show(c);
    }
    queue.sort((a, b) => a.d - b.d);
    const root = this.source();
    for (let i = 0; i < queue.length && i < this.perFrame && root; i++) {
      const { c, lod } = queue[i]!;
      this.build(c, lod, root);
      this.show(c);
    }
    this.creationLayer?.update(root, objects, this.hidden, this.hiddenRev, [camX, camY, camZ], overview);
  }

  /** İstenen varyant tazeyse onu, değilse elde olanı (eski de olsa) göster: boş kare yok. */
  private show(c: Chunk): void {
    const want = c.variants[c.want];
    let pick: Detail | null = null;
    if (want && want.version === c.version) pick = c.want;
    else if (c.shown !== null && c.variants[c.shown]) pick = c.shown;
    else {
      for (const l of [c.want, 0, 1, 2] as Detail[]) {
        if (c.variants[l]) {
          pick = l;
          break;
        }
      }
    }
    for (let l = 0; l < 3; l++) {
      const v = c.variants[l];
      if (!v) continue;
      v.mesh?.setEnabled(l === pick);
      // Bayat ve gösterilmeyen varyant bellekte tutulmaz.
      if (l !== pick && v.version !== c.version) {
        v.mesh?.dispose();
        c.variants[l] = null;
      }
    }
    c.shown = pick;
  }

  private build(c: Chunk, lod: Detail, root: SaveRoot): void {
    const t0 = performance.now();
    c.variants[lod]?.mesh?.dispose();
    const items: MergeItem[] = [];
    const members = this.index.members.get(c.key);
    if (members) {
      const grid = this.joinGrid(root);
      const looks = this.lookTable(root);
      for (const uid of members) {
        const rec = this.index.recs.get(uid);
        // Yaratım kopyaları (ref < 0) CreationLayer'da instanced çizilir.
        const ref = rec && rec.tuple[1] >= 0 ? root.idTable[rec.tuple[1]] : undefined;
        if (!rec || !ref) continue;
        const t = tupleTransform(rec.tuple);
        const jp = this.joinPiece(rec.tuple, root);
        if (jp) {
          const j = grid.resolve(jp);
          items.push({ uid, mesh: this.tinted(ref, rec.tuple, this.lib.joinMesh(ref, lod, j.shape, jp.halfM)), xf: xformOf({ ...t, yaw: j.yaw }) });
        } else items.push({ uid, mesh: this.tinted(ref, rec.tuple, this.lib.mesh(ref, lod, undefined, looks.byUid.get(uid))), xf: xformOf(t) });
      }
    }
    const merged = mergeItems(items);
    const v: Variant = { mesh: null, version: c.version, indices: merged.indices, ranges: merged.ranges, tris: merged.tris, masked: new Set() };
    if (merged.tris > 0) {
      const mesh = new Mesh(`objs_${c.key}_l${lod}`, this.scene);
      mesh.setVerticesData(VertexBuffer.PositionKind, merged.positions, false);
      mesh.setVerticesData(VertexBuffer.NormalKind, merged.normals, false);
      mesh.setVerticesData(VertexBuffer.UVKind, merged.uvs, false);
      const hide = [...this.hidden].filter((u) => merged.ranges.has(u));
      mesh.setIndices(hide.length ? maskRanges(merged.indices, merged.ranges, hide) : merged.indices, null, true);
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
    this.casters?.invalidate();
    const ms = performance.now() - t0;
    this.timing.last = ms;
    this.timing.max = Math.max(this.timing.max, ms);
    this.timing.count++;
  }

  stats(): ObjectsStats {
    let shownMeshes = 0;
    let tris = 0;
    let pending = 0;
    for (const c of this.chunks.values()) {
      const v = c.shown !== null ? c.variants[c.shown] : null;
      if (v?.mesh) {
        shownMeshes++;
        tris += v.tris;
      }
      const w = c.variants[c.want];
      if (!w || w.version !== c.version) pending++;
    }
    return {
      objects: this.index.recs.size,
      chunks: this.chunks.size,
      shownMeshes,
      tris,
      pending,
      lastRebuildMs: this.timing.last,
      maxRebuildMs: this.timing.max,
      rebuilds: this.timing.count,
      cache: this.lib.cache.size,
    };
  }

  /** Bekleyen iş kalmayana kadar birleştir (kıyas ve açılış ölçümü için). */
  flushAll(camX: number, camY: number, camZ: number, overview: boolean): void {
    for (let guard = 0; guard < 200; guard++) {
      this.update(camX, camY, camZ, overview);
      if (this.stats().pending === 0) return;
    }
  }

  resetTiming(): void {
    this.timing.last = 0;
    this.timing.max = 0;
    this.timing.count = 0;
  }

  dispose(): void {
    this.detach();
    this.creationLayer?.dispose();
    this.creationLayer = null;
    for (const c of this.chunks.values()) for (const v of c.variants) v?.mesh?.dispose();
    this.chunks.clear();
    this.index.clear();
  }
}
