/**
 * Recipe mesh cache: key `(recipeId, params, detail)`. Parameter order does not change the key;
 * empty parameters are the same as no parameters. Simple LRU (an accessed entry moves to the end).
 */

export function meshCacheKey(recipeId: string, params: Readonly<Record<string, number>> | undefined, detail: number): string {
  let p = "";
  if (params) {
    const keys = Object.keys(params).sort();
    p = keys.map((k) => `${k}=${params[k]}`).join(",");
  }
  return `${recipeId}|${p}|${detail}`;
}

export class MeshCache<T> {
  private readonly map = new Map<string, T>();
  hits = 0;
  misses = 0;

  constructor(private readonly max = 512) {}

  get(key: string, make: () => T): T {
    const v = this.map.get(key);
    if (v !== undefined) {
      this.hits++;
      this.map.delete(key);
      this.map.set(key, v);
      return v;
    }
    this.misses++;
    const made = make();
    this.map.set(key, made);
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
    return made;
  }

  has(key: string): boolean {
    return this.map.has(key);
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }
}
