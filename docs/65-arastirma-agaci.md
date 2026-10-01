# 65 — Araştırma Ağacı (Kütüphane)
> Kapsam: 1.0 = 6 dal, kademe I–V düğümleri (Kütüphane L1–L5), yazısız ağaç görünümü, bina kapısı eşlemesi | 1.1–1.2 = kademe VI (1.1) ve VII (1.2) düğümleri (Kütüphane L6–L7) | çevrim içi (1.5+) = değişiklik yok (araştırma tamamen yereldir) | 2.0 = ikinci ada ve Usta İşleri için yeni düğümler bu şemayla eklenir

## 1. Amaç ve ilkeler

Bu doküman Kütüphane araştırma ağacının **sahibi**dir: dallar, düğümler, kimlikler, İlham bedelleri, ön koşullar, sürümler ve ağacın yazısız sunumu burada tanımlanır. Diğer dokümanlar düğüme kimliğiyle atıf verir; ağacı yeniden yazmaz.

İlkeler:

1. **İmkân açar, güç açmaz (plan §3.2).** Düğüm yeni araç, parça ailesi, dekor ailesi, tarif veya seçenek ekler. Sayısal avantaj (verim, hız, indirim, kapasite) vermez.
2. **Yalnızca ekler, asla kısmaz (K20).** Temel yapı parçaları (44 bedelsiz parça), tam renk paleti, Kolay/Serbest Yapı araçlarının varsayılanları, Serbest Atölye, arazi araçlarının AS kapıları ve 12 zemin boyası hiçbir düğüme bağlı değildir. Bir düğüm hiçbir şeyi kilitlemez, hiçbir şeyi geri almaz; açılmamış düğüm yalnızca "henüz eklenmemiş çeşit" demektir.
3. **Anında (K15).** Araştırma onaylanınca aynı karede tamamlanır; 2–4 sn'lik kutlama animasyonu atlanabilir. Süre, kuyruk, "araştırılıyor" durumu, hızlandırma yoktur.
4. **Yalnızca İlham ile.** Bedel İlham'dır; Sikke, malzeme, İnci ile araştırma yapılmaz, İnci ile düğüm atlanmaz (docs/24 §3.6, §3.14).
5. **Okumadan anlaşılır (K18).** Ağaç yazısızdır: her düğüm açtığı şeyin resmiyle, bedel İlham kavanozuyla, şart AS rozeti ve Kütüphane silüetiyle gösterilir.
6. **Seçim özgürdür, sıra yumuşaktır.** Dallar arasında sıra yoktur; dal içinde kademe sırası vardır. Her şey sonunda açılabilir; yanlış seçim yoktur, sıfırlama gerekmez.

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| Plan §3.2 | Kütüphane'de İlham harcanan dallanan ağaç; yaratıcı araçları ve parça ailelerini açar; tam tanım bu dosyada |
| Plan §3.2 zaman eğrisi (ömürlük ilerleme kararı) | 1 saat: Kütüphane L1 (AS 6–7, ilk düğüm); 3 saat: ilk araştırma dalı (bir dalın kademe I–II düğümleri, AS 9–10); 30 gün (AS 20): gelişmiş editör araçlarının çoğu (kademe IV, AS 18); tamamı kademe V ile AS 23'te (~60. gün). Kademe VI AS 28 (1.1 tavanı), VII AS 32 (1.2 tavanı) |
| Plan §3.8 | İlham tavanı 100 -> 300 (Kütüphane); basamaklar docs/24 §3.6: Kütüphane yok 100, L1 120, L2 160, L3 200, L4 250, L5 300 |
| Plan §3.4, docs/11 §3.4 | Bina kurmak araştırma istemez; L3 ve L5 herhangi bir dalda II. ve IV. kademe düğümü ister; kademe <= Kütüphane seviyesi. Alan-dal bağı yok (§3.5) |
| Plan §4.7, §4.11 | İleri editör araçları araştırmayla kademeli açılır; yeni oyuncu 6 düğme görür; kademeler arasında serbest geçiş, yaş kilidi yok |
| K15 | Araştırma anında |
| K18, K19 | Ağaç yazısız; ikonlar prosedürel, sözlük docs/35 §3.14 |
| K20 | Hiçbir düğüm mevcut yaratıcılığı kısmaz, yalnızca ekler |
| docs/11 §3.4 | Bir araç aynı anda hem bina seviyesiyle hem araştırmayla kilitlenmez: kopyala, aynala, gruplama, şablon, eksen simetrisi Atölye'dedir (docs/14 §3.4); bu ağaçta yer almaz |

## 3. Kurallar ve akışlar

### 3.1 Kademe, Kütüphane seviyesi, AS, bedel

