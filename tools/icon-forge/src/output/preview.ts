// Preview page (G2 style sign-off): 4 sizes, light/dark background, animation, color-blind views, gate table.
import { VISIONS, type Vision } from "../grammar/color.ts";
import { BACKGROUNDS, DARK, SIGNAL, UI } from "../grammar/palette.ts";
import type { GateReport, IconReport } from "../quality/gates.ts";
import { slugOf, type Recipe } from "../recipe.ts";
import { renderSvg } from "../render/svg.ts";

const SIZES = [24, 32, 48, 64] as const;

const VISION_TR: Record<Vision, string> = {
  normal: "Normal",
  protan: "Protanopi",
  deutan: "Döteranopi",
  tritan: "Tritanopi",
  gray: "Gri tonlama",
};

// Machado (2009) severity 1.0, linear RGB (the default feColorMatrix space)
const MATRIX: Record<"protan" | "deutan" | "tritan", string> = {
  protan: "0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0",
  deutan: "0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0",
  tritan: "1.255528 -0.076749 -0.178779 0 0 -0.078411 0.930809 0.147602 0 0 0.004733 0.691367 0.303900 0 0 0 0 0 1 0",
};

const GROUPS: { title: string; note: string; match: (r: Recipe) => boolean }[] = [
  { title: "Ana gezinme", note: "Alt çubuk ve HUD; çekirdek düğmeler 64 dp.", match: (r) => /^icon\.(nav|hud)\./.test(r.id) },
  { title: "Temel eylemler", note: "Onay, iptal, geri al, yinele, sil, sakla.", match: (r) => r.id.startsWith("icon.act.") },
  { title: "Düzenleme araçları", note: "Bağlamsal halka: taşı, döndür, ölçekle, çoğalt, renk...", match: (r) => r.id.startsWith("icon.edit.") },
  { title: "Tek dokunuş düzeltmeler", note: "Yerleştirme durumlarının yanındaki düzeltme düğmeleri.", match: (r) => r.id.startsWith("icon.fix.") },
  { title: "Rozetler ve ilerleme", note: "Malzeme, Sikke, İlham, İnci, yükselt.", match: (r) => /^icon\.(cat|cur|prog)\./.test(r.id) },
  { title: "Genel durum piktogramları", note: "Döngülü sahneler.", match: (r) => r.id.startsWith("icon.st.") },
  { title: "Yerleştirme doğrulayıcı durumları", note: "Renk + şekil + hareket; renk körü güvenli.", match: (r) => r.id.startsWith("icon.place.") },
];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const ok = (b: boolean): string => (b ? `<span class="chip pass">geçti</span>` : `<span class="chip fail">kaldı</span>`);
const n2 = (v: number): string => (Number.isFinite(v) ? v.toFixed(2) : "-");
const n1 = (v: number): string => (Number.isFinite(v) ? v.toFixed(1) : "-");

function card(r: Recipe, rep: IconReport): string {
  const slug = slugOf(r.id);
  const big = renderSvg(r, { anim: true, prefix: `pv-${slug}`, size: 64, className: "big" });
  const sizes = (): string =>
    SIZES.map((s) => `<span class="sz"><img src="svg/${slug}.svg" width="${s}" height="${s}" alt="" loading="lazy"><i>${s}</i></span>`).join("");
  const famTxt = r.family === 1 ? "aile 1 (2B yer tutucu değil, aynı gramer)" : r.family === 2 ? "eylem ikonu" : "durum piktogramı";
  return `<article class="card${rep.errors.length ? " bad" : ""}" data-id="${r.id}">
  <button class="plate" type="button" aria-label="${esc(r.label)}: animasyonu oynat">${big}</button>
  <div class="meta">
    <h3>${esc(r.label)}${r.core ? ` <span class="core">çekirdek</span>` : ""}</h3>
    <code>${r.id}</code>
    <p class="fam">${famTxt} - ${esc(r.source)}</p>
  </div>
  <div class="sizes light">${sizes()}</div>
  <div class="sizes dark">${sizes()}</div>
  <div class="strip"><img src="frames/${slug}.png" alt="" width="280" height="56" loading="lazy"><i>animasyon şeridi (${r.anim.kind === "loop" ? "döngü" : "dokununca"} ${r.anim.durMs} ms)</i></div>
  <div class="gates">${rep.errors.length ? ok(false) : ok(true)} <span class="mini">en yakın: ${rep.nearest ? `${esc(rep.nearest.a === r.id ? rep.nearest.b : rep.nearest.a)} (${rep.nearest.sim.toFixed(2)})` : "-"}</span></div>
  ${r.deviation ? `<p class="dev"><b>docs/35'ten ayrılma:</b> ${esc(r.deviation)}</p>` : ""}
</article>`;
}

function cvdTable(icons: readonly Recipe[]): string {
  const ordered = [...icons.filter((r) => r.state), ...icons.filter((r) => !r.state)];
  const head = VISIONS.map((v) => `<th>${VISION_TR[v]}</th>`).join("");
  const rows = ordered
    .map((r) => {
      const slug = slugOf(r.id);
      const cells = VISIONS.map((v) => `<td>${renderSvg(r, { vision: v, prefix: `cv-${v}-${slug}`, size: 48 })}</td>`).join("");
      return `<tr${r.state ? ' class="state"' : ""}><th class="rowh">${esc(r.label)}${r.state ? ` <span class="chip st-${r.state}">${r.state}</span>` : ""}</th>${cells}</tr>`;
    })
    .join("");
  return `<table class="cvd"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}

