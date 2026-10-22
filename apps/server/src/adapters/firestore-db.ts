import type { DocumentData, Firestore, Query } from "firebase-admin/firestore";
import type { getStorage } from "firebase-admin/storage";
import type { Blobs, Db, Doc, Tx, Where } from "../ports";

type Bucket = ReturnType<ReturnType<typeof getStorage>["bucket"]>;

/** Admin SDK uygulamasi: yalnizca baglayici kod; is mantigi `ports.ts` arayuzlerini kullanir. */

export class FirestoreDb implements Db {
  constructor(private readonly fs: Firestore) {}

  async get<T = Doc>(path: string): Promise<T | undefined> {
    const s = await this.fs.doc(path).get();
    return s.exists ? (s.data() as T) : undefined;
  }
  async set(path: string, data: object): Promise<void> {
    await this.fs.doc(path).set(data as DocumentData);
  }
  async update(path: string, patch: Doc): Promise<void> {
    await this.fs.doc(path).update(patch);
  }
  async delete(path: string): Promise<void> {
    await this.fs.doc(path).delete();
  }
  private apply(q: Query, where: readonly Where[]): Query {
    let out = q;
    for (const w of where) out = out.where(w.field, w.op, w.value);
    return out;
  }
  async query<T = Doc>(collection: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ id: string; data: T }>> {
    const s = await this.apply(this.fs.collection(collection), where).limit(limit).get();
    return s.docs.map((d) => ({ id: d.id, data: d.data() as T }));
  }
  async queryGroup<T = Doc>(name: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ path: string; data: T }>> {
    const s = await this.apply(this.fs.collectionGroup(name), where).limit(limit).get();
    return s.docs.map((d) => ({ path: d.ref.path, data: d.data() as T }));
  }
  runTransaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    return this.fs.runTransaction(async (t) => {
      const tx: Tx = {
        get: async <T = Doc>(path: string) => {
          const s = await t.get(this.fs.doc(path));
          return s.exists ? (s.data() as T) : undefined;
        },
        set: (path, data) => void t.set(this.fs.doc(path), data as DocumentData),
        update: (path, patch) => void t.update(this.fs.doc(path), patch),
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