| Kademe | Kütüphane seviyesi | En erken AS | İlham bedeli | Kütüphane seviyesindeki İlham tavanı | Sürüm |
|---|---|---|---|---|---|
| I | L1 | 6 | 20 | 120 | 1.0 |
| II | L2 | 9 | 40 | 160 | 1.0 |
| III | L3 | 13 | 70 | 200 | 1.0 |
| IV | L4 | 18 | 110 | 250 | 1.0 |
| V | L5 | 23 | 160 | 300 | 1.0 |
| VI | L6 | 28 | 220 | 300 | 1.1 |
| VII | L7 | 32 | 280 | 300 | 1.2 |

- Kütüphane seviye AS'leri docs/11 §3.7'dir (L1 6, L2 9, L3 13, L4 18, L5 23); L6–L7 docs/11 §3.9 kapı kuralıyla (Kütüphane açılış AS 6 -> L6 AS 28, L7 AS 32; sürüm tavanları 1.1 = 28, 1.2 = 32 olduğundan kademe VI 1.1'de, VII 1.2'de erişilebilir).
- Kademe bedelleri docs/24 §3.6 ile aynıdır. Doğrulayıcı kuralı: düğüm bedeli, düğümün açılabildiği Kütüphane seviyesindeki İlham tavanını aşamaz (her satırda sağlanır).
- **Ön koşul:** (a) düğümün `minAs` değeri, (b) Kütüphane seviyesi >= kademe, (c) `requires` listesindeki düğümler (aynı dalda bir önceki kademenin omurga düğümü). Başka dala ön koşul yoktur.

### 3.2 Araştırma akışı

```
KAPALI -> (şartlar tamam) AÇILABİLİR -> (dokun) ÖNİZLEME -> (onay) AÇILDI
                                         -> (geri) AÇILABİLİR
```

| Adım | Ne olur |
|---|---|
| KAPALI | Düğüm silüettir. Dokununca eksik şartlar resimli görünür: AS rozeti + kalan Canlılık çubuğu, Kütüphane silüeti + seviye noktaları, bağlı önceki düğümün parlayan hattı |
| AÇILABİLİR | Düğüm hafifçe atar; altında İlham kavanozu bedeli (1–5 nokta veya dolan kavanoz, docs/19 miktar kuralı). İlham yetmiyorsa kavanoz soluk kontur, düğüm yine önizlenebilir |
| ÖNİZLEME | Açılacak şey canlandırılır: araçsa eylem ikonu eylemini oynatır; parça/dekor ailesiyse render'lar sırayla döner; tarifse girdi -> çıktı resmi |
| AÇILDI | `research.unlock {id}` komutu: şartlar yeniden denetlenir, İlham düşer, açılımlar verilir, EP 3 yazılır (docs/24 §3.8). Kutlama 2–4 sn (dal ucundan yaprak açılır, açılan şey ilgili rafa uçar); atlanabilir. Yeni araç ilgili kademenin çubuğuna tek seferlik "kutudan çıkma" ile gelir (docs/14 §3.4) |

Kurallar:
- Araştırma geri alınamaz (docs/46 geri alınamayan komutlar) ama geri alınacak bir şey de yoktur: açılım hiçbir şeyi değiştirmez, yalnızca ekler.
- İlham tavandayken ağaç Kütüphane panelinin açılışında öne çıkar (docs/12 §3.6 tavan davranışı).
- Kütüphane STORED iken ağaç açılmaz ama açılmış düğümler geçerli kalır (docs/10 §3.3).
- Ücretli paketler düğüm açmaz, düğüm bedelini düşürmez (docs/24 §3.14).

### 3.3 Dallar

| Dal | Kod | Ne ekler | Omurga düğümü sayısı (1.0) | Toplam düğüm |
|---|---|---|---|---|
| Yapı Parçaları | `yapi` | yapı parçası aileleri, özel parça tarifleri, mimari dekor | 5 | 8 |
| Editör Araçları | `editor` | Serbest/Usta Yapı araçları, Canlandır davranışları | 5 | 8 |
| Renk/Desen | `renk` | desen çeşitleri, Resim Tahtası damgaları, palet yönetimi | 5 | 7 |
| Arazi | `arazi` | yol/çit/köprü/kıyı aileleri, fırça kolaylıkları, yeni üst boyalar (1.1) | 5 | 7 |
| Doğa/Zanaat | `doga` | bitki ve bahçe dekor aileleri, doğa tarifleri | 5 | 7 |
| Yaşam/Sakinler | `yasam` | sakin ve hayvanların kullandığı etkileşimli dekor aileleri, şenlik süsleri | 5 | 7 |

"Omurga düğümü" her dalda her kademede bir tanedir ve bir sonraki kademenin ön koşuludur. "Yan düğüm" omurgaya bağlı ek seçenektir; hiçbir şeyin ön koşulu değildir.