function gateTable(rep: GateReport): string {
  const rows = rep.icons
    .map((i) => {
      const l = i.legibility;
      const bgs = Object.entries(i.contrast.bg)
        .map(([k, v]) => `<span class="${v.pass ? "" : "neg"}" title="${k}: karşıtlık ${v.contrast.toFixed(2)}, medyan renk farkı ${v.medianDeltaE.toFixed(1)}">${k} ${v.contrast.toFixed(1)}</span>`)
        .join(" ");
      return `<tr class="${i.errors.length ? "neg" : ""}">
<th class="rowh">${esc(i.label)}<br><code>${i.id}</code></th>
<td>${n2(l.hull24)}</td><td>${n2(l.coverage24)}</td><td>${n2(l.aa24)}</td><td>${l.thinLoss.toFixed(3)}</td><td>${n2(l.centroidOff)}</td>
<td>${i.grammar.shapes}</td><td>${i.grammar.families.join(", ") || "-"}</td>
<td>${n1(i.colorBlind.minDeltaE)}</td><td class="bgs">${bgs}</td>
<td>${i.anim.length ? ok(false) : ok(true)}</td><td>${i.text.length ? ok(false) : ok(true)}</td>
<td>${i.nearest ? i.nearest.sim.toFixed(3) : "-"}</td>
<td>${i.errors.length ? `<span class="neg">${esc(i.errors.join("; "))}</span>` : ok(true)}</td></tr>`;
    })
    .join("");
  return `<table class="gates-t"><thead><tr>
<th>İkon</th><th title="Q1: 24 px ana kütle (dışbükey zarf) / tuval, en az 0.30">Q1 kütle</th><th title="Q1: 24 px mürekkep doluluğu, en az 0.12">Q1 doluluk</th>
<th title="Q1 kenar netliği: 24 px yumuşak piksel oranı, en çok 0.62">Q1 kenar</th><th title="Q1: 24 px'te 1.5 px altı çizgi kaybı, en çok 0.03">Q1 ince</th>
<th title="Optik merkez sapması (birim), en çok 2.5">Merkez</th><th title="Q6 şekil sayısı 2-7">Q6 şekil</th><th title="Q6 ton aileleri (ui.* hariç)">Q6 aile</th>
<th title="Q4: boşluksuz değen parçaların renk körü simülasyonunda en düşük CIEDE2000 farkı, en az 15">Q4 fark</th><th title="Q5: zemin karşıtlığı (açık zeminde medyan renk farkı da ölçülür)">Q5 zeminler</th>
<th>Q8 anim.</th><th>Q9 metin</th><th title="Q3 en yakın komşu benzerliği">Q3 en yakın</th><th>Sonuç</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function pairTable(rep: GateReport, byId: Map<string, Recipe>): string {
  const rows = rep.topPairs
    .map((p) => {
      const a = byId.get(p.a) as Recipe;
      const b = byId.get(p.b) as Recipe;
      return `<tr><td class="pair">${renderSvg(a, { prefix: `pa-${slugOf(a.id)}-${slugOf(b.id)}`, size: 40 })}${renderSvg(b, { prefix: `pb-${slugOf(a.id)}-${slugOf(b.id)}`, size: 40 })}</td>
<td>${esc(a.label)} / ${esc(b.label)}</td><td>${p.sim.toFixed(3)}</td><td>${p.iou.toFixed(3)}</td><td>${p.limit}${p.coOccurs ? " (birlikte görünür)" : ""}</td><td>${VISION_TR[p.vision]}</td>
<td>${p.mirrorPair ? `<span class="chip warn">ayna çifti, muaf</span>` : ok(p.pass)}</td></tr>`;
    })
    .join("");
  return `<table class="pairs"><thead><tr><th></th><th>Çift</th><th>Benzerlik</th><th>Siluet IoU</th><th>Sınır</th><th>En kötü görme kipi</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}

