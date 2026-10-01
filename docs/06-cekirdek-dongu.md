# 06 — Çekirdek Döngü

> Kapsam: 1.0 ana konu (AS 1–25). 1.1–1.4'te döngü değişmez; yalnızca AÇ evresinin havuzu büyür (L6–7, 300 parça, kalan 8 bina, yeni koleksiyon kitapları). Çevrim içi (1.5+) döngüye dokunmaz. AS tavanı 1.1'de 28, 1.2'de 32, 1.3'te 36, 1.4'te 40 (plan §3.14); AS 40 sonrası seviye yok. 2.0'da Usta İşleri aynı döngünün üstüne biner.

## 1. Amaç ve ilkeler

Çekirdek döngü, oyuncunun 30 saniye ile 5 dakika arasında tekrar ettiği en küçük anlamlı halkadır:

```
YAŞA (etkinlik yap -> İlham + malzeme)
  -> KUR / YARAT (yerleştir, birleştir)
    -> CANLAN (ada tepki verir: ziyaretçi, Canlılık)
      -> AÇ (yeni parça, parsel, tarif)
        -> YAŞA ...
```

İlkeler:

- **Her evre anında sonuç verir.** Hiçbir evre beklemez (K15). Tempoyu yalnızca emek ve eşikler kurar.
- **Döngü kısa devre yapabilir.** Oyuncu her evreyi sırayla geçmek zorunda değildir. Yaratıcı oyuncu YAŞA'yı atlayıp bedelsiz parçalarla doğrudan YARAT'a girer (K20).
- **AÇ evresi sayı değil imkân verir** (Sütun 2): yeni parça, araç, alan, tarif, sakin.
- **CANLAN evresi oyuncunun yaptığını onaylar, yargılamaz:** ada tepki verir; puan, yıldız, derece yoktur.
- **Hedef tempo:** her 5–10 dakikada bir anlamlı açılım (plan §3.8). Simülatör "öğütme duvarı" ve "tek oturumda bitirme" uçlarını birlikte denetler.

## 2. Kararlar

| Karar | Döngüye etkisi |
|---|---|
| K15 | İnşaat, yükseltme, zanaat, araştırma, keşif gezisi anında; 2–4 sn kutlama animasyonu |
| K3 | Tek ilerleme ekseni: CP -> AS; `AS(n) eşiği = 50 * n^1.8` (n <= 20), `50 * n^1.8 * 1.10^(n-20)` (n > 20); ömürlük ilerleme: AS 40 aktif oyuncuda ~2 yıl (plan §3.2) |
| K4 | Sikke (inşaat, parsel, katalog), İlham (araştırma, özel tarif), malzemeler (zanaat, inşaat) |
| K20 | Temel yapı parçaları malzeme harcamaz; KUR/YARAT evresi kaynak kıtlığıyla durmaz |
| K9 | Her evre geçişi bir `Command`; döngü ölçümü komut akışından türetilir |
| plan §3.2 | CP kaynakları çoğul; kopya spam'i CP vermez, ilk 3 kopya azalan verim |
| plan §3.3 | Kaynak noktaları saatle değil, oynadıkça yenilenir |
| plan §3.8 | Kaldırılan nesne malzemesinin %100'ünü iade eder; Depo tavanı stoklamayı sınırlar |
| plan §3.5 | İlham tavanlı (100 -> 300), yalnızca etkinlikle kazanılır, zamanla dolmaz |
| plan §2 | Brifteki 10 adımlı doğrusal zincir yerine iki halkalı yapı (çekirdek + meta) |

## 3. Kurallar ve akışlar

### 3.1 Dört evre

