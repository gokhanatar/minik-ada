import type { SimConfig } from "./config";
import type { Catalog } from "./catalog";
import type { Agg } from "./metrics";
import type { StaticReport } from "./statics";

/**
 * The docs/24 §3.12 alarm table (A1-A17). Each alarm carries its measurement, its threshold and, when red,
 * a suggestion saying which parameter should change and why.
 * Suggestions are not written into the doc; docs/24 is updated by product decision.
 */

export type Status = "yesil" | "kirmizi" | "olculemedi";

export interface Alarm {
  code: string;
  ad: string;
  durum: Status;
  olcum: string;
  esik: string;
  oneri: string[];
}

export interface AlarmInput {
  cfg: SimConfig;
  cat: Catalog;
  aggs: Record<string, Agg>;
  statics: StaticReport;
  harvestOnly: { initial: number; harvested: number; factor: number };
  unlockTotal10: number;
}

const f1 = (x: number): string => (Number.isFinite(x) ? x.toFixed(1) : "-");
const f2 = (x: number): string => (Number.isFinite(x) ? x.toFixed(2) : "-");
const pc = (x: number): string => (Number.isFinite(x) ? `%${(x * 100).toFixed(0)}` : "-");
const int = (x: number): string => (Number.isFinite(x) ? Math.round(x).toLocaleString("tr-TR") : "-");
const MONTH = 30.44;

/** Target shares for Coin sources/sinks (docs/24 §3.5). */
export const SIKKE_IN_TARGET: Record<string, number> = { istek: 0.55, gorev: 0.18, kesif: 0.07, pazar: 0.1, oneri: 0.04, jeton: 0.03, minioyun: 0.03 };
export const SIKKE_OUT_TARGET: Record<string, number> = { parsel: 0.5, bina: 0.12, yukseltme: 0.1, tarif: 0.13, pazar: 0.08 };

export function shares(rec: Record<string, number>): Record<string, number> {
  const total = Object.values(rec).reduce((s, v) => s + v, 0);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec)) out[k] = total > 0 ? v / total : 0;
  return out;
}

/** A1 rows: the run in which the checkpoint is measured (long horizon after 30 days). */
export function curveRows(cfg: SimConfig, aggs: Record<string, Agg>): { label: string; hours: number; target: number; band: number; p10: number; p50: number; p90: number; dev: number; ok: boolean | null; source: string }[] {
  return cfg.targets.map((t, i) => {
    const longA = aggs["uzun:aktif"];
    const src = t.hours > 47.5 && longA ? longA : aggs["aktif"];
    const b = src?.asAtHours[i];
    const p50 = b?.p50 ?? NaN;
    const dev = (p50 - t.as) / t.as;
    return { label: t.label, hours: t.hours, target: t.as, band: t.band, p10: b?.p10 ?? NaN, p50, p90: b?.p90 ?? NaN, dev, ok: Number.isFinite(p50) ? Math.abs(dev) <= t.band + 1e-9 : null, source: src?.key ?? "-" };
  });
}

