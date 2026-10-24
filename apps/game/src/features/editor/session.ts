import { creationGeoms, creationSupport, MAGNET_EASY, snapPart, type Magnet, type PartGeom, type PartXf, type SnapKind, type Store } from "@minik/core";
import type { ContentDb } from "@minik/content";
import type { Creation, CreationPartTuple } from "@minik/schema";
import * as E from "@minik/ui/editor";

/**
 * Kolay Yapı oturumu (docs/14 §3.3, §3.15, §3.20, docs/15 §3.10): saf mantık, Babylon yok.
 * Her düzenleme çekirdek komuttur (`creation.*`, editör geri al yığını); burada yalnızca niyetten
 * komuta çeviri vardır: soket mıknatısı (`snapPart`, Kolay kademe), "dokun-ekle", yere indirme,
 * bütçe, destek ve Bitir. "Yanlış" yapılamaz: reddedilen eylem sessizce eski hâle döner
 * (`nudge` artar, panel kısa sallanma oynatır), hata metni yoktur.
 */

type Vec3 = [number, number, number];

/** Kolay Yapı'nın hazır boyları (docs/14 §3.22 "K" sütunu; malzemeli tabela/bayrak yerine bedelsiz balon). */
const KOLAY: readonly { key: string; ref: string; scale?: Vec3 }[] = [
  { key: "block", ref: "part.prim.block_01" },
  { key: "longblock", ref: "part.prim.block_01", scale: [8, 4, 4] },
  { key: "panel", ref: "part.prim.panel_01" },
  { key: "cylinder", ref: "part.prim.cylinder_01" },
  { key: "wedge", ref: "part.prim.wedge_01" },
  { key: "dome", ref: "part.prim.dome_01" },
  { key: "wall", ref: "part.wall.plain_01" },
  { key: "window", ref: "part.wall.window_01" },
  { key: "door", ref: "part.wall.door_01" },
  { key: "gable", ref: "part.roof.gable_01" },
  { key: "cone", ref: "part.roof.cone_01" },
  { key: "post", ref: "part.post.round_01" },
  { key: "arch", ref: "part.post.arch_01" },
  { key: "platform", ref: "part.floor.platform_01" },
  { key: "stairs", ref: "part.floor.stairs_01" },
  { key: "balloon", ref: "part.magic.balloon_01" },
];

export interface ShelfEntry extends E.ShelfItem {
  scale: Vec3;
}

/** Bedelsiz (`free`) olmayan veya içerikte bulunmayan boy rafa girmez: Kolay Yapı'da malzeme sorusu yoktur. */
export function kolayShelf(content: Pick<ContentDb, "get">): ShelfEntry[] {
  const out: ShelfEntry[] = [];
  for (const k of KOLAY) {
    const def = content.get<{ free?: boolean; nameKey?: string }>(k.ref);
    if (!def || def.free !== true) continue;
    out.push({ key: k.key, ref: k.ref, nameKey: k.key === "longblock" ? "ui.editor.part.longblock" : (def.nameKey ?? k.ref), scale: k.scale ?? [4, 4, 4] });
  }
  return out;
}

/** Atölye seviyesine göre parça bütçesi (`capacity["creation.maxParts"]`, docs/14 §3.15); bina yoksa 40. */
export function workshopMaxParts(content: Pick<ContentDb, "get">, level: number): number {
  const def = content.get<{ levels?: { capacity?: Record<string, number> }[] }>("bld.home.workshop_01");
  const lv = def?.levels;
  if (!lv || lv.length === 0) return 40;
  const n = lv[Math.min(Math.max(level, 1), lv.length) - 1]?.capacity?.["creation.maxParts"];
  return typeof n === "number" && n > 0 ? n : 40;
}

/** Yakalama yarıçapı (U): Kolay Yapı'da 28 dp ~ 1.5 hücre; çekirdek geniş faz kapısı 48 U. */
export const SOCKET_RADIUS = 24;
const CELL = 16;