| Evre | Oyuncu ne yapar | Girdi | Çıktı | Tipik süre | Geri bildirim |
|---|---|---|---|---|---|
| YAŞA | Kaynak noktasına dokunup toplar; etkinlik nesnesine dokunur (oku, çal, spor yap, balık tut); Keşif Balonu'na biner (1.1) | Dokunuş; bazı etkinliklerde kısa mini oyun | Ham malzeme, İlham, Eğilim XP, bazen keşif | 5–60 sn | Malzeme ikonu kaynağa yakın HUD'a uçar; İlham kavanozu dolar; karakter animasyonu |
| KUR / YARAT | Bina kurar veya yükseltir; dekor yerleştirir; zanaat yapar; editörde yaratım kurar | Sikke, malzeme, tarif (temel parçalar bedelsiz) | Adada yeni veya değişmiş nesne | 10 sn – 5 dk (editörde daha uzun) | Kutudan çıkma; "pıt" zıplaması; malzeme sesi; geçerli ve geçersiz durum piktogramları |
| CANLAN | Bekler veya izler; ziyaretçi isteğini karşılar; fotoğraf çeker | Yapılan iş | CP; ziyaretçi ve sakin tepkisi; istek; Sikke | 2–30 sn | CP parçacıkları AS çubuğuna akar; sakin nesneyi kullanır; istek balonu |
| AÇ | Açılan şeyi görür ve seçer: parsel, bina, tarif, araştırma, araç | AS eşiği, Sikke, malzeme, İlham | Yeni parça, araç, alan, tarif, sakin | 5–30 sn | Kilit silüeti dolar; sis kalkar; yeni raf parlar |

### 3.2 Brifteki 10 adımlı zincirin eşlemesi

Brif: `EXPLORE -> COLLECT -> BUILD -> UPGRADE -> UNLOCK -> CUSTOMIZE -> CREATE -> SHARE -> DISCOVER -> RETURN`.

| Brif adımı | Bu tasarımdaki yeri | Neden taşındı |
|---|---|---|
| EXPLORE, COLLECT | YAŞA | Aynı 5–60 saniyelik eylem |
| BUILD, UPGRADE, CUSTOMIZE, CREATE | KUR / YARAT | Dördü de "adaya bir şey koy veya değiştir"; oyuncu sırayla değil isteğe göre seçer |
| UNLOCK | AÇ | — |
| (brifte yok) | CANLAN | Yapılan işin dünyada karşılık bulması; "yaşıyor" fantezisi |
| SHARE, DISCOVER, RETURN | Meta döngü (`docs/07`) | Gün ve hafta ölçeğinde; 30 saniyelik halkaya sığmaz |

### 3.3 Üç zaman ölçeği

| Ölçek | Süre | Halka | Başarı hissi |
|---|---|---|---|
| Mikro | 1–5 sn | Dokun -> ses + titreşim + esneme -> sonuç | "Dokunmak güzel" (Sütun 3) |
| Çekirdek | 30 sn – 5 dk | YAŞA -> KUR/YARAT -> CANLAN -> AÇ | "Bir şey yaptım, ada büyüdü" |
| Oturum | 10–30 dk | 3–8 çekirdek tur + 1 doğal durak | "Bugünlük tamam; sıradaki belli" |

Mikro ölçek kuralları: dokunuştan ilk geri bildirime <= 100 ms; her komutun ses, titreşim ve animasyon kaydı dolu; hiçbir onay ekranı 3 saniyeden uzun engellemez.

### 3.4 Evre ayrıntıları

#### 3.4.1 YAŞA

| Eylem | Nerede | Verir | Kural |
|---|---|---|---|
| Dokun-topla | Adadaki yabani kaynak noktaları (ağaç, kaya, çalı); sonra Koru ve Taş Ocağı, Bahçe | Ham malzeme | Her noktanın şarjı vardır; şarj oynadıkça dolar (§3.8) |
| Etkinlik | Etkileşim noktası olan nesne ve binalar (kitap, enstrüman, spor aleti, bank) | İlham + Eğilim XP | İlham tavandaysa etkinlik yine Eğilim XP verir |
| Mini oyun | İskele (balık), Müzik Stüdyosu (ritim) | Koleksiyon öğesi, malzeme, İlham | Başarısızlık yok; sonuç her zaman bir şey verir |
| Keşif Balonu | Liman (1.1; `docs/10`) | Malzeme, keşif | Beklemesiz kısa gezi |
| Keşif | Parsel keşif işaretleri, koşullu keşifler | Tarif, koleksiyon öğesi, CP | Koşullar Gök Kadranı ile erişilebilir |
| Boşta yaşam | Karakter kendiliğinden yakın etkileşim noktasına gider | Hiçbir şey (yalnızca görsel) | Otomatik kazanç yok; "kendi kendine oynayan oyun" olmaz |

