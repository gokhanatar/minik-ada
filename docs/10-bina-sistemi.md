# 10 — Bina Sistemi

> Kapsam: **1.0** 16 bina (L1–L5, uzmanlaşma dahil), bina yaşam döngüsü, arsa ve kapı kuralları, kıyı kuralı, etkileşim noktaları, bina paneli, 3 ücretsiz dış kaplama. **1.1** 4 bina (Terzi, Liman, Müze, Sanat Stüdyosu) + L6–7 (L6 kapıları AS 28'den, L7 AS 32'den; `docs/24` §3.3). **1.2** 4 bina (Sera, Foto Stüdyosu, Plaj & Havuz, Oyun Parkı) + Ev iç mekânı. **1.5+** Liman'ın arkadaş ziyareti kapısı. **2.0** Liman dünya haritası, Meydan Usta İşi kaidesi.

## 1. Amaç ve ilkeler

Bina, adaya **işlev** getiren tekil yapıdır. Bu doküman 24 binanın kimliğini (amaç, açılma, arsa, etkileşim, Eğilim) ve tüm binalar için ortak kuralları tanımlar. Seviye tabloları, maliyetler ve uzmanlaşma ayrıntısı `docs/11`'dedir.

1. **Saf dekor bina yok.** Her bina en az bir sistemi taşır (zanaat, araştırma, koleksiyon, istek, etkinlik).
2. **Her bina tekildir.** Adada her binadan en çok bir tane bulunur; çoğaltılamaz.
3. **Anında kurulur.** Onaydan sonra "kutudan çıkma" animasyonu (2–4 sn, atlanabilir); inşaat yuvası, işçi, bekleme yok (K15).
4. **Bina kaybedilmez.** Taşınır, saklanır, yeniden konur; seviyesi ve uzmanlığı hiçbir işlemde kaybolmaz.
5. **Yerleşimi oyuncu seçer.** Bina konumu hiçbir sayısal etki yaratmaz (komşuluk bonusu yok).
6. **Yazısız anlaşılır.** Bina paneli resimli eylem düğmelerinden oluşur (K18).

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan 3.3 | 6 alan, 24 çekirdek bina; her binanın varlık nedeni tablosu |
| Plan 10.2 | 1.0'da 16 bina; kalan 8 bina 1.1–1.2 |
| Plan 3.4 | 5 seviye, L4'te 2 seçenekli uzmanlaşma, dış kaplama seviyeden bağımsız kozmetik |
| Plan 3.2 | Her bina/yükseltme AS + araştırma şartı taşır |
| Plan 4.2, 4.6 | Bina ölçek sınıfı FIXED; uzay tanımı zorunlu |
| Plan 4.3 | Kapı/etkileşim noktasını kapatan yerleşim BLOCKED |
| Plan 8 | Bina üçgen bütçesi <= 6.000 |
| K15 | Süre, inşaat yuvası, hızlandırma yok |
| K13 | Bina silüetleri prosedürel reçetedir; seviye ve uzmanlık reçete parametresidir |
| K3 | Bina etkinlikleri Eğilim XP verir; oyuncu seviyesi yok |

## 3. Kurallar ve akışlar

### 3.1 Sürüm dağılımı ve gerekçe

