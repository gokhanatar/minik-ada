import { resolveParams, runRecipe, type Mesh } from "@minik/geo";
import { RECIPES } from "./recipes";

/**
 * Proportion page: the objects in each category row side by side with a 1.20 m character silhouette
 * (head 0.48 m, shoulders 0.46 m), at the same scale (1 m = 110 px). Grid lines every 0.5 m. Front view silhouette (x-y projection).
 */
const PX = 110;
const CHAR_H = 1.2;
const ROW_H = 4.4 * PX;
const CATS = ["seat", "table", "fence", "light", "plant", "play", "prop", "sign", "statue", "water", "rug", "nature", "path", "bridge"];

function silhouette(g: CanvasRenderingContext2D, m: Mesh, x0: number, base: number, fill: string): number {
  const P = m.positions;
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < P.length; i += 3) { minX = Math.min(minX, P[i]!); maxX = Math.max(maxX, P[i]!); }
  g.fillStyle = fill;
  g.strokeStyle = fill;
  g.lineWidth = 0.6;
  const I = m.indices;
  for (let t = 0; t < I.length; t += 3) {
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const v = I[t + k]! * 3;
      const x = x0 + (P[v]! - minX) * PX;
      const y = base - P[v + 1]! * PX;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  return (maxX - minX) * PX;
}

function character(g: CanvasRenderingContext2D, x: number, base: number): number {
  const w = 0.46 * PX;
  g.fillStyle = "#8c7f77";
  g.beginPath();
  g.roundRect(x, base - 0.72 * PX, w, 0.72 * PX, 8);
  g.fill();
  g.beginPath();
  g.arc(x + w / 2, base - CHAR_H * PX + 0.24 * PX, 0.24 * PX, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#4a3f3a";
  g.font = "11px Segoe UI";
  g.fillText("1.20 m", x - 2, base + 14);
  return w + 18;
}

const root = document.getElementById("root")!;
for (const cat of CATS) {
  const list = RECIPES.filter((e) => e.recipe.id.startsWith(`deco.${cat}.`)).map((e) => e.recipe);
  if (!list.length) continue;
  const h2 = document.createElement("h2");
  h2.textContent = `${cat} (${list.length})`;
  root.appendChild(h2);
  const items = list.map((r) => ({ r, mesh: runRecipe(r, resolveParams(r, {}), 0).mesh }));
  const perRow = 7;
  for (let s = 0; s < items.length; s += perRow) {
    const row = items.slice(s, s + perRow);
    const c = document.createElement("canvas");
    c.width = 1800;
    c.height = ROW_H;
    const g = c.getContext("2d")!;
    const base = ROW_H - 30;
    g.fillStyle = "#fffdf8";
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#e9dfcf";
    g.fillStyle = "#8c7f77";
    g.font = "10px Segoe UI";
    for (let m = 0; m <= 4; m += 0.5) {
      const y = base - m * PX;
      g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke();
      g.fillText(`${m}`, 2, y - 2);
    }
    let x = 30 + character(g, 30, base);
    for (const { r, mesh } of row) {
      let w = silhouette(g, mesh, x, base, "#6fa8dc");
      let top = 0;
      for (let i = 1; i < mesh.positions.length; i += 3) top = Math.max(top, mesh.positions[i]!);
      g.fillStyle = "#4a3f3a";
      g.font = "10px Segoe UI";
      g.fillText(`${r.id.split(".")[2]!.replace(/_\d+$/, "")} ${top.toFixed(2)}`, x, base + 14);
      w = Math.max(w, 110);
      x += w + 20;
    }
    root.appendChild(c);
  }
}