export function evaluate(inp: AlarmInput): Alarm[] {
  const { cfg, aggs, statics } = inp;
  const A = cfg.alarms;
  const out: Alarm[] = [];
  const thr = statics.thresholds;
  const aktif = aggs["aktif"];
  const longA = aggs["uzun:aktif"];
  const longG = aggs["uzun:gundelik"];
  const push = (code: string, ad: string, durum: Status, olcum: string, esik: string, oneri: string[] = []): void => {
    out.push({ code, ad, durum, olcum, esik, oneri: durum === "kirmizi" ? oneri : [] });
  };

  // A1 curve deviation.
  {
    const rows = curveRows(cfg, aggs);
    const bad = rows.filter((r) => r.ok === false);
    const unknown = rows.filter((r) => r.ok === null);
    const oneri: string[] = [];
    const slow = bad.filter((r) => r.dev < 0);
    const fast = bad.filter((r) => r.dev > 0);
    const topUnit = aktif ? Object.entries(aktif.blockedByUnit).sort((a, b) => b[1] - a[1])[0] : undefined;
    if (slow.length > 0) {
      const worst = slow.reduce((a, b) => (a.dev < b.dev ? a : b));
      const need = thr[worst.target]! / Math.max(1, thr[Math.max(1, Math.floor(worst.p50))]!);
      oneri.push(`Yavaş satırlar (${slow.map((r) => r.label).join(", ")}): en kötü ${worst.label}'da AS ${f1(worst.p50)} (hedef ${worst.target}); o noktaya kadar CP birikimi x${f2(need)} artmalı. Engellenmiş sürenin en büyük payı ${topUnit ? `${topUnit[0]} (${pc(topUnit[1])})` : "-"}: önce bu birimin maliyet bütçesi/şarj bedeli (docs/24 §3.13 düzeltme sırası: malzeme bütçesi -> T[r] -> AS kapısı -> ödül).`);
    }
    if (fast.length > 0) {
      const worst = fast.reduce((a, b) => (a.dev > b.dev ? a : b));
      oneri.push(`Hızlı satırlar (${fast.map((r) => r.label).join(", ")}): en kötü ${worst.label}'da AS ${f1(worst.p50)} (hedef ${worst.target}). Sürüm içeriği tavanı erken açıyor ve Sikke bolluğu (A5) malzeme dışı freni kaldırıyor; geç içerik CP ölçeği (\`cp.lateScaleMode\`) ve \`lateGrowth\` birlikte gözden geçirilmeli (bkz. A15/A16 önerileri).`);
    }
    push("A1", "Eğri sapması", bad.length > 0 ? "kirmizi" : unknown.length === rows.length ? "olculemedi" : "yesil", `${rows.length - bad.length - unknown.length}/${rows.length} satır bantta${unknown.length ? `; ${unknown.length} satır ölçülemedi` : ""}; dışarıda: ${bad.map((r) => `${r.label} ${f1(r.p50)} vs ${r.target}`).join(", ") || "-"}`, "medyan AS hedefin +-%15 (notlu satırlar +-%20) içinde", oneri);
  }

  // A2 no progress for 48 hours.
  {
    const keys = ["gundelik", "aktif", "odeyen", "odemeyen", "uzun:aktif", "uzun:gundelik"].filter((k) => aggs[k]);
    const lines = keys.map((k) => ({ k, share: aggs[k]!.a2.runsWithViolation / aggs[k]!.runs, w: aggs[k]!.a2.windows / aggs[k]!.runs, first: aggs[k]!.a2.firstDay }));
    const bad = lines.filter((l) => l.share > 0.1);
    push("A2", "48 saat ilerleme yok", keys.length === 0 ? "olculemedi" : bad.length > 0 ? "kirmizi" : "yesil", lines.map((l) => `${l.k}: koşuların ${pc(l.share)}'unda, koşu başına ${f1(l.w)} pencere`).join("; "), "en az 2 oturumlu 48 saatte 0 açılım; koşuların %10'undan azında (simülatör toleransı)", bad.map((l) => `${l.k}: ilk ihlal medyan ${f1(l.first)}. gün. O AS bandına tarif/keşif/sayfa yoğunluğu eklenmeli ya da bir sonraki açılımın maliyeti düşürülmeli (docs/24 §3.13).`));
  }

  // A3 grind wall.
  {
    const src = [aktif, aggs["gundelik"]].filter((a): a is Agg => !!a);
    const rows: string[] = [];
    const oneri: string[] = [];
    let red = false;
    for (const a of src) {
      a.intervals.forEach((iv, i) => {
        const lim = A.a3[i]![1];
        rows.push(`${a.key} ${iv.band}: p90 ${f1(iv.p90)} dk (n=${iv.n})`);
        if (iv.n > 0 && iv.p90 > lim) {
          red = true;
          oneri.push(`${a.key} ${iv.band}: açılım aralığı p90 ${f1(iv.p90)} dk > ${lim} dk. Bu bantta anlamlı açılım yoğunluğu düşük: yeni tarif/dekor ailesi veya bina seviyesi araya serpiştirilmeli; malzeme darboğazı varsa önce o (A6).`);
        }
      });
    }
    push("A3", "Öğütme duvarı", src.length === 0 ? "olculemedi" : red ? "kirmizi" : "yesil", rows.join("; "), "p90: AS<10 <= 10 dk, 10-19 <= 20 dk, 20+ <= 45 dk", oneri);
  }

  // A4 consumed in a single session.
  {
    const m = aggs["maraton"];
    if (!m) push("A4", "Tek oturumda tüketme", "olculemedi", "maraton koşusu yok", "-");
    else {
      const as = m.final["as"] ?? NaN;
      const share = m.unlockCount / Math.max(1, inp.unlockTotal10);
      const checks = [
        { ok: as <= A.a4.maxAs, t: `AS ${f1(as)} <= ${A.a4.maxAs}` },
        { ok: share <= A.a4.maxUnlockShare, t: `açılım ${int(m.unlockCount)}/${int(inp.unlockTotal10)} = ${pc(share)} <= ${pc(A.a4.maxUnlockShare)}` },
        { ok: m.noGoalShare === 0, t: `açık hedefsiz süre ${pc(m.noGoalShare)}` },
        { ok: !(m.unlockRate > A.a4.rateRatio), t: `son 2 sa / ilk 2 sa açılım hızı ${f2(m.unlockRate)} <= ${A.a4.rateRatio}` },
        { ok: inp.harvestOnly.factor <= A.a4.harvestOnlyFactor, t: `yalnızca toplama ${f2(inp.harvestOnly.factor)} x stok <= ${A.a4.harvestOnlyFactor}` },
      ];
      const bad = checks.filter((c) => !c.ok);
      push("A4", "Tek oturumda tüketme", bad.length ? "kirmizi" : "yesil", checks.map((c) => `${c.ok ? "tamam" : "AŞILDI"}: ${c.t}`).join("; "), "docs/24 §3.13 maraton sınırları", bad.map((c) => `Maraton botu: ${c.t}. ${c.t.startsWith("açık hedefsiz") ? "Tek oturumda yapacak şey kalmıyor: erken AS'lere bedelsiz bir hedef (yaratım, foto görevi) ya da malzemesiz EP kaynağı eklenmeli." : "Erken eşikler veya ilk gün açılım yoğunluğu gevşek; ilk 8 saatte açılan içerik azaltılmalı."}`));
    }
  }

  // A5 inflation.
  if (!aktif) push("A5", "Enflasyon", "olculemedi", "-", "-");
  else {
    const g = cfg.sikke.gBase;
    let run = 0;
    let best = 0;
    let at = -1;
    for (let a = 3; a <= cfg.versions[0]!.asCap; a++) {
      const w0 = aktif.walletAtAs[a - 1]!;
      const w1 = aktif.walletAtAs[a]!;
      if (Number.isFinite(w0) && Number.isFinite(w1) && w0 > 0 && w1 / w0 > g) {
        run++;
        if (run > best) {
          best = run;
          at = a;
        }
      } else run = 0;
    }
    const red = aktif.inflatedShare > A.a5.share || best >= A.a5.consecutive;
    const inS = shares(aktif.sikkeIn);
    const outS = shares(aktif.sikkeOut);
    const income = Object.values(aktif.sikkeIn).reduce((s, v) => s + v, 0);
    const spend = Object.values(aktif.sikkeOut).reduce((s, v) => s + v, 0);
    const oneri = [
      `Cüzdan / en ucuz açık Sikke hedefi oranı 3'ün üstünde: oynanan sürenin ${pc(aktif.inflatedShare)}'ü; 180 günde gelir ${int(income)}, gider ${int(spend)} (gelir/gider ${f2(income / Math.max(1, spend))}). Gelir payları: ${Object.entries(inS).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v)} (hedef ${pc(SIKKE_IN_TARGET[k] ?? 0)})`).join(", ")}.`,
      `İstek ödülü \`r5(30 * g(AS) * z)\` EP ile sınırlı ama AS'ye üstel bağlı; yutaklar (parsel tavanı, bina tablosu) ise sabit sayıda. Öneri: (1) istek Sikke'sinde AS başına kota (CP kotası gibi) ya da tabanı ${int(cfg.income.requestBase)} -> ${int(cfg.income.requestBase * Math.min(1, spend / Math.max(1, income)) * 1.2)} (gider/gelir oranıyla), (2) \`g(AS)\` tabanını 1,20 -> 1,15, (3) tekrarlanabilir yutak (kaplama, uzmanlık değişimi) maliyetlerinin oyuna girmesi. Gider payları: ${Object.entries(outS).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v)}`).join(", ")}.`,
    ];
    push("A5", "Enflasyon", red ? "kirmizi" : "yesil", `oran > 3 süresi ${pc(aktif.inflatedShare)}; cüzdanın g(AS)'den hızlı büyüdüğü ardışık AS: ${best}${at > 0 ? ` (AS ${at - best + 1}-${at})` : ""}`, `süre payı <= ${pc(A.a5.share)} ve ardışık < ${A.a5.consecutive} AS`, oneri);
  }

  // A6 bottleneck.
  if (!aktif) push("A6", "Darboğaz", "olculemedi", "-", "-");
  else {
    const top = Object.entries(aktif.blockedByUnit).sort((a, b) => b[1] - a[1]);
    const [unit, share] = top[0] ?? ["-", 0];
    push("A6", "Darboğaz", share > A.a6 ? "kirmizi" : "yesil", `engellenmiş süre oynanan sürenin ${pc(aktif.blockedShare)}'ü; birim payları: ${top.slice(0, 5).map(([u, v]) => `${u} ${pc(v)}`).join(", ")}`, `tek birim <= ${pc(A.a6)}`, [
      `${unit} engellenmiş sürenin ${pc(share)}'ünde darboğaz. ${["odun", "tas", "lif", "kil", "metal", "kristal"].includes(unit) ? `Öneri sırası: ${unit} isteyen erken maliyet satırlarını (%15-25) düşür; olmazsa şarj bedeli T[${unit}] = ${cfg.effort.regenCost[unit as "odun"] ?? "-"} -> ${Math.max(3, (cfg.effort.regenCost[unit as "odun"] ?? 6) - 1)} (yakınsama şartı korunarak); başlangıç ve ilk parsel noktası sayısı artırılabilir.` : unit === "sikke" ? "Erken Sikke kaynağı yetersiz (Kafe öncesi yalnızca görev ödülü var): öğretici ödülleri veya başlangıç cüzdanı artırılmalı." : "İşlenmiş malzeme: işleme oranı veya istasyon seviye kapısı gözden geçirilmeli."}`,
    ]);
  }

  // A7 storage waste.
  if (!aktif) push("A7", "Depo israfı", "olculemedi", "-", "-");
  else push("A7", "Depo israfı", aktif.harvestCapShare > A.a7 ? "kirmizi" : "yesil", `toplama denemelerinin ${pc(aktif.harvestCapShare)}'i tavana çarptı`, `<= ${pc(A.a7)}`, ["Depo tavanları (docs/24 §3.9) toplama hızına göre dar: bir seviye erken açılmalı veya yaygın ham tavanı artırılmalı."]);

  // A8 channel dependence.
  {
    const lines: string[] = [];
    const oneri: string[] = [];
    let red = false;
    if (aktif) {
      const merged: Record<string, number> = {};
      for (const [k, v] of Object.entries(aktif.channelShare)) {
        const key = k.startsWith("cp.building") ? "cp.building.*" : k;
        merged[key] = (merged[key] ?? 0) + v;
      }
      const [ch, sh] = Object.entries(merged).sort((a, b) => b[1] - a[1])[0] ?? ["-", 0];
      lines.push(`aktif/dengeli en büyük kanal ${ch} ${pc(sh)}`);
      if (sh > cfg.channelShareMax) {
        red = true;
        oneri.push(`${ch} CP'nin ${pc(sh)}'ini veriyor (> %55): diğer kanalların (keşif, sayfa, yaratım) CP değeri artırılmalı veya bu kanalın değeri düşürülmeli.`);
      }
    }
    for (const k of ["pol:dekorator", "pol:minimal"]) {
      const a = aggs[k];
      if (!a) continue;
      const v = a.asDay[A.a8.day - 1]?.p50 ?? NaN;
      lines.push(`${k} 30. gün AS ${f1(v)}`);
      if (!(v >= A.a8.dekoratorMinimalAs)) {
        red = true;
        oneri.push(`${k} 30 günde AS ${f1(v)} (< ${A.a8.dekoratorMinimalAs}): tek tip oyuncu geride kalıyor; dekor/yerleştirme kanalının CP'si veya erken dekor çeşidi artırılmalı.`);
      }
    }
    for (const k of ["donuk:dengeli", "donuk:insaatci"]) {
      const a = aggs[k];
      if (!a) continue;
      const v = a.final["as"] ?? NaN;
      lines.push(`${k} (yalnızca 1.0) son AS ${f1(v)}`);
      if (!(v >= cfg.versions[0]!.asCap)) {
        red = true;
        oneri.push(`${k}: 1.0 içeriğiyle AS ${cfg.versions[0]!.asCap}'e ulaşılamıyor (son AS ${f1(v)}); 1.0 CP arzı veya erişilebilirliği yetersiz.`);
      }
    }
    push("A8", "Kanal bağımlılığı", lines.length === 0 ? "olculemedi" : red ? "kirmizi" : "yesil", lines.join("; "), "tek kanal <= %55; dekorator/minimal 30 günde AS 13; dengeli/insaatci 1.0 ile AS 25", oneri);
  }

  // A9 pay-to-win advantage.
  {
    const p = aggs["odeyen"];
    const q = aggs["odemeyen"];
    if (!p || !q) push("A9", "Ödeme avantajı", "olculemedi", "-", "-");
    else {
      let worst = 0;
      let wd = -1;
      for (let d = 0; d < Math.min(p.days, q.days); d++) {
        const a = p.asDay[d]!.p50;
        const b = q.asDay[d]!.p50;
        const diff = Math.abs(a - b) / Math.max(1, b);
        if (diff > worst) {
          worst = diff;
          wd = d;
        }
      }
      push("A9", "Ödeme avantajı", worst > A.a9 ? "kirmizi" : "yesil", `en büyük medyan AS farkı ${pc(worst)}${wd >= 0 ? ` (${wd + 1}. gün)` : ""}`, `<= ${pc(A.a9)}`, [
        "Ücretli paket hediye kopyaları zirve kuralıyla EP veriyor (docs/24 §3.14 kural 3) ve EP kaynak noktalarını dolduruyor: ücretli kopyaların EP'si 0 yapılmalı ya da hediye kopya sayısı düşürülmeli.",
      ]);
    }
  }

  // A10 Inspiration buildup.
  if (!aktif) push("A10", "İlham birikmesi", "olculemedi", "-", "-");
  else {
    const doneDay = aktif.researchDay.findIndex((v) => v >= inp.cat.research.filter((r) => r.vIx === 0).length);
    push("A10", "İlham birikmesi", aktif.ilhamCapShare > A.a10 ? "kirmizi" : "yesil", `İlham tavanda: oynanan sürenin ${pc(aktif.ilhamCapShare)}'i; 1.0 ağacı (${inp.cat.research.filter((r) => r.vIx === 0).length} düğüm) medyan ${doneDay >= 0 ? `${doneDay + 1}. gün` : "180 günde bitmedi"}`, `<= ${pc(A.a10)}`, [
      `İlham arzı talebi aşıyor: 1.0 ağacının toplamı 2.510 İlham, etkinlik başına ${cfg.ilham.perUseBase}+ İlham ve 6 şarj/5 EP ile ağaç erken bitiyor. Öneri: (1) tavanda etkinliğin şarj harcamaması zaten var; ek olarak geç oyuna tekrarlanabilir İlham yutağı (özel tarif, kozmetik ilham kartı) eklenmeli, (2) kademe IV-V bedelleri artırılmalı (110/160 -> ${Math.round(110 * 1.5)}/${Math.round(160 * 1.5)}; tavan kuralına dikkat), (3) şarj bedeli 5 -> 7 EP.`,
    ]);
  }

  // A11 achievement grind.
  {
    const g = aggs["gundelik"];
    if (!g) push("A11", "Başarım öğütmesi", "olculemedi", "-", "-");
    else {
      const late: string[] = [];
      const oneri: string[] = [];
      cfg.achievements.forEach((a, ai) => {
        const d = g.achievementDay[ai]![a.tiers.length - 1]!;
        if (!(d <= A.a11)) {
          late.push(`${a.id} ${a.tiers[a.tiers.length - 1]} (${Number.isFinite(d) ? `${f1(d + 1)}. gün` : "180 günde dolmadı"})`);
          const factor = Number.isFinite(d) ? A.a11 / (d + 1) : 0.5;
          oneri.push(`${a.id} üst kademesi ${a.tiers[a.tiers.length - 1]} -> ~${Math.max(a.tiers[a.tiers.length - 2]! + 1, Math.round(a.tiers[a.tiers.length - 1]! * factor))} (gündelik 30 günde dolacak şekilde)`);
        }
      });
      push("A11", "Başarım öğütmesi", late.length ? "kirmizi" : "yesil", late.length ? `30 günden geç dolan üst kademeler: ${late.join(", ")}` : "tüm modellenen üst kademeler 30 gün içinde", `gundelik profilde <= ${A.a11} gün (modellenen 8 aile)`, oneri);
    }
  }

  // A12 dead end (static + dynamic).
  {
    const bad = statics.findings.filter((x) => !x.ok && /(%60|D7|Yakınsama|İlham tavanı)/.test(x.rule));
    const ng = aktif?.noGoalShare ?? 0;
    const ngG = aggs["gundelik"]?.noGoalShare ?? 0;
    const red = bad.length > 0 || ng > 0.01 || ngG > 0.01;
    push("A12", "Ölü uç", red ? "kirmizi" : "yesil", `statik ihlal ${bad.length}; açık hedefsiz (yapacak şey yok) süre aktif ${pc(ng)}, gündelik ${pc(ngG)}`, "statik ihlal 0; hedefsiz süre <= %1 (simülatör toleransı)", [
      ...bad.map((x) => `${x.rule}: ${x.detail}`),
      ...(ng > 0.01 || ngG > 0.01 ? ["Oyuncu malzeme/şarj bitince yapacak hiçbir EP eylemi bulamıyor (AS 1-4'te Kafe ve Atölye öncesi Sikke ve EP kaynağı yok). Öneri: öğreticiye `onStart` malzemesi (odun/taş) ve AS 2-4'e malzemesiz EP kaynağı (ör. foto görevi AS 3, Ev etkinliği) eklenmeli."] : []),
    ]);
  }

  // A13 first hour.
  {
    const y = aggs["yeni"];
    if (!y || y.minuteAs.length === 0) push("A13", "İlk saat", "olculemedi", "-", "-");
    else {
      const parts = A.a13.minutes.map((m, i) => {
        const b = y.minuteAs[m - 1];
        return { m, p25: b?.p25 ?? NaN, target: A.a13.as[i]! };
      });
      const bad = parts.filter((p) => !(p.p25 >= p.target));
      const sb = y.sikkeBlockedSec;
      const red = bad.length > 0 || sb > A.a13.sikkeBlockedSec;
      push("A13", "İlk saat", red ? "kirmizi" : "yesil", `${parts.map((p) => `${p.m} dk p25 AS ${f1(p.p25)} (>= ${p.target})`).join(", ")}; Sikke yüzünden engellenmiş medyan ${f1(sb)} sn`, "p25 >= AS 3/5/7 ve Sikke engeli <= 120 sn", [
        `İlk saatte eğri geride (${bad.map((p) => `${p.m}. dk`).join(", ") || "-"}). docs/24 §3.4 el hesabı yaratım (45 CP), foto (25), keşif (30) ve istek CP'sini erken sayıyor ama Kafe AS 5, foto AS 5, ilk keşif işareti 2. parselde açılıyor. Öneri: (1) öğretici \`onStart\` ile odun 10 + taş 6 (Ev L2 ve Atölye için), (2) ilk saat dekor maliyetlerinin odun yükü azaltılmalı, (3) docs/61 \`tut.start.coins\` 400 ile docs/24 başlangıç cüzdanı 200 uzlaştırılmalı.`,
      ]);
    }
  }

  // A14 event access.
  {
    const g = aggs["gundelik"];
    const m = aggs["maraton:etkinlik"];
    const items = cfg.event.shopItems;
    const gs = g ? g.eventShop.filter((x) => Number.isFinite(x)) : [];
    const gMed = gs.length ? gs.slice().sort((a, b) => a - b)[Math.floor(gs.length / 2)]! : NaN;
    const mMed = m ? m.eventShop.filter((x) => Number.isFinite(x)).sort((a, b) => a - b)[Math.floor(m.eventShop.length / 2)] ?? NaN : NaN;
    const red = (Number.isFinite(gMed) && gMed < items) || (Number.isFinite(mMed) && mMed / items > A.a14.maratonShare);
    push("A14", "Etkinlik erişimi", !Number.isFinite(gMed) && !Number.isFinite(mMed) ? "olculemedi" : red ? "kirmizi" : "yesil", `gündelik ilk pencerede medyan ${f1(gMed)}/${items} ürün; maraton ilk gün ${f1(mMed)}/${items} (${pc(mMed / items)})`, `gündelik ${items}/${items}; maraton <= ${pc(A.a14.maratonShare)}`, [
      Number.isFinite(gMed) && gMed < items ? `Gündelik oyuncu 42 günlük pencerede dükkânı bitiremiyor: zincir jetonu (${cfg.event.chain}) artırılmalı veya dükkân toplamı (${cfg.event.shopTotal}) düşürülmeli (docs/28 §3.5).` : `Maraton ilk gün dükkânın ${pc(mMed / items)}'ini alıyor: zincir adımı başına EP (${cfg.event.chainEpPerStep}) artırılmalı.`,
    ]);
  }

  // A15 release cap balance.
  {
    const lines: string[] = [];
    const oneri: string[] = [];
    let red = false;
    if (longA) {
      for (let v = 1; v < cfg.versions.length; v++) {
        const rel = cfg.versions[v]!.day;
        const cd = longA.capDay[v]!;
        const atCap = longA.capDays[v]!;
        const toCap = cd - rel;
        const nextRel = cfg.versions[v + 1]?.day;
        lines.push(`${cfg.versions[v]!.id}: tavana ${Number.isFinite(cd) ? `${f1(toCap)} günde` : "ulaşılmadı"}, tavanda ${f1(atCap)} gün`);
        if (Number.isFinite(cd) && toCap < A.a15.minDays && nextRel !== undefined && atCap > A.a15.maxCapDays) {
          red = true;
          oneri.push(`${cfg.versions[v]!.id} tavanına yayından ${f1(toCap)} günde varılıp ${f1(atCap)} gün tavanda kalınıyor: bu sürümün eşik basamakları dik değil ya da sürüm arası çok uzun.`);
        }
      }
    }
    // Content drought: days with no new kind left under the cap (kept out of A2, counted here).
    const dsrc = longA ?? aktif;
    if (dsrc) {
      dsrc.droughtByVersion.forEach((d, v) => {
        if (!(d > 0)) return;
        lines.push(`${cfg.versions[v]!.id} içerik kuraklığı ${f1(d)} gün (${dsrc.key})`);
        if (d > A.a15.maxCapDays) {
          red = true;
          oneri.push(`${cfg.versions[v]!.id}: oyuncu tavana (AS ${cfg.versions[v]!.asCap}) varmadan sürümün bütün yeni türlerini bitiriyor ve ${f1(d)} gün hiçbir açılım bulamıyor. Bu sürümün CP arzı tavan eşiğine yetmiyor: ya sürüm içerik/CP'si artırılmalı ya da tavan bir AS düşürülmeli (kapsama oranı §10).`);
        }
      });
    }
    for (const s of statics.supply.slice(1)) {
      const ok = s.newCp >= s.targetNew * A.a15.supplyShare;
      lines.push(`${s.version} yeni arz ${int(s.newCp)} / hedef ${int(s.targetNew)} (${pc(s.newCp / s.targetNew)})`);
      if (!ok) {
        red = true;
        oneri.push(`${s.version} yeni CP arzı hedefin ${pc(s.newCp / s.targetNew)}'i (< %85): içerik CP ölçeği x${f2(s.targetNew / Math.max(1, s.newCp))} olmalı ya da sürüm içerik hacmi büyütülmeli (docs/24 §8 açık karar 9).`);
      }
    }
    push("A15", "Sürüm tavanı dengesi", lines.length ? (red ? "kirmizi" : "yesil") : "olculemedi", lines.join("; "), "tavana < 30 günde varıp > 120 gün kalmamak; sürüm arzı >= hedefin %85'i", oneri);
  }

  // A16 lifetime goal.
  {
    const lines: string[] = [];
    const oneri: string[] = [];
    let red = false;
    const asMax = cfg.as.max;
    const base40 = cfg.as.base * Math.pow(asMax, cfg.as.exp);
    for (const [a, rng, label] of [[longA, A.a16.aktif, "aktif"], [longG, A.a16.gundelik, "gundelik"]] as const) {
      const range: [number, number] = [rng[0] ?? 0, rng[1] ?? 0];
      if (!a) continue;
      const months = a.as40Day.p50 / MONTH;
      const reached = a.as40Reached;
      const finalCp = a.final["cp"] ?? 0;
      const finalAs = a.final["as"] ?? 0;
      lines.push(`${label}: ${reached >= 0.5 ? `AS 40 medyan ${f1(months)}. ay` : `AS 40'a ulaşan koşu ${pc(reached)}; son AS ${f1(finalAs)}, CP ${int(finalCp)}`}`);
      const ok = reached >= 0.5 && months >= range[0] && months <= range[1];
      if (!ok) {
        red = true;
        if (reached < 0.5) {
          const g2 = Math.pow(finalCp / base40, 1 / (asMax - cfg.as.lateFrom));
          oneri.push(`${label}: ufuk sonunda CP ${int(finalCp)} < AS 40 eşiği ${int(thr[asMax]!)}. Ya geç sürüm içeriği daha çok CP vermeli (sürüm arzı tablosu, A15) ya da \`lateGrowth\` ${cfg.as.lateGrowth} -> ${g2.toFixed(3)} (ufuk sonu CP'si AS 40'a denk gelir; core \`progression.ts\` ile birlikte değişir).`);
        } else if (months < range[0]) oneri.push(`${label}: AS 40 ${f1(months)}. ayda, hedef ${range[0]}-${range[1]}. ay; geç içerik CP ölçeği düşürülmeli.`);
        else oneri.push(`${label}: AS 40 ${f1(months)}. ayda, hedef ${range[0]}-${range[1]}. ay; geç içerik CP ölçeği artırılmalı.`);
      }
    }
    push("A16", "Ömürlük hedef", lines.length ? (red ? "kirmizi" : "yesil") : "olculemedi", lines.join("; "), `aktif ${A.a16.aktif[0]}-${A.a16.aktif[1]}. ay; gündelik ${A.a16.gundelik[0]}-${A.a16.gundelik[1]}. ay`, oneri);
  }

  // A17 leveling by grinding.
  {
    const e = aggs["pol:eniyileyici"];
    if (!e) push("A17", "Öğütmeyle seviye", "olculemedi", "-", "-");
    else {
      const t = e.novelty21.novel + e.novelty21.repeat;
      const sh = t > 0 ? e.novelty21.repeat / t : 0;
      push("A17", "Öğütmeyle seviye", t === 0 ? "olculemedi" : sh > A.a17 ? "kirmizi" : "yesil", t === 0 ? "eniyileyici AS 21'e ulaşmadı" : `AS 21+ CP'nin ${pc(sh)}'i tekrar olaylarından (${int(e.novelty21.repeat)} / ${int(t)})`, `<= ${pc(A.a17)}`, ["Yenilik çarpanı tekrarı yeterince kesmiyor: tekrar payı 0,2 -> 0,1 veya kopya/yaratım CP'si AS 21+'da 0."]);
    }
  }
  return out;
}
