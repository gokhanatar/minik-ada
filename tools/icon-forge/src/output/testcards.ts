// Printable cards for the child recognition test (docs/35 §3.13 Q10): large icon, no text on the card.
// The observer form is on a separate page; the card order matches the order in the form.
import { UI } from "../grammar/palette.ts";
import { slugOf, type Recipe } from "../recipe.ts";
import { renderSvg } from "../render/svg.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Sets shown together for the find questions (4-6 icons). */
function findSets(icons: readonly Recipe[]): Recipe[][] {
  const byId = new Map(icons.map((r) => [r.id, r]));
  const sets: Recipe[][] = [];
  const seen = new Set<string>();
  for (const r of icons) {
    if (r.coOccurs.length < 2) continue;
    const ids = [r.id, ...r.coOccurs].filter((id) => byId.has(id)).sort();
    const key = ids.join("|");
    if (seen.has(key) || ids.length < 4) continue;
    seen.add(key);
    sets.push(ids.slice(0, 6).map((id) => byId.get(id) as Recipe));
  }
  return sets;
}

export function testCardsHtml(icons: readonly Recipe[]): string {
  const cards = icons
    .map((r) => `<div class="card"><div class="plate">${renderSvg(r, { prefix: `tc-${slugOf(r.id)}`, size: 64, bare: true })}</div></div>`)
    .join("");
  const sets = findSets(icons);
  const findPages = sets
    .map(
      (set) =>
        `<section class="sheet find"><div class="row">${set
          .map((r) => `<div class="cell"><div class="plate sm">${renderSvg(r, { prefix: `tf-${slugOf(r.id)}-${set.length}`, size: 64, bare: true })}</div></div>`)
          .join("")}</div></section>`,
    )
    .join("");
  const form = icons
    .map(
      (r, i) =>
        `<tr><td>${i + 1}</td><td>${esc(r.label)}</td><td><code>${r.id}</code></td><td>${r.core ? "evet" : ""}</td><td></td><td></td><td></td><td></td><td></td></tr>`,
    )
    .join("");
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Çocuk Tanıma Kartları</title>
<style>
@page{size:A4;margin:10mm}
*{box-sizing:border-box}
body{margin:0;background:${UI.cream};color:${UI.ink};font:14px/1.4 "Nunito","Segoe UI",system-ui,sans-serif}
.sheet{width:190mm;margin:0 auto;padding:0}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:0}
.card{height:92mm;border:0.3mm dashed ${UI.line};display:grid;place-items:center;break-inside:avoid;background:${UI.paper}}
.plate{width:64mm;height:64mm;border-radius:50%;background:${UI.cream};display:grid;place-items:center}
.plate svg{width:46mm;height:46mm}
.plate.sm{width:52mm;height:52mm}.plate.sm svg{width:38mm;height:38mm}
.find{break-before:page;padding-top:10mm}
.find .row{display:grid;grid-template-columns:repeat(3,1fr);gap:8mm;justify-items:center;background:${UI.paper};padding:10mm;border-radius:6mm}
.form{break-before:page;padding:6mm 0}
.form h1{font-size:18px;margin:0 0 4px}.form p{margin:0 0 8px;font-size:12px}
table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:0.3mm solid ${UI.line};padding:3px 5px;text-align:left}
th{background:${UI.paper}}code{font-size:10px}
@media screen{.sheet{margin:12px auto;width:auto;max-width:190mm;padding:0 8px}.grid{gap:6px}.card{border-radius:4mm;height:auto;aspect-ratio:1}.plate{width:70%;height:auto;aspect-ratio:1}.plate svg{width:72%;height:72%}.find .row{grid-template-columns:repeat(auto-fill,minmax(120px,1fr))}.plate.sm{width:100%;height:auto}}
@media print{body{background:#fff}.card{background:#fff}}
</style>
</head>
<body>
<section class="sheet"><div class="grid">${cards}</div></section>
${findPages}
<section class="sheet form">
<h1>Gözlemci formu (Q10)</h1>
<p>Kartlar bu sıradadır; kartların üzerinde yazı yoktur. Protokol docs/35 §3.13: 4-6 yaş, okuma bilmeyen, oyunu görmemiş 5 çocuk; oturum en çok 15 dakika, en çok 20 ikon. Asıl test gerçek cihazda bağlam içinde yapılır; kartlar ön eleme ve "bulma" soruları içindir. Kodlar: D doğru, Y yakın, H hatalı, B boş; tereddüt &gt; 5 sn ayrıca işaretlenir. Statik soruda H/B ise animasyon gösterilir (A/B sınıfı).</p>
<table><thead><tr><th>#</th><th>Kavram</th><th>Kimlik</th><th>Çekirdek</th><th>Çocuk 1</th><th>Çocuk 2</th><th>Çocuk 3</th><th>Çocuk 4</th><th>Çocuk 5</th></tr></thead><tbody>${form}</tbody></table>
</section>
</body>
</html>
`;
}
