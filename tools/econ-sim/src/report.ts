import type { SimConfig } from "./config";
import { CHANNELS } from "./config";
import { curveRows, shares, SIKKE_IN_TARGET, SIKKE_OUT_TARGET, type Alarm } from "./alarms";
import type { Agg } from "./metrics";
import type { StaticReport } from "./statics";
import { gScale } from "./formulas";

/** Markdown rapor ve JSON çıktı (docs/24 §3.12 çıktılar). Yalnızca ASCII çizim kullanılır. */

const f1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : "-");
const f0 = (x: number): string => (Number.isFinite(x) ? Math.round(x).toLocaleString("tr-TR") : "-");
const pc = (x: number): string => (Number.isFinite(x) ? `%${(x * 100).toFixed(0)}` : "-");
const sgn = (x: number): string => (Number.isFinite(x) ? `${x >= 0 ? "+" : ""}${(x * 100).toFixed(0)}%` : "-");
const DURUM: Record<string, string> = { yesil: "YEŞİL", kirmizi: "KIRMIZI", olculemedi: "ÖLÇÜLEMEDİ" };

export interface ReportInput {
  cfg: SimConfig;
  date: string;
  aggs: Record<string, Agg>;
  alarms: Alarm[];
  statics: StaticReport;
  harvestOnly: { initial: number; harvested: number; factor: number };
  runs: Record<string, number>;
  elapsedMs: number;
  contentVersion: string;
  workers: number;
  mode: string;
}

/** AS - gün ASCII eğrisi: '*' medyan, '.' p10-p90, 'o' hedef (aktif takvim satırları). */
export function asciiCurve(a: Agg, targets: { day: number; as: number }[], width = 72, height = 20): string {
  const D = a.days;
  const maxAs = 40;
  const grid: string[][] = Array.from({ length: height }, () => new Array<string>(width).fill(" "));
  const xOf = (d: number): number => Math.min(width - 1, Math.floor((d / Math.max(1, D - 1)) * (width - 1)));
  const yOf = (as: number): number => Math.max(0, Math.min(height - 1, height - 1 - Math.round(((as - 1) / (maxAs - 1)) * (height - 1))));
  for (let x = 0; x < width; x++) {
    const d = Math.min(D - 1, Math.round((x / (width - 1)) * (D - 1)));
    const b = a.asDay[d]!;
    for (let y = yOf(b.p90); y <= yOf(b.p10); y++) if (grid[y]![x] === " ") grid[y]![x] = ".";
    grid[yOf(b.p50)]![x] = "*";
  }
  for (const t of targets) if (t.day <= D) grid[yOf(t.as)]![xOf(t.day - 1)] = "o";
  const lines = grid.map((row, y) => {
    const as = Math.round(maxAs - (y / (height - 1)) * (maxAs - 1));
    return `${String(as).padStart(3)} |${row.join("")}`;
  });
  lines.push(`    +${"-".repeat(width)}`);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => Math.round(p * (D - 1)) + 1);
  let axis = "     ";
  for (const t of ticks) {
    const pos = 5 + xOf(t - 1);
    axis = axis.padEnd(pos) + String(t);
  }
  lines.push(axis + "  (gün)");
  return lines.join("\n");
}

