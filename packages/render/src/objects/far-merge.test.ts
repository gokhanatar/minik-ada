import { describe, expect, it } from "vitest";
import { concatBuffers, decimateCluster, type Buffers } from "./decimate";
import { createMergeHandler, MeshRegistry, packJob, runMergeJob, rangesToMap, type MergeReply, type MeshData } from "./merge-core";
import { mergeItems } from "./merge";
import { SyncMerger, WorkerMerger, type MergePort } from "./merger";
import type { ObjectXform } from "./coords";

/** Horizontal grid of n x n squares (indexed, +y normal). */
function grid(n: number, size = 1): Buffers {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  for (let z = 0; z <= n; z++) {
    for (let x = 0; x <= n; x++) {
      positions.push(x * size, 0, z * size);
      normals.push(0, 1, 0);
      uvs.push(0.5, 0.5);
    }
  }
  const indices: number[] = [];
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const a = z * (n + 1) + x;
      indices.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices) };
}

const xf = (x = 0, z = 0): ObjectXform => ({ x, y: 0, z, cos: 1, sin: 0, sx: 1, sy: 1, sz: 1, yawRad: 0 });

describe("köşe kümeleme sadeleştirmesi", () => {
  it("ızgara üçgen sayısını belirgin azaltır, indeksler geçerli kalır", () => {
    const src = grid(16);
    const out = decimateCluster(src, 4);
    expect(out.indices.length).toBeLessThan(src.indices.length / 4);
    const nv = out.positions.length / 3;
    for (const i of out.indices) expect(i).toBeLessThan(nv);
    expect(out.indices.length % 3).toBe(0);
    expect(out.normals.length).toBe(out.positions.length);
    expect(out.uvs.length / 2).toBe(nv);
  });

  it("farklı yöne bakan yüzeyler aynı hücrede birleşmez (normal kovası)", () => {
    const src: Buffers = {
      positions: Float32Array.from([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0, 0, 0, 0.1, 0.1, 0, 0.1, 0, 0.1, 0.1]),
      normals: Float32Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]),
      uvs: new Float32Array(12),
      indices: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    };
    const out = decimateCluster(src, 10);
    expect(out.positions.length / 3).toBe(2);
  });

  it("hücre çok küçükse geometri korunur", () => {
    const src = grid(4);
    const out = decimateCluster(src, 0.01);
    expect(out.indices.length).toBe(src.indices.length);
  });

  it("indekssiz girdi (arazi) kabul edilir", () => {
    const src = grid(8);
    const flat: Buffers = {
      positions: new Float32Array(src.indices.length * 3),
      normals: new Float32Array(src.indices.length * 3),
      uvs: new Float32Array(src.indices.length * 2),
      indices: new Uint32Array(0),
    };
    for (let i = 0; i < src.indices.length; i++) {
      const v = src.indices[i]!;
      flat.positions.set(src.positions.subarray(v * 3, v * 3 + 3), i * 3);
      flat.normals.set(src.normals.subarray(v * 3, v * 3 + 3), i * 3);
    }
    const out = decimateCluster(flat, 2);
    expect(out.indices.length).toBeGreaterThan(0);
    expect(out.indices.length).toBeLessThan(src.indices.length);
  });

  it("concatBuffers: indeks kaydırır, aralıkları verir", () => {
    const a = grid(1);
    const b = grid(2);
    const { buf, ranges } = concatBuffers([
      { id: 10, buf: a },
      { id: 11, buf: b },
    ]);
    expect(ranges.get(10)).toEqual([0, a.indices.length]);
    expect(ranges.get(11)).toEqual([a.indices.length, b.indices.length]);
    expect(buf.indices.length).toBe(a.indices.length + b.indices.length);
    expect(Math.min(...buf.indices.slice(a.indices.length))).toBe(a.positions.length / 3);
  });
});

