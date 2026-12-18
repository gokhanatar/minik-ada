import { bounds, cullInterior, merge, paint, rotate, runRecipe, toneColor, translate, triCount, type Mesh, type PaletteColor } from "@minik/geo";
import type { ThumbRenderer } from "./contact";
import { findRecipe, RECIPES } from "./recipes";

/**
 * Build parts contact sheet (docs/14 §3.22): the 60 parts family by family, with the same lighting and camera rule;
 * below them, structures assembled by hand from the parts (bake-like: merge + cull inner faces).
 * For the product owner's style sign-off.
 */

const FAMILIES: [string, string][] = [
  ["prim", "A İlkel"],
  ["curve", "B Kavisli (araştırma)"],
  ["wall", "C Duvar"],
  ["roof", "D Çatı"],
  ["post", "E Direk ve kiriş"],
  ["floor", "F Zemin ve platform"],
  ["open", "G Açıklık (malzemeli)"],
  ["fence", "H Çit (malzemeli)"],
  ["trim", "I Süs (malzemeli)"],
  ["magic", "J Sihirli destek"],
];

const U = 1 / 16;

/** Builds the part at LOD0 with default or given parameters. */
function part(id: string, params: Record<string, number> = {}): Mesh {
  const e = findRecipe(id);
  if (!e) throw new Error(`parça yok: ${id}`);
  return runRecipe(e.recipe, params, 0).mesh;
}

/** Places it with a position in U and a yaw in degrees; optionally paints it a single color. */
function put(m: Mesh, x: number, y: number, z: number, yaw = 0, color?: PaletteColor): Mesh {
  const r = yaw ? rotate(m, [0, yaw, 0]) : m;
  return translate(color ? paint(r, color) : r, [x * U, y * U, z * U]);
}

const topU = (m: Mesh) => bounds(m).max[1] / U;

/** Lighthouse: base, striped stepped tower, gallery, lantern room, conical roof, door. */
function lighthouse(): Mesh {
  const parts: Mesh[] = [put(part("part.post.base_01", { len: 48, wid: 48, hgt: 8 }), 0, 0, 0)];
  const qs = [8, 7, 6, 5];
  let y = 8;
  qs.forEach((q, i) => {
    parts.push(put(part("part.prim.cylinder_01", { qx: q, qz: q, qy: 4 }), 0, y, 0, 0, i % 2 === 0 ? toneColor("coral", 2) : toneColor("pebble", 1)));
    y += 16;
  });
  parts.push(put(part("part.prim.cylinder_01", { qx: 7, qz: 7, qy: 1 }), 0, y, 0, 0, toneColor("pebble", 3)));
  y += 4;
  const lamp = part("part.trim.lantern_01", { q: 6 });
  parts.push(put(lamp, 0, y, 0));
  y += topU(lamp) - 4;
  parts.push(put(part("part.roof.cone_01", { radius: 8, pitch: 60, over: 2 }), 0, y, 0));
  parts.push(put(part("part.open.door_01", { wid: 16, style: 2 }), 0, 8, 16));
  return cullInterior(merge(...parts));
}