function table(head: string[], rows: (string | number)[][]): string {
  const out = [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`];
  for (const r of rows) out.push(`| ${r.join(" | ")} |`);
  return out.join("\n");
}

const DAYS = [1, 3, 7, 30, 90, 180, 365, 547, 730, 1095, 1460, 1825];

function dayReach(a: Agg, as: number): number {
  const i = a.asDay.findIndex((b) => b.p50 >= as);
  return i < 0 ? NaN : i + 1;
}

/** Simülatörün dokümanlarda bulunmayan, kendi seçtiği değerler. */
export const ASSUMPTIONS = [
  "Eylem süreleri (`times`, sn): toplama 3,5; yerleştirme 12; zanaat 6+1/birim; bina 20; yükseltme 18; parsel 25; araştırma 15; etkinlik 12; mini oyun 40; foto 45; keşif 45-150; her eylem +3 sn gezinme. Oynatma testleriyle güncellenmeli (docs/24 §3.12 `action-times.json`).",
  "Politikaların serbest oyun payı (ekonomik olmayan düzenleme/boyama/Serbest Atölye): dengeli %25, dekoratör %35, inşaatçı %15, koleksiyoncu %20, eniyileyici %3, minimal %35.",
  "Karar kuralı: hedef puanı = ağırlık x (CP + açılım primi) / (süre + edinme süresi); karşılanabilir hedef, en iyi hedefin ayırdığı birimi yemiyorsa yapılır; yapacak şey yoksa EP üreten eylem, son çare konmuş dekoru sil ve %100 iade al.",
  "İlham veren nokta türleri: Ev, Bahçe, oturak dekoru, Kütüphane, Müzik, Spor, Plaj, Oyun Parkı, Hayvan Köşesi; 2+ tür varsa art arda aynı nokta cezası yok. Eğilim seviyesi her 30 etkinlikte +1.",
  "Mini oyun turu İlham şarjı harcar ve etkinlik kadar İlham + `r5(10 g)` Sikke verir; balık türü/plak %50 olasılıkla yeni; kedi dostluğu toplam 5 balık (docs/21 örneği), 2. ve 3. hayvan 10 ve 15 balık.",
  "Ziyaretçi istekleri: türler malzeme (3 x z ham), yemek (2 x ceil(z) lif), yerleştir (en ucuz konmuş dekorun kopyası), etkinlik, foto; z = 1/1,5/2 olasılık %50/35/15. 1.0'da 33 istek türü (yenilik anahtarı), sürüm başına +10.",
  "Katalog: 20 gerçek içerik dekoru + docs/22'nin 19 istasyon dekoru + 141 sentetik dekor (docs/16 kaynak ve boyut dağılımına göre, sabit tohumlu). Sentetik kopya maliyeti küçük 2-3, orta 4-6, büyük 8-12 birim; malzeme o AS'de erişilebilenlerden.",
  "AS ödülü dekorları (docs/16 'Ada Seviyesi ödülü' 48) AS atlayınca bedelsiz açılır; Sikke'li katalog tarifi `r5(80 g n)` yalnızca Pazar tüccarı ve geç sürüm dekorlarının yarısı için uygulanır.",
  "Sayfa girdileri sayaçlardan türetilir: dekor sayfaları benzersiz 1.0 dekor sayısı (12'şer), kıyafet sayfaları karakter parçası sayısı (başlangıç 10 + AS başına 4 + kıyafet tarifi), keşif sayfaları kategori sayısı; tohum %12/Bahçe hasadı, İlham kartı %30/okuma (Kütüphane L3+).",
  "Keşifler: 10 işaretli parsel 1, 3, 6, 9, 12, 15, 18, 21, 25, 29. açılışlarda; gece keşfi 40 dk döngünün son 12 dk'sında veya Gözlemevi L1 ile; hava keşfi her 15 dk'lık dilimin 1/5'inde veya Gözlemevi L2 ile; AS kapıları config `discoveries`.",
  "Görevler: docs/27 §3.7 tablosundaki 60 görev; tamamlanma 'açıldıktan sonra 3-20 eylem' (öğretici 2). 1.1+ sürüm başına 20 sakin görevi, Sikke `r5(30 g k)`.",
  "Parsel şablonu docs/09 ağırlıklarıyla; koru 4-6 ağaç, kayalık 3-4 kaya, çayır 1 saz, diğerleri 0-2 ağaç/kaya; kıyı olasılığı %60 (saz ve kil yatağı 0-1); ilk 8 parsel garantisi docs/23.",
  "Kilometre taşı bileşen maliyeti (docs/09 vermez): KT1 4 tahta, KT2 4 tuğla, KT3 2 cam + 2 metal, KT4 6 tahta + 2 metal, KT5 6 tuğla, KT6 4 cam + 4 metal.",
  "L6/L7 malzemesi L5 x 1,5 ve x 2 (depo %60 kuralına kırpılır); L7 için herhangi bir dalda kademe VI düğümü şartı.",
  "Sürüm içeriği (1.1/1.2/1.3/1.4): dekor 100/120/200/250, ek sayfa 6/6/12/14, keşif 12/12/16/16, parça türü 10/20/15/15 (plan §11.3 '1. yıl ~1.500 nesne'den kaba türetme). Geç içerik CP'si `adım(tavan_v) / adım(25)` ile ölçeklenir (1,56 / 2,77 / 4,81 / 8,24; plan §3.2 'eşik büyümesiyle orantılı').",
  "Sürüm günleri: 1.1 52. gün, 1.2 87. gün (docs/54 §2 6-9 ve 11-14. hafta ortası), 1.3 365, 1.4 547. Oyuncu yayın günü başlar.",
  "Etkinlik (Hasat Şenliği) 81. günde başlar (yayın 1 Temmuz varsayımı, pencere 20 Eylül); zincir adımı 150 EP; etkinlik isteği olasılığı 1/3.",
  "Ücretli profil: 1. gün 10, sonra her 30 günde 6 ücretli dekor (her biri 2 hediye kopya, CP 0, yerleştirmesi EP 1).",
  "Depo L4 uzmanlığı Kiler (odun/lif/kil +80). Oturum süresi +-%10 sapmalı; aktif profil günlerin %90'ında, gündelik %70'inde oynar.",
];

/** Modelleme sırasında görülen doküman çelişkileri (simülatörün hangi tarafı seçtiği). */
export const DOC_CONFLICTS = [
  "docs/24 §3.12 'simülatör gerçek core kodunu kullanır' der; core'da henüz ekonomi/ilerleme/zanaat sistemi yok (yalnızca AS eşikleri, RNG, cüzdan/malzeme komutları). Simülatör AS eşiklerini ve RNG'yi `@minik/core`'dan alır, kalan kuralları kendisi uygular; core sistemleri yazılınca 'bot oturumu' altın testiyle (docs/24 §5) eşlenmeli.",
  "Bina kurma Sikke'si: docs/24 §3.5 `r5(150 g(aç))` (Atölye 215) ile docs/11 §3.2 tablosu (Atölye 150) farklı; simülatör docs/11 tablosunu kullandı. docs/24 §3.5 ilk saat bütçesindeki bina fiyatları (Atölye 260, Kafe 375...) ikisine de uymuyor.",
  "Aynı anda istek: docs/24 §3.8 '3 yuva', docs/11 Kafe tablosu L1-L5 1/2/3/3/4; simülatör docs/11'i kullandı.",
  "docs/11 L1 satırlarındaki 'Yapı I / Doğa I ...' etiketleri ile docs/11 §3.4 ve docs/65 §3.5 'L1 araştırma istemez' kuralı çelişiyor; simülatör §3.4'ü uyguladı.",
  "Başlangıç cüzdanı: docs/24 §3.5 200 Sikke, docs/61 §8 `tut.start.coins` 400; simülatör docs/24 (200) kullandı.",
  "docs/06 §8 CP değerleri (bina 150, yükseltme 110 x 1,4^(L-2), nesne 10/15/20, keşif 50, sayfa 100, istek 40) docs/24 §3.1'den farklı; simülatör docs/24'ü kullandı (docs/06 'kesin değer docs/24' der).",
  "Koru ve Taş Ocağı açılışı docs/23 'AS 8', docs/11/docs/24 'AS 7'; kristalin ilk erişimi docs/23 AS 11/12, docs/11 AS 13; metal docs/23 AS 8, docs/11 AS 7. Simülatör bina AS'lerinde docs/11'i kullandı.",
  "İçerik paketi (packages/content/defs/deco) docs/24 ile uyumsuz: `cpValue` 2-6 (docs/24 boyut CP'si 15/20/30), 1 hücrelik nesneler `medium` (docs/24: 1 hücre = küçük), tarifler kopya başına `coin` Sikke istiyor (plan §3.8: kopya yalnızca malzeme). Simülatör CP için docs/24'ü, maliyet için içeriği kullandı.",
  "docs/24 §3.4 '90 gün AS 25 (1.0 tavanı)' satırı ile sürüm takvimi (1.1 ve 1.2 ilk 90 gün içinde; docs/54) birlikte okununca 90. günde tavan 32'dir; hedef tablo 1.0 tavanını varsayıyor.",
  "docs/16 §3.2 AS ödülü 48 dekoru 'ödül' olarak sayar; docs/24 §3.5 katalog tarifi Sikke'si %13 gider payı varsayar. Simülatör AS ödülünü bedelsiz aldı; bu yüzden tarif gider payı hedefin altında kalır.",
  "Gündelik profil: docs/24 §3.12 '2 x 10 dk, günlerin %70'i' (~14 dk/gün), plan §3.2 '~30 dk/gün' (docs/24 §8 açık karar 10). Raporda `uzun:gundelik30` (3 x 10 dk, her gün) duyarlılık satırı olarak koşuldu.",
];

export function renderMarkdown(inp: ReportInput): string {
  const { cfg, aggs, alarms, statics } = inp;
  const red = alarms.filter((a) => a.durum === "kirmizi");
  const green = alarms.filter((a) => a.durum === "yesil");
  const unk = alarms.filter((a) => a.durum === "olculemedi");
  const L: string[] = [];
  const P = (s = ""): void => {
    L.push(s);
  };
  P(`# Ekonomi simülatörü raporu (${inp.date})`);
  P();
  P(`> \`pnpm --filter @minik/econ-sim sim\` çıktısı. Tohum ${cfg.seed}, içerik ${inp.contentVersion}, mod \`${inp.mode}\`, ${inp.workers} işçi, ${f1(inp.elapsedMs / 1000)} sn.`);
  P(`> Koşu sayıları: ${Object.entries(inp.runs).map(([k, v]) => `${k} ${v}`).join(", ")}.`);
  P("> Bu rapor **öneri** üretir; docs/24 sayıları değiştirilmemiştir. Varsayımlar ve doküman çelişkileri §12'dedir.");
  P();
  P("## 1. Özet");
  P();
  P(`- Alarm durumu: **${red.length} kırmızı**, ${green.length} yeşil, ${unk.length} ölçülemedi (A1-A17).`);
  const aktif = aggs["aktif"];
  const longA = aggs["uzun:aktif"];
  const longG = aggs["uzun:gundelik"];
  if (aktif) P(`- Aktif/dengeli 180 gün: medyan AS ${f1(aktif.asDay[aktif.days - 1]!.p50)}, net ${f1(aktif.hoursDay[aktif.days - 1]!)} saat; ${Number.isFinite(aktif.capDay[0]!) ? `1.0 tavanına (AS ${cfg.versions[0]!.asCap}) medyan ${f1(aktif.capDay[0]! + 1)}. günde varılıyor (hedef ~90. gün)` : `1.0 tavanına (AS ${cfg.versions[0]!.asCap}) 1.1 yayınından (${cfg.versions[1]?.day ?? "-"}. gün) önce varılmıyor; 30. gün AS ${f1(aktif.asDay[29]?.p50 ?? NaN)}`}.`);
  if (longA) P(`- Aktif uzun koşu (${longA.days} gün): son AS ${f1(longA.final["as"]!)}, CP ${f0(longA.final["cp"]!)}; AS 40'a ulaşan koşu ${pc(longA.as40Reached)}.`);
  if (longG) P(`- Gündelik uzun koşu (${longG.days} gün): son AS ${f1(longG.final["as"]!)}; AS 40'a ulaşan koşu ${pc(longG.as40Reached)}.`);
  for (const a of red.slice(0, 6)) P(`- **${a.code} ${a.ad}:** ${a.olcum}`);
  P();
  P("## 2. Alarmlar (docs/24 §3.12)");
  P();
  P(table(["Kod", "Alarm", "Durum", "Ölçüm", "Eşik"], alarms.map((a) => [a.code, a.ad, DURUM[a.durum]!, a.olcum.replace(/\|/g, "/"), a.esik.replace(/\|/g, "/")])));
  P();
  P("## 3. AS eğrisi (docs/24 §3.4, aktif profil, net oyun süresi)");
  P();
  const rows = curveRows(cfg, aggs);
  P(table(["Satır", "Net saat", "Hedef AS", "Bant", "p10", "Medyan", "p90", "Sapma", "Durum", "Koşu"], rows.map((r) => [r.label, f1(r.hours), r.target, `+-${(r.band * 100).toFixed(0)}%`, f1(r.p10), f1(r.p50), f1(r.p90), sgn(r.dev), r.ok === null ? "ölçülemedi" : r.ok ? "bantta" : "DIŞARIDA", r.source])));
  P();
  const curveAgg = longA ?? aktif;
  if (curveAgg) {
    P(`AS - takvim günü (${curveAgg.key}; '*' medyan, '.' p10-p90, 'o' docs/24 §3.4 takvim hedefi):`);
    P();
    P("```");
    P(asciiCurve(curveAgg, cfg.targets.filter((t) => t.day > 1).map((t) => ({ day: t.day, as: t.as }))));
    P("```");
    P();
  }
  if (longG) {
    P(`AS - takvim günü (${longG.key}):`);
    P();
    P("```");
    P(asciiCurve(longG, []));
    P("```");
    P();
  }
  P("### Takvim günlerine göre medyan AS (net saat)");
  P();
  const dayKeys = ["aktif", "uzun:aktif", "gundelik", "uzun:gundelik", "uzun:gundelik30"].filter((k) => aggs[k]);
  P(table(["Gün", ...dayKeys], DAYS.map((d) => [String(d), ...dayKeys.map((k) => {
    const a = aggs[k]!;
    return d <= a.days ? `${f1(a.asDay[d - 1]!.p50)} (${f1(a.hoursDay[d - 1]!)} sa)` : "-";
  })])));
  P();
  if (longG) {
    P("### Gündelik profil (docs/24 §3.4 gündelik tablosu: plan hedefi aktif takvim x 2,5)");
    P();
    const gT = [[15, 2.5 * 7], [20, 75], [25, 225], [28, 450], [33, 900], [37, 1370], [40, 1640]];
    const g30 = aggs["uzun:gundelik30"];
    P(table(["AS", "Plan hedefi (gün)", "gundelik (gün)", "gundelik30 (gün)"], gT.map(([as, d]) => [String(as), f0(d!), f0(dayReach(longG, as!)), g30 ? f0(dayReach(g30, as!)) : "-"])));
    P();
  }
  P("## 4. Diğer hedefler");
  P();
  if (aktif || longA) {
    const pick = (i: number, hours: number, get: (a: Agg) => number[]): number => {
      const src = hours > 47.5 && longA ? longA : aktif;
      return src ? get(src)[i]! : NaN;
    };
    P("Parsel sayısı (docs/09 §6, +-%15):");
    P();
    P(table(["Satır", "Hedef", "Medyan", "Sapma"], cfg.parcelTargets.map((t, i) => {
      const v = pick(i, t.hours, (a) => a.parcelsAtHours);
      return [t.label, t.n, f1(v), sgn((v - t.n) / t.n)];
    })));
    P();
    P("Tamamlanan sayfa (docs/26 §3.4):");
    P();
    P(table(["Satır", "Hedef", "Medyan"], cfg.pageTargets.map((t, i) => [t.label, t.n, f1(pick(i, t.hours, (a) => a.pagesAtHours))])));
    P();
    const src = longA ?? aktif!;
    const at = (arr: number[], d: number): string => (d <= src.days ? f1(arr[d - 1]!) : "-");
    P(`Bina seviyeleri (docs/11 §6; 1.0 binaları, ${src.key}):`);
    P();
    P(table(["Ölçüt", "Hedef", "Ölçüm"], [
      ["3. gün L3+ bina", ">= 3", at(src.l3Day, 3)],
      ["7. gün L4+ bina", ">= 1", at(src.l4Day, 7)],
      ["90. gün L5 bina", ">= 10", at(src.l5Day, 90)],
      ["90. gün L4+ bina", "16", at(src.l4Day, 90)],
      ["365. gün L5 bina", "16", at(src.l5Day, 365)],
    ]));
    P();
    P(`Araştırma (docs/65 §6): 1.0 düğümü (${statics.supply.length ? "32" : "-"}) sayısı 1. gün ${at(src.researchDay, 1)}, 30. gün ${at(src.researchDay, 30)}, 60. gün ${at(src.researchDay, 60)}.`);
    P();
  }
  P("## 5. Darboğaz (A6) ve engellenmiş süre");
  P();
  const bKeys = ["yeni", "gundelik", "aktif", "pol:minimal", "pol:dekorator", "uzun:aktif", "uzun:gundelik"].filter((k) => aggs[k]);
  P(table(["Koşu", "Engellenmiş süre", "Hedefsiz süre", "En büyük birimler"], bKeys.map((k) => {
    const a = aggs[k]!;
    const top = Object.entries(a.blockedByUnit).sort((x, y) => y[1] - x[1]).slice(0, 4);
    return [k, pc(a.blockedShare), pc(a.noGoalShare), top.map(([u, v]) => `${u} ${pc(v)}`).join(", ")];
  })));
  P();
  P("Engellenmiş süre: botun en iyi hedefi karşılanamazken eksik birimi edinmeye harcadığı oynanan süre; birim, edinme süresi en uzun eksik.");
  P();
  if (aktif) {
    P("## 6. Sikke akışı ve enflasyon (A5; aktif/dengeli 180 gün, koşu başına ortalama)");
    P();
    const inS = shares(aktif.sikkeIn);
    const outS = shares(aktif.sikkeOut);
    P(table(["Kaynak", "Toplam", "Pay", "docs/24 hedef payı"], Object.entries(aktif.sikkeIn).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, f0(v), pc(inS[k]!), pc(SIKKE_IN_TARGET[k] ?? NaN)])));
    P();
    P(table(["Yutak", "Toplam", "Pay", "docs/24 hedef payı"], Object.entries(aktif.sikkeOut).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, f0(v), pc(outS[k]!), pc(SIKKE_OUT_TARGET[k] ?? NaN)])));
    P();
    P("Bir AS'ye ilk varıştaki medyan cüzdan ve `g(AS)`:");
    P();
    const asRows: string[][] = [];
    for (let a = 2; a <= 30; a += a < 10 ? 1 : 2) asRows.push([String(a), f0(aktif.walletAtAs[a]!), gScale(cfg, a).toFixed(2), f0(aktif.walletAtAs[a]! / gScale(cfg, a))]);
    P(table(["AS", "Cüzdan", "g(AS)", "Cüzdan / g"], asRows));
    P();
  }
  P("## 7. CP kanalları (A8, A17)");
  P();
  const cKeys = ["aktif", "gundelik", "pol:dekorator", "pol:insaatci", "pol:eniyileyici", "uzun:aktif"].filter((k) => aggs[k]);
  P(table(["Kanal", ...cKeys], CHANNELS.map((c) => [c, ...cKeys.map((k) => pc(aggs[k]!.channelShare[c]!))])));
  P();
  P(table(["Koşu", "AS 21+ yeni tür CP", "AS 21+ tekrar CP", "Tekrar payı"], cKeys.map((k) => {
    const n = aggs[k]!.novelty21;
    const t = n.novel + n.repeat;
    return [k, f0(n.novel), f0(n.repeat), pc(t > 0 ? n.repeat / t : NaN)];
  })));
  P();
  P("## 8. Profiller ve politikalar");
  P();
  P(table(["Koşu", "Koşu sayısı", "Gün", "30. gün AS", "Son AS", "Net saat", "Benzersiz dekor", "Yaratım", "İlham tavanda", "Cüzdan>3x süresi", "Depo çarpması"], Object.values(aggs).map((a) => [a.key, a.runs, a.days, a.days >= 30 ? f1(a.asDay[29]!.p50) : "-", f1(a.final["as"]!), f1(a.final["netHours"]!), f0(a.final["unique"]!), f0(a.final["creations"]!), pc(a.ilhamCapShare), pc(a.inflatedShare), pc(a.harvestCapShare)])));
  P();
  if (longA) {
    P("## 9. Uzun ufuk ve sürüm takvimi (A15, A16)");
    P();
    P(table(["Sürüm", "Yayın günü", "AS tavanı", "Tavana varış (medyan gün)", "Tavanda geçen gün"], cfg.versions.map((v, i) => [v.id, v.day, v.asCap, f0(longA.capDay[i]! + 1), f0(longA.capDays[i]!)])));
    P();
    P(`AS 40 günü: aktif ${longA.as40Reached >= 0.5 ? `medyan ${f0(longA.as40Day.p50 + 1)} (p10-p90 ${f0(longA.as40Day.p10 + 1)}-${f0(longA.as40Day.p90 + 1)})` : `ulaşılamadı (${pc(longA.as40Reached)})`}${longG ? `; gündelik ${longG.as40Reached >= 0.5 ? `medyan ${f0(longG.as40Day.p50 + 1)}` : `ulaşılamadı (${pc(longG.as40Reached)})`}` : ""}.`);
    P();
  }
  P("## 10. Statik denetim (A12, docs/24 §3.1 arz tablosu)");
  P();
  P(table(["Kural", "Durum", "Ayrıntı"], statics.findings.map((x) => [x.rule, x.ok ? "tamam" : "İHLAL", x.detail.replace(/\|/g, "/")])));
  P();
  P(table(["Sürüm", "Yeni CP arzı", "docs/24 hedefi (yeni)", "Kümülatif", "Tavan eşiği", "Kapsama", "En büyük kanal"], statics.supply.map((s) => [s.version, f0(s.newCp), f0(s.targetNew), f0(s.cumulative), f0(s.threshold), s.coverage.toFixed(2), `${s.topChannel} ${pc(s.topShare)}`])));
  P();
  P(`Yalnızca toplama denetimi (docs/24 §3.13, L5 noktaları): tam stok ${inp.harvestOnly.initial} şarj, toplanan ${inp.harvestOnly.harvested} (${inp.harvestOnly.factor.toFixed(2)} x; sınır ${cfg.alarms.a4.harvestOnlyFactor}).`);
  P();
  P("## 11. Öneriler (hangi parametre, neden)");
  P();
  let k = 1;
  const seen = new Set<string>();
  for (const a of red) {
    for (const o of a.oneri) {
      if (seen.has(o)) continue;
      seen.add(o);
      P(`${k++}. **${a.code}** ${o}`);
    }
  }
  const sFail = statics.findings.filter((x) => !x.ok && !/(%60|D7|Yakınsama|İlham tavanı)/.test(x.rule));
  for (const x of sFail) P(`${k++}. **Statik** ${x.rule}: ${x.detail}`);
  if (k === 1) P("Kırmızı alarm yok.");
  P();
  P("## 12. Model, varsayımlar ve doküman çelişkileri");
  P();
  P("Model: tohumlu Monte Carlo; oyuncu yerine politika botu komut seçer. Zaman yalnızca eylem süreleriyle akar (K15); kaynak noktaları docs/24 §3.8 EP havuzuyla yenilenir; CP kanalları, zirve kuralı, kopya/sıra çarpanları, AS kotaları ve yenilik çarpanı docs/24 §3.1-3.2'dir. AS eşikleri ve rastgele üreteç `@minik/core`'dan gelir; malzemeler ve 20 dekor gerçek içerik paketinden okunur.");
  P();
  P("Modellenmeyenler: arazi/yerleşim alanı kısıtı, kıyafet/saç sayfalarının tek tek girdileri, uzmanlaşma seçimi etkileri, bina dış kaplaması ve uzmanlık değiştirme yutakları, Anı Dükkânı, eğilim XP'si.");
  P();
  P("### Varsayımlar (dokümanda olmayan değerler)");
  P();
  ASSUMPTIONS.forEach((a, i) => P(`${i + 1}. ${a}`));
  P();
  P("### Doküman çelişkileri");
  P();
  DOC_CONFLICTS.forEach((a, i) => P(`${i + 1}. ${a}`));
  P();
  return L.join("\n");
}

