import type { SocketEdge } from "@minik/schema";
import { cellsOf, partContact, type PartGeom } from "./geom";

/**
 * Bağlantı grafı ve destek (docs/15 §3.8–3.9). Düğüm: parça veya modül örneği; kenar: soket
 * eşleşmesi (saklanır) veya geometrik temas (türetilir). Kökler: zemine değenler ve
 * `selfSupported` parçalar. Destek bileşen düzeyindedir: bir bağlı bileşen kök içeriyorsa
 * tüm üyeleri desteklidir (BFS(kökler) ile aynı sonuç).
 *
 * Artımlı güncelleme yalnızca değişen parçaların komşularını ve dokunulan bileşenleri
 * yeniden gezer; kopya-yazma (copy-on-write) ile eski graf bozulmaz (reddedilen işlem
 * önbelleği kirletmez). Değişmez: artımlı = sıfırdan kurulan (özellik testi).
 */

export interface SupportGraph {
  readonly geoms: ReadonlyMap<number, PartGeom>;
  readonly contact: ReadonlyMap<number, ReadonlySet<number>>;
  readonly sock: ReadonlyMap<number, ReadonlySet<number>>;
  readonly grid: ReadonlyMap<number, readonly number[]>;
  readonly supported: ReadonlySet<number>;
  readonly edges: readonly SocketEdge[];
}

export type SupportStatus = "OK" | "UNSUPPORTED" | "FLOATING";

export const EMPTY_GRAPH: SupportGraph = { geoms: new Map(), contact: new Map(), sock: new Map(), grid: new Map(), supported: new Set(), edges: [] };

const edgeKey = (e: SocketEdge) => `${e[0]}:${e[1]}:${e[2]}:${e[3]}`;

function sockMap(edges: readonly SocketEdge[], geoms: ReadonlyMap<number, PartGeom>): Map<number, Set<number>> {
  const m = new Map<number, Set<number>>();
  const add = (a: number, b: number) => {
    let s = m.get(a);
    if (!s) m.set(a, (s = new Set()));
    s.add(b);
  };
  for (const [a, , b] of edges) {
    if (!geoms.has(a) || !geoms.has(b) || a === b) continue;
    add(a, b);
    add(b, a);
  }
  return m;
}

/**
 * Grafı günceller: `removed` parçaları çıkarır, `changed` (eklenen veya geometrisi değişen)
 * parçaları yeniden yerleştirir, soket kenarlarını `edges` ile değiştirir.
 */
