import { describe, expect, it } from "vitest";
import {
  bounds,
  buildRecipe,
  checkMesh,
  HANDLE_KINDS,
  hashMesh,
  PART_SOCKET_TYPES,
  RECIPE_ID_RE,
  runRecipe,
  socketOnHull,
  TRI_BUDGET,
  validateRecipe,
  type AxisDir,
  type Mesh,
  type Recipe,
} from "./index";

const mods = import.meta.glob<Recipe>("../../../assets/src/part.*.geo.ts", { eager: true, import: "default" });
const sources = import.meta.glob<string>("../../../assets/src/part.*.geo.ts", { eager: true, import: "default", query: "?raw" });

const entries = Object.entries(mods)
  .map(([path, recipe]) => ({ path, recipe, file: path.split("/").pop()!.replace(/\.geo\.ts$/, ""), source: sources[path] ?? "" }))
  .sort((a, b) => a.file.localeCompare(b.file));

/** docs/14 §3.22: 10 families, 60 parts. */
const EXPECTED = [
  ...["block", "panel", "cylinder", "sphere", "wedge", "dome", "cone", "pyramid", "ring", "capsule"].map((n) => `part.prim.${n}_01`),
  ...["panel", "pipe", "elbow", "corner", "halfpipe", "barrel"].map((n) => `part.curve.${n}_01`),
  ...["plain", "half", "window", "door", "corner", "parapet"].map((n) => `part.wall.${n}_01`),
  ...["gable", "shed", "hip", "cone", "dome", "flat", "ridge"].map((n) => `part.roof.${n}_01`),
  ...["round", "square", "beam", "brace", "arch", "base"].map((n) => `part.post.${n}_01`),
  ...["platform", "stairs", "ramp", "step", "balcony"].map((n) => `part.floor.${n}_01`),
  ...["door", "door_double", "window_square", "window_round", "shutter", "awning"].map((n) => `part.open.${n}_01`),
  ...["panel", "post", "gate", "chain"].map((n) => `part.fence.${n}_01`),
  ...["sign", "flag", "lantern", "planter", "wheel", "chimney"].map((n) => `part.trim.${n}_01`),
  ...["balloon", "cloud", "magnet", "rope"].map((n) => `part.magic.${n}_01`),
].sort();

/** Families whose x/z size at the default dimensions sits on a multiple of 4 U (grid). */
const GRID_FAMILIES = new Set(["prim", "wall", "floor", "post"]);

interface SocketMark {
  readonly id: string;
  readonly type: string;
  readonly pos: readonly [number, number, number];
  readonly normal: AxisDir;
}

function socketsOf(m: Mesh): SocketMark[] {
  return m.marks
    .filter((k) => k.kind === "socket")
    .map((k) => ({ id: k.id, type: String(k.data?.["type"]), pos: k.pos, normal: k.data?.["normal"] as AxisDir }));
}

/** Parameter extreme sets: each parameter alone at min/max, then all at min and all at max. */
function extremes(r: Recipe): Record<string, number>[] {
  const specs = Object.entries(r.params);
  const out: Record<string, number>[] = [];
  for (const [k, s] of specs) out.push({ [k]: s.min }, { [k]: s.max });
  out.push(Object.fromEntries(specs.map(([k, s]) => [k, s.min])), Object.fromEntries(specs.map(([k, s]) => [k, s.max])));
  return out;
}

