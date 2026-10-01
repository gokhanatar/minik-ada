import type { Log, PlacementStatus } from "@minik/core";

/**
 * GEÇİCİ: yerleştirme denetleyicisi başka görevde yazılıyor. Bu dosya aynı kamu API'sini
 * (beginPlace, confirm, cancel, applyFix, rotate, duplicate, raise, remove, select, onStatus)
 * taşır, durumu değiştirmez, her çağrıyı tanılamaya yazar. Gerçek denetleyici gelince
 * `mount-ui.ts` içindeki tek satır onunla değişir ve bu dosya silinir.
 */

export type StubFixKind = "nudgeToValid" | "dropToGround" | "rotate90";

export interface PlacementStatusEvent {
  mode: "idle" | "ghost" | "selected";
  ref: string | null;
  uid: number | null;
  status: PlacementStatus | null;
  fixes: { kind: StubFixKind }[];
  /** Seçili nesnenin ekran konumu (CSS px), biliniyorsa. */
  screen: { x: number; y: number } | null;
}

const IDLE: PlacementStatusEvent = { mode: "idle", ref: null, uid: null, status: null, fixes: [], screen: null };

export class PlacementStub {
  private state: PlacementStatusEvent = IDLE;
  private readonly listeners = new Set<(e: PlacementStatusEvent) => void>();

  constructor(private readonly log: Log) {}

  private emit(next: PlacementStatusEvent): void {
    this.state = next;
    for (const fn of this.listeners) fn(next);
  }

  private diag(ev: string, data: Record<string, string | number | boolean> = {}): void {
    this.log.event("placement_stub", ev, data);
  }

  beginPlace(ref: string): void {
    this.diag("beginPlace", { ref });
    this.emit({ ...IDLE, mode: "ghost", ref, status: "VALID" });
  }

  confirm(): void {
    this.diag("confirm", { mode: this.state.mode, ref: this.state.ref ?? "" });
    this.emit(IDLE);
  }

  cancel(): void {
    this.diag("cancel", { mode: this.state.mode });
    this.emit(IDLE);
  }

  applyFix(i: number): void {
    this.diag("applyFix", { i });
    if (this.state.fixes[i]) this.emit({ ...this.state, status: "VALID", fixes: [] });
  }

  rotate(dir: 1 | -1): void {
    this.diag("rotate", { dir });
  }

  duplicate(): void {
    this.diag("duplicate");
  }

  raise(dy: number): void {
    this.diag("raise", { dy });
  }

  remove(mode: "store" | "trash"): void {
    this.diag("remove", { mode });
    this.emit(IDLE);
  }

  select(uid: number | null): void {
    this.diag("select", { uid: uid ?? -1 });
    this.emit(uid === null ? IDLE : { ...IDLE, mode: "selected", uid, status: null });
  }

  onStatus(cb: (e: PlacementStatusEvent) => void): () => void {
    this.listeners.add(cb);
    cb(this.state);
    return () => this.listeners.delete(cb);
  }

  /** Yalnızca geliştirme: arayüz durumlarını tarayıcıda denemek için (`__minik.placement`). */
  debugStatus(status: PlacementStatus, fixes: StubFixKind[] = []): void {
    const mode = this.state.mode === "idle" ? "ghost" : this.state.mode;
    this.emit({ ...this.state, mode, status, fixes: fixes.map((kind) => ({ kind })) });
  }
}
