import { setup } from "./dbglib";
import { asThresholds } from "./src/formulas";
const { cfg, cat } = setup();
const thr = asThresholds(cfg);
const S: Record<string, number[]> = {};
const add = (ch: string, gate: number, cp: number) => {
  const g = Math.min(40, Math.max(1, gate));
  (S[ch] ??= new Array(41).fill(0))[g]! += cp;
};
for (const b of cat.buildings) for (const l of b.levels) if (l.since === 0 && l.L <= 5) add(l.L === 1 ? "bplace" : "bup", l.as, l.cp);
for (const d of cat.decor) {
  if (d.source === "paid" || d.vIx !== 0) continue;
  let gate = d.gateAs;
  if (d.source === "building") gate = d.gateAs; // sentetik: seviye kapısı
  if (d.source === "page") gate = 3;
  add("decor", gate, d.cp);
}
for (const x of cat.disc) if (x.vIx === 0) add("disc", x.cat === "marker" ? 1 : x.gateAs, x.cp);
// sayfalar: tahmini kapı yok; atla
console.log("AS thr   S_cum(total)   | per-channel cum");
let cum = 0;
const chs = Object.keys(S);
const cums: Record<string, number> = {};
for (let a = 1; a <= 25; a++) {
  for (const c of chs) cums[c] = (cums[c] ?? 0) + (S[c]![a] ?? 0);
  cum = chs.reduce((s, c) => s + cums[c]!, 0);
  console.log(String(a).padStart(2), String(thr[a + 1] ?? 0).padStart(6), String(cum).padStart(6), "|", chs.map((c) => `${c}:${cums[c]}`).join(" "));
}
