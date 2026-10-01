import {
  CONFIRMABLE,
  footprintCells,
  islandIndex,
  spatialOf,
  validatePlacement,
  worldShape,
  type ContentLookup,
  type Store,
  type Transform,
  type ValidationResult,
} from "@minik/core";
import type { GestureMachine, Intent, Point, Target } from "@minik/input";
import {
  decodeCellKey,
  MIN_PICK_SIZE,
  MIN_PICK_SIZE_EASY,
  pickObject,
  PICK_TOLERANCE,
  PICK_TOLERANCE_EASY,
  PoseProjector,
  targetFrom,
  targetsFromIndex,
  tupleTransform,
  uidLookup,
  type CameraRig,
  type ConflictMark,
  type GhostView,
  type ObjectsView,
  type SelectionView,
} from "@minik/render";
import type { IslandObjectTuple } from "@minik/schema";

/**
 * Ada yerleştirme denetleyicisi (docs/19 §3.3–3.5, docs/15 §3.4): jest niyetlerini seçime,
 * hayalete ve komutlara çevirir. Geçersiz aday asla duruma yazılmaz; hayalet olarak kalır ve
 * düzeltmeler sunulur (plan §4.3).
 *
 * Arayüz katmanının kullandığı kesin API: beginPlace, confirm, cancel, applyFix, rotate,
 * duplicate, raise, remove, select, onStatus. `status` hayalet yokken "NONE", varken
 * doğrulayıcı durumudur (VALID, WARNING, OVERLAPPING, INTERSECTING, ...).
 */

export interface PlacementStatusInfo {
  status: string;
  /** Neden kodları (doğrulayıcı `reasons[].code` veya komut ret kodu). */
  reasons: string[];
  /** Tek dokunuş düzeltme türleri (`applyFix(index)` sırası): nudgeToValid | dropToGround | rotate90. */
  fixes: string[];
  selected: number | null;
  /** Yeni yerleştirilen nesnenin tanım kimliği (beginPlace / duplicate); taşımada null. */
  placing: string | null;
}

/** Sürüklenen nesnenin parmak üstü ofseti (docs/19 §3.2), dp. */
export const FINGER_OFFSET = 48;
export const FINGER_OFFSET_EASY = 64;
const OFFSET_RAMP_MS = 120;
const TOP_EDGE = 96;

interface Drag {
  t0: number;
  at: Point;
  grabX: number;
  grabZ: number;
  before: Transform;
}

interface Ghost {
  kind: "new" | "move";
  ref: string;
  uid: number | null;
  t: Transform;
  result: ValidationResult;
  carry: boolean;
  drag: Drag | null;
  /** Son komut reddinin kodları (ör. malzeme yetersiz). */
  rejected: string[];
}

export interface PlacementControllerOptions {
  store: Store;
  content: ContentLookup;
  rig: CameraRig;
  objects: ObjectsView;
  ghost: GhostView;
  selection: SelectionView;
  machine: GestureMachine;
  easy: boolean;
  /** Ekranın canlı boyutu (CSS px = dp). */
  viewport: () => { width: number; height: number };
  now?: () => number;
}

const copyT = (t: Transform): Transform => ({ pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] });
const sameT = (a: Transform, b: Transform) => a.pos[0] === b.pos[0] && a.pos[1] === b.pos[1] && a.pos[2] === b.pos[2] && a.yaw === b.yaw;
const wrapYaw = (y: number) => ((y % 360) + 360) % 360;

export class PlacementController {
  private selected: number | null = null;
  private ghost: Ghost | null = null;
  private readonly listeners = new Set<(s: PlacementStatusInfo) => void>();
  private readonly proj = new PoseProjector();
  private readonly unsub: () => void;
  private readonly now: () => number;
  private readonly snapU: number;

  constructor(private readonly o: PlacementControllerOptions) {
    this.now = o.now ?? (() => performance.now());
    this.snapU = o.easy ? 8 : 4;
    o.selection.onReleased = (uid) => {
      if (uid !== this.selected && uid !== this.movingUid()) o.objects.setHidden(uid, false);
    };
    this.unsub = o.store.subscribe(() => this.onState());
  }