/** Ekran ışınının bulduğu nokta: zemin, parçanın üst yüzü veya yan yüzü (U, normal tamsayı). */
export interface Hit {
  point: Vec3;
  normal: Vec3;
}

export interface Preview {
  xf: PartXf;
  kind: SnapKind;
  pair: { s: number; pid: number; t: number } | undefined;
}

export interface SessionDeps {
  store: Store;
  content: ContentDb;
  /** Yeni taslak için bütçe (Atölye seviyesi). */
  maxParts: number;
  /** "free": Serbest Atölye'den açıldı; Bitir CP/EP vermez (docs/24 §3.2 kural 7). Varsayılan "island". */
  context?: "island" | "free";
  /** Kameranın editör koordinatındaki konumu (U); "dokun-ekle" kameraya bakan yüzü seçer. */
  cameraPos?: () => Vec3 | null;
  log?: (ev: string, data: Record<string, string | number | boolean>) => void;
}

const round = (v: number) => Math.round(v);
const posKey = (t: CreationPartTuple) => `${t[2]},${t[3]},${t[4]}`;

/** mulberry32: tohumlu, belirleyici (çekirdek RNG durumu yazılmaz; kart çekmek kayda dokunmaz). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** İlham kartı (docs/14 §3.13): renk x parça x konu; son 5 kart dışlanır. Puansız, doğrulamasız. */
export function drawIdea(seed: number, n: number, parts: readonly string[], recent: readonly string[]): E.IdeaCard {
  const r = rng((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
  let card: E.IdeaCard = { tone: 0, part: parts[0] ?? "block", topic: E.PICTOGRAMS[0]! };
  for (let i = 0; i < 12; i++) {
    card = { tone: Math.floor(r() * E.TONE_COUNT), part: parts[Math.floor(r() * Math.max(1, parts.length))] ?? "block", topic: E.PICTOGRAMS[Math.floor(r() * E.PICTOGRAMS.length)]! };
    if (!recent.includes(`${card.tone}/${card.part}/${card.topic}`)) break;
  }
  return card;
}

export class EditorSession {
  selected: number | null = null;
  lastAdded: number | null = null;
  /** Renk önce seçilirse sonraki parçalar bu renkle gelir. */
  pendingColor: number | null = null;
  drag: E.DragKind = "none";
  snap: E.SnapHint = "none";
  nudge = 0;
  idea: E.IdeaCard | null = null;
  readonly shelf: ShelfEntry[];
  /** Mıknatıs ve yere indirme kademeye göre değişir (editor-tools yazar; Kolay: yerde, 1 hücre, 90 derece). */
  magnet: Magnet = MAGNET_EASY;
  groundNew = true;
  private undoN = 0;
  private redoN = 0;
  private ideaN = 0;
  private recentIdeas: string[] = [];

  private constructor(
    private readonly d: SessionDeps,
    readonly id: number,
  ) {
    this.shelf = kolayShelf(d.content);
  }

  /**
   * Oturumu açar: `opts.creation` verilen bitmiş yaratımı yeniden açar (`creation.reopen`); yoksa
   * yarım kalmış en yeni taslağa devam eder; o da yoksa yeni taslak kurar (Kolay kademe).
   */
  static open(d: SessionDeps, opts: { creation?: number } = {}): EditorSession | null {
    const { store } = d;
    const root = store.getRoot();
    let id: number | null = null;
    if (opts.creation !== undefined) {
      const c = root.creations.find((x) => x.id === opts.creation);
      if (c?.state === "finished") {
        const r = store.dispatch({ type: "creation.reopen", payload: { creation: c.id } });
        if (!r.ok) return null;
      }
      if (c) id = c.id;
    }
    if (id === null) {
      const drafts = root.creations.filter((c) => c.state === "draft");
      const pick = [...drafts].reverse().find((c) => c.parts.length > 0) ?? drafts[drafts.length - 1];
      id = pick?.id ?? null;
    }
    if (id === null) {
      const before = new Set(root.creations.map((c) => c.id));
      const r = store.dispatch({ type: "creation.create", payload: { maxParts: d.maxParts, tier: "easy" } });
      if (!r.ok) {
        d.log?.("create_rejected", { code: r.code });
        return null;
      }
      id = store.getRoot().creations.find((c) => !before.has(c.id))?.id ?? null;
    }
    return id === null ? null : new EditorSession(d, id);
  }

  creation(): Creation {
    return this.d.store.getRoot().creations.find((c) => c.id === this.id)!;
  }

  geoms(): PartGeom[] {
    return creationGeoms(this.d.store.getRoot(), this.d.content, this.creation());
  }

  /** Desteksiz (mor) parçalar; sıralı. */
  orphans(): number[] {
    const out: number[] = [];
    for (const [pid, st] of creationSupport(this.d.store.getRoot(), this.d.content, this.creation())) if (st !== "OK") out.push(pid);
    return out;
  }

  private tuple(pid: number): CreationPartTuple | undefined {
    return this.creation().parts.find((t) => t[0] === pid);
  }

  /** Serbest Atölye oturumu mu (Bitir ödülsüz, adaya hayalet yok). */
  get free(): boolean {
    return this.d.context === "free";
  }

  isFull(): boolean {
    const c = this.creation();
    return c.parts.length >= c.maxParts;
  }

  private bump(): void {
    this.nudge++;
  }

  /** Editör yığınına bir adım yazıldı (editor-tools kendi komutlarında da çağırır). */
  edited(): void {
    this.undoN = Math.min(200, this.undoN + 1);
    this.redoN = 0;
  }

  // --- Görünüm ---------------------------------------------------------------------

  view(): E.EditorView {
    const c = this.creation();
    const orphans = this.orphans().length;
    const sel = this.selected !== null ? this.tuple(this.selected) : undefined;
    const blocked: E.FinishBlock | null = c.parts.length === 0 ? "empty" : orphans > 0 ? "orphan" : null;
    return {
      shelf: this.shelf.map(({ key, ref, nameKey }) => ({ key, ref, nameKey })),
      parts: c.parts.length,
      max: c.maxParts,
      selected: sel !== undefined,
      color: sel ? sel[10] : this.pendingColor,
      canUndo: this.undoN > 0,
      canRedo: this.redoN > 0,
      orphans,
      canFinish: blocked === null,
      free: this.free,
      blocked,
      drag: this.drag,
      snap: this.snap,
      nudge: this.nudge,
      idea: this.idea,
      suggest: this.suggest(),
    };
  }

  /** Amblem önerisi: en çok kullanılan ailenin piktogramı + yapı + baskın renk tonuna göre ikincil (docs/14 §3.14). */
  suggest(): [string, string, string] {
    const c = this.creation();
    const fam = new Map<string, number>();
    for (const t of c.parts) {
      const ref = this.d.store.getRoot().idTable[t[1]] ?? "";
      const f = ref.split(".")[1] ?? "prim";
      fam.set(f, (fam.get(f) ?? 0) + 1);
    }
    const top = [...fam.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? "prim";
    const byFamily: Record<string, string> = { wall: "house", roof: "house", post: "tower", floor: "bridge", curve: "wave", magic: "cloud", fence: "flower", trim: "star", open: "house", prim: "ball" };
    const main = byFamily[top] ?? "star";
    const tone = c.parts.length ? Math.floor((c.parts[0]![10] ?? 0) / 4) % E.TONE_COUNT : 0;
    const tones = ["heart", "sun", "sun", "tree", "tree", "fish", "wave", "cloud", "moon", "flower", "cat", "star"];
    const pick = [main, tones[tone] ?? "sun", "spark"];
    const uniq: string[] = [];
    for (const p of pick) if (!uniq.includes(p)) uniq.push(p);
    for (const p of ["smile", "heart", "star"]) if (uniq.length < 3 && !uniq.includes(p)) uniq.push(p);
    return [uniq[0]!, uniq[1]!, uniq[2]!];
  }

  // --- Seçim -----------------------------------------------------------------------

  select(pid: number | null): void {
    this.selected = pid !== null && this.tuple(pid) ? pid : null;
  }

  // --- Mıknatıs --------------------------------------------------------------------

  /** Işın isabetinden ham konum (U): üst yüze oturur, yan yüzde bitişiğine kayar, yoksa zemin. */
  rawOf(hit: Hit): Vec3 {
    const [x, y, z] = hit.point;
    const [nx, ny, nz] = hit.normal;
    if (ny > 0) return [round(x), round(y), round(z)];
    if (nx !== 0 || nz !== 0) return [round(x + nx * 8), Math.max(0, round(y) - 8), round(z + nz * 8)];
    return [round(x), 0, round(z)];
  }

  /**
   * Soket mıknatısı + 1 hücre ızgara (Kolay kademe). Soket yoksa parça yere iner (otomatik
   * `dropToGround`): ham yükseklik yok sayılır.
   */
  previewAt(src: { key: string } | { pid: number }, raw: Vec3): Preview | null {
    const root = this.d.store.getRoot();
    const c = this.creation();
    let part: { ref: string } | { pid: number };
    let xf: PartXf;
    if ("pid" in src) {
      const t = this.tuple(src.pid);
      if (!t) return null;
      part = { pid: src.pid };
      xf = { pos: raw, yaw: t[5], tilt: t[6], scale: [t[7], t[8], t[9]] };
    } else {
      const it = this.shelf.find((s) => s.key === src.key);
      if (!it) return null;
      part = { ref: it.ref };
      xf = { pos: raw, yaw: 0, tilt: 0, scale: it.scale };
    }
    const res = snapPart({ root, content: this.d.content, creation: c, part, raw: xf, magnet: this.magnet, radius: { socket: SOCKET_RADIUS } });
    const out: PartXf = { pos: [res.transform.pos[0], res.transform.pos[1], res.transform.pos[2]], yaw: res.transform.yaw, tilt: res.transform.tilt, scale: res.transform.scale };
    if (res.kind !== "socket" && this.groundNew) out.pos[1] = 0;
    return { xf: out, kind: res.kind, pair: res.socketPair };
  }

  // --- Ekleme ----------------------------------------------------------------------

  private addCmd(it: ShelfEntry, p: Preview) {
    const c = this.creation();
    const colors = this.pendingColor;
    return {
      pid: c.nextPid,
      cmd: {
        type: "creation.addPart",
        payload: { creation: this.id, ref: it.ref, pos: p.xf.pos, yaw: p.xf.yaw, tilt: p.xf.tilt, scale: p.xf.scale, ...(colors !== null ? { colors: [colors, colors, colors] } : {}), ...(p.pair ? { link: [p.pair.s, p.pair.pid, p.pair.t] } : {}) },
      },
    };
  }

  /** Ön izlemeyi parça olarak bırakır. Reddedilirse eski hâl korunur. */
  addAt(key: string, p: Preview): boolean {
    const it = this.shelf.find((s) => s.key === key);
    if (!it) return false;
    if (this.isFull()) {
      this.bump();
      return false;
    }
    const { pid, cmd } = this.addCmd(it, p);
    const r = this.d.store.dispatch(cmd);
    if (!r.ok) {
      this.d.log?.("add_rejected", { code: r.code, ref: it.ref });
      this.bump();
      return false;
    }
    this.edited();
    this.selected = pid;
    this.lastAdded = pid;
    this.snap = p.kind === "socket" ? "socket" : "grid";
    return true;
  }

  /**
   * "Dokun-ekle" (docs/15 §3.10 Kolay farkı): seçili (yoksa son eklenen) parçanın kameraya en yakın
   * boş uyumlu soketine takılır; olmazsa ızgarada boş ilk hücreye konur.
   */
  tapAdd(key: string): boolean {
    const it = this.shelf.find((s) => s.key === key);
    if (!it) return false;
    if (this.isFull()) {
      this.bump();
      return false;
    }
    const geoms = this.geoms();
    const anchorPid = this.selected ?? this.lastAdded ?? geoms[geoms.length - 1]?.pid ?? null;
    const anchor = geoms.find((g) => g.pid === anchorPid);
    const tried = new Set<string>();
    const attempt = (raw: Vec3): boolean => {
      const p = this.previewAt({ key }, raw);
      if (!p) return false;
      const k = `${p.xf.pos.join(",")}/${p.xf.yaw}`;
      if (tried.has(k)) return false;
      tried.add(k);
      return this.addAt(key, p);
    };
    if (anchor) {
      const cam = this.d.cameraPos?.() ?? null;
      const used = new Map<number, number>();
      for (const e of this.creation().edges) {
        used.set(e[0] * 64 + e[1], (used.get(e[0] * 64 + e[1]) ?? 0) + 1);
        used.set(e[2] * 64 + e[3], (used.get(e[2] * 64 + e[3]) ?? 0) + 1);
      }
      const sockets = anchor.sockets
        .filter((s) => !s.disabled && s.ny >= 0 && (used.get(anchor.pid * 64 + s.ix) ?? 0) < s.capacity)
        .map((s) => {
          const d = cam ? Math.hypot(s.pos[0] - cam[0], s.pos[1] - cam[1], s.pos[2] - cam[2]) : 0;
          return { s, score: (s.ny === 1 ? -1e6 : 0) + d };
        })
        .sort((a, b) => a.score - b.score || a.s.ix - b.s.ix)
        .slice(0, 12);
      for (const { s } of sockets) {
        // Yatay soket: yeni parçanın merkezi soketin dışına bir yarım hücre; üst soket: üstüne.
        const raw: Vec3 = s.ny === 1 ? [s.pos[0], s.pos[1], s.pos[2]] : [s.pos[0] + Math.sin((s.ang * Math.PI) / 180) * 8, Math.max(0, s.pos[1] - 8), s.pos[2] + Math.cos((s.ang * Math.PI) / 180) * 8];
        const before = this.creation().parts.length;
        if (attempt([round(raw[0]), round(raw[1]), round(raw[2])]) && this.creation().parts.length > before) return true;
      }
    }
    // Izgara: orta tablanın çevresinde boş ilk hücre (sarmal).
    const occupied = new Set(geoms.filter((g) => g.aabb[1] === 0).flatMap((g) => cellsOf(g)));
    for (const [cx, cz] of spiral(64)) {
      if (occupied.has(`${cx},${cz}`)) continue;
      if (attempt([cx * CELL + 8, 0, cz * CELL + 8])) return true;
    }
    this.bump();
    return false;
  }

  // --- Taşıma, çevirme, silme, boyama -----------------------------------------------

  /** Seçili parçayı ön izlemeye taşır (bileşik jest = tek geri al). */
  moveTo(pid: number, p: Preview): boolean {
    const t = this.tuple(pid);
    if (!t) return false;
    const [x, y, z] = p.xf.pos;
    if (x === t[2] && y === t[3] && z === t[4] && p.xf.yaw === t[5]) return true;
    const payload = { creation: this.id, moves: [[pid, x, y, z, p.xf.yaw, p.xf.tilt, p.xf.scale[0], p.xf.scale[1], p.xf.scale[2]]], ...(p.pair ? { link: [pid, p.pair.s, p.pair.pid, p.pair.t] } : {}) };
    const r = this.d.store.dispatch({ type: "creation.transformParts", payload });
    if (!r.ok) {
      this.d.log?.("move_rejected", { code: r.code });
      this.bump();
      return false;
    }
    this.edited();
    this.snap = p.kind === "socket" ? "socket" : "grid";
    return true;
  }

  /** Çevir: yaw +90 derece. */
  rotate(): boolean {
    const pid = this.selected;
    const t = pid !== null ? this.tuple(pid) : undefined;
    if (!t) return false;
    const yaw = (t[5] + 90) % 360;
    const r = this.d.store.dispatch({ type: "creation.transformParts", payload: { creation: this.id, moves: [[t[0], t[2], t[3], t[4], yaw, t[6], t[7], t[8], t[9]]] } });
    if (!r.ok) {
      this.d.log?.("rotate_rejected", { code: r.code });
      this.bump();
      return false;
    }
    this.edited();
    return true;
  }

  remove(): boolean {
    const pid = this.selected;
    if (pid === null || !this.tuple(pid)) return false;
    const r = this.d.store.dispatch({ type: "creation.removeParts", payload: { creation: this.id, pids: [pid] } });
    if (!r.ok) {
      this.bump();
      return false;
    }
    this.edited();
    this.selected = null;
    if (this.lastAdded === pid) this.lastAdded = null;
    return true;
  }

  /** Boya: seçili parça boyanır; seçim yoksa sonraki parçalar bu renkle gelir. */
  paint(color: number): boolean {
    const pid = this.selected;
    if (pid === null || !this.tuple(pid)) {
      this.pendingColor = color;
      return true;
    }
    const r = this.d.store.dispatch({ type: "creation.setColor", payload: { creation: this.id, items: [[pid, 0, color]] } });
    if (!r.ok) {
      this.bump();
      return false;
    }
    this.edited();
    this.pendingColor = color;
    return true;
  }

  // --- Geri al / yinele -------------------------------------------------------------

  undo(): boolean {
    if (this.undoN <= 0) return false;
    const r = this.d.store.dispatch({ type: "history.undo", payload: { stack: "editor" } });
    if (!r.ok) {
      this.undoN = 0;
      this.bump();
      return false;
    }
    this.undoN--;
    this.redoN++;
    if (this.selected !== null && !this.tuple(this.selected)) this.selected = null;
    return true;
  }

  redo(): boolean {
    if (this.redoN <= 0) return false;
    const r = this.d.store.dispatch({ type: "history.redo", payload: { stack: "editor" } });
    if (!r.ok) {
      this.redoN = 0;
      this.bump();
      return false;
    }
    this.redoN--;
    this.undoN++;
    return true;
  }

  // --- Destek düzeltmeleri (docs/15 §3.8.4) ------------------------------------------

  /** Desteksiz parçaların hepsi kendi dikeyinde yere iner (tek geri al). */
  dropToGround(): boolean {
    const orphan = new Set(this.orphans());
    if (orphan.size === 0) return false;
    const moves = this.creation()
      .parts.filter((t) => orphan.has(t[0]))
      .map((t) => [t[0], t[2], 0, t[4], t[5], t[6], t[7], t[8], t[9]]);
    const r = this.d.store.dispatch({ type: "creation.transformParts", payload: { creation: this.id, moves } });
    if (!r.ok) {
      this.bump();
      return false;
    }
    this.edited();
    return true;
  }

  /** En alttaki desteksiz parçanın altına zemine kadar blok direk ekler (tek geri al). */
  addSupport(): boolean {
    const orphan = new Set(this.orphans());
    const low = this.geoms()
      .filter((g) => orphan.has(g.pid))
      .sort((a, b) => a.aabb[1] - b.aabb[1] || a.pid - b.pid)[0];
    const block = this.shelf.find((s) => s.key === "block");
    if (!low || !block) return false;
    const c = this.creation();
    const n = Math.ceil(low.aabb[1] / CELL);
    if (n <= 0 || c.parts.length + n > c.maxParts) {
      this.bump();
      return false;
    }
    const cx = Math.floor((low.aabb[0] + low.aabb[3]) / 2);
    const cz = Math.floor((low.aabb[2] + low.aabb[5]) / 2);
    const cmds = [];
    for (let i = 0; i < n; i++) {
      cmds.push({ type: "creation.addPart", payload: { creation: this.id, ref: block.ref, pos: [cx, i * CELL, cz], yaw: 0, tilt: 0, scale: [4, 4, 4], ...(this.pendingColor !== null ? { colors: [this.pendingColor, this.pendingColor, this.pendingColor] } : {}) } });
    }
    const r = this.d.store.dispatch({ type: "core.batch", payload: { commands: cmds } });
    if (!r.ok) {
      this.d.log?.("support_rejected", { code: r.code });
      this.bump();
      return false;
    }
    this.edited();
    return true;
  }

  // --- Fikir -----------------------------------------------------------------------

  drawIdea(): E.IdeaCard {
    const card = drawIdea(this.d.store.getRoot().meta.rng.seed, this.ideaN++, this.shelf.map((s) => s.key), this.recentIdeas);
    this.recentIdeas = [...this.recentIdeas, `${card.tone}/${card.part}/${card.topic}`].slice(-5);
    this.idea = card;
    return card;
  }

  // --- Bitir -----------------------------------------------------------------------

  /**
   * Bitir: amblem (`creation.rename`) -> `creation.finish`. Dönen değer yaratım kimliği; adaya hayalet olarak
   * çıkarmak özelliğin işidir. Ön koşul sağlanmıyorsa null (Bitir uyur, kamera engele bakar).
   */
  finish(emblem: readonly [string, string, string] | null): number | null {
    const v = this.view();
    if (!v.canFinish) {
      this.bump();
      return null;
    }
    const names = emblem ?? v.suggest;
    const r1 = this.d.store.dispatch({ type: "creation.rename", payload: { creation: this.id, emblem: names.map(E.emblemId) } });
    if (!r1.ok) this.d.log?.("emblem_rejected", { code: r1.code });
    const r2 = this.d.store.dispatch({ type: "creation.finish", payload: { creation: this.id, context: this.d.context ?? "island" } });
    if (!r2.ok) {
      this.d.log?.("finish_rejected", { code: r2.code });
      this.bump();
      return null;
    }
    return this.id;
  }

  /** Parça kayıtlarının konum imzası (sahne yalnızca değişeni yeniden kurar). */
  signature(): string {
    const c = this.creation();
    return c.parts.map((t) => `${t[0]}:${posKey(t)}:${t[5]}:${t[6]}:${t[7]}${t[8]}${t[9]}:${t[10]}${t[11]}${t[12]}:${t[1]}`).join("|");
  }
}

/** Parça ayak izinin kapladığı hücreler ("x,z"). */
function cellsOf(g: PartGeom): string[] {
  const out: string[] = [];
  const [x0, , z0, x1, , z1] = g.aabb;
  for (let cx = Math.floor(x0 / CELL); cx * CELL < x1; cx++) for (let cz = Math.floor(z0 / CELL); cz * CELL < z1; cz++) out.push(`${cx},${cz}`);
  return out;
}

/** Orta tabladan dışa doğru hücre sırası; tabla 8x8 hücre (64 hücre, belirleyici). */
function* spiral(max: number): Generator<[number, number]> {
  const cells: Array<[number, number, number]> = [];
  for (let cx = 0; cx < 8; cx++) for (let cz = 0; cz < 8; cz++) cells.push([cx, cz, (cx - 3.5) ** 2 + (cz - 3.5) ** 2]);
  cells.sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);
  for (const [cx, cz] of cells.slice(0, max)) yield [cx, cz];
}