export function updateGraph(g: SupportGraph, removed: readonly number[], changed: readonly PartGeom[], edges: readonly SocketEdge[]): SupportGraph {
  const geoms = new Map(g.geoms);
  const contact = new Map(g.contact);
  const grid = new Map(g.grid);
  const ownC = new Set<number>();
  const ownG = new Set<number>();
  const mutC = (p: number): Set<number> => {
    if (!ownC.has(p)) {
      contact.set(p, new Set(contact.get(p) ?? []));
      ownC.add(p);
    }
    return contact.get(p) as Set<number>;
  };
  const mutG = (cell: number): number[] => {
    if (!ownG.has(cell)) {
      grid.set(cell, [...(grid.get(cell) ?? [])]);
      ownG.add(cell);
    }
    return grid.get(cell) as number[];
  };
  const seeds = new Set<number>();
  const changedIds = new Set(changed.map((c) => c.pid));

  for (const p of [...removed, ...changedIds]) {
    const old = geoms.get(p);
    if (!old) continue;
    for (const n of contact.get(p) ?? []) {
      mutC(n).delete(p);
      seeds.add(n);
    }
    contact.delete(p);
    ownC.delete(p);
    for (const cell of cellsOf(old)) {
      const list = mutG(cell);
      const i = list.indexOf(p);
      if (i >= 0) list.splice(i, 1);
      if (list.length === 0) {
        grid.delete(cell);
        ownG.delete(cell);
      }
    }
    geoms.delete(p);
  }

  for (const c of changed) {
    geoms.set(c.pid, c);
    contact.set(c.pid, new Set());
    ownC.add(c.pid);
    for (const cell of cellsOf(c)) mutG(cell).push(c.pid);
    seeds.add(c.pid);
  }

  for (const c of [...changed].sort((a, b) => a.pid - b.pid)) {
    const cands = new Set<number>();
    for (const cell of cellsOf(c)) for (const q of grid.get(cell) ?? []) cands.add(q);
    for (const q of [...cands].sort((a, b) => a - b)) {
      if (q === c.pid || (changedIds.has(q) && q < c.pid)) continue;
      const lo = Math.min(q, c.pid);
      const hi = Math.max(q, c.pid);
      if (partContact(geoms.get(lo)!, geoms.get(hi)!)) {
        mutC(c.pid).add(q);
        mutC(q).add(c.pid);
      }
    }
  }

  const sock = sockMap(edges, geoms);
  const before = new Set(g.edges.map(edgeKey));
  const after = new Set(edges.map(edgeKey));
  for (const e of g.edges) if (!after.has(edgeKey(e))) seeds.add(e[0]).add(e[2]);
  for (const e of edges) if (!before.has(edgeKey(e))) seeds.add(e[0]).add(e[2]);

  const supported = new Set(g.supported);
  for (const p of removed) supported.delete(p);
  const visited = new Set<number>();
  for (const s of [...seeds].sort((a, b) => a - b)) {
    if (!geoms.has(s) || visited.has(s)) continue;
    const comp: number[] = [s];
    visited.add(s);
    let rooted = false;
    for (let i = 0; i < comp.length; i++) {
      const p = comp[i]!;
      const pg = geoms.get(p)!;
      if (pg.grounded || pg.self) rooted = true;
      for (const set of [contact.get(p), sock.get(p)]) {
        for (const n of set ?? []) {
          if (!visited.has(n)) {
            visited.add(n);
            comp.push(n);
          }
        }
      }
    }
    for (const p of comp) {
      if (rooted) supported.add(p);
      else supported.delete(p);
    }
  }
  return { geoms, contact, sock, grid, supported, edges: [...edges] };
}

/** Tam yeniden kurma (yükleme, içe aktarma, doğrulama). */
export function buildGraph(geoms: readonly PartGeom[], edges: readonly SocketEdge[]): SupportGraph {
  return updateGraph(EMPTY_GRAPH, [], geoms, edges);
}

export function degree(g: SupportGraph, pid: number): number {
  const s = new Set<number>([...(g.contact.get(pid) ?? []), ...(g.sock.get(pid) ?? [])]);
  return s.size;
}

/** derece 0 -> FLOATING, derece >= 1 ama köke yol yok -> UNSUPPORTED (docs/15 §3.6). */
export function statusOf(g: SupportGraph, pid: number): SupportStatus {
  if (g.supported.has(pid)) return "OK";
  return degree(g, pid) === 0 ? "FLOATING" : "UNSUPPORTED";
}

export interface SupportSummary {
  grounded: number[];
  unsupported: number[];
  floating: number[];
}

export function summarize(g: SupportGraph): SupportSummary {
  const grounded: number[] = [];
  const unsupported: number[] = [];
  const floating: number[] = [];
  for (const p of [...g.geoms.keys()].sort((a, b) => a - b)) {
    if (g.geoms.get(p)!.grounded) grounded.push(p);
    const st = statusOf(g, p);
    if (st === "UNSUPPORTED") unsupported.push(p);
    else if (st === "FLOATING") floating.push(p);
  }
  return { grounded, unsupported, floating };
}

/** Karşılaştırma için kanonik özet (özellik testleri: artımlı = sıfırdan). */
export function graphSignature(g: SupportGraph): string {
  const pairs = (m: ReadonlyMap<number, ReadonlySet<number>>) =>
    [...m.entries()]
      .flatMap(([a, s]) => [...s].filter((b) => a < b).map((b) => `${a}-${b}`))
      .sort()
      .join(",");
  return [pairs(g.contact), pairs(g.sock), [...g.supported].sort((a, b) => a - b).join(","), [...g.geoms.keys()].sort((a, b) => a - b).join(",")].join("|");
}
