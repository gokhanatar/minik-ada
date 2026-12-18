import { MeshRegistry, runMergeJob, type MergeJob, type MergeMessage, type MergeReply, type MergeResult, type MeshData } from "./merge-core";

/**
 * Merge backend: submit jobs, poll for finished ones. The synchronous fallback (tests, no Worker) runs
 * jobs on the main thread within the frame budget; the Worker backend moves jobs off the main thread
 * and, if it crashes, hands pending jobs to the synchronous fallback (the game does not stop).
 */

export interface MergeBackend {
  /** Whether it runs off the main thread. */
  readonly offThread: boolean;
  /** Registers mesh data once. */
  register(id: number, data: MeshData): void;
  submit(job: MergeJob): void;
  /** Finished jobs; the synchronous backend spends at most `budgetMs` (at least one job). */
  poll(budgetMs: number): MergeResult[];
  /** Number of submitted jobs not yet collected. */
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

/** Worker-like endpoint (a real `Worker` or a fake in tests). */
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
        // Job error: retry with the synchronous fallback (if the same error happens there too, the caller catches it).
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