Okumadan anlatım: toplanabilir nokta hafifçe sallanır ve üstünde malzeme ikonu belirir; boş nokta soluk durur ve üstünde "dolan kavanoz" piktogramı görünür (saat veya sayaç değil).

#### 3.4.2 KUR / YARAT

| Eylem | Harcar | Sonuç | Doküman |
|---|---|---|---|
| Bina kur | Sikke + malzeme; AS şartı | Kutudan çıkma; yeni işlev | `docs/10` |
| Bina yükselt | Sikke + malzeme; AS ve araştırma şartı | Silüet değişir; yeni eylem | `docs/11` |
| Dekor yerleştir | Tarif sahipliği + kopya başına malzeme | Adada nesne | `docs/16` |
| Zanaat | Malzeme | İşlenmiş malzeme, mobilya, kıyafet | `docs/22` |
| Yaratım kur | Temel parçalar bedelsiz; özel parçalar malzeme | Adlandırılmış, pişirilmiş yaratım | `docs/14` |
| Arazi düzenle | Boya ve yükseklik bedelsiz (K20; `docs/17`) | Değişen zemin | `docs/17` |
| Karakter giydir | Sahip olunan parçalar | Yeni görünüm | `docs/13` |

Kural: geçersiz aday asla duruma yazılmaz; hayalet olarak kalır. Eksik malzeme resimli gösterilir; eksiğe dokununca kamera kaynağa gider. Böylece KUR evresi tıkanınca oyuncu tek dokunuşla YAŞA'ya yönlenir.

#### 3.4.3 CANLAN

Ada, yapılan işe dört kanaldan tepki verir:

| Kanal | Ne olur | Zamanlama |
|---|---|---|
| Canlılık Puanı | CP parçacıkları nesneden AS çubuğuna akar; çubuk dolarsa AS artar | Anında |
| Sakin tepkisi | Yakındaki sakin nesneye döner, yaklaşır, etkileşim noktası varsa kullanır | 1–10 sn içinde, NPC programı uygunsa |
| İstek | Yeni bina veya nesne türü bir isteği tetikleyebilir (resimli balon) | Sonraki NPC karar anında (4 Hz tick) |
| Ambiyans | Işık veren nesne gece yanar; bölge etiketi müzik katmanını değiştirir | Koşula bağlı |

Kural: CANLAN evresi oyuncudan eylem **istemez**. İstek balonu görmezden gelinebilir; reddetmenin cezası yoktur.

#### 3.4.4 AÇ