/** Gazebo: platform, four posts, railing on three sides, hip roof, stepping stones in front. */
function gazebo(): Mesh {
  const parts: Mesh[] = [put(part("part.floor.platform_01", { len: 48, wid: 48, thick: 4 }), 0, 0, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(put(part("part.post.round_01", { hgt: 36, thick: 3, cap: 1 }), sx * 20, 4, sz * 20));
  const rail = part("part.wall.parapet_01", { len: 36, hgt: 10, count: 5 });
  parts.push(put(rail, 0, 4, -20), put(rail, -20, 4, 0, 90), put(rail, 20, 4, 0, 90));
  parts.push(put(part("part.roof.hip_01", { wid: 48, pitch: 30, over: 4 }), 0, 40, 0));
  const stone = part("part.floor.step_01", { radius: 6, thick: 2 });
  parts.push(put(stone, -4, 0, 34), put(stone, 6, 0, 46));
  return cullInterior(merge(...parts));
}

/** Tower: four walls (door + arched windows), door, hip roof, a flag on top. */
function tower(): Mesh {
  const win = part("part.wall.window_01", { len: 32, hgt: 48, kind: 1, span: 12, pos: 10 });
  const parts: Mesh[] = [
    put(part("part.wall.door_01", { len: 32, hgt: 48, kind: 2 }), 0, 0, 14),
    put(win, 0, 0, -14, 180),
    put(win, 14, 0, 0, 90),
    put(win, -14, 0, 0, -90),
    put(part("part.open.door_01", { wid: 16, style: 1 }), 0, 0, 17),
  ];
  const roof = part("part.roof.hip_01", { wid: 32, pitch: 60, over: 2 });
  parts.push(put(roof, 0, 48, 0));
  parts.push(put(part("part.trim.flag_01", { len: 12, wid: 8, kind: 1 }), 0, 48 + topU(roof) - 1, 0));
  return cullInterior(merge(...parts));
}

export interface Assembly {
  readonly name: string;
  readonly mesh: Mesh;
}

export function assemblies(): Assembly[] {
  return [
    { name: "Deniz feneri", mesh: lighthouse() },
    { name: "Çardak", mesh: gazebo() },
    { name: "Kule", mesh: tower() },
  ];
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });

/** Renders the whole parts sheet as a single PNG (data URL). */
export async function buildPartsSheet(small: ThumbRenderer, large: ThumbRenderer, onProgress?: (done: number, total: number) => void): Promise<string> {
  const cols = 10, cell = 180, pad = 10, cap = 34, head = 28;
  const groups = FAMILIES.map(([fam, label]) => ({ label, items: RECIPES.filter((e) => e.recipe.id.startsWith(`part.${fam}.`)) }));
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const W = pad + cols * (cell + pad);
  const bigW = Math.floor((W - 4 * pad) / 3);
  const H = 48 + groups.length * (head + cell + cap + pad) + head + bigW + cap + pad;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#FBF5EA";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#4A3F3A";
  g.font = "bold 18px Segoe UI, sans-serif";
  g.fillText(`Minik Ada - yapı parçaları (${total} parça, LOD0, yaw 45 / eğim 35 / FOV 25, aynı ışık)`, pad, 30);
  let y = 48;
  let done = 0;
  for (const grp of groups) {
    g.fillStyle = "#4A3F3A";
    g.font = "bold 14px Segoe UI, sans-serif";
    g.fillText(`${grp.label} - ${grp.items.length}`, pad, y + 18);
    y += head;
    for (let i = 0; i < grp.items.length; i++) {
      const e = grp.items[i]!;
      const mesh = runRecipe(e.recipe, {}, 0).mesh;
      const x = pad + i * (cell + pad);
      g.fillStyle = "#FFFDF8";
      g.fillRect(x, y, cell, cell + cap);
      g.drawImage(await load(await small.render(mesh)), x, y, cell, cell);
      g.fillStyle = "#4A3F3A";
      g.font = "bold 12px Segoe UI, sans-serif";
      g.fillText(e.recipe.id.split(".").slice(2).join("."), x + 6, y + cell + 15);
      g.fillStyle = "#8C7F77";
      g.font = "11px Segoe UI, sans-serif";
      g.fillText(`${triCount(mesh)} üçgen - ${Object.keys(e.recipe.handles).length} tutamaç`, x + 6, y + cell + 29);
      onProgress?.(++done, total);
    }
    y += cell + cap + pad;
  }
  g.fillStyle = "#4A3F3A";
  g.font = "bold 14px Segoe UI, sans-serif";
  g.fillText("Birleşik yapılar (parçalardan elle dizildi; birleştir + iç yüz ayıkla)", pad, y + 18);
  y += head;
  const asm = assemblies();
  for (let i = 0; i < asm.length; i++) {
    const a = asm[i]!;
    const x = pad + i * (bigW + pad);
    g.fillStyle = "#FFFDF8";
    g.fillRect(x, y, bigW, bigW + cap);
    g.drawImage(await load(await large.render(a.mesh)), x, y, bigW, bigW);
    g.fillStyle = "#4A3F3A";
    g.font = "bold 13px Segoe UI, sans-serif";
    g.fillText(`${a.name} - ${triCount(a.mesh)} üçgen`, x + 8, y + bigW + 20);
  }
  return c.toDataURL("image/png");
}
