import { CreationLibrary, drawPlan, groupCreations, ThumbnailService, ThumbResolver, VisualLibrary, type ThumbRendererLike } from "@minik/render/creation-bake";
import { creationFixture } from "@minik/testkit";
import { describe, expect, it } from "vitest";
import { recipeSource } from "../../scene/recipes";

/** İP-09 acceptance: the testkit creation fixture bakes correctly on the island, copies are a single draw, the catalog gets a thumbnail. */

const fx = creationFixture({ copies: 2 });
const root = () => fx.store.getRoot();
const lib = new CreationLibrary({ content: fx.content, recipes: recipeSource, getRoot: root });

describe("yaratım render hattı (testkit fikstürü)", () => {
  it("pişmiş mesh yaratım uzayına oturur; iç yüzey ayıklanır; bayrak hareketli düğüm", () => {
    const b = lib.bakedOf(fx.creation)!;
    expect(b).toBeDefined();
    expect(b.tris.lod0).toBeGreaterThan(0);
    expect(b.tris.culled).toBeGreaterThan(0);
    expect(b.moving).toHaveLength(1);
    expect(b.tris.lod1).toBeLessThanOrEqual(b.tris.lod0 + b.tris.moving);
    const vb = root().creations.find((c) => c.id === fx.creation)!.space!.visualBounds;
    const M = 1 / 16;
    // The visible bounds match core's space definition (0.3 m tolerance for bevel/flag allowance).
    expect(Math.abs(b.bounds.min[0] - vb.min[0] * M)).toBeLessThan(0.3);
    expect(Math.abs(b.bounds.max[0] - (vb.min[0] + vb.size[0]) * M)).toBeLessThan(0.3);
    expect(b.bounds.min[1]).toBeGreaterThanOrEqual(-0.01);
    expect(Math.abs(b.bounds.max[1] - (vb.min[1] + vb.size[1]) * M)).toBeLessThan(0.3);
  });

  it("aynı yaratımın kopyaları tek grup: 1 statik + 1 hareketli çizim çağrısı", () => {
    const groups = groupCreations(root().islands[0]!.objects);
    expect(groups.get(fx.creation)).toHaveLength(2);
    const plan = drawPlan(groups, (id) => lib.bakedOf(id)?.moving.length);
    expect(plan).toMatchObject({ groups: 1, instances: 2, staticDraws: 1, movingDraws: 1, drawCalls: 2 });
  });

  it("pişirme önbelleği: aynı anahtar yeniden pişirmez; anahtar bakedHash'e bağlı", () => {
    const before = lib.bakes;
    lib.bakedOf(fx.creation);
    lib.creationMesh(fx.ref, 0);
    expect(lib.bakes).toBe(before);
    const c = root().creations.find((x) => x.id === fx.creation)!;
    expect(lib.keyOfRef(fx.ref)).toContain(c.bakedHash!);
    expect(lib.cache.hits).toBeGreaterThan(0);
  });

  it("katalog küçük resim alır: dekor, bina, parça, karakter parçası, yaratım", () => {
    const visuals = new VisualLibrary(fx.content, { recipe: recipeSource.recipe, creations: lib });
    const drawable = (prefix: string) =>
      fx.content.withPrefix(prefix).find((id) => {
        const r = visuals.visual(id)?.recipeId;
        return !!r && !!recipeSource.recipe(r);
      })!;
    const refs = [drawable("deco"), drawable("bld"), "part.prim.block_01", fx.content.withPrefix("cpart")[0]!, fx.ref];
    for (const r of refs) expect(r).toBeTruthy();
    const resolver = new ThumbResolver({ content: fx.content, lib: visuals, creationKey: (r) => lib.keyOfRef(r), creationMesh: (r) => lib.creationMesh(r, 0) });
    const seen: string[] = [];
    const renderer: ThumbRendererLike = { capture: (key, mesh) => (mesh.indices.length > 0 ? (seen.push(key), `data:image/png;${key}`) : false) };
    const svc = new ThumbnailService({ resolver, renderer: () => renderer, perPump: 8 });
    let changed = 0;
    svc.onChange(() => changed++);
    expect(resolver.keyOf(fx.ref)).toContain(fx.ref);
    expect(resolver.resolve(fx.ref)?.mesh.indices.length).toBeGreaterThan(0);
    for (const r of refs) expect(svc.url(r, 128)).toBeNull();
    svc.pump();
    expect(changed).toBe(1);
    expect(Object.fromEntries(refs.map((r) => [r, /^data:image\/png;/.test(svc.url(r, 128) ?? "")]))).toEqual(Object.fromEntries(refs.map((r) => [r, true])));
    expect(seen).toHaveLength(refs.length);
  });
});