| Açılım türü | Tetikleyici | Oyuncuya sunum |
|---|---|---|
| AS artışı | CP eşiği | Çubuk dolar, kısa kutlama, açılan şeylerin resimleri sırayla belirir (en fazla 3; fazlası Defter'de) |
| Parsel | AS + Sikke + 1–2 malzeme | Sınır parsellerinde seçilebilir silüet; onayda sis kalkar |
| Bina | AS | Kur kataloğunda kutu silüeti dolar |
| Tarif | Keşif, istek ödülü, bina seviyesi | Rafta "yeni" parıltısı |
| Araştırma | İlham | Kütüphane'de dal; araç veya parça ailesi |
| Sakin | Yeni bina | Tekneyle gelir; 5 adımlık öykü başlar |
| Araç | Atölye seviyesi, araştırma | Editör araç çubuğunda yeni ikon bir kez eylemini canlandırır |

Kural: kilitli her öğe silüet olarak **görünür** ve dokununca açan şeyin resmi gösterilir. Oyuncu bir sonraki AÇ'ın ne olduğunu her zaman bilir.

### 3.5 Döngü durum makinesi (ölçüm ve yönlendirme için)

Döngü oyuncuya dayatılan bir durum değildir; komut akışından **türetilen** bir izdir. `LoopTracker` (core, saf fonksiyon) son komutlara bakarak oyuncunun hangi evrede olduğunu ve hangi evrenin tıkandığını çıkarır; tek görev balonu bu bilgiyle beslenir.

```
             toplama / etkinlik komutu
        +------------------------------------+
        v                                    |
     [YASA] --yerleştir / kur / zanaat--> [KUR_YARAT]
        ^                                    |
        |                          CP olayı / istek / tepki
        |                                    v
      [AC] <----eşik aşıldı------------- [CANLAN]
        |
        +--yeni parça veya alan kullanıldı--> [KUR_YARAT]

Yan durumlar:
  [TIKALI_KAYNAK]  : KUR denemesi "yetersiz kaynak" ile sonuçlandı ve oyuncu 20 sn başka komut vermedi
  [TIKALI_ESIK]    : tüm görünür açılımlar AS bekliyor ve CP kazancı son 10 dk'da durdu
  [SERBEST]        : oyuncu editörde, foto modunda veya düzenleme yapıyor (yönlendirme susar)
```

Yönlendirme seçici (tek görev balonunun içeriği; ayrıntı `docs/27`):

| Öncelik | Koşul | Balonda gösterilen |
|---|---|---|
| 1 | Öğretici adımı etkin | Adımın hedef resmi |
| 2 | Oyuncunun iğnelediği hedef var | İğnelenen hedef ve ilerleme halkası (`docs/07`) |
| 3 | `TIKALI_KAYNAK` | Eksik malzemenin resmi; dokununca kamera kaynağa gider |
| 4 | Tek kalemi eksik bir açılım var | O açılımın silüeti + eksik kalem |
| 5 | Yarım proje var | Projenin resmi |
| 6 | `TIKALI_ESIK` | En yakın, henüz alınmamış CP kaynağının resmi (ör. yeni bir nesne türü) |
| 7 | Hiçbiri | 3 öneriden ilki |

`SERBEST` durumunda balon küçülür ve kıpırdamaz; yaratan oyuncu rahatsız edilmez.

### 3.6 Canlılık Puanı kuralları

CP döngünün para birimi değil **ölçüsüdür**: harcanmaz, azalmaz, yalnızca birikir.

| Kaynak | Ne zaman verilir | Tekrar kuralı |
|---|---|---|
| Bina kurma | İlk kuruluşta | Bina başına 1 kez; taşımak CP vermez veya almaz |
| Bina yükseltme | Her seviye | Seviye başına 1 kez |
| Benzersiz nesne | Bir nesne türünün adadaki ilk kopyası | 2. kopya %50, 3. kopya %25, 4. ve sonrası 0. Renk varyantı yeni tür sayılmaz |
| Yaratım tamamlama | "Bitir" + adlandırma (ad veya amblem) | Kalite ölçülmez. En az 6 parça. AS başına CP veren yaratım sayısı sınırlı (§8); sınır dolunca yaratım serbesttir, yalnızca CP gelmez ve bu bir uyarıyla gösterilmez |
| Yaratımın yerleşimi | Yaratımın adaya ilk konuşu | Benzersiz nesne kuralıyla aynı |
| Keşif | Keşif ilk kez bulunduğunda | Keşif başına 1 kez |
| Koleksiyon sayfası | Sayfa tamamlandığında | Sayfa başına 1 kez |
| Ziyaretçi isteği | İstek karşılandığında | İstek başına |
| Fotoğraf görevi | Çekim koşulu sağlandığında (paylaşım gerekmez) | Görev başına |
| Müze sergisi | Öğe sergiye konduğunda | Öğe başına 1 kez; kalıcı |

Değişmezler:

- **CP asla azalmaz.** Nesne kaldırılınca, bina taşınınca, yaratım silinince kazanılmış CP geri alınmaz. Bu yüzden "kazan-kaldır-yeniden koy" sömürüsünü önlemek için her verme olayı **kimlik başına bir kez** kaydedilir (`cpGranted` kümesi).
- CP yalnızca çeşitlilikten gelir; aynı eylemin tekrarı hızla sıfıra iner. AS 20'den sonra **yenilik çarpanı** uygulanır: daha önce CP vermiş kaynak türü (aynı istek türü, aynı foto teması, benzer yaratım) CP'nin küçük bir kısmını verir, yeni tür tam CP verir (değerler `docs/24` §3.2 kural 8). Yavaşlık bekleme ile değil yenilik ile kurulur (K15).
- Hiçbir AS eşiği belirli bir kaynaktan CP istemez (`docs/05` §3.4).
- CP dökümü (kaynak başına toplam) Defter'de görünür.

### 3.7 "Anlamlı açılım" tanımı ve tempo

**Anlamlı açılım:** oyuncunun daha önce yapamadığı bir şeyi yapabilir hale geldiği olay. Sayılanlar: yeni bina, yeni bina seviyesi, yeni parsel, yeni tarif, yeni editör aracı, yeni parça ailesi, yeni sakin, yeni hayvan, yeni koleksiyon sayfası, yeni keşif, yeni sistem (Dünya sekmesi, foto modu). Sayılmayanlar: Sikke veya malzeme kazancı, CP artışı, Eğilim XP.

| Dönem (kümülatif oynanan süre) | Açılımlar arası hedef | Üst sınır (alarm) |
|---|---|---|
| 0–60 dk | 2–5 dk | 8 dk |
| 1–10 saat | 5–10 dk | 15 dk |
| 10+ saat (sürüm tavanına kadar) | 10–20 dk | 30 dk |

Geç oyunda (AS 20+) AS artışı aylar sürebilir; tempo AS ile değil anlamlı açılımla ölçülür. Oyuncu sürüm tavanında ve o sürümün yeni türlerini tüketmişse üst sınır uygulanmaz (`docs/24` §3.12 A2, A3, A15).

Tempoyu kuran dört fren (plan §3.8):

1. **Emek:** malzeme toplamak eylem ister; kaynak noktaları oynadıkça yenilenir.
2. **Eşik:** her bina ve yükseltme AS + araştırma şartı taşır.
3. **Tavan:** Depo tavanı stoklamayı, İlham tavanı biriktirmeyi sınırlar.
4. **Çeşitlilik:** CP yalnızca farklı şeyler yapmaktan gelir.

İki uç birlikte denetlenir:

| Uç | Tanım | Simülatör alarmı |
|---|---|---|
| Öğütme duvarı | Açılımlar arası süre üst sınırı aşar; veya bir malzeme sürekli darboğaz | "Açılım aralığı" raporu; darboğaz kaynağı; "48 saat ilerleme yok" |
| Tek oturumda tüketme | Aktif profil ilk gün hedef AS'nin %130'unu geçer | "Erken tüketim" alarmı (§8) |

### 3.8 Kaynak noktalarının yenilenmesi (özet)

Kaynak noktaları gerçek zamanla dolmaz. Yenilenme **emek sayacına** bağlıdır: oyuncu farklı türden eylemler yaptıkça boş noktalar dolar. Böylece tek bir ağaca art arda dokunmak yerine döngünün tamamı ödüllenir ve oyuncu uygulamayı kapatıp "dolmasını beklemek" için bir neden bulamaz.

| Kural | Değer (öneri; `docs/23` kesinleştirir) |
|---|---|
| Nokta başına şarj | 3 |
| Emek puanı kazandıran eylemler | Etkinlik tamamlama, nesne yerleştirme, zanaat, istek karşılama, yaratım tamamlama, **başka türden** kaynak toplama |
| Yenilenme | Her 4 emek puanında tüm boş noktalara +1 şarj |
| Aynı türden üst üste toplama | Emek puanı vermez |
| Oturum dışı | Hiçbir şey değişmez |
| Yoksulluk tabanı | Oyuncunun odun veya taşı 0 ise ve tüm noktalar boşsa, en yakın nokta 1 şarj alır (tıkanma imkânsız) |

### 3.9 İlham akışı

| Kural | Değer |
|---|---|
| Kazanım | Yalnızca etkinlik yaparak (ve öneri: yaratım tamamlayarak; `docs/05` §8) |
| Tavan | 100; Kütüphane ile 300'e kadar |
| Harcama | Araştırma, özel tarifler |
| Zamanla dolma | Yok |
| Tavandayken | Etkinlik Eğilim XP vermeye devam eder; İlham kavanozu "dolu" durumda hafifçe parlar ve dokununca Kütüphane'yi (yoksa Kütüphane'nin kilit silüetini) gösterir |
| Aynı etkinliğin tekrarı | Art arda aynı etkinlik azalan İlham verir; farklı etkinlik tam verir (§8) |

