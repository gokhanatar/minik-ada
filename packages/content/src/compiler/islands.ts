import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ContentId, Deg, Emblem, int, ScaleQ, U, type Spatial } from "@minik/schema";
import { z } from "zod";
import type { Issue, SourceDef } from "./validate";

/**
 * Validation of embedded sample islands (docs/29 §3.2, docs/41 §3.10). Source: `packages/content/islands/<id>.json`.
 * The format matches `core/visit/sample.ts` (content cannot depend on core, so the schema is duplicated
 * here; testkit `sample-island.test.ts` checks that the two agree and that full placement is valid).
 */

const SampleObject = z.strictObject({
  ref: ContentId,
  pos: z.tuple([U, U, U]),
  yaw: Deg.default(0),
  scale: ScaleQ.default(4),
  colors: z.array(int().min(0).max(255)).max(3).default([]),
});

const SampleIsland = z.strictObject({
  id: z.string().regex(/^sample\.island\.[a-z][a-z0-9_]{1,31}_[0-9]{2}$/),
  formatVer: z.literal(1),
  since: z.string().regex(/^\d+\.\d+\.\d+$/),
  nameKey: z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/),
  emblem: Emblem,
  level: int().min(1).max(40),
  parcels: z.array(z.tuple([int().min(-6).max(5), int().min(-6).max(5)])).min(1).max(144),
  phase: z.string().max(32).optional(),
  objects: z.array(SampleObject).max(2_000),
});

const CELL = 16;
const PARCEL = 8;
const PLACEABLE = new Set(["deco", "part", "item", "bld"]);

export function loadIslandSources(dir: string): SourceDef[] {
  let names: string[];
  try {
    names = readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return [];
  }
  return names.map((n) => {
    try {
      return { file: `islands/${n}`, data: JSON.parse(readFileSync(join(dir, n), "utf8")) as unknown };
    } catch (e) {
      return { file: `islands/${n}`, data: { __parseError: String(e) } };
    }
  });
}

/** Footprint cells; only for yaw in multiples of 90 (otherwise the center cell). */
function cells(sp: Spatial, pos: readonly [number, number, number], yaw: number): [number, number][] {
  const w = sp.footprint.w * CELL;
  const d = sp.footprint.d * CELL;
  const [ox, oz] = sp.footprint.origin ?? [-w / 2, -d / 2];
  if (yaw % 90 !== 0) return [[Math.floor(pos[0] / CELL), Math.floor(pos[2] / CELL)]];
  const rot = (x: number, z: number): [number, number] => {
    switch (yaw) {
      case 90:
        return [z, -x];
      case 180:
        return [-x, -z];
      case 270:
        return [-z, x];
      default:
        return [x, z];
    }
  };
  const corners = [rot(ox, oz), rot(ox + w, oz + d)];
  const x0 = Math.min(corners[0]![0], corners[1]![0]) + pos[0];
  const x1 = Math.max(corners[0]![0], corners[1]![0]) + pos[0];
  const z0 = Math.min(corners[0]![1], corners[1]![1]) + pos[2];
  const z1 = Math.max(corners[0]![1], corners[1]![1]) + pos[2];
  const out: [number, number][] = [];
  for (let cx = Math.floor(x0 / CELL); cx * CELL < x1; cx++) for (let cz = Math.floor(z0 / CELL); cz * CELL < z1; cz++) out.push([cx, cz]);
  return out;
}

export function validateIslands(sources: readonly SourceDef[], defs: ReadonlyMap<string, { prefix: string; def: Record<string, unknown> }>): Issue[] {
  const issues: Issue[] = [];
  const seen = new Set<string>();
  for (const s of sources) {
    const parsed = SampleIsland.safeParse(s.data);
    if (!parsed.success) {
      for (const i of parsed.error.issues.slice(0, 5)) issues.push({ rule: "V-I01", file: s.file, message: `${i.path.join(".")}: ${i.message}` });
      continue;
    }
    const isl = parsed.data;
    const id = isl.id;
    const base = s.file.replace(/^.*[\\/]/, "").replace(/\.json$/, "");
    if (base !== id) issues.push({ rule: "V-I02", file: s.file, id, message: `dosya adı kimlikle aynı olmalı (${base})` });
    if (seen.has(id)) issues.push({ rule: "V-I02", file: s.file, id, message: "kimlik iki kez tanımlı" });
    seen.add(id);

    const open = new Set<string>();
    for (const [px, pz] of isl.parcels) {
      if (open.has(`${px},${pz}`)) issues.push({ rule: "V-I03", file: s.file, id, message: `parsel iki kez: ${px},${pz}` });
      open.add(`${px},${pz}`);
    }
    const occupied = new Map<string, number>();
    isl.objects.forEach((o, n) => {
      const entry = defs.get(o.ref);
      if (!entry || !PLACEABLE.has(entry.prefix)) {
        issues.push({ rule: "V-I04", file: s.file, id, message: `nesne ${n}: çözülmeyen veya yerleştirilemez atıf ${o.ref}` });
        return;
      }
      const def = entry.def as { origin?: string; pack?: string; colorChannels?: number; spatial?: Spatial };
      // A sample island does not sell through the showcase: free content only (docs/29 §3.2).
      if (def.origin === "paid" || (def.pack !== undefined && def.pack !== "core")) issues.push({ rule: "V-I05", file: s.file, id, message: `nesne ${n}: ücretli/paket içeriği örnek adada yasak (${o.ref})` });
      if (o.colors.length > 0 && o.colors.length !== def.colorChannels) issues.push({ rule: "V-I06", file: s.file, id, message: `nesne ${n}: renk sayısı ${def.colorChannels} olmalı` });
      const sp = def.spatial;
      if (!sp) return;
      if (sp.scaleClass === "FIXED" && o.scale !== 4) issues.push({ rule: "V-I06", file: s.file, id, message: `nesne ${n}: FIXED ölçek 4 olmalı` });
      if (sp.placementRule !== "ground" && sp.placementRule !== "free") issues.push({ rule: "V-I06", file: s.file, id, message: `nesne ${n}: örnek adada yalnızca zemin nesnesi (${sp.placementRule})` });
      for (const [cx, cz] of cells(sp, o.pos, o.yaw)) {
        if (!open.has(`${Math.floor(cx / PARCEL)},${Math.floor(cz / PARCEL)}`)) {
          issues.push({ rule: "V-I07", file: s.file, id, message: `nesne ${n} (${o.ref}) açık parsel dışında` });
          break;
        }
        const k = `${cx},${cz}`;
        const other = occupied.get(k);
        if (other !== undefined) {
          issues.push({ rule: "V-I08", file: s.file, id, message: `nesne ${n} ile ${other} aynı hücrede (${k})` });
          break;
        }
        occupied.set(k, n);
      }
    });
  }
  return issues;
}