describe("birleştirme işi (worker ile eşzamanlı yedek aynı sonucu verir)", () => {
  const quad = grid(1) as unknown as MeshData;
  const tag = { key: 1, version: 1, lod: 0 };

  it("runMergeJob = mergeItems; aralıklar düz dizide taşınır", () => {
    const reg = new MeshRegistry();
    reg.set(5, quad);
    const job = packJob(1, tag, [
      { uid: 7, meshId: 5, xf: xf(0, 0) },
      { uid: 8, meshId: 5, xf: xf(3, 0) },
    ], 0);
    const r = runMergeJob(reg, job);
    const direct = mergeItems([
      { uid: 7, mesh: quad as never, xf: xf(0, 0) },
      { uid: 8, mesh: quad as never, xf: xf(3, 0) },
    ]);
    expect(Array.from(r.positions)).toEqual(Array.from(direct.positions));
    expect(Array.from(r.indices)).toEqual(Array.from(direct.indices));
    expect(rangesToMap(r.ranges)).toEqual(direct.ranges);
    expect(r.tris).toBe(4);
    expect(r.missing).toBe(0);
  });

  it("eksik mesh atlanır ve sayılır", () => {
    const reg = new MeshRegistry();
    const r = runMergeJob(reg, packJob(1, tag, [{ uid: 1, meshId: 99, xf: xf() }], 0));
    expect(r.missing).toBe(1);
    expect(r.tris).toBe(0);
  });

  it("decimate > 0: sadeleştirilmiş parça, aralık yok", () => {
    const reg = new MeshRegistry();
    reg.set(1, grid(16) as unknown as MeshData);
    const r = runMergeJob(reg, packJob(1, { ...tag, lod: 2 }, [{ uid: 1, meshId: 1, xf: xf() }], 4));
    expect(r.ranges.length).toBe(0);
    expect(r.tris).toBeLessThan(256 * 2);
  });

  it("SyncMerger bütçe içinde en az bir iş çalıştırır", () => {
    const m = new SyncMerger();
    m.register(5, quad);
    for (let i = 0; i < 3; i++) m.submit(packJob(i + 1, tag, [{ uid: i, meshId: 5, xf: xf() }], 0));
    expect(m.pending()).toBe(3);
    const done = m.poll(0);
    expect(done.length).toBeGreaterThanOrEqual(1);
    expect(m.poll(1000).length + done.length).toBe(3);
    expect(m.pending()).toBe(0);
  });
});

/** Fake worker: handles messages immediately and delivers the response without async. */
function fakePort(opts: { failJobs?: boolean } = {}): MergePort & { sent: unknown[]; crash(): void } {
  const handle = createMergeHandler();
  const port: MergePort & { sent: unknown[]; crash(): void } = {
    sent: [],
    onmessage: null,
    onerror: null,
    postMessage(msg) {
      port.sent.push(msg);
      if (opts.failJobs && msg.type === "job") {
        port.onmessage?.({ data: { type: "error", id: msg.job.id, error: "boom" } satisfies MergeReply });
        return;
      }
      const out = handle(msg);
      if (out) port.onmessage?.({ data: out.reply });
    },
    crash() {
      port.onerror?.({});
    },
    terminate() {},
  };
  return port;
}

describe("WorkerMerger", () => {
  const quad = grid(1) as unknown as MeshData;
  const tag = { key: 1, version: 1, lod: 0 };
  const job = (id: number) => packJob(id, tag, [{ uid: id, meshId: 1, xf: xf() }], 0);

  it("iş gönderir, sonucu poll ile verir; mesh bir kez kaydedilir", () => {
    const port = fakePort();
    const m = new WorkerMerger(port);
    m.register(1, quad);
    m.submit(job(1));
    m.submit(job(2));
    const out = m.poll(1);
    expect(out.map((r) => r.id).sort()).toEqual([1, 2]);
    expect(port.sent.filter((s) => (s as { type: string }).type === "mesh").length).toBe(1);
    expect(m.pending()).toBe(0);
    expect(m.offThread).toBe(true);
  });

  it("iş hatasında eşzamanlı yedeğe düşer", () => {
    const m = new WorkerMerger(fakePort({ failJobs: true }));
    m.register(1, quad);
    m.submit(job(1));
    const out = m.poll(100);
    expect(out.length).toBe(1);
    expect(out[0]!.tris).toBe(2);
  });

  it("worker çökerse bekleyen işler yedekte tamamlanır, sonraki işler de", () => {
    const port = fakePort();
    port.postMessage = (msg) => void port.sent.push(msg); // worker that never responds
    const m = new WorkerMerger(port);
    m.register(1, quad);
    m.submit(job(1));
    expect(m.pending()).toBe(1);
    port.crash();
    expect(m.broken).toBe(true);
    m.submit(job(2));
    const ids = m.poll(1000).map((r) => r.id).sort();
    expect(ids).toEqual([1, 2]);
  });
});