### 3.10 Kısa devreler (oyuncu tipine göre döngü)

| Tip | Tipik halka | Atlanan evre |
|---|---|---|
| Yaratıcı | YARAT -> CANLAN -> AÇ -> YARAT | YAŞA (temel parçalar bedelsiz) |
| Dekoratör | KUR -> CANLAN -> KUR; gerektiğinde YAŞA | AÇ'ı kovalamaz; kendiliğinden gelir |
| Kâşif | YAŞA (keşif) -> CANLAN -> AÇ (parsel) -> YAŞA | KUR asgari |
| İnşaatçı | YAŞA -> KUR -> CANLAN -> AÇ | Hiçbiri; tam halka |
| Koleksiyoncu | YAŞA -> CANLAN (sayfa) -> AÇ | KUR asgari |
| Gündelik | CANLAN (istek) -> YAŞA -> KUR | Oturum başına 1 tur |

Kural: hiçbir kısa devre AS ilerlemesini durdurmaz (tek-tip ölçütü, `docs/05` §3.4).

### 3.11 Oturum sonu doğal durak

Oyun oturumu uzatmaya çalışmaz. Aşağıdaki olaylardan sonra kısa bir "durak" sunumu oynar:

| Durak olayı | Sunum |
|---|---|
| AS artışı | Kutlama + açılanların resmi + sıradaki hedefin silüeti |
| Proje tamamlandı (yaratım, yükseltme, kilometre taşı) | Kutlama; karakter esere bakar; kamera serbest |
| Oynanan süre eşiği (Çocuk Modu; S) | Nazik mola önerisi: karakter esner, bank veya yatağa yürür |