### 3.4 Düğüm tabloları

Sütunlar: **K** kademe, **O/Y** omurga/yan, **AS** en erken AS, **İ** İlham bedeli, **Ön koşul** aynı daldaki düğüm, **Sürüm**, **Açtığı** (atıf), **Editör kademesi** (açtığı aracın göründüğü kademe; K Kolay, S Serbest, U Usta).

**Dal 1 — Yapı Parçaları (`yapi`)**

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.yapi.kavisli_01` | I | O | 6 | 20 | — | 1.0 | Kavisli parça ailesi `part.curve.*` (6 parça, bedelsiz; docs/14 §3.22 B) | S, U |
| `research.yapi.mekanik_01` | II | O | 9 | 40 | `kavisli_01` | 1.0 | Tekerlek tarifi `recipe.part.wheel_01` (Atölye L2; Canlandır "dön" ile; docs/22 #22) | S, U |
| `research.yapi.sihirli_01` | II | Y | 9 | 40 | `kavisli_01` | 1.0 | Sihirli destek parçaları: bulut `part.magic.cloud_01`, mıknatıs taşı `part.magic.magnet_01` (bedelsiz, `selfSupported`; docs/14 §3.22 J) | K, S, U |
| `research.yapi.suslu_01` | III | O | 13 | 70 | `mekanik_01` | 1.0 | Süslü Tuğla Kemer tarifi `recipe.part.brickarch_01` (kemer açıklığı tutamacı; docs/22 #23) | S, U |
| `research.yapi.mimari_01` | IV | O | 18 | 110 | `suslu_01` | 1.0 | Mimari süs dekor ailesi: sütun, korniş (2 dekor; docs/16 "Araştırma" kaynağı) | — |
| `research.yapi.kule_01` | V | O | 23 | 160 | `mimari_01` | 1.0 | Çatı süsü dekor ailesi: rüzgâr gülü (1 dekor, 3 renk kanalı) | — |
| `research.yapi.kule_02` | VI | O | 28 | 220 | `kule_01` | 1.1 | Kule ve kubbe parça ailesi II (1.1 içerik paketiyle gelen parçalar; 300 parça bütçesiyle uyumlu) | S, U |
| `research.yapi.icmekan_01` | VII | O | 32 | 280 | `kule_02` | 1.2 | İç mekân yapı parçaları: ara kat, merdiven boşluğu (Ev iç mekânı 1.2 ile) | S, U |

**Dal 2 — Editör Araçları (`editor`)**

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.editor.canlandirma_01` | I | O | 6 | 20 | — | 1.0 | Canlandır'ın kalan 4 davranışı: yanıp sön, ses çıkar, dokununca aç/kapa, parçacık saç (dön, sallan, zıpla baştan açıktır; docs/14 §3.4) | K, S, U |
| `research.editor.serbest_dondurme_01` | II | O | 9 | 40 | `canlandirma_01` | 1.0 | Yatır (tilt, 6 duruş) + yaw 1° adımı. **İlk Usta aracıdır: Usta Yapı konumunu açar** (§3.6) | U |
| `research.editor.hassas_01` | III | O | 13 | 70 | `serbest_dondurme_01` | 1.0 | Hassas itme (1 U), özel kılavuz (en çok 8), kat kesiti (docs/14 §3.4) | U |
| `research.editor.cogaltma_01` | III | Y | 13 | 70 | `serbest_dondurme_01` | 1.0 | Dizi çoğalt, dairesel çoğalt, yol boyunca çoğalt (adet 2..24) | U |
| `research.editor.modul_01` | IV | O | 18 | 110 | `hassas_01` | 1.0 | Modül yap / düzenle; iç içe modüller (derinlik en çok 3; docs/14 §3.10) | U |
| `research.editor.dairesel_simetri_01` | V | O | 23 | 160 | `modul_01` | 1.0 | N'li dairesel simetri (N = 2..12). Bu düğümle 1.0'ın gelişmiş editör araçlarının tamamı açılmış olur (eksen simetrisi Atölye L5, AS 22) | U |
| `research.editor.ezgi_01` | VI | O | 28 | 220 | `dairesel_simetri_01` | 1.1 | Ezgi Kutusu ek ses paletleri: çan, marimba, kalimba (Ezgi Kutusu'nun kendisi 1.1 sürümüyle bedelsiz gelir) | S, U |
| `research.editor.kural_01` | VII | O | 32 | 280 | `ezgi_01` | 1.2 | Kural blokları ek tetik/eylem blokları: "hava değişince", "hayvan yaklaşınca", "renk değiştir" (2 bloklu temel set 1.2 sürümüyle bedelsiz gelir) | S, U |

**Dal 3 — Renk/Desen (`renk`)**

Tam palet, 1–3 renk kanalı, temel desenler (çizgi, puan, kareli, dalga), kendi paletini kaydetme ve damlalık ilk günden açıktır (K20, plan §4.11). Bu dal yalnızca çeşit ekler.

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.renk.desen_01` | I | O | 6 | 20 | — | 1.0 | Desen çeşidi I: zikzak, ekose, yıldız serpme | S, U |
| `research.renk.damga_01` | II | O | 9 | 40 | `desen_01` | 1.0 | Resim Tahtası damga seti II (12 damga) + ince yuvarlak fırça | K, S, U |
| `research.renk.desen_02` | III | O | 13 | 70 | `damga_01` | 1.0 | Desen çeşidi II: balık pulu, petek, çiçek serpme; desen açısında 15° kademe | S, U |
| `research.renk.ustalik_01` | IV | O | 18 | 110 | `desen_02` | 1.0 | Palet yönetimi sekmesi: "yaratımdaki renkleri palete çek", "renk değiştir" (bir rengi tüm yaratımda başka renge eşle); docs/14 §3.4 "renk ustalığı" | U |
| `research.renk.desen_03` | V | O | 23 | 160 | `ustalik_01` | 1.0 | Desen çeşidi III: mozaik, dantel, rüzgâr gülü | S, U |
| `research.renk.kaleydoskop_01` | VI | O | 28 | 220 | `desen_03` | 1.1 | Desen üretecine 6'lı ve 8'li kaleydoskop kipleri (4'lü kip desen üreteciyle bedelsiz gelir) | S, U |
| `research.renk.tekrar_01` | VII | O | 32 | 280 | `kaleydoskop_01` | 1.2 | Kumaş ve duvar kâğıdı desenleri için yarım kaydırma ve ayna tekrar kalıpları | S, U |

**Dal 4 — Arazi (`arazi`)**

Arazi araçları AS ile açılır ve bu dala bağlı değildir: boya, boya silgisi, damlalık AS 9; yükseklik, düzle, rampa AS 14; su fırçası KT2 (docs/17 §3.6). 12 zemin boyası AS 9'da birlikte açıktır. Bu dal doğrusal ve kıyı dekor ailelerini ve fırça kolaylıklarını ekler.

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.arazi.yol_01` | I | O | 6 | 20 | — | 1.0 | Yol ve çit ailesi I: çakıl yol, çubuk çit (2 dekor ailesi; çizgi-sürükle, docs/16 §3.5) | — |
| `research.arazi.kopru_01` | II | O | 9 | 40 | `yol_01` | 1.0 | Tahta köprü ailesi (`placementRule: "water"` + `spanToLand: true`; docs/16 §3.4) | — |
| `research.arazi.kiyi_01` | III | O | 13 | 70 | `kopru_01` | 1.0 | Kıyı süsleri: kaya öbeği, saz öbeği (2 dekor) | — |
| `research.arazi.teras_01` | IV | O | 18 | 110 | `kiyi_01` | 1.0 | İstinat duvarı ailesi: yükseklik kenarına oturan taş duvar (1 dekor ailesi; çizgi-sürükle) | — |
| `research.arazi.genis_firca_01` | V | O | 23 | 160 | `teras_01` | 1.0 | Boya, boya silgisi ve düzle araçlarına 7x7 fırça boyutu (darbe başına 256 hücre sınırı korunur; docs/17 §3.6) | — |
| `research.arazi.ust_boya_01` | VI | O | 28 | 220 | `genis_firca_01` | 1.1 | Yeni üst boyalar: kiremit döşeme, yaprak halısı (docs/17 kapsamı "1.1–1.2 yeni boyalar") | — |
| `research.arazi.dere_01` | VII | O | 32 | 280 | `ust_boya_01` | 1.2 | Dere ve şelale dekor ailesi (uçurum kenarına oturan su akışı; su hücresi kuralları docs/17) | — |

**Dal 5 — Doğa/Zanaat (`doga`)**

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.doga.cicek_01` | I | O | 6 | 20 | — | 1.0 | Çiçek ve çalı dekor ailesi: lavanta çalısı, yabani gül (2 dekor) | — |
| `research.doga.fener_01` | II | O | 9 | 40 | `cicek_01` | 1.0 | Bahçe Feneri tarifi `recipe.workshop.lantern_01` (Atölye L2; gece ışık verir; docs/22 #15) | — |
| `research.doga.meyve_01` | III | O | 13 | 70 | `fener_01` | 1.0 | Meyve ağacı dekoru (1 dekor, mevsime göre görünüm) | — |
| `research.doga.teleskop_01` | IV | O | 18 | 110 | `meyve_01` | 1.0 | Bahçe Teleskobu tarifi `recipe.lab.telescope_01` (Laboratuvar L3; docs/22 #34) | — |
| `research.doga.kristal_01` | V | O | 23 | 160 | `teleskop_01` | 1.0 | Işıklı kristal öbeği dekoru (1 dekor; gece ışık bütçesi docs/16) | — |
| `research.doga.kumas_01` | VI | O | 28 | 220 | `kristal_01` | 1.1 | Terzi (1.1) desenli kumaş tarifleri (3) | — |
| `research.doga.sera_01` | VII | O | 32 | 280 | `kumas_01` | 1.2 | Sera (1.2) mevsim dışı çiçek tarhı ailesi (3 dekor) | — |

**Dal 6 — Yaşam/Sakinler (`yasam`)**

| Kimlik | K | O/Y | AS | İ | Ön koşul | Sürüm | Açtığı | Editör kademesi |
|---|---|---|---|---|---|---|---|---|
| `research.yasam.bulusma_01` | I | O | 6 | 20 | — | 1.0 | Piknik masası (1 dekor; 4 oturma noktası, sakinler kullanır) | — |
| `research.yasam.istek_01` | II | O | 9 | 40 | `bulusma_01` | 1.0 | Amblemli isim tabelası (1 dekor; sakin evinin önüne, amblem basılır) | — |
| `research.yasam.oyun_01` | III | O | 13 | 70 | `istek_01` | 1.0 | Seksek taşı (1 dekor; çocuk sakinler ve karakter oynar) | — |
| `research.yasam.hayvan_01` | IV | O | 18 | 110 | `oyun_01` | 1.0 | Kedi tırmalama kulesi (1 dekor; hayvan etkileşim noktası, docs/21) | — |
| `research.yasam.senlik_01` | V | O | 23 | 160 | `hayvan_01` | 1.0 | Bayrak zinciri (1 dekor; Resim Tahtası baskısı alır, çizgi-sürükle) | — |
| `research.yasam.yasayan_01` | VI | O | 28 | 220 | `senlik_01` | 1.1 | Yaşayan eser ek nokta türleri: dans, oyun, uyku (oturma/ışık/ses noktaları Yaşayan eserle 1.1'de bedelsiz gelir; docs/14 §3.12) | S, U |
| `research.yasam.sahne_01` | VII | O | 32 | 280 | `yasayan_01` | 1.2 | Sahne modu ek poz setleri (12 poz) | — |

**Sayımlar (1.0):** 32 düğüm (6 dal x 5 omurga + 2 yan). İlham toplamı: omurga 6 x 400 = 2.400 + yan 40 + 70 = **2.510 İlham**. Araştırmayla açılan dekor 20 (yapi 3, arazi 6, doga 6, yasam 5; fener ve teleskop tarifleri dahil) = docs/16 §3.2 "Araştırma" satırı. Araştırmayla açılan yapı parçası 8 (kavisli 6, sihirli 2), özel parça tarifi 2 (tekerlek, süslü kemer), dekor tarifi 2 (fener, teleskop). 1.1–1.2: 12 düğüm (6 x VI + 6 x VII), 3.000 İlham.

### 3.5 Bina kapısı (docs/11 §3.4)

Bina alanı ile araştırma dalı arasında **bağ yoktur** (G0 kararı). Kural:
- Bina kurmak (L1): araştırma istemez.
- L3: **herhangi bir dalda** kademesi II olan en az bir düğüm açılmış olmalı.
- L5: herhangi bir dalda kademesi IV olan en az bir düğüm açılmış olmalı.

Böylece oyuncu ilgisini çeken dalı araştırır (K20: seçim özgürlüğü); örneğin Gözlemevi'ni kurmak ya da yükseltmek için Editör dalı gerekmez. 1.1–1.2 binaları aynı kuralı kullanır.

Kontrol: kademe II AS 9'da, IV AS 18'de açılabilir; docs/11 tablolarında en erken L3 AS 9 (Ev, Bahçe), en erken L5 AS 21 (Ev, Bahçe) olduğundan hiçbir yükseltme kapısı Kütüphane'den önce gelmez. Her kapı, oyuncunun seçtiği daldaki 40–110 İlham'lık tek düğümle geçilir.

### 3.6 Kolay Yapı -> Serbest Yapı -> Usta Yapı geçişi

Kademe anahtarı serbesttir; yaş, seviye veya ödeme kilidi yoktur (docs/14 §3.3). Araştırma kademeleri **kilitlemez**, kademelerin araç çubuğuna **araç ekler**.

| Kademe | Ne zaman görünür | Hangi düğümler ne ekler | Düğümsüz ne vardır |
|---|---|---|---|
| Kolay Yapı | Başlangıç (varsayılan) | `editor.canlandirma_01` (4 davranış), `yapi.sihirli_01` (bulut, mıknatıs taşı), `renk.damga_01` (damgalar) Kolay'da da görünür | 6 araç: Parça kutusu, Boya, Çevir, Sil, Geri al, Fikir; 16 hazır boy; Canlandır (dön, sallan, zıpla); Resim Tahtası |
| Serbest Yapı | Anahtar baştan açık; tanıtımı AS 10'da (docs/62) | `yapi.kavisli_01`, `yapi.mekanik_01`, `yapi.suslu_01`, `renk.desen_01..03`, `renk.damga_01` parça kutusuna ve boya paneline ekler | Serbest konum, döndürme 90/45/15, ölçek, şekil tutamaçları (uzat, eğ, incelt), renk, temel desenler, damlalık, kilitle, gizle; Atölye L2: çoğalt, kopyala/yapıştır, aynala; Atölye L3: çoklu seçim, grupla, hizala, şablon |
| Usta Yapı | `editor.serbest_dondurme_01` açılınca (kademe II, AS 9 ~ 3. saat); öncesinde anahtarın Usta konumu silüettir ve dokununca bu düğümün resmini gösterir | II `serbest_dondurme_01` (yatır, yaw 1°) -> III `hassas_01` (hassas itme, kılavuz, kat kesiti) ve `cogaltma_01` (dizi/dairesel/yol çoğaltma) -> IV `modul_01` (modüller) -> V `dairesel_simetri_01`; ayrıca IV `renk.ustalik_01` (palet yönetimi) | Serbest Yapı'nın her şeyi; Atölye L5 eksen simetrisi (AS 22) |

Geçiş ağacı (omurga, yazısız görünümde soldan sağa):

```
KOLAY -- (anahtar) -- SERBEST -- editor II: serbest_dondurme_01 --> USTA konumu açılır
  |                     |                         |
  | canlandirma_01 (I)  | kavisli_01 (I)          +- III hassas_01 -- IV modul_01 -- V dairesel_simetri_01
  | sihirli_01 (II)     | desen_01..03            +- III cogaltma_01
  | damga_01 (II)       | mekanik_01, suslu_01    +- IV renk.ustalik_01
```

K20 denetimi: (a) hiçbir düğüm bir kademeden araç kaldırmaz; (b) Usta'da kurulmuş yaratım Kolay'da açılınca parçaları değişmez (docs/14 kademe düşürme kuralı); (c) başkasının planında açılmamış bir düğümün parçası varsa plan yine gezilir ve kaydedilir, yalnızca o parçaların eksikliği resimli gösterilir (plan §4.9); bedelsiz temel parçalardan oluşan planlar herkesçe kurulur; (d) Serbest Atölye açılmış her şeyle bedelsizdir.

### 3.7 Resimli sunum (yazısız ağaç)

| Öğe | Görünüm | İkon (docs/35 §3.14) |
|---|---|---|
| Panel girişi | Kütüphane'ye dokun -> bina paneli -> araştırma düğmesi | `icon.prog.research` |
| Ağaç | Ortada gövde (Kütüphane silüeti); 6 dal gövdeden yelpaze gibi yukarı açılır; her dalın dibinde dal ikonu; kademeler dal boyunca aşağıdan yukarı (I en altta). Yan düğüm omurgadan kısa bir sapla ayrılır | dal ikonları `icon.research.yapi`, `.editor`, `.renk`, `.arazi`, `.doga`, `.yasam` |
| Düğüm | Yuvarlak yaprak içinde açtığı şeyin resmi: parça/dekor/tarif için nesnenin render'ı (aile 1); araç için mevcut eylem ikonu (ör. `icon.edit.array`, `icon.edit.nudge`, `icon.edit.section`, `icon.edit.module`, `icon.edit.symmetry`, `icon.anim.animate`, `icon.edit.pattern`) | aile 1 veya aile 2 |
| Kilitli düğüm | Soluk silüet + `icon.st.locked`; dokununca eksik şartlar resimli | `icon.st.locked` |
| Bedel | Düğümün altında İlham kavanozu; 20–280 bedel dolan kavanoz oranıyla, rakam ikincil | `icon.cur.ilham` |
| AS şartı | AS rozeti + kalan Canlılık çubuğu | AS bayrağı (docs/44) |
| Kütüphane seviyesi şartı | Küçük Kütüphane silüeti + 1–7 nokta | `icon.prog.upgrade` |
| Bağlantı | Açılmış hat dolu ve parlak; kapalı hat kesik | — |
| Açılış anı | Yaprak açılır, içindeki resim ilgili rafa (parça kutusu, katalog, araç çubuğu, tarif) uçar | — |

- Etiketler ikincildir ("Etiketleri göster" açıksa düğüm adı küçük yazıyla); ağaç etiketsiz de eksiksizdir (metinsiz derleme testi).
- Düğüm basılı tutulunca açacağı aracın ikonu eylemini küçük önizleme olarak oynatır (plan §6.1).
- Dokunma hedefi en az 48 dp (Kolay Yapı'da 64 dp düğme kuralı panel düğmeleri için); ağaç yakınlaştırılamaz, tek ekrana sığar; 320 dp genişlikte dallar iki satıra kırılır.

## 4. Veri

Şema `docs/47` §4.1.8 (`Research`). Tanım dosyası: `content/defs/research/<kimlik>.json`. Oyuncu durumu: `SaveRoot.research.done: number[]` (defIx listesi).

```json
{
  "id": "research.editor.serbest_dondurme_01",
  "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "tool"],
  "nameKey": "research.editor.serbest_dondurme_01.name",
  "origin": "base",
  "branch": "editor", "tier": 2, "minAs": 9,
  "requires": ["research.editor.canlandirma_01"],
  "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "tool", "key": "tilt" }, { "kind": "tool", "key": "yaw_1deg" }, { "kind": "feature", "key": "editor_tier_master" } ],
  "editorTier": "master",
  "icon": "icon.edit.rotate"
}
```

```json
{
  "id": "research.doga.fener_01",
  "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "recipe"],
  "nameKey": "research.doga.fener_01.name", "origin": "base",
  "branch": "doga", "tier": 2, "minAs": 9,
  "requires": ["research.doga.cicek_01"],
  "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "recipe", "id": "recipe.workshop.lantern_01" } ]
}
```

Bina kapısı biçimi (docs/11 §4): `"requires": { "as": 13, "research": { "branch": "yasam", "tier": 2 } }`.

Doğrulayıcı kuralları (`pnpm content:build`):

| Kod | Kural |
|---|---|
| R01 | Kimlik biçimi `research.<dal>.<ad>_nn`; `branch` kimlikteki dalla aynı |
| R02 | `cost.inspire` = kademe bedeli (§3.1) ve <= kademenin Kütüphane seviyesindeki İlham tavanı |
| R03 | `minAs` >= kademenin Kütüphane seviyesi AS'si |
| R04 | `requires` yalnızca aynı daldaki bir alt kademe düğümü; döngü yok |
| R05 | Her dalda 1.0 için I–V her kademede tam bir omurga düğümü |
| R06 | `unlocks` boş olamaz; `kind` yalnızca docs/47 `Unlock` türleri (`tool`, `family`, `recipe`, `item`, `feature`); sayısal kazanç (`yield`, `discount`, `capacity`, `speed`) yasak |
| R07 | Bir araç hem Atölye seviyesinin hem bir düğümün `unlocks` listesinde olamaz (docs/11 §3.4) |
| R08 | Temel bedelsiz parçalar (docs/14 §3.22 A, C, D, E, F; J'den balon ve ip) hiçbir `unlocks` listesinde geçemez (K20: baştan açıktır) |
| R09 | 1.0 dekor açılımlarının toplamı docs/16 §3.2 "Araştırma" satırıyla eşit (20) |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Düğüm kimliği içerikten kaldırıldı | içerik güncellemesi | kimlikler silinmez; `deprecated` + `remapTo` (docs/48) | yükleme | remap; yoksa `done` girdisi korunur, açılımlar geçerli kalır |
| Açılmış düğüm ama açılımı eksik | eski kayıt, yeni sürümde düğüme açılım eklendi | yüklemede `done` listesinden açılımlar yeniden türetilir (kayda yazılmaz) | yükleme | türetme |
| İlham yetmeden onay | UI yarışı | komut içinde bedel yeniden denetlenir | komut reddi | onay düğmesi uyur; kavanoz soluk |
| Tavan düşüşü (Kütüphane STORED) | oyuncu Kütüphane'yi sakladı | tavan katkısı korunur (docs/10 §3.3) | — | — |
| Kademe sırası atlanmış kayıt | bozulma veya düzenleme | `requires` denetimi | makullük denetimi (docs/42) | düğüm açık kalır (cezalandırma yok), `integrity` notu |
| Başkasının planında açılmamış aile | plan kodu içe aktarma | eksikler resimli listelenir | içe aktarma doğrulayıcısı | plan gezilir ve kaydedilir; eksik parçalar açılınca kurulabilir |
| Bina kapısı kilitlenmesi | eşlenen dalda kademe düğümü yok | R05 | içerik doğrulayıcı | derleme kırılır |

## 6. Test ve kabul ölçütleri

- İçerik doğrulayıcı R01–R09 her derlemede 0 hata.
- Birim: her düğüm için `research.unlock` şart denetimi (AS, Kütüphane seviyesi, `requires`, İlham), İlham düşüşü, açılımların verilmesi; ikinci kez açma reddi; geri al yığınına girmeme.
- Özellik tabanlı: rastgele komut dizilerinde `done` yalnızca büyür; İlham negatif olmaz; hiçbir düğüm açılımı mevcut bir aracı/parçayı kaldırmaz (açılım öncesi ve sonrası araç kümesi alt küme ilişkisi).
- Bot: AS 6'da her dalın kademe I düğümü açılabilir; 1.0 ağacının tamamı AS 23'te açılabilir; her bina kapısı eşlenen dalda tek düğümle geçilir.
- Simülatör (docs/24): aktif profil 3. saatte (AS 10) en az bir dalın I–II düğümlerini, 30. günde (AS 20) `editor` dalının kademe IV'e kadarını, ~60. günde (AS 23) tamamını açmış; 1.0 ağacının tamamı (2.510 İlham) gündelik profilde AS 23'e ulaşıldığında açılabilir (uzun ufuk koşusu; `docs/24` §3.4 gündelik hedefi); İlham tavanda geçen süre alarmı (docs/12 §3.6) tetiklenmez.
- Metinsiz derleme: 4–6 yaş 5 çocuktan >= 4'ü ağaçta bir düğümü açıp açılan parçayı editörde bulur (docs/50 oynatma protokolü).
- Metinsiz derleme: yetişkin ilk Usta aracını (`serbest_dondurme_01`) ağaçtaki silüetten tanıyıp açar ve Usta konumuna geçer.
- K20 testi: araştırması hiç yapılmamış kayıtla Kolay ve Serbest Yapı'nın varsayılan araçları, 44 bedelsiz parça, tam palet ve Serbest Atölye eksiksiz çalışır.
- K15 testi: `research.unlock` sonucu aynı karede durumdadır; bekleme durumu yoktur.

## 7. Bağımlılıklar

| Doküman | Neden |
|---|---|
| docs/10 | Kütüphane binası, STORED kuralı |
| docs/11 | Kütüphane seviye AS'leri, bina kapısı kuralı (§3.5 eşleme), L6–L7 kapısı |
| docs/12 | İlham kaynağı, tavan davranışı |
| docs/14 | Editör kademeleri ve araç kataloğu, parça aileleri (§3.22) |
| docs/16 | Dekor aileleri, çizgi-sürükle, "Araştırma" kaynaklı 20 dekor |
| docs/17 | Arazi araçlarının AS kapıları, fırça kuralları |
| docs/22 | Araştırmayla açılan tarifler |
| docs/24 | İlham ekonomisi: tavanlar, kademe bedelleri, EP, simülatör |
| docs/35 | İkon sözlüğü (§3.14), eylem ikonları |
| docs/46, docs/47 | `research.unlock` komutu, `Research` şeması |
| docs/61, docs/62 | İlk araştırma (45–60. dk), ilk dal (3. saat), Usta konumu (AS 9) |

## 8. Yeni sabitler (öneri)

Hepsi ekonomi simülatörüyle doğrulanacaktır.

| Ad | Değer | Not |
|---|---|---|
| Dal sayısı / kodları | 6: `yapi`, `editor`, `renk`, `arazi`, `doga`, `yasam` | |
| Kademe -> Kütüphane seviyesi -> AS | I–VII -> L1–L7 -> 6, 9, 13, 18, 23, 28, 32 | docs/11; VI/VII = 1.1/1.2 tavanı |
| Kademe bedelleri | 20 / 40 / 70 / 110 / 160 / 220 / 280 | docs/24 §3.6 |
| 1.0 düğüm sayısı | 32 (30 omurga + 2 yan) | |
| 1.0 İlham toplamı | 2.510 | |
| 1.1–1.2 düğüm sayısı / İlham | 12 / 3.000 | |
| Araştırmayla açılan 1.0 dekor | 20 | docs/16 ile aynı |
| Araştırmayla açılan 1.0 yapı parçası | 8 (kavisli 6, sihirli 2) | docs/14 §3.22 |
| Bina kapısı eşlemesi | §3.5 | "kademe X" = dalda kademesi X olan herhangi bir düğüm |
| İlk Usta aracı | `research.editor.serbest_dondurme_01`, kademe II, AS 9 | Usta Yapı konumunu açar |
| Geniş fırça | 7x7 (boya, silgi, düzle) | docs/17 256 hücre sınırı içinde |
| Damga seti II | 12 damga | |
| Ağaç ekranı | tek ekran, yakınlaştırma yok; düğüm >= 48 dp | |
