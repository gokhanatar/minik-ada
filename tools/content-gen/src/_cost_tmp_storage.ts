import { voxelize } from "@minik/geo";
import { bareMesh, loadBuildingRecipes, LOTS, SILHOUETTES, type BuildingId } from "./bld-lib";
const only = process.argv[2] ?? "";
for (const [id, r] of await loadBuildingRecipes()) {
  if (!id.includes(only)) continue;
  const lot = LOTS[id as BuildingId];
  for (const s of SILHOUETTES) {
    const g = voxelize(bareMesh(r, { stage: s.stage, spec: s.spec }));
    const col = (x: number, z: number) => {
      const ix = Math.floor((x - g.origin[0]) / g.size), iz = Math.floor((z - g.origin[2]) / g.size);
      if (ix < 0 || iz < 0 || ix >= g.n[0] || iz >= g.n[2]) return false;
      for (let iy = 0; iy < g.n[1]; iy++) {
        const y = g.origin[1] + (iy + 0.5) * g.size;
        if (y > 10) break;
        if (g.occ[ix + g.n[0] * (iy + g.n[1] * iz)]) return true;
      }
      return false;
    };
    const rows: string[] = [];
    for (let cz = 0; cz < lot.d; cz++) {
      const row: string[] = [];
      for (let cx = 0; cx < lot.w; cx++) {
        let n = 0, tot = 0;
        for (let z = 1; z < 16; z += 2) for (let x = 1; x < 16; x += 2) {
          tot++;
          if (col(-lot.w * 8 + cx * 16 + x, -lot.d * 8 + cz * 16 + z)) n++;
        }
        row.push(String(Math.round((n / tot) * 100)).padStart(3));
      }
      rows.push(row.join(" "));
    }
    console.log(s.key, rows.join(" | "));
  }
}