Durakta **olmayanlar:** "devam etmelisin" çağrısı, "az kaldı" göstergesi, otomatik başlayan yeni görev, teklif penceresi, geri sayım.

### 3.12 AS tavanında döngü

Sürüm tavanına (1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40) ulaşan oyuncuda AÇ evresinin AS kaynaklı açılımları biter. Döngü şu biçime döner: `YAŞA -> KUR/YARAT -> CANLAN -> (meta döngü)`. AÇ'ın yerini koleksiyon, koşullu keşifler, araştırma ağacının kalan dalları, bina seviyeleri ve oyun sonu sistemleri alır (`docs/63`). CP birikmeye devam eder; davranışı `docs/63` §3.9'da tanımlıdır. AS 40'ta ("Ada Ustası") seviye biter; CP Ada Defteri kilometre taşlarına (kozmetik unvan/rozet) akar.

## 4. Veri

CP kaynak yapılandırması (içerik; şema `docs/47`, değerler `docs/24`):

```json
{
  "id": "econ.cp.sources_01",
  "ver": 1,
  "buildingPlace": 150,
  "buildingUpgrade": { "base": 110, "growth": 1.4 },
  "uniqueObject": { "small": 10, "medium": 15, "large": 20, "copyFactors": [1.0, 0.5, 0.25, 0.0] },
  "creationFinish": { "base": 40, "perAs": 10, "minParts": 6, "grantsPerAs": 3 },
  "creationPlaceAs": "uniqueObject.large",
  "discovery": 50,
  "collectionPage": 100,
  "visitorRequest": 40,
  "photoQuest": 40,
  "museumExhibit": 15
}
```

Oyuncu durumu (ilgili alanlar):

```json
{
  "island": {
    "level": 5,
    "cp": 935,
    "cpGranted": ["place:bld.home.house_01", "up:bld.home.house_01:2", "uniq:deco.garden.bench_01:1"],
    "creationCpGrantsAtLevel": 1
  },
  "cpLedger": { "C-BINA": 560, "C-NESNE": 155, "C-YARATIM": 80, "C-KESIF": 100, "C-ISTEK": 0, "C-FOTO": 40 },
  "labor": { "points": 2, "lastGatherKind": "res.raw.wood_01" },
  "inspiration": { "value": 35, "cap": 100, "lastActivityKind": "act.read_01", "repeatCount": 1 }
}
```