/** When vertices at the same position are welded, is every edge in an even number of triangles (closed shells)? */
function oddEdges(m: Mesh): number {
  const P = m.positions;
  const ids = new Map<string, number>();
  const vid = (k: number) => {
    const s = `${Math.round(P[k * 3]! * 1e4)},${Math.round(P[k * 3 + 1]! * 1e4)},${Math.round(P[k * 3 + 2]! * 1e4)}`;
    let v = ids.get(s);
    if (v === undefined) {
      v = ids.size;
      ids.set(s, v);
    }
    return v;
  };
  const edges = new Map<string, number>();
  for (let t = 0; t < m.indices.length; t += 3) {
    const v = [vid(m.indices[t]!), vid(m.indices[t + 1]!), vid(m.indices[t + 2]!)];
    for (let k = 0; k < 3; k++) {
      const a = v[k]!, b = v[(k + 1) % 3]!;
      if (a === b) continue;
      const e = a < b ? `${a}-${b}` : `${b}-${a}`;
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  }
  let bad = 0;
  for (const c of edges.values()) if (c % 2 !== 0) bad++;
  return bad;
}

describe("60 yapı parçası", () => {
  it("docs/14 §3.22 listesi eksiksiz, kimlik = dosya adı", () => {
    expect(entries.map((e) => e.file)).toEqual(EXPECTED);
    for (const e of entries) {
      expect(e.recipe.id).toBe(e.file);
      expect(RECIPE_ID_RE.test(e.recipe.id)).toBe(true);
    }
  });

  for (const e of entries) {
    describe(e.file, () => {
      it("stil doğrulayıcıdan geçer (varsayılan parametreler)", () => {
        const v = validateRecipe(e.recipe, { source: e.source });
        expect(v.issues.filter((i) => i.level === "error")).toEqual([]);
        expect(v.ok).toBe(true);
      });

      it("tutamaçlar parametreye bağlı, türleri geçerli, en çok 6, tamsayı adımlı", () => {
        const hs = Object.entries(e.recipe.handles);
        expect(hs.length).toBeLessThanOrEqual(6);
        for (const [k, kind] of hs) {
          expect(HANDLE_KINDS).toContain(kind);
          const s = e.recipe.params[k]!;
          expect(s).toBeDefined();
          expect(s.min <= s.default && s.default <= s.max && s.step >= 1 && (s.default - s.min) % s.step === 0).toBe(true);
        }
      });

      it("soketler: şema tipi, benzersiz kimlik, 1..24 adet, sınır kutusunun normal yönündeki yüzünde", () => {
        for (const params of [{}, ...extremes(e.recipe)]) {
          const r = runRecipe(e.recipe, params, 0);
          const socks = socketsOf(r.mesh);
          const tag = `${e.file} ${JSON.stringify(params)}`;
          expect(socks.length, tag).toBeGreaterThanOrEqual(1);
          expect(socks.length, tag).toBeLessThanOrEqual(24);
          expect(new Set(socks.map((s) => s.id)).size, tag).toBe(socks.length);
          const b = bounds(r.mesh);
          for (const s of socks) {
            expect(PART_SOCKET_TYPES, tag).toContain(s.type);
            expect(socketOnHull(b, s), `${tag} ${s.id}`).toBe(true);
          }
        }
      });

      it("parametre uçlarında sağlam mesh, bütçe ve LOD sırası", () => {
        const budget = TRI_BUDGET[e.recipe.sizeClass];
        for (const params of extremes(e.recipe)) {
          const tag = `${e.file} ${JSON.stringify(params)}`;
          const t: number[] = [];
          for (const d of [0, 1, 2] as const) {
            const r = runRecipe(e.recipe, params, d);
            expect(checkMesh(r.mesh, `LOD${d}`), tag).toEqual([]);
            t.push(r.tris);
          }
          expect(t[0], tag).toBeLessThanOrEqual(budget);
          expect(t[1], tag).toBeLessThan(t[0]!);
          expect(t[1]! / t[0]!, tag).toBeLessThanOrEqual(0.4);
          expect(t[2], tag).toBeLessThanOrEqual(t[1]!);
        }
        for (const params of extremes(e.recipe).slice(-2)) {
          const v = validateRecipe(e.recipe, { params });
          expect(v.issues.filter((i) => ["S01", "S05", "S09", "S10", "S12"].includes(i.rule))).toEqual([]);
        }
      });

      it("kapalı kabuklar (açık kenar yok)", () => {
        expect(oddEdges(runRecipe(e.recipe, {}, 0).mesh)).toBe(0);
      });

      it("belirleyici: aynı girdi bayt-eşit", () => {
        for (const d of [0, 1, 2] as const) expect(runRecipe(e.recipe, {}, d).hash).toBe(runRecipe(e.recipe, {}, d).hash);
        expect(buildRecipe(e.recipe).meta).toEqual(buildRecipe(e.recipe).meta);
      });

      if (GRID_FAMILIES.has(e.file.split(".")[1]!)) {
        it("varsayılan boy ızgaraya oturur (x/z boyu 4 U katı)", () => {
          const { meta } = buildRecipe(e.recipe);
          for (const a of [0, 2]) expect((meta.visualBounds.max[a]! - meta.visualBounds.min[a]!) % 4).toBe(0);
          expect(meta.visualBounds.min[1]).toBe(0);
        });
      }
    });
  }

  it("farklı reçeteler farklı mesh üretir", () => {
    const hashes = new Set(entries.map((e) => hashMesh(runRecipe(e.recipe).mesh)));
    expect(hashes.size).toBe(entries.length);
  });
});