  // ---------------------------------------------------------------- arayüz API'si

  /** Katalogdan yeni nesne: ekran ortasında hayalet; onay düğmesiyle yerleşir. */
  beginPlace(ref: string): void {
    const sp = spatialOf(this.o.content, ref);
    if (!sp) return;
    this.dropGhost();
    this.setSelected(null);
    const c = this.centerGround();
    const t: Transform = { pos: [c.x, 0, c.z], yaw: 0, scale: [4, 4, 4] };
    this.ghost = { kind: "new", ref, uid: null, t, result: { status: "VALID", reasons: [], fixes: [] }, carry: false, drag: null, rejected: [] };
    this.validate(false);
    this.autoNudge();
    this.refresh();
  }

  /** Hayaleti onayla (yalnızca VALID / WARNING / OVERLAPPING). */
  confirm(): void {
    const g = this.ghost;
    if (!g) return;
    this.validate(false);
    if (CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  /** Hayaleti bırak (taşımada nesne eski yerinde kalır); hayalet yoksa seçimi kaldır. */
  cancel(): void {
    this.o.machine.cancelCarry();
    if (this.ghost) this.dropGhost();
    else this.setSelected(null);
    this.refresh();
  }

  /** `fixes[index]` dönüşümünü uygula; taşımada geçerliyse tek komutla yazılır (docs/15 §3.5). */
  applyFix(index: number): void {
    const g = this.ghost;
    const fix = g?.result.fixes[index];
    if (!g || !fix) return;
    g.t = copyT(fix.transform);
    g.drag = null;
    g.carry = false;
    this.validate(false);
    if (g.kind === "move" && CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  /** Döndür: tanımın adımının 45'e yuvarlanmışı (çevir düğmesi adım başına bir dokunuş). */
  rotate(dir: 1 | -1): void {
    this.transformTarget((t, step) => ({ ...t, yaw: wrapYaw(t.yaw + dir * step) }));
  }

  /** Yükseklik (U). Zemin nesnesi için y != 0 FLOATING'dir; "yere indir" düzeltmesi gelir. */
  raise(dy: number): void {
    this.transformTarget((t) => ({ ...t, pos: [t.pos[0], Math.max(-64, Math.min(1023, t.pos[1] + Math.round(dy))), t.pos[2]] }));
  }

  /** Seçili nesnenin (veya yeni hayaletin) kopyası yanında hayalet olarak belirir. */
  duplicate(): void {
    const src = this.ghost ? { ref: this.ghost.ref, t: this.ghost.t } : this.selectedRefT();
    if (!src) return;
    const sp = spatialOf(this.o.content, src.ref);
    if (!sp) return;
    this.dropGhost();
    this.setSelected(null);
    const t = copyT(src.t);
    t.pos[0] += Math.max(16, sp.footprint.w * 16);
    t.pos[1] = 0;
    this.ghost = { kind: "new", ref: src.ref, uid: null, t, result: { status: "VALID", reasons: [], fixes: [] }, carry: false, drag: null, rejected: [] };
    this.validate(false);
    this.autoNudge();
    this.refresh();
  }

  /** Seçili nesneyi kaldır: "store" envantere (malzeme iadesi), "trash" Geri Dönüşüm Kutusu. */
  remove(mode: "store" | "trash"): void {
    if (this.ghost?.kind === "new") {
      this.cancel();
      return;
    }
    const uid = this.movingUid() ?? this.selected;
    if (uid === null) return;
    const res = this.o.store.dispatch({ type: "island.removeObjects", payload: { uids: [uid], mode } });
    if (!res.ok) {
      if (this.ghost) this.ghost.rejected = [res.code, ...res.reasons];
      this.refresh();
      return;
    }
    this.o.machine.cancelCarry();
    this.ghost = null;
    this.selected = null;
    this.o.selection.hide(true);
    this.o.objects.setHidden(uid, false);
    this.refresh();
  }

  select(uid: number | null): void {
    if (this.ghost) this.dropGhost();
    this.setSelected(uid);
    this.refresh();
  }

  onStatus(cb: (s: PlacementStatusInfo) => void): () => void {
    this.listeners.add(cb);
    cb(this.info());
    return () => this.listeners.delete(cb);
  }

  // ---------------------------------------------------------------- girdi

  /** Pointer iniş noktasında ne var (docs/19 §3.4 öncelik sırası). */
  classify(p: Point): Target {
    this.syncProjector();
    const ray = this.proj.ray(p.x, p.y);
    const opts = this.pickOpts();
    const g = this.ghost;
    if (g) {
      const sp = spatialOf(this.o.content, g.ref);
      if (sp && pickObject(ray, [targetFrom(-1, worldShape(sp, g.t), sp, g.t)], opts, this.proj, p)) return "selected";
    }
    const uid = this.pickAt(p);
    if (uid === null) return "ground";
    if (!g && uid === this.selected) return "selected";
    return "object";
  }

  /** Niyeti işle; kamera niyetleri (ve çift dokunuş odaklaması) çağırana kalır. */
  handleIntent(i: Intent): boolean {
    const now = this.now();
    switch (i.type) {
      case "tap":
        return this.onTap(i.at, i.target, i.double);
      case "object.pickup": {
        if (this.carryPending !== null) {
          this.startMove(this.carryPending, null, now, true);
          this.carryPending = null;
          return true;
        }
        const uid = this.pickAt(i.at);
        if (uid === null || this.ghost) return true;
        this.setSelected(uid);
        this.startMove(uid, i.at, now, false);
        return true;
      }
      case "object.drag.begin": {
        if (this.ghost) this.beginDrag(i.at, now);
        else if (this.selected !== null) this.startMove(this.selected, i.at, now, false);
        return true;
      }
      case "object.drag":
        if (this.ghost?.drag) this.dragTo(i.at, now);
        return true;
      case "object.drop": {
        const g = this.ghost;
        if (!g) return true;
        if (g.carry) {
          const gp = this.ground(i.at);
          if (gp) this.setPos(gp.x, gp.z);
          g.carry = false;
        } else if (g.drag) {
          this.dragTo(i.at, now);
        }
        g.drag = null;
        this.finishDrop();
        return true;
      }
      case "object.drag.cancel": {
        const g = this.ghost;
        if (!g) return true;
        if (g.kind === "move") {
          this.dropGhost();
        } else if (g.drag) {
          g.t = g.drag.before;
          g.drag = null;
          this.validate(false);
        }
        g.carry = false;
        this.refresh();
        return true;
      }
      default:
        return false;
    }
  }

  private carryPending: number | null = null;

  private onTap(at: Point, target: Target, double: boolean): boolean {
    if (double) return false; // ilk dokunuş zaten seçti; odaklama kameraya
    const g = this.ghost;
    if (target === "object") {
      // Hayalet varken başka nesneye dokunuş yok sayılır (docs/19 §3.4).
      if (g) return true;
      const uid = this.pickAt(at);
      this.setSelected(uid);
      if (uid !== null && this.o.easy) this.beginCarry(at, uid);
      this.refresh();
      return true;
    }
    if (target === "selected") {
      if (!g && this.selected !== null && this.o.easy) this.beginCarry(at, this.selected);
      return true;
    }
    // Zemin: hayalet varsa oraya taşı (dokun-bırak), yoksa seçimi bırak.
    if (g) {
      const gp = this.ground(at);
      if (gp) this.setPos(gp.x, gp.z);
      this.finishDrop();
      return true;
    }
    this.setSelected(null);
    this.refresh();
    return true;
  }

  /** Dokun-al (docs/19 satır 34): nesne ekran ortasında süzülür, sonraki dokunuş bırakır. */
  private beginCarry(at: Point, uid: number): void {
    this.carryPending = uid;
    for (const i of this.o.machine.beginCarry(at)) this.handleIntent(i);
    this.carryPending = null;
  }

  // ---------------------------------------------------------------- hayalet

  private startMove(uid: number, at: Point | null, now: number, carry: boolean): void {
    const tuple = this.tuple(uid);
    const ref = tuple ? this.o.store.getRoot().idTable[tuple[1]] : undefined;
    if (!tuple || !ref) return;
    this.selected = uid;
    const t = tupleTransform(tuple);
    this.ghost = {
      kind: "move",
      ref,
      uid,
      t: { pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] },
      result: { status: "VALID", reasons: [], fixes: [] },
      carry,
      drag: null,
      rejected: [],
    };
    if (at) this.beginDrag(at, now);
    this.validate(true);
    this.refresh();
  }

  private beginDrag(at: Point, now: number): void {
    const g = this.ghost;
    if (!g) return;
    const gp = this.ground(at);
    g.carry = false;
    g.drag = {
      t0: now,
      at,
      grabX: gp ? g.t.pos[0] / 16 - gp.x : 0,
      grabZ: gp ? g.t.pos[2] / 16 - gp.z : 0,
      before: copyT(g.t),
    };
  }

  /** Işın parmaktan değil ofsetli noktadan; ofset 120 ms'de gelir, üst kenarda söner (docs/19 §3.5). */
  private dragTo(at: Point, now: number): void {
    const g = this.ghost;
    const d = g?.drag;
    if (!g || !d) return;
    d.at = at;
    const full = this.o.easy ? FINGER_OFFSET_EASY : FINGER_OFFSET;
    const off = full * Math.min(1, (now - d.t0) / OFFSET_RAMP_MS) * Math.max(0, Math.min(1, at.y / TOP_EDGE));
    const gp = this.ground({ x: at.x, y: at.y - off });
    if (!gp) return;
    this.setPos(gp.x + d.grabX, gp.z + d.grabZ);
  }

  /** Konumu (m) ızgaraya oturt; nicemlenmiş dönüşüm değiştiyse hızlı doğrula (docs/15 §3.4.3). */
  private setPos(xm: number, zm: number): void {
    const g = this.ghost;
    if (!g) return;
    const q = (m: number) => Math.round((m * 16) / this.snapU) * this.snapU;
    const next: Transform = { ...g.t, pos: [q(xm), g.t.pos[1], q(zm)] };
    if (sameT(next, g.t)) return;
    g.t = next;
    g.rejected = [];
    this.validate(true);
    this.refresh();
  }

  private finishDrop(): void {
    const g = this.ghost;
    if (!g) return;
    this.validate(false);
    // Taşıma geçerliyse doğrudan yazılır; katalogdan yeni nesne onay ister (docs/19 §3.5).
    if (g.kind === "move" && CONFIRMABLE.has(g.result.status)) this.commit();
    else this.refresh();
  }

  private commit(): void {
    const g = this.ghost;
    if (!g) return;
    const s = this.o.store;
    if (g.kind === "new") {
      const res = s.dispatch({ type: "island.placeObject", payload: { ref: g.ref, pos: g.t.pos, yaw: g.t.yaw, scale: g.t.scale } });
      if (!res.ok) {
        g.rejected = [res.code, ...res.reasons];
        this.refresh();
        return;
      }
      const ev = res.events.find((e) => e.type === "island.objectPlaced");
      this.ghost = null;
      this.setSelected((ev?.data as { uid?: number } | undefined)?.uid ?? null);
    } else if (g.uid !== null) {
      const tuple = this.tuple(g.uid);
      if (tuple && sameT(tupleTransform(tuple) as Transform, g.t)) {
        this.ghost = null;
      } else {
        const res = s.dispatch({ type: "island.moveObjects", payload: { moves: [[g.uid, g.t.pos[0], g.t.pos[1], g.t.pos[2], g.t.yaw]] } });
        if (!res.ok) {
          g.rejected = [res.code, ...res.reasons];
          this.refresh();
          return;
        }
        this.ghost = null;
      }
    }
    this.o.machine.cancelCarry();
    this.refresh();
  }

  /** Hayaleti kaldır; taşınan nesne seçili değilse chunk'ta yeniden görünür. */
  private dropGhost(): void {
    const g = this.ghost;
    if (!g) return;
    this.ghost = null;
    if (g.kind === "move" && g.uid !== null && g.uid !== this.selected) this.o.objects.setHidden(g.uid, false);
  }

  /** Döndür/yükselt: hayalete veya seçili nesneye uygulanır; seçili nesnede geçerliyse tek komut. */
  private transformTarget(fn: (t: Transform, step: number) => Transform): void {
    const g = this.ghost;
    if (g) {
      g.t = fn(g.t, this.rotStep(g.ref));
      g.rejected = [];
      this.validate(false);
      this.refresh();
      return;
    }
    const sel = this.selectedRefT();
    if (!sel || this.selected === null) return;
    const t = fn(copyT(sel.t), this.rotStep(sel.ref));
    const v = validatePlacement(this.o.store.getRoot(), this.o.content, { ref: sel.ref, transform: t, movingUids: [this.selected] });
    if (CONFIRMABLE.has(v.status)) {
      const res = this.o.store.dispatch({ type: "island.moveObjects", payload: { moves: [[this.selected, t.pos[0], t.pos[1], t.pos[2], t.yaw]] } });
      if (res.ok) {
        this.refresh();
        return;
      }
    }
    // Geçersiz: nedenleri ve düzeltmeleri göstermek için taşıma hayaleti olur.
    this.ghost = { kind: "move", ref: sel.ref, uid: this.selected, t, result: v, carry: false, drag: null, rejected: [] };
    this.refresh();
  }

  private rotStep(ref: string): number {
    const step = spatialOf(this.o.content, ref)?.rotation.step ?? 90;
    return step >= 45 ? step : 45 % step === 0 ? 45 : step;
  }

  private autoNudge(): void {
    const g = this.ghost;
    if (!g || CONFIRMABLE.has(g.result.status)) return;
    const nudge = g.result.fixes.find((f) => f.kind === "nudgeToValid");
    if (!nudge) return;
    g.t = copyT(nudge.transform);
    this.validate(false);
  }

  private validate(fast: boolean): void {
    const g = this.ghost;
    if (!g) return;
    g.result = validatePlacement(this.o.store.getRoot(), this.o.content, { ref: g.ref, transform: g.t, movingUids: g.uid !== null ? [g.uid] : [] }, { fast });
  }

  // ---------------------------------------------------------------- görünüm ve durum

  private setSelected(uid: number | null): void {
    if (uid !== null && !this.tuple(uid)) uid = null;
    this.selected = uid;
  }

  private movingUid(): number | null {
    return this.ghost?.kind === "move" ? this.ghost.uid : null;
  }

  /** Görselleri (hayalet, seçim, gizli nesne) durumla eşitle ve dinleyicilere bildir. */
  private refresh(): void {
    const { objects, ghost: gv, selection } = this.o;
    const root = this.o.store.getRoot();
    const g = this.ghost;
    const moving = this.movingUid();
    const sel = this.selected;

    if (sel !== null && sel !== moving) {
      const tuple = this.tuple(sel);
      const ref = tuple ? root.idTable[tuple[1]] : undefined;
      if (tuple && ref) {
        objects.setHidden(sel, true);
        selection.show(sel, objects.meshFor(ref), tupleTransform(tuple));
      }
    } else {
      selection.hide(sel !== null && sel === moving);
    }
    if (moving !== null) objects.setHidden(moving, true);
    objects.setPinned(sel ?? moving);

    if (g) {
      const sp = spatialOf(this.o.content, g.ref);
      gv.show(objects.meshFor(g.ref), g.t);
      const cells = sp ? footprintCells(sp, g.t).map(decodeCellKey) : [];
      const bad: Array<[number, number]> = [];
      const conflicts: ConflictMark[] = [];
      const seen = new Set<number>();
      let key = "";
      for (const r of g.result.reasons) {
        if (r.cells && r.status !== "VALID") for (const c of r.cells) bad.push(decodeCellKey(c));
        if (r.otherUid !== undefined && !seen.has(r.otherUid)) {
          seen.add(r.otherUid);
          const t = this.tuple(r.otherUid);
          const ref = t ? root.idTable[t[1]] : undefined;
          const tone = r.status === "OVERLAPPING" || r.status === "WARNING" ? "warn" : "block";
          if (t && ref) conflicts.push({ geo: objects.meshFor(ref), t: tupleTransform(t), tone });
          key += `${r.otherUid}:${tone}:${t?.[2]},${t?.[4]},${t?.[5]};`;
        }
      }
      gv.setStatus(g.result.status, cells, bad);
      gv.setConflicts(conflicts, key);
    } else if (gv.isVisible) {
      gv.hide();
    }
    const s = this.info();
    for (const fn of this.listeners) fn(s);
  }

  private info(): PlacementStatusInfo {
    const g = this.ghost;
    return {
      status: g ? g.result.status : "NONE",
      reasons: g ? [...g.rejected, ...g.result.reasons.map((r) => r.code)] : [],
      fixes: g ? g.result.fixes.map((f) => f.kind) : [],
      selected: this.selected,
      placing: g?.kind === "new" ? g.ref : null,
    };
  }

  /** Durum değişti (komut, geri al, yükleme): seçim ve hayaleti eşitle. */
  private onState(): void {
    if (this.selected !== null && !this.tuple(this.selected)) {
      this.o.objects.setHidden(this.selected, false);
      this.selected = null;
    }
    const g = this.ghost;
    if (g?.kind === "move" && g.uid !== null && !this.tuple(g.uid)) this.ghost = null;
    if (this.ghost) this.validate(true);
    this.refresh();
  }

  /** Kare güncellemesi: taşıma (dokun-al) ekran ortasını izler, parmak ofseti rampası, animasyonlar. */
  update(dt: number): void {
    const g = this.ghost;
    const now = this.now();
    if (g?.carry) {
      const c = this.centerGround(false);
      this.setPos(c.x / 16, c.z / 16);
    } else if (g?.drag && now - g.drag.t0 <= OFFSET_RAMP_MS + 50) {
      this.dragTo(g.drag.at, now);
    }
    this.o.ghost.update(dt);
    this.o.selection.update(dt);
  }

  dispose(): void {
    this.unsub();
    this.listeners.clear();
  }

  // ---------------------------------------------------------------- yardımcılar

  private tuple(uid: number): IslandObjectTuple | undefined {
    return uidLookup(this.o.store.getRoot().islands[0]!.objects)(uid);
  }

  private selectedRefT(): { ref: string; t: Transform } | null {
    if (this.selected === null) return null;
    const tuple = this.tuple(this.selected);
    const ref = tuple ? this.o.store.getRoot().idTable[tuple[1]] : undefined;
    if (!tuple || !ref) return null;
    const t = tupleTransform(tuple);
    return { ref, t: { pos: [t.pos[0], t.pos[1], t.pos[2]], yaw: t.yaw, scale: [t.scale[0], t.scale[1], t.scale[2]] } };
  }

  private pickOpts() {
    return this.o.easy ? { tolerancePx: PICK_TOLERANCE_EASY, minSizePx: MIN_PICK_SIZE_EASY } : { tolerancePx: PICK_TOLERANCE, minSizePx: MIN_PICK_SIZE };
  }

  private syncProjector(): void {
    const vp = this.o.viewport();
    this.proj.set(this.o.rig.current, vp);
  }

  private pickAt(p: Point): number | null {
    this.syncProjector();
    const idx = islandIndex(this.o.store.getRoot(), this.o.content, 0);
    const moving = this.movingUid();
    const hit = pickObject(this.proj.ray(p.x, p.y), targetsFromIndex(idx), { ...this.pickOpts(), skip: (u) => u === moving }, this.proj, p);
    return hit?.uid ?? null;
  }

  /** Ekran noktasının zemin (y = 0) kesişimi, m; çizilen pozla (current) aynı. */
  private ground(p: Point): { x: number; z: number } | null {
    this.syncProjector();
    const r = this.proj.ray(p.x, p.y);
    if (r.d.y > -1e-4) return null;
    const t = -r.o.y / r.d.y;
    return { x: r.o.x + r.d.x * t, z: r.o.z + r.d.z * t };
  }

  /** Ekran ortasının zemin noktası (U, ızgaraya oturtulmuş). */
  private centerGround(snap = true): { x: number; z: number } {
    const vp = this.o.viewport();
    const gp = this.ground({ x: vp.width / 2, y: vp.height / 2 }) ?? { x: this.o.rig.current.tx, z: this.o.rig.current.tz };
    const q = (m: number) => (snap ? Math.round((m * 16) / this.snapU) * this.snapU : m * 16);
    return { x: q(gp.x), z: q(gp.z) };
  }
}