**Seçim ölçütleri (1.0'a girecek 16 bina):**
1. Plan 3.2 zaman eğrisinde ve ilk 60 dakikada adı geçen binalar.
2. 1.0 kapsam satırındaki bir sistemi taşıyan binalar (araştırma, gün/gece, hayvan, etkinlik, enflasyon valfi, kilometre taşı projeleri).
3. 10 malzemenin tamamının 1.0'da bir kaynağı olmalı.
4. 10 Eğilimin her birinin 1.0'da en az bir bina kaynağı olmalı.
5. 6 alanın her biri 1.0'da en az bir binayla temsil edilmeli.
6. MVP'nin 2 mini oyunu (balık, ritim) bir binaya bağlı olmalı.

| # | Bina | Alan | Sürüm | Gerekçe |
|---|---|---|---|---|
| 1 | Ev | Yuva | 1.0 | İlk bina; gardırop, uyku |
| 2 | Atölye | Yuva | 1.0 | Zanaat ve Yaratım Editörü kapısı; oyunun çekirdeği |
| 3 | Depo | Yuva | 1.0 | Malzeme tavanı; zamanlayıcısız tempoda stok freni |
| 4 | Usta Kulübesi | Yuva | 1.0 | Kilometre taşı projeleri (`docs/09`), toplu taşıma, dış kaplama |
| 5 | Bahçe | Doğa | 1.0 | Lif kaynağı, tohum koleksiyonu, bitki fırçası |
| 6 | Koru & Taş Ocağı | Doğa | 1.0 | Odun, taş, metal, kristal, kil kaynağı |
| 7 | Hayvan Köşesi | Doğa | 1.0 | 1.0'daki 3 hayvanın dostluk yolu |
| 8 | İskele | Doğa | 1.0 | Balık mini oyunu; kedi dostluğu balık ister |
| 9 | Kütüphane | Bilgi | 1.0 | Araştırma ağacı, İlham tavanı |
| 10 | Laboratuvar | Bilgi | 1.0 | Cam üretimi (10. malzeme), özel yüzey efektleri |
| 11 | Gözlemevi | Bilgi | 1.0 | Gök Kadranı; gün/gece 1.0 kapsamında |
| 12 | Müzik Stüdyosu | Sanat | 1.0 | Ritim mini oyunu, ada müziği katmanları; müzikal Eğilim |
| 13 | Spor Sahası | Hareket | 1.0 | Hareket alanının tek 1.0 binası; sportif Eğilim, emote |
| 14 | Kafe | Topluluk | 1.0 | Ziyaretçi istekleri, Sikke akışı |
| 15 | Pazar | Topluluk | 1.0 | Enflasyon valfi, fazla malzeme satışı |
| 16 | Meydan | Topluluk | 1.0 | Gömülü mevsim etkinliği ve haftalık yaratıcı tema panosu |
| 17 | Terzi | Sanat | 1.1 | 1.0'da kumaş Atölye'de üretilir, kıyafet Ev gardırobundan giyilir; kıyafet zanaatı ek derinliktir |
| 18 | Liman | Topluluk | 1.1 | Ana işlevi arkadaş ziyareti (1.5); 1.1'de Keşif Balonu ile gelir ve 1.5'e hazır bekler. 1.0'da örnek adalar Dünya sekmesinden gezilir |
| 19 | Müze | Bilgi | 1.1 | 1.0'da koleksiyon Ada Defteri'nde yaşar; Müze sergi katmanını ekler ve koleksiyon birikince anlam kazanır |
| 20 | Sanat Stüdyosu | Sanat | 1.1 | 1.0'da desenler editörde yerleşik, Resim Tahtası Atölye'de; stüdyo ek kaplama ve damga setidir |
| 21 | Sera | Doğa | 1.2 | Bahçe'nin uzantısı; nadir bitki koleksiyonu geç oyun içeriği |
| 22 | Foto Stüdyosu | Sanat | 1.2 | Foto modu 1.0'da temel poz/filtreyle gelir; stüdyo ek set ve 1.1 yörünge klibinin şablonlarıdır |
| 23 | Plaj & Havuz | Hareket | 1.2 | Yaz mevsim paketiyle birlikte anlamlı; yüzme animasyon seti gerekir |
| 24 | Oyun Parkı | Hareket | 1.2 | Çocuk sakinler (çocuk NPC tipi 1.0'da vardır) ve ek mini oyun; MVP 2 mini oyunla sınırlı |

1.1 ve 1.2 sırasının gerekçesi: 1.1 binaları mevcut sistemleri (kıyafet, koleksiyon, editör, keşif) derinleştirir ve yeni animasyon seti gerektirmez; 1.2 binaları yeni animasyon setleri (yüzme, oyun parkı) ve yeni sakin tipi ister.

### 3.2 Açılma sırası

Açılma şartı: AS eşiği + (varsa) araştırma. Kural: **AS 7 ve sonrasında açılan her bina, alanının I. kademe araştırmasını ister** (`docs/11` 3.4). İlk altı bina araştırma istemez (Kütüphane henüz yoktur).

| AS | 1.0 binası | Araştırma | Plan eğrisi karşılığı |
|---|---|---|---|
| 1 | Ev | — | 0–5. dk |
| 1 | Bahçe | — | 5–10. dk |
| 3 | Atölye | — | 10–20. dk |
| 4 | Depo | — | dikey dilim |
| 5 | Kafe | — | 30–45. dk |
| 6 | Kütüphane | — | 45–60. dk |
| 7 | Koru & Taş Ocağı | Doğa I | 3 saat |
| 9 | İskele | Doğa I | 3 saat (8. bina) |
| 10 | Usta Kulübesi | Yapı I | KT1'den önce |
| 11 | Hayvan Köşesi | Doğa I | 1 gün (ilk hayvan) |
| 12 | Gözlemevi | Bilgi I | 1 gün (gün/gece keşifleri) |
| 13 | Pazar | Topluluk I | 3 gün |
| 14 | Laboratuvar | Bilgi I | 3–7 gün |
| 15 | Müzik Stüdyosu | Sanat I | 7 gün |
| 16 | Spor Sahası | Hareket I | 7–30 gün (~11. gün) |
| 17 | Meydan | Topluluk I | 7–30 gün (~16. gün; ilk haftalık tema 7. günde Dünya sekmesinden, AS 8) |

1.1–1.2 binaları (AS tavanı yükseldiğinde; 1.1 tavanı AS 28, 1.2 tavanı AS 32 — açılış ve L5 kapılarının tamamı bu tavanlara sığar, `docs/11` §3.7): Terzi AS 9, Liman AS 12, Müze AS 13, Sanat Stüdyosu AS 15, Foto Stüdyosu AS 16, Sera AS 18, Plaj & Havuz AS 19, Oyun Parkı AS 20. Mevcut oyuncu güncellemeyi aldığında AS şartını zaten sağlıyorsa bina hemen kurulabilir.

Kilitli bina katalogda **silüet** olarak görünür; dokununca açan şeyin resmi (AS rozeti, araştırma ikonu) gösterilir.

### 3.3 Bina yaşam döngüsü

```
LOCKED -> AVAILABLE -> PLACING -> PLACED(L1..L5, spec) <-> STORED
                          |            ^
                          +--(iptal)   +-- upgrade / specialize (docs/11)
```

| Durum | Anlam |
|---|---|
| LOCKED | AS veya araştırma şartı sağlanmıyor; silüet |
| AVAILABLE | şartlar tamam, henüz kurulmadı |
| PLACING | hayalet adada; maliyet henüz ödenmedi |
| PLACED | adada; seviye ve uzmanlık kayıtlı |
| STORED | envanterde; seviye ve uzmanlık korunur; işlevleri durur |

Kurma akışı:
1. Kur -> Binalar rafı -> binaya dokun. Hayalet, kamera merkezine en yakın geçerli yerde belirir.
2. Sürükle/döndür (90 derece adım). Geçerlilik durumu renk + piktogram (`docs/15`).
3. Alt kartta maliyet resimli (elde olan dolu, eksik soluk). Eksiğe dokun -> kaynağına git.
4. Onay -> `building.build` komutu (atomik: maliyet düşer + bina PLACED L1).
5. "Kutudan çıkma" animasyonu (2–4 sn, atlanabilir); sakin tekneyle gelir (ilk kurulumda, `docs/20`).

Bina kurma ve yükseltme geri alınmaz (Sikke iadesi yok; docs/46 §3.3); bu yüzden 4. adımdaki onay son kapıdır. STORED binayı yeniden koymak bedelsizdir. Bina **silinemez**: "sil" eylemi bina için "sakla" olarak çalışır ve onay ister (plan 4.10'daki bina silme onayının karşılığı).

STORED iken: binanın sakinleri beklemeye geçer, tarifleri kullanılamaz, Depo ve Kütüphane tavan katkısı **korunur** (saklamak cezalandırmaz; elde olan malzeme/İlham kaybolmaz).

### 3.4 Arsa, kapı ve yerleşim kuralları

| Kural | Değer |
|---|---|
| Arsa (ayak izi) | dikdörtgen hücre maskesi; **L1'den L5'e değişmez**. L1 arsanın bir kısmını kullanır, kalanı avludur |
| Ayrılmış yükseklik | arsa sütunu L5 yüksekliğine kadar `reserved`; üstüne çıkma/asılı nesne uzanamaz. Böylece yükseltme hiçbir zaman "yer yok" hatası vermez |
| Zemin | arsanın ve kapı önü hücresinin tamamı aynı yükseklikte, rampasız, kara. Değilse "düzle" düzeltmesi (`docs/17` 3.9) |
| Dönüş | 90 derece adım |
| Ölçek | FIXED |
| `overlapClass` | `building` (yalnızca `fx` ile örtüşür) |
| Kapı | arsanın bir kenarında 1 hücre; **kapı önü hücresi** (arsa dışı) boş ve yürünebilir olmalı, `reserved` |
| Erişim | kapı önünden Varış Noktası'na yürünebilir yol olmalı; yoksa BLOCKED |
| Arsa içi | oyuncu arsa içine nesne koyamaz (OCCUPIED). Arsa kenarına çit çizilebilir (kapı kenarı hariç) |
| Arsa zemini | binanın kendi avlu döşemesi çizilir; alttaki arazi boyası saklı kalır, bina taşınınca geri görünür |
| Parsel sınırı | arsa birden çok parsele yayılabilir (hepsi açık olmalı) |
| Taşıma | bedelsiz, anında; sakinler ve hayvanlar yeni konuma yürür |

**Kıyı kuralı** (`placementRule: "water"` + `shore: true`; İskele, Liman, Plaj & Havuz): arsa iki hücre kümesinden oluşur.

| Küme | Şart |
|---|---|
| Kara hücreleri | açık parselde, yükseklik 0, düz |
| Su hücreleri | ada içi su (`h = -1`) **veya** açılmamış parsel denizi **veya** deniz şeridi (`docs/08` 3.1) |

Su hücreleri açılmamış bir parselin denizindeyse ve o parsel açılmak istenirse "önce taşı" akışı çalışır (`docs/09` 3.9).

### 3.5 Etkileşim noktaları

Her bina seviyesinin etkileşim noktaları tanımda yazılıdır. Türler:

| Tür | Kim kullanır | Ne olur |
|---|---|---|
| `kapı` | oyuncu | bina panelini açar; karakter kapıya yürür |
| `çalış` | oyuncu, sakin | binaya özgü etkinlik animasyonu (tezgâhta çalış, oku, çal) |
| `otur` | oyuncu, sakin, ziyaretçi | oturma; İlham (küçük) |
| `izle` | oyuncu, sakin | bakma/dinleme |
| `topla` | oyuncu | kaynak noktası (Bahçe tarhı, Koru ağacı); yenilenme `docs/23` |
| `sıra` | ziyaretçi | istek veren ziyaretçinin durduğu yer |
| `sakin` | sakin | binanın sakininin ana durağı |
| `hayvan` | hayvan | uyku/oyun noktası |

Kurallar:
- Binaya dokununca panel **hemen** açılır; karakter arka planda kapıya yürür. Etkinlik, karakter noktaya varınca oynar (en çok 3 sn; mesafe uzunsa karakter hızlanır, ışınlanmaz).
- Nokta sayısı seviyeyle artar; artış `docs/11` tablolarının "kapasite" sütununa yansır.
- Aynı noktayı aynı anda tek karakter kullanır.
- Ekrandaki animasyonlu sakin sayısı tavanı (8) bina başına değil ada geneli içindir (`docs/20`).

### 3.6 Eğilim XP'si

Her bina etkinliği bir veya iki Eğilime XP verir. Miktarlar ve seviye eğrisi `docs/12`'dedir. Binaların Eğilim eşlemesi 3.9'daki kartlarda. 1.0 kapsaması:

| Eğilim | 1.0 bina kaynakları |
|---|---|
| meraklı | Kütüphane, Hayvan Köşesi, Bahçe |
| yaratıcı | Atölye, Meydan |
| sportif | Spor Sahası |
| müzikal | Müzik Stüdyosu, Meydan |
| kâşif | Koru & Taş Ocağı, İskele, Gözlemevi |
| koleksiyoncu | İskele, Pazar, Depo |
| inşaatçı | Atölye, Usta Kulübesi |
| gurme | Kafe, Bahçe |
| bilimci | Laboratuvar, Kütüphane, Gözlemevi |
| sanatçı | Ev (kombin), Atölye (Resim Tahtası) |

Dekor etkileşimleri de Eğilim XP verir (`docs/16` 3.10); bina tek kaynak değildir.

### 3.7 Bina paneli

Binaya dokununca alttan yarım yükseklikte sayfa açılır:

| Bölge | İçerik |
|---|---|
| Başlık | bina render'ı + seviye noktaları (5 nokta, dolu olanlar seviye) + uzmanlık rozeti |
| Eylem şeridi | o seviyede açık her eylem için büyük resimli düğme (64 dp); kilitli eylemler silüet + açan seviye noktası |
| Yükselt düğmesi | sağ üstte; dokununca önizleme (`docs/11` 3.5). Şartlar tamamsa zıplar |
| Sakin | binanın sakini ve öykü adımı (varsa istek balonu) |
| İkincil | taşı, sakla, dış kaplama (Usta Kulübesi L2 sonrası) |

Panel hiçbir eylemi 3 sn'den uzun bloke etmez. Zanaat, araştırma, gardırop gibi alt ekranlar panelden açılır (ayrı sekme yok, plan 5.3).

### 3.8 Dış kaplama

- Kaplama = renk paleti + yüzey deseni + 1 süs seti. **Silüeti değiştirmez**, seviyeden ve uzmanlıktan bağımsızdır.
- Usta Kulübesi L2 ile açılır. 1.0'da 3 ücretsiz kaplama: varsayılan, ahşap, taş. Diğerleri mağaza paketi veya etkinlik ödülü (`docs/25`).
- Uygulama bedelsiz ve anında; bina başına seçilir; "tüm binalara uygula" kısayolu.
- Her kaplama her seviye ve uzmanlık silüetiyle çalışmak zorundadır (içerik doğrulayıcı: 7 silüet x kaplama görsel karesi üretilir).

### 3.9 Bina kartları

Gösterim: **Arsa** = genişlik x derinlik (hücre). **Noktalar** = L1'deki etkileşim noktaları -> L5'teki. Seviye içerikleri ve maliyet `docs/11` 3.7.

#### Yuva

**Ev** (`building.home`)

| Alan | Değer |
|---|---|
| Amaç | Gardırop ve kıyafet yuvaları; uyku (gün evresini ilerletir); misafir ağırlama; 1.2'de iç mekân |
| Açılma | AS 1; öğreticide bedelsiz |
| Arsa / yerleşim | 4x4; zemin; kapı güney kenar ortası |
| Noktalar | kapı 1, otur 1 -> kapı 1, otur 4, izle 1 (balkon), hayvan 1 |
| Eğilim | sanatçı (kombin kaydetme), meraklı (misafir) |
| Sakin | oyuncunun kendisi; sakin çekmez |
| L4 çifti | Bahçeli Ev / Kule Ev |

**Atölye** (`building.workshop`)

| Alan | Değer |
|---|---|
| Amaç | Zanaat (tahta, kumaş, tuğla ve dekor tarifleri); Yaratım Editörü ve Serbest Atölye girişi; Resim Tahtası; plan rafı |
| Açılma | AS 3 |
| Arsa / yerleşim | 4x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 3, sakin 1 |
| Eğilim | yaratıcı (yaratım bitirme), inşaatçı (zanaat), sanatçı (Resim Tahtası) |
| Sakin | Usta Marangoz |
| L4 çifti | Marangoz / Demirci |

**Depo** (`building.storage`)

| Alan | Değer |
|---|---|
| Amaç | Ham ve işlenmiş malzeme tavanları; toplu saklama; set rafı |
| Açılma | AS 4 |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1 -> kapı 1, çalış 1, sakin 1 |
| Eğilim | koleksiyoncu (raf düzenleme) |
| Sakin | Ambarcı |
| L4 çifti | Kiler / Maden Ambarı |

**Usta Kulübesi** (`building.master_hut`)

| Alan | Değer |
|---|---|
| Amaç | Kilometre taşı projeleri; bina dış kaplamaları; toplu taşıma ve yeniden düzenleme yardımı |
| Açılma | AS 10 + Yapı I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, sakin 1 -> kapı 1, çalış 2, sakin 3 |
| Eğilim | inşaatçı |
| Sakin | Usta (L5'te 3 usta) |
| L4 çifti | Taş Ustası / Ahşap Ustası |

#### Doğa

**Bahçe** (`building.garden`)

| Alan | Değer |
|---|---|
| Amaç | Lif ve çiçek; tohum koleksiyonu; bitki fırçası ve serpme türleri |
| Açılma | AS 1; öğreticide bedelsiz |
| Arsa / yerleşim | 4x4; zemin; kapısız (dört yandan girilir, güney kenarda 1 giriş hücresi erişim için sayılır) |
| Noktalar | topla 2, çalış 1 -> topla 8, çalış 2, otur 2, sakin 1 |
| Eğilim | gurme, meraklı |
| Sakin | Bahçıvan |
| L4 çifti | Çiçek Bahçesi / Sebze Bostanı |

**Koru & Taş Ocağı** (`building.grove_quarry`)

| Alan | Değer |
|---|---|
| Amaç | Odun, taş, metal, kil, kristal (dokun-topla; kaynak noktaları oynadıkça yenilenir) |
| Açılma | AS 7 + Doğa I |
| Arsa / yerleşim | 5x4; zemin; giriş güney |
| Noktalar | topla 6, çalış 1 -> topla 14, çalış 2, sakin 1 |
| Eğilim | kâşif |
| Sakin | Oduncu-Taşçı |
| L4 çifti | Orman Korusu / Maden Ocağı |

**Hayvan Köşesi** (`building.pet_corner`)

| Alan | Değer |
|---|---|
| Amaç | Evcil hayvan dostluk yolları; aktif hayvan seçimi; hayvan kozmetikleri |
| Açılma | AS 11 + Doğa I |
| Arsa / yerleşim | 4x4; zemin; kapı güney |
| Noktalar | kapı 1, hayvan 1, çalış 1 -> kapı 1, hayvan 3, çalış 2, otur 1, sakin 1 |
| Eğilim | meraklı |
| Sakin | Hayvan Dostu |
| L4 çifti | Kuş Evi / Pati Parkı |

**İskele** (`building.pier`)

| Alan | Değer |
|---|---|
| Amaç | Balık mini oyunu; balık ve deniz kabuğu koleksiyonu |
| Açılma | AS 9 + Doğa I |
| Arsa / yerleşim | 2x5 (2x1 kara + 2x4 su); kıyı; giriş kara ucunda |
| Noktalar | çalış 1 (olta) -> çalış 2, otur 2, izle 1, sakin 1 |
| Eğilim | kâşif, koleksiyoncu |
| Sakin | Balıkçı |
| L4 çifti | Balıkçı Barınağı / Dalış İskelesi |

**Sera** (`building.greenhouse`) — 1.2

| Alan | Değer |
|---|---|
| Amaç | Nadir bitkiler; mevsim dışı çiçek; tohum bankası |
| Açılma | AS 18 + Doğa I; Bahçe L3 |
| Arsa / yerleşim | 4x3; zemin; kapı güney |
| Noktalar | kapı 1, topla 2 -> kapı 1, topla 6, çalış 1, sakin 1 |
| Eğilim | bilimci, meraklı |
| Sakin | Botanikçi |
| L4 çifti | Botanik Bahçesi / Mantar ve Eğrelti Mahzeni |

#### Bilgi

**Kütüphane** (`building.library`)

| Alan | Değer |
|---|---|
| Amaç | Araştırma ağacı; okuma etkinliği (İlham); İlham tavanı 100 -> 300; İlham kartları |
| Açılma | AS 6 |
| Arsa / yerleşim | 4x4; zemin; kapı güney |
| Noktalar | kapı 1, otur 1, çalış 1 -> kapı 1, otur 4, çalış 2, izle 1, sakin 1 |
| Eğilim | meraklı, bilimci |
| Sakin | Kütüphaneci |
| L4 çifti | Arşiv / Okuma Bahçesi |

Ağacın tam tanımı `docs/65`.

**Laboratuvar** (`building.lab`)

| Alan | Değer |
|---|---|
| Amaç | Cam üretimi; özel yüzey efektleri (metalik, sedef, parlayan); deney keşifleri |
| Açılma | AS 14 + Bilgi I |
| Arsa / yerleşim | 4x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 3, izle 1, sakin 1 |
| Eğilim | bilimci |
| Sakin | Bilimci |
| L4 çifti | Simya Atölyesi / Mekanik Laboratuvarı |

**Gözlemevi** (`building.observatory`)

| Alan | Değer |
|---|---|
| Amaç | Gök Kadranı (gün evresi ve hava seçimi); gece keşifleri; takımyıldız koleksiyonu |
| Açılma | AS 12 + Bilgi I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, izle 1 -> kapı 1, izle 2, çalış 1, otur 1, sakin 1 |
| Eğilim | kâşif, bilimci |
| Sakin | Gökbilimci |
| L4 çifti | Yıldız Evi / Hava İstasyonu |

**Müze** (`building.museum`) — 1.1

| Alan | Değer |
|---|---|
| Amaç | Koleksiyon sergisi -> kalıcı Canlılık Puanı; kendi yaratımlarını sergileme; ziyaretçi çeker |
| Açılma | AS 13 + Bilgi I |
| Arsa / yerleşim | 5x4; zemin; kapı güney |
| Noktalar | kapı 1, izle 2 -> kapı 1, izle 8, otur 2, sakin 1 |
| Eğilim | koleksiyoncu |
| Sakin | Müze Rehberi |
| L4 çifti | Doğa Tarihi / Sanat Galerisi |

#### Sanat

**Müzik Stüdyosu** (`building.music_studio`)

| Alan | Değer |
|---|---|
| Amaç | Ritim mini oyunu; ada müziği katman seçimi; plak koleksiyonu; 1.1'de Ezgi Kutusu |
| Açılma | AS 15 + Sanat I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 3, izle 2, sakin 1 |
| Eğilim | müzikal |
| Sakin | Müzisyen |
| L4 çifti | Konser Sahnesi / Kayıt Odası |

**Sanat Stüdyosu** (`building.art_studio`) — 1.1

| Alan | Değer |
|---|---|
| Amaç | Editör için ek desen ve yüzey kaplamaları; Resim Tahtası damga setleri; 1.2'de desen üreteci |
| Açılma | AS 15 + Sanat I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 3, izle 1, sakin 1 |
| Eğilim | sanatçı |
| Sakin | Ressam |
| L4 çifti | Seramik Atölyesi / Duvar Resmi Atölyesi |

**Foto Stüdyosu** (`building.photo_studio`) — 1.2

| Alan | Değer |
|---|---|
| Amaç | Foto modu için poz, filtre, çerçeve setleri; portre; yörünge klibi şablonları |
| Açılma | AS 16 + Sanat I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 2, izle 2, sakin 1 |
| Eğilim | sanatçı, yaratıcı |
| Sakin | Fotoğrafçı |
| L4 çifti | Portre Stüdyosu / Doğa Fotoğrafçısı |

**Terzi** (`building.tailor`) — 1.1

| Alan | Değer |
|---|---|
| Amaç | Kıyafet zanaatı; baskı uygulama (Resim Tahtası çizimi); kesim değiştirme |
| Açılma | AS 9 + Sanat I |
| Arsa / yerleşim | 3x3; zemin; kapı güney |
| Noktalar | kapı 1, çalış 1 -> kapı 1, çalış 2, izle 1, sakin 1 |
| Eğilim | sanatçı, yaratıcı |
| Sakin | Terzi |
| L4 çifti | Şapkacı / Kumaş Boyahanesi |

#### Hareket

**Spor Sahası** (`building.sports_field`)

| Alan | Değer |
|---|---|
| Amaç | Spor etkinlikleri; saha kaplaması (futbol, basket, tenis); emote ve animasyon setleri |
| Açılma | AS 16 + Hareket I |
| Arsa / yerleşim | 6x4; zemin; kapısız, giriş güney kenar ortası |
| Noktalar | çalış 2 -> çalış 6, otur 4, izle 2, sakin 1 |
| Eğilim | sportif |
| Sakin | Antrenör |
| L4 çifti | Atletizm Pisti / Jimnastik Salonu |

**Plaj & Havuz** (`building.beach_pool`) — 1.2

| Alan | Değer |
|---|---|
| Amaç | Dinlenme etkinlikleri (İlham); yüzme; yaz içerikleri |
| Açılma | AS 19 + Hareket I |
| Arsa / yerleşim | 6x5 (6x4 kara + 6x1 su); kıyı; giriş kara tarafı |
| Noktalar | otur 2, çalış 1 -> otur 6, çalış 4, izle 1, sakin 1 |
| Eğilim | sportif, gurme |
| Sakin | Cankurtaran |
| L4 çifti | Sörf Kulübü / Spa Bahçesi |

**Oyun Parkı** (`building.playground`) — 1.2

| Alan | Değer |
|---|---|
| Amaç | Çocuk sakinler; mini oyun; oyuncunun hareketli yaratımlarını kullanan sakinler |
| Açılma | AS 20 + Hareket I |
| Arsa / yerleşim | 5x4; zemin; kapısız, giriş güney |
| Noktalar | çalış 2 -> çalış 6, otur 2, sakin 3 |
| Eğilim | sportif, meraklı |
| Sakin | çocuk sakinler (2–3) |
| L4 çifti | Macera Parkı / Lunapark Köşesi |

#### Topluluk

**Kafe** (`building.cafe`)

| Alan | Değer |
|---|---|
| Amaç | Ziyaretçi istekleri -> Sikke; tarif koleksiyonu; ikram |
| Açılma | AS 5 |
| Arsa / yerleşim | 4x3; zemin; kapı güney |
| Noktalar | kapı 1, sıra 1, otur 2 -> kapı 1, sıra 4, otur 8, çalış 1, sakin 1 |
| Eğilim | gurme |
| Sakin | Kafeci |
| L4 çifti | Pastane / Çay Bahçesi |

**Pazar** (`building.market`)

| Alan | Değer |
|---|---|
| Amaç | Fazla malzeme satışı (enflasyon valfi); dönen tüccar; sınırlı malzeme alımı |
| Açılma | AS 13 + Topluluk I |
| Arsa / yerleşim | 4x4; zemin; kapısız, giriş güney |
| Noktalar | çalış 1, sakin 1 -> çalış 3, sakin 3, izle 2 |
| Eğilim | koleksiyoncu |
| Sakin | Tüccar (L5'te 3 tüccar) |
| L4 çifti | Antikacı / Malzeme Borsası |

**Meydan** (`building.plaza`)

| Alan | Değer |
|---|---|
| Amaç | Etkinlik merkezi; haftalık yaratıcı tema panosu; yaratım sergi kaideleri; 2.0'da Usta İşi kaidesi |
| Açılma | AS 17 + Topluluk I |
| Arsa / yerleşim | 6x6; zemin; kapısız, dört kenardan girilir (en az bir kenar erişilebilir olmalı) |
| Noktalar | izle 2, sakin 1 -> izle 6, otur 6, çalış 2, sakin 2 |
| Eğilim | yaratıcı, müzikal |
| Sakin | Meydan Çığırtkanı |
| L4 çifti | Festival Alanı / Sanat Meydanı |
| Not | Meydan arsası istisnadır: arsa içi **yürünebilir** (açık alan); sergi kaideleri dışında nesne konamaz |

**Liman** (`building.harbor`) — 1.1

| Alan | Değer |
|---|---|
| Amaç | Keşif Balonu (beklemesiz keşif gezisi mini oyunu); örnek adalara çıkış; 1.5'te arkadaş ziyareti; 2.0'da dünya haritası |
| Açılma | AS 12 + Topluluk I |
| Arsa / yerleşim | 3x6 (3x2 kara + 3x4 su); kıyı; giriş kara tarafı |
| Noktalar | çalış 1, sakin 1 -> çalış 2, otur 2, izle 1, sakin 2 |
| Eğilim | kâşif |
| Sakin | Liman Reisi |
| L4 çifti | Balon İstasyonu / Yelkenli Rıhtımı |
| Not | Kurulunca Varış Noktası Liman rıhtımına bağlanır (`docs/08` 3.6) |

### 3.10 Arsa özeti

| Bina | Arsa | Hücre | Bina | Arsa | Hücre |
|---|---|---|---|---|---|
| Ev | 4x4 | 16 | Müzik Stüdyosu | 3x3 | 9 |
| Atölye | 4x3 | 12 | Spor Sahası | 6x4 | 24 |
| Depo | 3x3 | 9 | Kafe | 4x3 | 12 |
| Usta Kulübesi | 3x3 | 9 | Pazar | 4x4 | 16 |
| Bahçe | 4x4 | 16 | Meydan | 6x6 | 36 |
| Koru & Taş Ocağı | 5x4 | 20 | Terzi | 3x3 | 9 |
| Hayvan Köşesi | 4x4 | 16 | Liman | 3x6 | 18 |
| İskele | 2x5 | 10 | Müze | 5x4 | 20 |
| Kütüphane | 4x4 | 16 | Sanat Stüdyosu | 3x3 | 9 |
| Laboratuvar | 4x3 | 12 | Foto Stüdyosu | 3x3 | 9 |
| Gözlemevi | 3x3 | 9 | Sera | 4x3 | 12 |
| | | | Plaj & Havuz | 6x5 | 30 |
| | | | Oyun Parkı | 5x4 | 20 |

1.0'ın 16 binası toplam 242 hücre (48x48 alanın %10,5'i; başlangıç 16x16 alanına ilk altı bina 81 hücreyle sığar). 24 binanın toplamı 369 hücre.

## 4. Veri

İçerik tanımı (özet; tam şema `docs/47`):

```json
{
  "id": "building.cafe",
  "ver": 1,
  "area": "topluluk",
  "release": "1.0",
  "nameKey": "building.cafe.name",
  "unlock": { "as": 5, "research": null },
  "footprint": { "w": 4, "d": 3, "land": "1111/1111/1111", "water": null },
  "placementRule": "ground",
  "rotation": { "step": 90 },
  "scaleClass": "FIXED",
  "overlapClass": "building",
  "reservedHeight": 64,
  "door": { "edge": "S", "offset": 1 },
  "lotWalkable": false,
  "affinities": ["gurme"],
  "residentNpc": "npc.resident.cafe_keeper",
  "baseCost": 300,
  "levels": [ "docs/11 3.7'deki BuildingLevel kayıtları" ],
  "specializations": [ "spec.cafe.patisserie", "spec.cafe.tea_garden" ],
  "skins": ["skin.default", "skin.wood", "skin.stone"]
}
```

Oyuncu durumu:

```json
{
  "buildings": {
    "building.cafe": { "state": "PLACED", "uid": 1207, "level": 3, "spec": null, "specsUnlocked": [], "skin": "skin.default", "counters": { "requestsServed": 41 } }
  }
}
```

- Konum ve dönüş `IslandObject` kaydındadır (`uid` ile); bina durumu ayrı tutulur ki STORED iken de korunsun.
- G0'da kapatıldı: `BuildingState{level, spec}` içinde zamanlayıcı/`timer` alanı yok (K15).
- Komutlar: `building.build {id, pos, yaw}`, `building.upgrade`, `building.specialize`, `building.respecialize` (`docs/11`), `building.skin.set {id, skin}`, `island.object.transform`, `island.object.store`.

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Aynı bina iki kez | çift dokunuş, bozuk kayıt | `building.build` idempotent (bina zaten PLACED/STORED ise reddedilir) | komut denetimi; yükleme taraması | ikinci kopya kaldırılır, ödenen maliyet iade edilir |
| Arsa düz değil | arazi engebeli | doğrulayıcı `fixes: [flatten]` | yerleştirme | tek dokunuş düzle; olmazsa başka yer |
| Kapı erişimsiz | çit, nesne, uçurum | BLOCKED denetimi | yerleştirme; yükleme erişim taraması | bina çalışmaya devam eder; "yol yok" piktogramı + öneri |
| Kıyı şartı bozuk | içe aktarılan/eski kayıt | `docs/17` T8 | yükleme | bina STORED yapılır, bilgi satırı |
| Maliyet düştü, bina konmadı | kesinti | tek atomik komut | kayıt günlüğü | komut ya tümüyle var ya yok |
| Animasyon sırasında kapanma | oyuncu çıktı | state komutta yazılır | yükleme | bina kurulu; animasyon yinelenmez |
| Eksik seviye silüeti | içerik hatası | doğrulayıcı 7 silüet ister | CI; çalışma zamanı | bir alt seviyenin silüeti + tanılama kaydı |
| Bilinmeyen bina kimliği | sürüm geri alındı | kimlikler silinmez | yükleme | kayıt korunur, bina gizlenir; uygulama güncellenince geri gelir |
| Bilinmeyen kaplama | paket eksik | yetki denetimi | yükleme | varsayılan kaplama, seçim kayıtta korunur |
| Şart sağlanmadan kurma | oynanmış kayıt | komut içinde AS/araştırma denetimi | makullük denetimi | bina kalır (cezalandırma yok), `integrity` alanına not |
| Sakin kapıya ulaşamıyor | yerleşim değişti | yol bulma kirli bölge yenileme | sakin 3 denemede yol bulamadı | sakin binanın kapı önüne konur (görüş dışındayken) |

## 6. Test ve kabul ölçütleri

- İçerik doğrulayıcı: 24 binanın her birinde zorunlu alanlar; arsa/kapı tutarlı; 1.0 etiketli tam 16 bina; her alan 1.0'da >= 1 bina; her Eğilim 1.0'da >= 1 bina; her malzemenin 1.0 kaynağı var.
- QA botu: her bina x 4 dönüş x her seviye silüeti yerleştirilir; çarpışma `reservedHeight` içinde kalır; etkileşim noktaları arsa içinde veya kapı önünde.
- Kıyı: İskele/Liman/Plaj için 12 altın kıyı düzeni (ada içi gölet, deniz şeridi, açılmamış parsel denizi) -> beklenen geçerlilik.
- Özellik tabanlı: rastgele kur/taşı/sakla/yeniden koy -> seviye ve uzmanlık korunur; her binadan en çok 1; maliyet yalnızca ilk kurulumda düşer.
- Öldürme testi: `building.build` yazımının her adımında süreç öldürülür -> tutarlı durum.
- Erişim: her kurulumdan sonra tüm kapılar Varış Noktası'ndan erişilebilir.
- İlk 60 dakika botu: Ev, Bahçe, Atölye, Kafe, Kütüphane plan 3.16 sırasıyla ve süresinde kurulur.
- Performans: 16 bina L5 aynı ekranda min cihazda bütçe içinde (bina <= 6.000 üçgen, LOD1 <= 1.200).
- Metinsiz derleme: bina paneli ve kurma akışı yazısız tamamlanır; çocuk testinde ilk bina yardımsız kurulur (plan 10.1 ölçütü).

## 7. Bağımlılıklar

`docs/06` ve `docs/24` (Canlılık Puanı), `docs/08` (ada, Varış Noktası), `docs/09` (kilometre taşı projeleri, parsel-kıyı etkileşimi), `docs/11` (seviyeler, maliyet, uzmanlaşma), `docs/12` (Eğilim XP, İlham), `docs/14` (Atölye editörü), `docs/15` (yerleştirme doğrulayıcı), `docs/17` (düz zemin, kıyı), `docs/20` (sakinler), `docs/21` (hayvanlar), `docs/22` ve `docs/23` (zanaat, kaynak), `docs/24` (denge), `docs/25` (kaplama paketleri), `docs/26` (koleksiyon), `docs/28` (etkinlik), `docs/47` (şema), `docs/48` (silüet reçeteleri), `docs/61` (ilk 60 dakika).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| 1.0 bina listesi | 3.1 tablosu (16) | seçim ölçütleriyle |
| 1.1 / 1.2 bina listesi | Terzi, Liman, Müze, Sanat Stüdyosu / Sera, Foto Stüdyosu, Plaj & Havuz, Oyun Parkı | |
| Açılma AS'leri | 3.2 tablosu | simülatörle doğrulanır |
| L1 araştırma kuralı | Bina kurmak araştırma istemez; L3/L5 herhangi bir dalda II./IV. kademe | G0'da kapatıldı: alan-dal bağı yok, `docs/11` §3.4, `docs/65` §3.5 |
| Arsa boyutları | 3.10 tablosu | toplam 242 hücre (1.0) |
| Arsa sabitliği | L1–L5 aynı arsa + `reservedHeight` | yükseltmede yerleşim hatası olmasın diye |
| Kıyı kuralı | kara + su hücre kümeleri; su hücresi deniz şeridinde olabilir | |
| Bina tekilliği | her binadan 1 | |
| Bina silme | "sakla"ya eşlenir | seviye kaybı olmasın diye |
| Etkileşim noktası türleri | 8 tür (3.5) | |
| Bina kimlikleri | `building.home` ... `building.harbor` (3.9) | |
| Sakin adları | 3.9 kartları | `docs/20` ile uzlaştırılır |
| Ücretsiz kaplamalar | varsayılan, ahşap, taş | |
| Bina LOD1 üçgen | <= 1.200 | |
| Etkinliğe yürüme tavanı | 3 sn | |