/** JSON çıktısı: günlük seriler 180 günde günlük, uzun koşuda haftalık örneklenir. */
export function renderJson(inp: ReportInput): unknown {
  const slim = (a: Agg): unknown => {
    const step = a.days > 200 ? 7 : 1;
    const pick = <T>(arr: T[]): T[] => arr.filter((_, i) => i % step === 0 || i === arr.length - 1);
    return {
      ...a,
      asDay: pick(a.asDay),
      hoursDay: pick(a.hoursDay),
      sikkeDay: pick(a.sikkeDay),
      parcelsDay: pick(a.parcelsDay),
      pagesDay: pick(a.pagesDay),
      researchDay: pick(a.researchDay),
      l3Day: pick(a.l3Day),
      l4Day: pick(a.l4Day),
      l5Day: pick(a.l5Day),
      daySampleStep: step,
    };
  };
  return {
    meta: { date: inp.date, seed: inp.cfg.seed, contentVersion: inp.contentVersion, mode: inp.mode, workers: inp.workers, elapsedMs: inp.elapsedMs, runs: inp.runs },
    alarms: inp.alarms,
    curve: curveRows(inp.cfg, inp.aggs),
    statics: inp.statics,
    harvestOnly: inp.harvestOnly,
    aggregates: Object.fromEntries(Object.entries(inp.aggs).map(([k, a]) => [k, slim(a)])),
    assumptions: ASSUMPTIONS,
    docConflicts: DOC_CONFLICTS,
  };
}
