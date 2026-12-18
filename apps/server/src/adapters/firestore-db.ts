import { Timestamp, type DocumentData, type Firestore, type Query } from "firebase-admin/firestore";
import type { getStorage } from "firebase-admin/storage";
import type { Blobs, Db, Doc, Tx, Where } from "../ports";
import { withTtl } from "../pure/retention";

type Bucket = ReturnType<ReturnType<typeof getStorage>["bucket"]>;

/** Admin SDK implementation: adapter code only; business logic uses the `ports.ts` interfaces. */

/**
 * Retention TTL field (`expireAt`): server logic works with numeric ms; the Firestore TTL policy requires a Timestamp. On write the numeric `expireAt`
 * is converted to a Timestamp (and auto-filled in collections that have a rule), and converted back to ms on read.
 */
const encode = (path: string, data: object, now: number): DocumentData => {
  const d = withTtl(path, data, now) as Record<string, unknown>;
  return typeof d["expireAt"] === "number" ? { ...d, expireAt: Timestamp.fromMillis(d["expireAt"]) } : d;
};
const encodePatch = (patch: Doc): Doc => (typeof patch["expireAt"] === "number" ? { ...patch, expireAt: Timestamp.fromMillis(patch["expireAt"]) } : patch);
const decode = <T>(data: DocumentData): T => {
  const e = data["expireAt"] as { toMillis?: () => number } | undefined;
  return (e && typeof e.toMillis === "function" ? { ...data, expireAt: e.toMillis() } : data) as T;
};

export class FirestoreDb implements Db {
  constructor(
    private readonly fs: Firestore,
    private readonly nowMs: () => number = () => Date.now(),
  ) {}

  async get<T = Doc>(path: string): Promise<T | undefined> {
    const s = await this.fs.doc(path).get();
    return s.exists ? decode<T>(s.data()!) : undefined;
  }
  async set(path: string, data: object): Promise<void> {
    await this.fs.doc(path).set(encode(path, data, this.nowMs()));
  }
  async update(path: string, patch: Doc): Promise<void> {
    await this.fs.doc(path).update(encodePatch(patch));
  }
  async delete(path: string): Promise<void> {
    await this.fs.doc(path).delete();
  }
  private apply(q: Query, where: readonly Where[]): Query {
    let out = q;
    for (const w of where) out = out.where(w.field, w.op, w.field === "expireAt" && typeof w.value === "number" ? Timestamp.fromMillis(w.value) : w.value);
    return out;
  }
  async query<T = Doc>(collection: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ id: string; data: T }>> {
    const s = await this.apply(this.fs.collection(collection), where).limit(limit).get();
    return s.docs.map((d) => ({ id: d.id, data: decode<T>(d.data()) }));
  }
  async queryGroup<T = Doc>(name: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ path: string; data: T }>> {
    const s = await this.apply(this.fs.collectionGroup(name), where).limit(limit).get();
    return s.docs.map((d) => ({ path: d.ref.path, data: decode<T>(d.data()) }));
  }
  runTransaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    return this.fs.runTransaction(async (t) => {
      const tx: Tx = {
        get: async <T = Doc>(path: string) => {
          const s = await t.get(this.fs.doc(path));
          return s.exists ? decode<T>(s.data()!) : undefined;
        },
        set: (path, data) => void t.set(this.fs.doc(path), encode(path, data, this.nowMs())),
        update: (path, patch) => void t.update(this.fs.doc(path), encodePatch(patch)),
        delete: (path) => void t.delete(this.fs.doc(path)),
      };
      return fn(tx);
    });
  }
  async deleteTree(path: string): Promise<number> {
    const ref = this.fs.doc(path);
    const existed = (await ref.get()).exists;
    await this.fs.recursiveDelete(ref);
    return existed ? 1 : 0;
  }
}

export class StorageBlobs implements Blobs {
  constructor(private readonly bucket: Bucket) {}

  async get(path: string): Promise<Uint8Array | undefined> {
    const f = this.bucket.file(path);
    const [exists] = await f.exists();
    if (!exists) return undefined;
    const [buf] = await f.download();
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  async put(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    await this.bucket.file(path).save(Buffer.from(bytes), { contentType, resumable: false });
  }
  async delete(path: string): Promise<void> {
    await this.bucket.file(path).delete({ ignoreNotFound: true });
  }
  async move(from: string, to: string): Promise<void> {
    await this.bucket.file(from).move(to);
  }
  async list(prefix: string): Promise<Array<{ path: string; updatedAt: number }>> {
    const [files] = await this.bucket.getFiles({ prefix });
    return files.map((f) => ({ path: f.name, updatedAt: Date.parse(f.metadata.updated ?? "") || 0 }));
  }
}
