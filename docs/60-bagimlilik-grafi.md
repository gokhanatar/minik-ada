# 60 — Sistem Bağımlılık Grafı

> Kapsam: 1.0 | 1.1–1.2 | çevrim içi (1.5+) | 2.0 — graf tüm sürümleri kapsar; 1.0 sistemleri dolu, sonraki sürümlerin sistemleri ayrı alt grafta gösterilir.

## 1. Amaç ve ilkeler

- Hangi sistemin hangisine dayandığını tek yerde göstermek; **faz sırasının (plan §11.1) keyfi değil, bu graftan türediğini** kanıtlamak.
- İki ayrı bağımlılık türü vardır ve karıştırılmaz:
  - **Kod bağımlılığı:** bir paketin başka bir paketi içe aktarması. Katman kuralıyla sınırlıdır (plan §7.2): `ui`, `render`, `input` -> `core`; `services` -> `core`; `core` hiçbir şeye bağımlı değildir.
  - **Üretim bağımlılığı:** bir sistemin anlamlı biçimde test edilebilmesi için başka bir sistemin var olması. Faz sırasını bu belirler.
- Core içindeki sistemler birbirini çağırmaz; komut ve olayla konuşur. Bu yüzden üretim bağımlılığı olan iki core sistemi arasında **kod bağımlılığı yoktur** (ör. `placement` olay yayar, `progression` dinler).
- Graf yönlü ve döngüsüzdür. Döngü ihtimali olan her yer §3.4'te bir arayüz ya da olayla kesilmiştir.
- Ok yönü: `A -> B` = "B, A'ya dayanır" (A önce yapılır).

## 2. Kararlar

| Karar | Grafa etkisi |
|---|---|
| K0, K12 | Çevrim içi sistemler ayrı alt graftır; 1.0 grafından onlara giden tek köprü servis arayüzleridir (TM08). 1.0'daki hiçbir sistem bir çevrim içi sisteme dayanmaz. |
| K1 | Spike (Faz 1) grafın kökünden önce gelir: render ve platform varsayımı doğrulanmadan hiçbir düğüm kesinleşmez. |
| K6, K7 | Yaratım Editörü -> Pişirme -> Plan zinciri; fizik düğümü yoktur. |
| K8, K9 | Komut çekirdeği ve tamsayı koordinat grafın köküdür; kayıt, geri al, senkron ve analitik aynı düğümden beslenir. |
| K13, K19 | Geometri kiti içerik üreten her sistemin (dekor, bina, karakter, ikon) ortak atasıdır. Bu yüzden Faz 2'dedir. |
| K15 | Zamanlayıcı/kuyruk düğümü yoktur; "zaman" yalnızca gün/gece ve etkinlik penceresi için enjekte edilen saattir. |
| K18 | Metinsiz oynanabilirlik ikon sistemine ve sese dayanır; öğretici ona dayanır. |

## 3. Kurallar ve akışlar

### 3.1 Sistem düğümleri

Özellik kimlikleri `docs/59` ile aynıdır. Bir sistem düğümü birden çok özelliği kapsayabilir.

