import { MeshRegistry, runMergeJob, type MergeJob, type MergeMessage, type MergeReply, type MergeResult, type MeshData } from "./merge-core";

/**
 * Birleştirme arka ucu: iş gönder, biteni sorgula. Eşzamanlı yedek (testler, Worker yok) işi
 * kare bütçesi içinde ana iş parçacığında çalıştırır; Worker arka ucu işi iş parçacığı dışına
 * alır ve çökerse bekleyen işleri eşzamanlı yedeğe devreder (oyun durmaz).
 */

export interface MergeBackend {
  /** İş parçacığı dışında mı çalışıyor. */
  readonly offThread: boolean;
  /** Mesh verisini bir kez kaydeder. */
  register(id: number, data: MeshData): void;
  submit(job: MergeJob): void;
  /** Biten işler; eşzamanlı arka uç en çok `budgetMs` harcar (en az bir iş). */
  poll(budgetMs: number): MergeResult[];
  /** Gönderilmiş, henüz alınmamış iş sayısı. */
  pending(): number;
  dispose(): void;
}

const now = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

export class SyncMerger implements MergeBackend {
  readonly offThread = false;
  private readonly reg = new MeshRegistry();
  private readonly queue: MergeJob[] = [];

  register(id: number, data: MeshData): void {
    this.reg.set(id, data);
  }

  submit(job: MergeJob): void {
    this.queue.push(job);
  }

  poll(budgetMs: number): MergeResult[] {
    const out: MergeResult[] = [];
    const t0 = now();
    while (this.queue.length > 0) {
      out.push(runMergeJob(this.reg, this.queue.shift()!));
      if (now() - t0 >= budgetMs) break;
    }
    return out;
  }

  pending(): number {
    return this.queue.length;
  }

  dispose(): void {
    this.queue.length = 0;
  }
}

/** Worker benzeri uç (gerçek `Worker` ya da testte sahte). */
export interface MergePort {
  postMessage(msg: MergeMessage, transfer?: Transferable[]): void;
  onmessage: ((e: { data: MergeReply }) => void) | null;
  onerror?: ((e: unknown) => void) | null;
  terminate?(): void;
}

export class WorkerMerger implements MergeBackend {
  readonly offThread = true;
  broken = false;
  private readonly inflight = new Map<number, MergeJob>();
  private readonly done: MergeResult[] = [];
  private readonly fallback = new SyncMerger();

  constructor(private readonly port: MergePort) {
    port.onmessage = (e) => {
      const r = e.data;
      if (r.type === "result") {
        this.inflight.delete(r.result.id);
        this.done.push(r.result);
      } else {
        // İş hatası: eşzamanlı yedekle yeniden dene (aynı hata orada da çıkarsa çağıran yakalar).
        const job = this.inflight.get(r.id);
        this.inflight.delete(r.id);
        if (job) this.fallback.submit(job);
      }
    };
    port.onerror = () => this.fail();
  }

  register(id: number, data: MeshData): void {
    this.fallback.register(id, data);
    if (!this.broken) this.port.postMessage({ type: "mesh", id, data });
  }

  submit(job: MergeJob): void {
    if (this.broken) return void this.fallback.submit(job);
    this.inflight.set(job.id, job);
    try {
      this.port.postMessage({ type: "job", job });
    } catch {
      this.inflight.delete(job.id);
      this.fallback.submit(job);
    }
  }

  poll(budgetMs: number): MergeResult[] {
    const out = this.done.splice(0);
    out.push(...this.fallback.poll(budgetMs));
    return out;
  }

  pending(): number {
    return this.inflight.size + this.fallback.pending();
  }

  private fail(): void {
    if (this.broken) return;
    this.broken = true;
    for (const job of this.inflight.values()) this.fallback.submit(job);
    this.inflight.clear();
    this.port.terminate?.();
  }

  dispose(): void {
    this.broken = true;
    this.inflight.clear();
    this.done.length = 0;
    this.fallback.dispose();
    this.port.terminate?.();
  }
}
