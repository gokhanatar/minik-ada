import { describe, expect, it } from "vitest";
import { MeshBuilder } from "./mesh";
import { toneColor, uvToCell } from "./palette";
import { colorSwaps, dominantTones, recolorMesh } from "./recolor";

function quad(b: MeshBuilder, x0: number, w: number, tone: "clay" | "grass", value: 1 | 2 | 3 | 4): void {
  const c = toneColor(tone, value);
  const n: [number, number, number] = [0, 0, 1];
  const a = b.vertex([x0, 0, 0], n, c);
  const bb = b.vertex([x0 + w, 0, 0], n, c);
  const cc = b.vertex([x0 + w, 1, 0], n, c);
  const d = b.vertex([x0, 1, 0], n, c);
  void [a, bb, cc, d];
}

describe("recolor", () => {
  const mesh = (() => {
    const b = new MeshBuilder();
    quad(b, 0, 3, "grass", 2);
    quad(b, 5, 1, "clay", 3);
    const m = b.build();
    return { ...m, indices: new Uint32Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]) };
  })();

  it("baskın tonlar alana göre sıralanır", () => {
    expect(dominantTones(mesh)).toEqual([4, 10]);
    expect(dominantTones(mesh, 1)).toEqual([4]);
  });

  it("swap yalnızca kanalın tonunu değiştirir, değer satırını korur", () => {
    const sw = colorSwaps([4, 10], [0, 10]);
    expect(sw).toEqual([[4, 0]]);
    const r = recolorMesh(mesh, sw!);
    expect(uvToCell(r.uvs[0]!, r.uvs[1]!)).toEqual({ cx: 0, cy: 1 });
    expect(uvToCell(r.uvs[8]!, r.uvs[9]!)).toEqual({ cx: 10, cy: 2 });
    expect(r.positions).toBe(mesh.positions);
    expect(recolorMesh(mesh, sw!)).toBe(r);
  });

  it("değişim yoksa null", () => {
    expect(colorSwaps([4], [4])).toBeNull();
    expect(colorSwaps([4], [])).toBeNull();
    expect(colorSwaps([4], [99])).toBeNull();
  });
});