function statePairTable(rep: GateReport): string {
  const rows = rep.statePairs
    .map(
      (s) =>
        `<tr><td><span class="sw" style="background:${SIGNAL[s.a as keyof typeof SIGNAL]}"></span><span class="sw" style="background:${SIGNAL[s.b as keyof typeof SIGNAL]}"></span> ${s.a} / ${s.b}</td>${(["normal", "protan", "deutan", "tritan", "gray"] as const)
          .map((v) => `<td class="${(s.deltaE[v] ?? 0) < 20 && v !== "normal" && v !== "gray" ? "neg" : ""}">${n1(s.deltaE[v] ?? 0)}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  return `<table class="pairs"><thead><tr><th>İşaret rengi çifti</th>${(["normal", "protan", "deutan", "tritan", "gray"] as const).map((v) => `<th>${VISION_TR[v]}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
}

export function previewHtml(icons: readonly Recipe[], rep: GateReport, generated: string): string {
  const byId = new Map(icons.map((r) => [r.id, r]));
  const repById = new Map(rep.icons.map((i) => [i.id, i]));
  const sections = GROUPS.map((g) => {
    const list = icons.filter(g.match);
    if (!list.length) return "";
    return `<section class="group"><header><h2>${g.title}</h2><p>${g.note}</p></header><div class="grid">${list.map((r) => card(r, repById.get(r.id) as IconReport)).join("")}</div></section>`;
  }).join("");
  const filters = (Object.keys(MATRIX) as (keyof typeof MATRIX)[])
    .map((k) => `<filter id="cvd-${k}" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${MATRIX[k]}"/></filter>`)
    .join("");
  const statePass = rep.stateShape.every((p) => p.pass);
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Minik Ada İkon Seti</title>
<style>
:root{--bg:${UI.cream};--paper:${UI.paper};--line:${UI.line};--ink:${UI.ink};--soft:${UI.ink_soft};--accent:${UI.accent};--dark:${DARK.bg};--darks:${DARK.surface};--dtext:${DARK.text};--ok:${SIGNAL.valid};--bad:${SIGNAL.block};--warn:${SIGNAL.warn}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 "Nunito","Segoe UI",system-ui,sans-serif}
body.bg-paper{--bg:${UI.paper}}
body.bg-dark{--bg:${DARK.bg};--paper:${DARK.surface};--ink:${DARK.text};--line:#4a4452;--soft:#b9aea6}
.wrap{max-width:1280px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:0}h3{font-size:16px;margin:0}
.lede{color:var(--soft);margin:0 0 16px;max-width:820px}
.summary{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px}
.chip{display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--line);color:${UI.ink}}
.chip.pass{background:#d7f0dc;color:#2c6b3b}.chip.fail{background:#fbd6d3;color:#8e2a24}.chip.warn{background:#fdeac0;color:#7a5a12}
.chip.st-valid{background:#d7f0dc}.chip.st-warn{background:#fdeac0}.chip.st-block{background:#fbd6d3}.chip.st-float{background:#e6dcfa}
.bar{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1.5px solid var(--line);padding:10px 0;margin-bottom:16px;display:flex;flex-wrap:wrap;gap:16px;align-items:center}
.seg{display:inline-flex;flex-wrap:wrap;max-width:100%;border:1.5px solid var(--line);border-radius:999px;overflow:hidden;background:var(--paper)}
.seg button{border:0;background:transparent;color:var(--ink);padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.seg button.on{background:var(--accent);color:${UI.paper}}
.lbl{font-size:12px;color:var(--soft);margin-right:6px;font-weight:700}
.group{margin:28px 0}.group header{display:flex;align-items:baseline;gap:12px;margin-bottom:12px}.group header p{margin:0;color:var(--soft);font-size:13px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(270px,100%),1fr));gap:12px}
.card{background:var(--paper);border-radius:16px;padding:12px;box-shadow:0 2px 8px rgba(74,63,58,.12);display:grid;grid-template-columns:104px 1fr;gap:8px 12px;align-items:center}
.card.bad{outline:2px solid var(--bad)}
.plate{grid-row:span 2;width:104px;height:104px;border-radius:50%;border:0;background:var(--bg);display:grid;place-items:center;cursor:pointer;padding:0}
.plate:active{transform:scale(.92)}
.plate svg.big{width:72px;height:72px}
.meta{min-width:0}.meta code{font-size:11px;color:var(--soft);word-break:break-all}.fam{margin:2px 0 0;font-size:12px;color:var(--soft)}
.core{font-size:10px;background:var(--accent);color:${UI.paper};border-radius:999px;padding:1px 6px;vertical-align:middle}
.sizes{grid-column:1 / -1;display:flex;align-items:flex-end;justify-content:space-around;gap:6px;border-radius:10px;padding:8px 6px 4px}
.sizes.light{background:${UI.cream}}.sizes.dark{background:${DARK.bg}}
.sz{display:flex;flex-direction:column;align-items:center;gap:2px}.sz i{font-style:normal;font-size:10px;color:${UI.ink_soft}}
.strip{grid-column:1 / -1;display:flex;flex-direction:column;align-items:center;background:${UI.cream};border-radius:10px;padding:4px}.strip img{max-width:100%;height:auto}.strip i{font-style:normal;font-size:10px;color:${UI.ink_soft}}
.gates{grid-column:1 / -1;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.mini{font-size:11px;color:var(--soft)}
.dev{grid-column:1 / -1;margin:0;font-size:12px;color:var(--soft);border-top:1px dashed var(--line);padding-top:6px}
table{border-collapse:collapse;width:100%;background:var(--paper);border-radius:12px;overflow:hidden;font-size:13px}
th,td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}
thead th{font-size:12px;color:var(--soft);background:var(--paper);position:sticky;top:58px}
.rowh{font-weight:700}.rowh code{font-weight:400;font-size:11px;color:var(--soft)}
.cvd td{text-align:center;background:${UI.cream}}.cvd tr.state td{background:${UI.paper}}
.neg{color:var(--bad);font-weight:700}
.bgs span{display:inline-block;margin-right:6px;font-size:11px;white-space:nowrap}
.pair svg{margin-right:4px;vertical-align:middle}
.sw{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:2px;vertical-align:middle}
.scroll{overflow-x:auto}
.note{background:var(--paper);border-left:4px solid var(--accent);padding:10px 14px;border-radius:8px;font-size:13px;margin:12px 0}
body.v-protan .viz{filter:url(#cvd-protan)}body.v-deutan .viz{filter:url(#cvd-deutan)}body.v-tritan .viz{filter:url(#cvd-tritan)}body.v-gray .viz{filter:grayscale(1)}
@media (max-width:760px){.bar{position:static}thead th{position:static}}
@media (max-width:600px){.card{grid-template-columns:84px 1fr}.plate{width:84px;height:84px}.plate svg.big{width:60px;height:60px}}
</style>
</head>
<body class="anim-loop">
<svg width="0" height="0" style="position:absolute" aria-hidden="true">${filters}</svg>
<div class="wrap">
<h1>Minik Ada ikon seti 1.0</h1>
<p class="lede">Tüm ikonlar <code>tools/icon-forge</code> şekil reçetelerinden prosedürel üretildi: 48 birim ızgara, 12 temel şekil, iki ton dolgu + kenar ışığı, tek çizgi kalınlığı, palet kimlikleri (docs/35 §3.9). Emoji, Unicode sembolü, ikon fontu veya stok ikon yok. Bu sayfa G2 stil onayı içindir. Üretim: ${esc(generated)}.</p>
<div class="summary">
<span class="chip">${icons.length} ikon</span>
<span class="chip ${rep.pass ? "pass" : "fail"}">kalite kapıları: ${rep.pass ? "hepsi geçti" : `${rep.failures.length} hata`}</span>
<span class="chip ${statePass ? "pass" : "fail"}">durum piktogramları renksiz (gri) ayrışıyor: ${statePass ? "evet" : "hayır"}</span>
<span class="chip">en yakın çift: ${rep.topPairs.find((p) => !p.mirrorPair) ? (rep.topPairs.find((p) => !p.mirrorPair) as { sim: number }).sim.toFixed(3) : "-"}</span>
</div>
<div class="bar" role="toolbar">
<span><span class="lbl">Sayfa zemini</span><span class="seg" data-group="bg"><button class="on" data-v="cream">Krem</button><button data-v="paper">Kağıt</button><button data-v="dark">Koyu</button></span></span>
<span><span class="lbl">Animasyon</span><span class="seg" data-group="anim"><button class="on" data-v="loop">Döngü</button><button data-v="tap">Dokununca</button><button data-v="off">Durağan (azaltılmış hareket)</button></span></span>
<span><span class="lbl">Görme simülasyonu</span><span class="seg" data-group="v"><button class="on" data-v="normal">Normal</button><button data-v="protan">Protan</button><button data-v="deutan">Dötan</button><button data-v="tritan">Tritan</button><button data-v="gray">Gri</button></span></span>
</div>
<div class="viz">${sections}</div>
<section class="group"><header><h2>Renk körü simülasyonu</h2><p>Machado ve ark. (2009), şiddet 1.0; durum piktogramları üstte. Her hücre statik ilk karedir.</p></header><div class="scroll">${cvdTable(icons)}</div></section>
<section class="group"><header><h2>Ayırt edilebilirlik: en benzer çiftler</h2><p>Benzerlik = 0.6 x ton katmanlı siluet IoU + 0.4 x (1 - yönelim histogramı mesafesi); aynalanmış sürüm ve 4 görme kipi dahil, en kötü değer. Sınır 0.62; birlikte görünenlerde 0.50; düz siluet IoU sınırı 0.70.</p></header><div class="scroll">${pairTable(rep, byId)}</div></section>
<section class="group"><header><h2>İşaret renkleri (palet düzeyi bilgi)</h2><p>docs/35 Q4 durum renk çiftleri için CIEDE2000 >= 20 ister. Palet önerisindeki işaret renkleri bazı çiftlerde bu eşiğin altında kalıyor (kırmızı); bu nedenle durumlar renk dışında şekil, hareket ve zemin deseniyle ayrışır ve bu sayfadaki gri sütunda da ayırt edilir. Palet G2'de kesinleşirken yeniden değerlendirilmeli.</p></header><div class="scroll">${statePairTable(rep)}</div></section>
<section class="group"><header><h2>Kalite kapıları</h2><p>Q1 okunabilirlik ve siluet, Q4 renk körü, Q5 zemin (${Object.keys(BACKGROUNDS).join(", ")}; dünya zeminlerinde ikonlar kağıt plakada durur), Q6 gramer, Q8 animasyon, Q9 metin öğesi. Q2/Q3 ve Q7 sayfanın üstündeki özet ve çift tablosunda.</p></header><div class="scroll">${gateTable(rep)}</div></section>
${rep.failures.length ? `<div class="note"><b>Kapı hataları</b><br>${rep.failures.map(esc).join("<br>")}</div>` : ""}
</div>
<script>
(function(){
  var body=document.body;
  function setGroup(g,v){
    if(g==="bg"){body.classList.remove("bg-paper","bg-dark");if(v!=="cream")body.classList.add("bg-"+v);}
    if(g==="v"){body.classList.remove("v-protan","v-deutan","v-tritan","v-gray");if(v!=="normal")body.classList.add("v-"+v);}
    if(g==="anim"){
      var icons=document.querySelectorAll(".viz svg.mi");
      for(var i=0;i<icons.length;i++){var s=icons[i];s.classList.remove("is-hold","is-act","is-still");
        if(v==="loop"&&!s.classList.contains("mi-loop"))s.classList.add("is-hold");
        if(v!=="loop"&&s.classList.contains("mi-loop"))s.classList.add("is-still");}
      body.dataset.anim=v;
    }
  }
  var segs=document.querySelectorAll(".seg");
  for(var i=0;i<segs.length;i++){(function(seg){seg.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;
    var bs=seg.querySelectorAll("button");for(var j=0;j<bs.length;j++)bs[j].classList.remove("on");b.classList.add("on");setGroup(seg.dataset.group,b.dataset.v);});})(segs[i]);}
  document.addEventListener("click",function(e){var p=e.target.closest(".plate");if(!p)return;var s=p.querySelector("svg.mi");if(!s)return;
    if(s.classList.contains("mi-loop")){s.classList.remove("is-still");return;}
    s.classList.remove("is-hold","is-act");void s.getBoundingClientRect();s.classList.add("is-act");});
  setGroup("anim","loop");
})();
</script>
</body>
</html>
`;
}