Yerel ölçüm olayları (`alan_nesne_eylem`; 1.0'da yalnızca yerel halka tampona yazılır, `docs/43`):

| Olay | Alanlar |
|---|---|
| `loop_phase_enter` | `phase`, `fromPhase`, `playSec` |
| `loop_stall_detect` | `kind` (`resource`, `threshold`), `missing`, `playSec` |
| `loop_unlock_gain` | `unlockKind`, `id`, `secSinceLastUnlock` |
| `progress_cp_gain` | `source`, `amount`, `as` |
| `progress_as_up` | `as`, `playSec` |
| `session_pause_offer` | `trigger` |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kaynak kıtlığı tıkanması | Oyuncu tüm malzemeyi harcadı, noktalar boş | Yoksulluk tabanı; emek sayacı her eylemle ilerler | `loop_stall_detect: resource` | Balon eksik malzemeyi gösterir; kamera kaynağa gider |
| Depo dolu, toplama boşa gider | Tavan | Dolu malzemenin ikonu kavanoz "dolu" durumunda; toplama denemesinde nokta şarj **harcamaz** | Toplama komutu reddi | Balon Depo yükseltmesini veya Pazar'ı gösterir |
| İlham tavanda birikir | Kütüphane yok veya araştırma seçilmedi | Kavanoz parlaması ve yönlendirme | İlham = tavan ve 10 dk harcama yok | Balon önceliği 4 |
| CP durması | Oyuncu yalnızca kopya yerleştiriyor | Kopyada CP parçacığı çıkmaz; nesnenin ikonunda "zaten var" piktogramı | `TIKALI_ESIK` | Balon henüz yerleştirilmemiş bir türü gösterir |
| Kazan-kaldır-yeniden koy sömürüsü | CP yerleşimde verilir | `cpGranted` kimlik kümesi | Özellik tabanlı test | — |
| Yaratım spam | CP için önemsiz yaratımlar | Asgari parça ve AS başına sınır | Bot senaryosu | Sınır ayarı |
| Aynı karede çok açılım | AS artışı 5 şey birden açar | Sunumda en fazla 3 resim; kalanı Defter'de "yeni" | — | — |
| Açılacak şey kalmadı | AS tavanı | §3.12 | AS = tavan | Meta döngü ve oyun sonu yönlendirmesi |
| Tek oturumda tüketme | Zamanlayıcı yok | Dört fren; simülatör | "Erken tüketim" alarmı | Eşik ve maliyet ayarı (mağaza güncellemesi) |
| Kutlama animasyonu sırasında uygulama kapanır | Arka plan | Komut animasyondan **önce** uygulanır ve günlüğe yazılır | Kayıt testi | Yeniden açılışta sonuç yerinde; animasyon tekrar oynamaz |
| Balon yaratıcı oyuncuyu rahatsız eder | Yönlendirme ısrarı | `SERBEST` durumu | Oynatma testi | Balon küçülür, kıpırdamaz |
| Emek sayacı sömürüsü | Yerleştir-kaldır döngüsüyle şarj doldurma | Aynı nesnenin 10 sn içinde yeniden yerleştirilmesi emek puanı vermez | Bot senaryosu | — |
| Etkinlik İlham'ı sonsuz tekrar | Aynı kitaba art arda dokunma | Azalan İlham; farklı etkinlik tam | Bot senaryosu | — |

## 6. Test ve kabul ölçütleri

- **Özellik tabanlı:** rastgele komut dizilerinde CP asla azalmaz; `sum(cpLedger) == island.cp`; kaynak negatif olmaz; aynı `cpGranted` kimliği iki kez verilmez.
- **Simülatör (5 profil + 10 tek-tip botu):** AS eğrisi plan §3.2 hedeflerini +-%15 tutar; açılım aralığı §3.7 üst sınırlarını aşmaz; "48 saat ilerleme yok" alarmı 0; "erken tüketim" alarmı 0.
- **Tıkanma botu:** tüm malzemesini harcayan ve noktaları boşaltan bot 60 sn içinde yeniden toplama yapabilir.
- **Kısa devre botları:** YAŞA evresini hiç kullanmayan (yalnızca bedelsiz parçalarla yaratan) bot editörde hiçbir "yetersiz kaynak" sonucu almaz.
- **Anındalık:** kodda ve içerikte süre alanı taraması; bina, yükseltme, zanaat, araştırma, keşif gezisi komutlarının sonucu aynı karede duruma yazılır.
- **Geri bildirim:** her evrenin her komut türü için ses, titreşim, animasyon tanımlı (doğrulayıcı).
- **Metinsiz:** `empty` dil paketinde 4 evrenin tamamı bot ve insan testiyle tamamlanır.
- **Durak:** AS artışı sonrası hiçbir otomatik pencere açılmaz; girdi engelleme <= 3 sn.
- **Oynatma testi:** 8 oyuncudan >= 6'sı ilk 15 dakikada yönlendirme olmadan en az 2 tam tur atar (gözlemci komut izinden doğrular).

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/07` | Meta döngü; iğnelenen hedefler; yarım proje |
| `docs/23` | Kaynak noktaları, malzemeler, Depo |
| `docs/24` | CP değerleri, formüller, simülatör |
| `docs/10`, `docs/11` | Bina ve yükseltme |
| `docs/14`, `docs/16` | Yaratım ve dekor yerleştirme |
| `docs/20` | Sakin tepkileri, istekler |
| `docs/22` | Zanaat |
| `docs/27` | Tek görev balonu, öneriler |
| `docs/43` | Yerel olay günlüğü |
| `docs/05` | Tek-tip ölçütü |
| `docs/61` | İlk 60 dakikada döngünün öğretimi |
| `docs/63` | AS tavanı sonrası |

## 8. Yeni sabitler (öneri)

Tüm değerler ekonomi simülatörüyle doğrulanacaktır; kesin değerlerin sahibi `docs/24` ve `docs/23`'tür.

| Ad | Değer | Açıklama |
|---|---|---|
| `cp.building_place` | 150 | Bina ilk kuruluş |
| `cp.building_upgrade` | `110 * 1.4^(L-2)` | L2 = 110, L3 = 154, L4 = 216, L5 = 302 |
| `cp.unique_object` | küçük 10, orta 15, büyük 20 | İlk kopya |
| `cp.copy_factors` | 1.0, 0.5, 0.25, 0 | Plan: "ilk 3 kopya azalan verim" |
| `cp.creation_finish` | `40 + 10 * AS` | AS ile ölçeklenir ki yaratıcı tip geç oyunda da ilerlesin |
| `cp.creation.min_parts` | 6 | CP için asgari parça |
| `cp.creation.grants_per_as` | 3 | AS başına CP veren yaratım |
| `cp.discovery` | 50 | Keşif başına |
| `cp.collection_page` | 100 | Sayfa başına |
| `cp.visitor_request` | 40 | İstek başına |
| `cp.photo_quest` | 40 | Görev başına |
| `cp.museum_exhibit` | 15 | Öğe başına |
| `loop.unlock_interval` | 0–60 dk: hedef 2–5, alarm 8 dk; 1–10 sa: 5–10, alarm 15; 10+ sa: 10–20, alarm 30 | Açılım temposu |
| `loop.early_burn_ratio` | 1.3 | Aktif profil ilk gün hedef AS'nin bu katını geçerse alarm |
| `loop.stall.resource_idle_sec` | 20 | `TIKALI_KAYNAK` tespiti |
| `loop.stall.threshold_min` | 10 | `TIKALI_ESIK` tespiti (oynanan dakika) |
| `node.charges` | 3 | Kaynak noktası şarjı |
| `labor.points_per_refill` | 4 | Yenilenme için emek puanı |
| `labor.replace_cooldown_sec` | 10 | Aynı nesnenin yeniden yerleşiminin emek puanı vermediği pencere |
| `inspiration.repeat_factors` | 1.0, 0.6, 0.3, 0.1 | Aynı etkinliğin art arda tekrarında İlham çarpanı |
| `as.unlock_presentation_max` | 3 | AS kutlamasında gösterilen açılım resmi |
| `LoopTracker` | core içinde saf modül | Evre ve tıkanma türetimi |
| `cpGranted` | kimlik kümesi | CP'nin kimlik başına bir kez verilmesi |

Not: `labor.replace_cooldown_sec` ve `loop.stall.*` değerleri **oynanan süre** üzerinden ölçülen kısa etkileşim pencereleridir; oyuncuya gösterilen bir sayaç veya bekleme değildir (K15 ile uyumlu).
