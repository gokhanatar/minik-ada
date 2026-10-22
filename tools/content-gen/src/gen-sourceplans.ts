/**
 * "Aç ve değiştir" kaynak planları (docs/14 §3.11): hazır dekorların yapı parçalarından kurulu
 * halini tanımlar ve `deco.*` JSON'una `openable` + `sourcePlan` (PlanBody) olarak yazar.
 * Yalnızca bedelsiz (`free`) temel parçalar kullanılır; böylece Serbest rafta olmayan parça çıkmaz.
 * Konumlar U cinsindendir (taban-merkez, kutu 128x192x128; nesne kutunun ortasındadır).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const decoDir = join(here, "..", "..", "..", "packages", "content", "defs", "deco");
const partDir = join(here, "..", "..", "..", "packages", "content", "defs", "part");

const BLOCK = "part.prim.block_01";
const CYL = "part.prim.cylinder_01";
const SPHERE = "part.prim.sphere_01";
const CONE = "part.prim.cone_01";
const POST = "part.post.round_01";

type Rgb = "a" | "b" | "c";
interface P {
  ref: string;
  pos: [number, number, number];
  /** Çeyrek ölçek (4 = 1x). */
  s?: [number, number, number];
  col?: Rgb;
  hgt?: number;
}

const b = (pos: [number, number, number], s: [number, number, number], col: Rgb = "a"): P => ({ ref: BLOCK, pos, s, col });
const cyl = (pos: [number, number, number], s: [number, number, number], col: Rgb = "a"): P => ({ ref: CYL, pos, s, col });
const post = (pos: [number, number, number], hgt: number, col: Rgb = "a"): P => ({ ref: POST, pos, hgt, col });

/** Dekor kimliği -> parçalar. Nesne (64, *, 64) çevresindedir. */
export const PLANS: Readonly<Record<string, readonly P[]>> = {
  "deco.seat.bench_01": [b([64, 12, 64], [10, 1, 4]), b([48, 0, 64], [1, 3, 4], "b"), b([80, 0, 64], [1, 3, 4], "b"), b([64, 16, 58], [10, 3, 1], "c")],
  "deco.table.table_01": [b([64, 20, 64], [10, 1, 10]), b([48, 0, 48], [1, 5, 1], "b"), b([80, 0, 48], [1, 5, 1], "b"), b([48, 0, 80], [1, 5, 1], "b"), b([80, 0, 80], [1, 5, 1], "b")],
  "deco.seat.chair_01": [b([64, 16, 64], [5, 1, 5]), b([56, 0, 56], [1, 4, 1], "b"), b([72, 0, 56], [1, 4, 1], "b"), b([56, 0, 72], [1, 4, 1], "b"), b([72, 0, 72], [1, 4, 1], "b"), b([64, 20, 56], [5, 4, 1], "c")],
  "deco.seat.round_stool_01": [cyl([64, 0, 64], [2, 3, 2], "b"), cyl([64, 12, 64], [4, 1, 4])],
  "deco.prop.crate_01": [b([64, 0, 64], [6, 6, 6]), b([64, 24, 64], [7, 1, 7], "b")],
  "deco.prop.barrel_01": [cyl([64, 0, 64], [5, 6, 5]), cyl([64, 0, 64], [6, 1, 6], "b"), cyl([64, 20, 64], [6, 1, 6], "b")],
  "deco.sign.signpost_01": [post([64, 0, 64], 48, "b"), b([64, 28, 60], [6, 3, 1])],
  "deco.light.street_lamp_01": [post([64, 0, 64], 64, "b"), { ref: SPHERE, pos: [64, 64, 64], s: [3, 3, 3], col: "c" }, { ref: CONE, pos: [64, 76, 64], s: [3, 2, 3], col: "b" }],
  "deco.sign.flag_pole_01": [post([64, 0, 64], 96, "b"), b([76, 76, 64], [5, 3, 1])],
  "deco.sign.entry_arch_01": [post([44, 0, 64], 64, "b"), post([84, 0, 64], 64, "b"), b([64, 64, 64], [12, 1, 2])],
  "deco.table.round_side_table_01": [cyl([64, 0, 64], [3, 1, 3], "b"), post([64, 4, 64], 20, "b"), cyl([64, 24, 64], [5, 1, 5])],
  "deco.table.low_coffee_table_01": [b([64, 8, 64], [12, 1, 7]), b([44, 0, 54], [1, 2, 1], "b"), b([84, 0, 54], [1, 2, 1], "b"), b([44, 0, 74], [1, 2, 1], "b"), b([84, 0, 74], [1, 2, 1], "b")],
};

const partVer = (ref: string): number => (JSON.parse(readFileSync(join(partDir, `${ref}.json`), "utf8")) as { ver: number }).ver;

function colors(main: number): Record<Rgb, number> {
  const tone = Math.floor(main / 4) % 12;
  const val = main % 4;
  return { a: main, b: ((tone + 5) % 12) * 4 + val, c: ((tone + 8) % 12) * 4 + ((val + 1) % 4) };
}

export function planOf(id: string, parts: readonly P[], main: number, contentVer: string): unknown[] {
  const palette = colors(main);
  const refs = [...new Set(parts.map((p) => p.ref))];
  const rows = parts.map((p) => {
    const s = p.s ?? [4, 4, 4];
    const c = palette[p.col ?? "a"];
    const row: unknown[] = [refs.indexOf(p.ref), p.pos[0], p.pos[1], p.pos[2], 0, 0, s[0], s[1], s[2], c, c, c, 0, 0];
    if (p.hgt !== undefined) row.push([[["hgt", p.hgt]], [], -1]);
    return row;
  });
  return [1, contentVer, null, null, refs.map((r) => [r, partVer(r)]), rows, [], [], [], id];
}

if (process.argv[1] && process.argv[1].endsWith("gen-sourceplans.ts")) {
  for (const [id, parts] of Object.entries(PLANS)) {
    const file = join(decoDir, `${id}.json`);
    const def = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown> & { defaultColors: number[]; since: string };
    def["openable"] = true;
    def["sourcePlan"] = planOf(id, parts, def.defaultColors[0] ?? 0, "1.0.0");
    writeFileSync(file, JSON.stringify(def, null, 2) + "\n");
    console.log(`sourcePlan: ${id} (${parts.length} parça)`);
  }
}