| Düğüm | Sistem | Özellikler | Paket |
|---|---|---|---|
| N01 | İçerik şemaları ve derleyici | TM03 | content |
| N02 | Komut çekirdeği | TM01 | core |
| N03 | Platform arayüzleri | TM04, TM13 | platform |
| N04 | Kayıt ve geçiş | TM02, YL09 | core + platform |
| N05 | Geometri kiti | TM05 | geo |
| N06 | İkon sistemi | TM06 | tools + ui |
| N07 | i18n | TM07 | i18n |
| N08 | Servis arayüzleri | TM08, TM09, TM11 | services |
| N09 | Chunk render | TM12 | render |
| N10 | Hata ayıklama ve QA araçları | TM10 | tools |
| N11 | Ada ve parsel | AD01 | core + render |
| N12 | Kamera | SN01 | render |
| N13 | Girdi makinesi | SN02 | input |
| N14 | Arayüz iskeleti | SN03, SN10 | ui |
| N15 | Yol bulma ve hareket | KR07 | core |
| N16 | Yerleştirme | YL01–YL08 | core + ui |
| N17 | Yaratım Editörü | YR01–YR04, YR06, YR09–YR11, YR13, YR15–YR18 | core + ui |
| N18 | Pişirme | YR05, YR12, YR14 | render (worker) |
| N19 | Plan | YR07, YR08 | core |
| N20 | Karakter | KR01–KR04 | geo + render |
| N21 | Yaşam ve Eğilim | KR05, KR06 | core |
| N22 | Ekonomi | EK01, EK02, EK04 | core |
| N23 | Zanaat | EK03 | core |
| N24 | Bina ve yükseltme | BN01–BN04 | core + render |
| N25 | İlerleme (CP/AS) | EK07, AD02 | core |
| N26 | Araştırma | EK05 | core |
| N27 | Ekonomi simülatörü | EK08 | tools |
| N28 | Ses ve VFX | SN06, SN07 | render + platform |
| N29 | Metinsiz oynanabilirlik | SN11 | ui |
| N30 | Foto modu ve paylaşım | SN04, SN05 | render + platform |
| N31 | NPC | CN01 (istekler CN02, öyküler CN03 ve Pazar tüccarı EK06 katman 10'da eklenir) | core |
| N32 | Hayvanlar | CN04 | core |
| N33 | Görev | IL01, IL02, IL04 | core |
| N34 | Koleksiyon ve keşif | IL03, IL05 | core |
| N35 | Zaman, gün/gece, hava | SN08, SN09, AD07 | core + render |
| N36 | Arazi düzenleme | AD03, AD04, AD05, AD06 | core + render |
| N37 | Etkinlik çerçevesi | IL06, IL07 | core + content |
| N38 | Mini oyunlar | IL08 | core + ui |
| N39 | Öğretici | SN12 | core + ui |
| N40 | Mağaza ve yetkiler | MG01, MG02 | services + platform |
| N41 | Ebeveyn kapısı ve Çocuk Modu | MG03, MG04, MG06 | ui + core |
| N42 | Dışa/içe aktarma | MG05 | core + platform |
| N43 | Yerel ziyaret modu | IL09 | render |
| C01 | Hesap | CV01 | services (Firebase) |
| C02 | Bulut senkron | CV02 | services |
| C03 | Moderasyon hattı | CV10 | server |
| C04 | Arkadaş, ziyaret, tepki | CV03, CV04, CV05, CV11 | services |
| C05 | CDN ve uzaktan yapılandırma | CV06, CV07 | services |
| C06 | Cüzdan (sunucu-otoriter) ve İnci satışı | CV09, CV14 | services + server |
| C07 | Meydan okuma ve keşif | CV12, CV13 | services + server |
| C08 | Ürün analitiği ve ebeveyn paneli | CV08, CV16 | services |
| G01 | Chunk akışı, büyük ada, ikinci ada | GL01, GL02 | render + core |
| G02 | Usta İşleri | YR25 (öncülü YR24, 1.2) | core + render |
| G03 | Plan pazarı, ortak inşa | GL03, GL04 | services + server |

### 3.2 Metin graf

**Kök ve temel**
```
N01 İçerik şemaları -> N02 Komut çekirdeği
N01 -> N05 Geometri kiti -> N06 İkon sistemi
N01 -> N07 i18n
N02 -> N04 Kayıt           (N03 Platform -> N04)
N02 -> N08 Servis arayüzleri
N03 Platform + N05 Geometri kiti -> N09 Chunk render
N02 + N09 -> N10 QA araçları
```
**Dünya ve girdi**
```
N02 + N09 -> N11 Ada/parsel
N09 -> N12 Kamera -> N13 Girdi makinesi
N06 + N07 -> N14 Arayüz iskeleti
N11 -> N15 Yol bulma
N11 + N13 + N14 -> N16 Yerleştirme
```
**Yaratım**
```
N16 -> N17 Yaratım Editörü -> N18 Pişirme -> N19 Plan
N05 -> N17            (parçalar reçetedir; tutamaçlar reçete parametresidir)
N09 -> N18            (pişmiş mesh chunk'a instanced girer)
N04 -> N19            (plan yuvaları kayıtta)
N19 -> N42 Dışa/içe aktarma ile aynı doğrulayıcıyı paylaşır
```
**Karakter**
```
N05 -> N20 Karakter (beden vekili, kabuklar)
N20 + N15 -> N21 Yaşam/Eğilim
```
**Oyun döngüsü**
```
N02 + N01 -> N22 Ekonomi
N16 + N01 -> N24 Bina
N22 + N24 -> N23 Zanaat
N22 + N24 -> N25 İlerleme (CP/AS)
N22 + N21 + N24 -> N26 Araştırma
N22 + N01 -> N27 Simülatör
N17 <- N26            (araştırma yalnızca araç/parça ailesi AÇAR; editör araştırmaya kod bağımlı değildir)
```
**Sunum ve canlılar**
```
N12 -> N30 Foto modu/paylaşım        (N03 -> N30)
N03 + N01 -> N28 Ses
N06 + N14 + N28 -> N29 Metinsiz oynanabilirlik
N20 + N15 -> N31 NPC -> N32 Hayvanlar
N16 + N17 + N20 + N24 + N29 -> N39 Öğretici
```
**İçerik sistemleri**
```
N02 + N01 -> N33 Görev
N25 + N01 -> N34 Koleksiyon/keşif
N09 -> N35 Zaman/gün-gece
N11 + N15 + N16 -> N36 Arazi düzenleme
N33 + N01 -> N37 Etkinlik
N24 + N21 -> N38 Mini oyunlar
N31 + N33 -> istekler; N35 + N34 -> koşullu keşifler
```
**Satış, güven, yedek**
```
N03 -> N40 Mağaza/yetki          (N22 -> N40: satın alınan içerik tarif/parça olarak açılır)
N14 -> N41 Ebeveyn kapısı/Çocuk Modu -> N40, N30, N42 (kapı bu üçünün önündedir)
N04 -> N42 Dışa/içe aktarma -> N43 Yerel ziyaret modu   (N09 -> N43)
```
**Çevrim içi (1.5+)**
```
N08 -> C01 Hesap -> C02 Bulut senkron      (N04 -> C02)
C01 -> C03 Moderasyon hattı
C02 + C03 + N43 -> C04 Arkadaş/ziyaret/tepki
N08 + N01 -> C05 CDN/uzaktan yapılandırma
C01 + N40 -> C06 Cüzdan/İnci satışı
C04 + C03 + N37 -> C07 Meydan okuma/keşif
C01 + N41 -> C08 Analitik/ebeveyn paneli
```
**2.0**
```
N09 -> G01 Chunk akışı/ikinci ada
N18 + N19 -> G02 Usta İşleri
C03 + N19 -> G03 Plan pazarı;  C02 + C04 -> G03 Ortak inşa
```

### 3.3 Mermaid

```mermaid
flowchart TD
  subgraph TEMEL[Temel - Faz 2]
    N01[N01 Icerik semalari]
    N02[N02 Komut cekirdegi]
    N03[N03 Platform]
    N04[N04 Kayit]
    N05[N05 Geometri kiti]
    N06[N06 Ikon sistemi]
    N07[N07 i18n]
    N08[N08 Servis arayuzleri]
    N09[N09 Chunk render]
    N10[N10 QA araclari]
  end
  subgraph DUNYA[Dunya ve girdi - Faz 3-4]
    N11[N11 Ada ve parsel]
    N12[N12 Kamera]
    N13[N13 Girdi makinesi]
    N14[N14 Arayuz iskeleti]
    N15[N15 Yol bulma]
    N16[N16 Yerlestirme]
  end
  subgraph YARATIM[Yaratim - Faz 5]
    N17[N17 Yaratim Editoru]
    N18[N18 Pisirme]
    N19[N19 Plan]
  end
  subgraph KARAKTER[Karakter - Faz 6]
    N20[N20 Karakter]
    N21[N21 Yasam ve Egilim]
  end
  subgraph DONGU[Oyun dongusu - Faz 7]
    N22[N22 Ekonomi]
    N23[N23 Zanaat]
    N24[N24 Bina ve yukseltme]
    N25[N25 Ilerleme CP AS]
    N26[N26 Arastirma]
    N27[N27 Simulator]
  end
  subgraph DILIM[Dilim cilasi - Faz 8]
    N28[N28 Ses]
    N29[N29 Metinsiz oynanabilirlik]
    N30[N30 Foto ve paylasim]
    N31[N31 NPC]
    N39[N39 Ogretici]
  end
  subgraph ICERIK[MVP sistemleri - Faz 9]
    N32[N32 Hayvanlar]
    N33[N33 Gorev]
    N34[N34 Koleksiyon ve kesif]
    N35[N35 Zaman ve gun-gece]
    N36[N36 Arazi duzenleme]
    N37[N37 Etkinlik]
    N38[N38 Mini oyunlar]
  end
  subgraph SATIS[Magaza ve yedek - Faz 10]
    N40[N40 Magaza ve yetki]
    N41[N41 Ebeveyn kapisi ve Cocuk Modu]
    N42[N42 Disa ice aktarma]
    N43[N43 Yerel ziyaret modu]
  end
  subgraph CEVRIMICI[Cevrim ici - Faz 14 ve sonrasi]
    C01[C01 Hesap]
    C02[C02 Bulut senkron]
    C03[C03 Moderasyon hatti]
    C04[C04 Arkadas ziyaret tepki]
    C05[C05 CDN ve uzaktan yapilandirma]
    C06[C06 Cuzdan ve Inci satisi]
    C07[C07 Meydan okuma ve kesif]
    C08[C08 Analitik ve ebeveyn paneli]
  end
  subgraph IKIYE[2.0]
    G01[G01 Chunk akisi ve ikinci ada]
    G02[G02 Usta Isleri]
    G03[G03 Plan pazari ve ortak insa]
  end

  N01 --> N02
  N01 --> N05
  N01 --> N07
  N05 --> N06
  N02 --> N04
  N03 --> N04
  N02 --> N08
  N03 --> N09
  N05 --> N09
  N02 --> N10
  N09 --> N10

  N02 --> N11
  N09 --> N11
  N09 --> N12
  N12 --> N13
  N06 --> N14
  N07 --> N14
  N11 --> N15
  N11 --> N16
  N13 --> N16
  N14 --> N16

  N16 --> N17
  N05 --> N17
  N17 --> N18
  N09 --> N18
  N18 --> N19
  N04 --> N19

  N05 --> N20
  N20 --> N21
  N15 --> N21

  N02 --> N22
  N16 --> N24
  N22 --> N23
  N24 --> N23
  N22 --> N25
  N24 --> N25
  N22 --> N26
  N21 --> N26
  N24 --> N26
  N22 --> N27

  N03 --> N28
  N06 --> N29
  N14 --> N29
  N28 --> N29
  N12 --> N30
  N03 --> N30
  N20 --> N31
  N15 --> N31
  N16 --> N39
  N17 --> N39
  N20 --> N39
  N24 --> N39
  N29 --> N39

  N31 --> N32
  N02 --> N33
  N25 --> N34
  N09 --> N35
  N11 --> N36
  N15 --> N36
  N16 --> N36
  N33 --> N37
  N24 --> N38
  N21 --> N38

  N03 --> N40
  N22 --> N40
  N14 --> N41
  N41 --> N40
  N04 --> N42
  N41 --> N42
  N42 --> N43
  N09 --> N43

  N08 --> C01
  C01 --> C02
  N04 --> C02
  C01 --> C03
  C02 --> C04
  C03 --> C04
  N43 --> C04
  N08 --> C05
  C01 --> C06
  N40 --> C06
  C04 --> C07
  C03 --> C07
  N37 --> C07
  C01 --> C08
  N41 --> C08

  N09 --> G01
  N18 --> G02
  N19 --> G02
  C03 --> G03
  N19 --> G03
  C04 --> G03
```

### 3.4 Faz sırası bu graftan nasıl çıkar

Yöntem: grafın topolojik sıralaması alınır; düğümler "aynı anda test edilebilir" kümelere ayrılır; kümeler riskine göre öne çekilir. Katman kuralı: bir özelliğin katmanı, bağımlılıklarının katmanından küçük olamaz; aynı katmanda bağımlılık sırası korunur.

| Katman | Düğümler | Faz | Neden bu sırada | Kapı |
|---|---|---|---|---|
| - | (spike) N03 + N09'un tek kullanımlık ön sürümü | 1 | Grafın iki kök varsayımı (WebView belleği, instancing başarımı) yanlışsa bütün `render` ve `platform` düğümleri değişir. Önce bu öldürülür. | G1 |
| 0 | N01, N02, N03 | 2 | Giren oku olmayan düğümler. Her şey bunlara dayanır. | G2 |
| 1 | N04, N05, N07, N08 | 2 | Yalnızca katman 0'a dayanır. N04'ün erken gelmesinin nedeni: sonraki her sistemin durumu ilk günden kayıt ve geçiş testine girer. N05'in erken gelmesinin nedeni: dekor, bina, karakter ve ikon aynı kite dayanır; stil onayı (G2) içerikten önce alınmalıdır. | G2 |
| 2 | N06, N09, N10 | 2–3 | N06, N05'e; N09, N03 ve N05'e dayanır. N10 her sonraki kapının ölçüm aracıdır. | G2 |
| 3 | N11, N12, N13, N14, N15 | 3 | Yerleştirmenin dört ön koşulu: ada, kamera, girdi, arayüz. Jest çakışması çözülmeden nesne taşıma yazılamaz. | G3 |
| 4 | N16 | 4 | Editör yerleştirmenin doğrulayıcısını, snap'ini ve geri al'ını aynen kullanır; önce basit olan (ada yerleştirme) kanıtlanır. | G4 |
| 5 | N17, N18 | 5 | En yüksek riskli düğüm (YR01, R = 5). Ekonomi ve içerikten **önce** gelir, çünkü editör eğlenceli değilse oyunun varlık nedeni (K20) yoktur ve ekonomi boşa kurulur. | G5 |
| 6 | N19 ve N17/N18'in ileri özellikleri (YR12, YR14, YR15, YR18) | 5 | Plan pişirmeye ve kayda dayanır; Canlandır ve modüller pişirmenin ayrık tutma kuralına dayanır. | G5 |
| 7 | N20, N21 | 6 | Yalnızca N05 ve N15'e dayanır; grafta editörle paraleldir. Tek kişilik ekipte seri yapılır ve editörden sonraya konur, çünkü ikinci en riskli düğümdür (KR02, R = 5) ve iki R = 5 işi aynı anda açılmaz. | G6 |
| 8 | N22, N23, N24, N25, N26, N27 | 7 | Bina yerleştirmeye; ilerleme ekonomi ve binaya; araştırma yaşama (İlham) dayanır. Simülatör hedef eğriyi doğrulamadan içerik sayıları kilitlenmez. | G7 |
| 9 | N28, N29, N30, N31, N39 | 8 | Dikey dilimi "oynatılabilir" yapan halka: öğretici, önceki dört büyük sistemin (yerleştirme, editör, karakter, bina) hepsine dayanır. | G8 |
| 10 | N32, N33, N34, N35, N36, N37, N38 | 9 | Çekirdek kanıtlanmadan içerik genişletilmez (G8 tutmazsa bu katmana geçilmez). Arazi yüksekliği (AD04) en sona kalır: chunk, yol bulma ve ayak iziyle en pahalı etkileşim. | G9 |
| 11 | N40, N41, N42, N43 (+ YR08, TM08 sözleşme testleri) | 10 | Satılacak içerik ve dışa aktarılacak kayıt biçimi ancak içerik tamamlanınca sabittir. Ziyaret modu, dışa aktarma dosyasının aynısını okur. | G10 |
| 12 | (yatay) optimizasyon, erişilebilirlik, yerleşim taraması | 11 | Yeni düğüm değil; tüm düğümlerin bütçe doğrulaması. Bütçe testleri Faz 2'den beri koşar, burada gerçek cihaz matrisi kapatılır. | G11 |
| 13 | (yatay) QA, kapalı beta, yumuşak lansman | 12–13 | - | G12, G13 |
| 14 | C01–C08 | 14 | 1.0 grafının hiçbir düğümü bunlara dayanmaz; bu yüzden yayından sonraya alınabilir (K0). | G14 |
| 15 | G01–G03 | 2.0 | Chunk akışı ve sunucu doğrulamaya dayanır. | `docs/55` |

**Brifin örnek sırasından (bölüm 84) farklar ve nedenleri**

| Brif | Bu plan | Graf gerekçesi |
|---|---|---|
| Kamera, karakterden ve yerleştirmeden önce ayrı faz | Kamera + girdi + ada tek faz | N12, N13, N11 birbirinden bağımsız test edilemez (kamerasız ada gezilemez, adasız kamera sınırı yok). |
| Karakter (Faz 3) yerleştirmeden (Faz 4) önce | Karakter, editörden sonra | N20, N16/N17'ye dayanmaz; sırayı risk belirler. |
| İlerleme ve zanaat, inşadan sonra ayrı fazlar | Bina + ekonomi + ilerleme tek faz | N22–N26 tek bir döngü oluşturur; ayrı ayrı "eğlenceli mi" sorusuna cevap vermez. |
| Sosyal (Faz 8), ekonomi (Faz 9) | Sosyal 1.0'da yok; çevrim içi Faz 14 | K0. |
| Optimizasyon sonda (Faz 11) | Spike başta (Faz 1), bütçe testleri her fazda | Brif bölüm 37: "sona bırakma". |
| Mimari Faz 0 | Doküman Faz 0, mimari iskelet Faz 2 | Spike sonucu mimariyi değiştirebilir (Godot yedeği). |

### 3.5 Döngü kırma kuralları

| Olası döngü | Nasıl kırıldı |
|---|---|
| Editör araçları araştırmayla açılır; araştırma İlham ister; İlham yaşamdan gelir; yaşam karakter ister | Editör, "araç açık mı" sorusunu bir seçiciden (`unlocks`) okur. Faz 5'te tüm araçlar bayrakla açıktır; Faz 7'de seçici araştırmaya bağlanır. Kod bağımlılığı yok. |
| Yerleştirme CP verir; AS parsel açar; parsel yerleştirme alanı verir | `placement` olay yayar (`object.placed`); `progression` dinler. `placement`, `progression`'ı bilmez. |
| Bina zanaat sunar; zanaat binanın tarifini üretir | Bina yalnızca "zanaat noktası" bildirir; tarif listesi içerik verisidir. |
| NPC istekleri görev sistemini; görev NPC'yi kullanır | İstek = görev sisteminin bir koşul türü; NPC yalnızca görev kimliği taşır. |
| Kayıt tüm sistemleri bilir; sistemler kayda yazar | Sistemler durum dilimi ve şema bildirir; kayıt yalnızca bu bildirimi dolaşır. |
| Mağaza içerik açar; içerik mağaza kaydına atıf verir | İçerik `unlock: {type: "entitlement", id}` bildirir; yetki seçicisi `wallet` modülünden okunur. |
| Öğretici her sisteme dokunur | Öğretici yalnızca olay dinler ve arayüz ipucu yayar; sistemler öğreticiyi bilmez. |

### 3.6 Kritik yol

En uzun zincir (1.0): `N01 -> N05 -> N09 -> N11 -> N16 -> N17 -> N18 -> N19 -> N42 -> N43`. Bu zincirdeki herhangi bir gecikme yayını geciktirir. Zincir dışı işler (N07 i18n, N28 ses, N33 görev) kritik yoldaki bir kapı beklenirken ilerletilebilir.

| Zincir | Faz toplamı (plan §11.1) |
|---|---|
| Temel (Faz 2) | 3 hafta |
| Kamera + girdi + ada (Faz 3) | 2 hafta |
| Yerleştirme (Faz 4) | 2 hafta |
| Yaratım Editörü (Faz 5) | 6 hafta |
| Karakter (Faz 6) | 4 hafta |
| Bina + ekonomi (Faz 7) | 3 hafta |
| Dilim cilası (Faz 8) | 2 hafta |
| Dikey dilime kadar toplam (Faz 0–8) | 24 hafta |

## 4. Veri

Graf, `docs/59` §4'teki özellik dosyasından üretilir; elle çizilmez. Düğüm tanımı:

```json
{
  "node": "N18",
  "name": "Pişirme",
  "features": ["YR05", "YR12", "YR14"],
  "packages": ["render"],
  "layer": 5,
  "phase": 5,
  "gate": "G5",
  "dependsOn": ["N17", "N09"]
}
```

Paket düzeyindeki kod bağımlılıkları ayrı bir dosyada tutulur ve lint kuralına girdi olur (izinli yönler: `ui -> core`, `render -> core`, `input -> core`, `services -> core`, `* -> content şema tipleri`, `* -> platform arayüzleri`). Veri şemaları için `docs/47`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Döngüsel içe aktarma | İki core sistemi birbirini doğrudan çağırdı | Sistemler arası çağrı yasağı; yalnızca komut/olay | CI'da döngü denetimi derlemeyi kırar | Çağrı bir olaya çevrilir (§3.5) |
| Katman ihlali | `core` içinden DOM ya da Babylon içe aktarıldı | Lint kuralı | CI | İlgili kod `render`/`ui` tarafına taşınır, core'a arayüz bırakılır |
| Gizli çevrim içi varsayımı | 1.0 kodu bir `Firebase*` türüne doğrudan atıf verdi | UI ve core yalnızca arayüzü bilir (plan §7.10) | Lint: `services` içindeki somut sınıflar dışarıdan içe aktarılamaz | DI kaydına taşınır |
| Faz atlama | Kapı geçilmeden sonraki katmanın işi açıldı | Kapı kuralı | Haftalık risk listesi gözden geçirmesi | İş dondurulur, kapıya dönülür |
| Graf ile gerçeklik ayrışması | Kod yeni bir bağımlılık kazandı, doküman güncellenmedi | Graf özellik dosyasından üretilir | CI: paket bağımlılık grafı ile bu dosyadaki izinli yönler karşılaştırılır | ADR + dosya güncellemesi |
| Kritik yolda gecikme | Editör ya da karakter fazı uzadı | Kesme sırası (`docs/52` §3.5) | Haftalık ritim: kapı tarihi sapması > 1 hafta | Kritik yol dışı özellik sonraki sürüme alınır; kritik yol kesilmez |

## 6. Test ve kabul ölçütleri

- Graf betiği: döngü yok; her özelliğin katmanı bağımlılıklarının katmanından küçük değil; 1.0 düğümlerinden C ve G düğümlerine giden ok yok.
- CI lint: §4'teki izinli yönler dışında içe aktarma yok; döngüsel içe aktarma yok.
- `core` paketi DOM, Babylon ve Capacitor olmadan başsız çalışır (plan §7.2); bu, katman 0–8'in render'sız test edilebildiğinin kanıtıdır.
- Çevrim içi alt graf, sahte sunucu ile sözleşme testlerinden geçer (TM08); gerçek backend aynı testlerden geçmeden G14 kapanmaz.
- Her fazın kapısı (G1–G14) bu dosyadaki katman tablosunda bir satıra bağlıdır; bağlanmamış kapı ya da kapısız katman yoktur.

## 7. Bağımlılıklar

- `docs/00` §7.2 (katmanlar), §10.5 (özet graf), §11.1 (fazlar ve kapılar).
- `docs/59` (özellik kimlikleri, puanlar).
- `docs/46` (mimari; paket sınırları ve lint kuralları), `docs/47` (veri modelleri).
- `docs/52`, `docs/53` (kapsam ve dilim), `docs/54`, `docs/55` (sonraki sürümler).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Sistem düğümü kimliği | `N01`–`N43` (1.0), `C01`–`C08` (çevrim içi), `G01`–`G03` (2.0) | Üretim yönetimi kimliği |
| Katman sayısı (1.0) | 12 katman + 2 yatay kapanış katmanı | §3.4 |
| Kritik yol | N01, N05, N09, N11, N16, N17, N18, N19, N42, N43 | §3.6 |
| Dikey dilime kadar süre | 24 hafta (Faz 0–8 toplamı) | Plan §11.1 sürelerinin toplamı |
| Kapı tarihi sapma alarmı | > 1 hafta | Kesme sırasını tetikler |
| Aynı anda açık R = 5 iş sayısı | en fazla 1 | Editör ve tam oturma sistemi seri yapılır |
