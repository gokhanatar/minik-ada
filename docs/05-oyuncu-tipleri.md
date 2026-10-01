# 05 — Oyuncu Tipleri

> Kapsam: 1.0 ana konu. "Sosyal oyuncu" tipinin çevrim içi karşılıkları 1.5+ (ziyaret, tepki) ve 1.6 (meydan okuma, keşif rafları) sürümlerindedir; 1.0 karşılıkları ayrıca yazılmıştır. Usta İşleri ve ikinci ada 2.0 sütununda geçer.

## 1. Amaç ve ilkeler

Brif 10 oyuncu tipi sayar: dekoratör, koleksiyoncu, inşaatçı, kâşif, tamamlayıcı, sosyal oyuncu, karakter özelleştirici, gündelik oyuncu, yaratıcı oyuncu, optimizasyoncu. Bu doküman her tip için dört soruyu yanıtlar:

1. Bu oyuncu ne yapar?
2. Hangi sistem ona hizmet eder?
3. Canlılık Puanı'nı (CP) nereden kazanır?
4. Neyi **asla** zorlamayız?

İlkeler:

- **Oyun kimseyi tek oyun tarzına zorlamaz.** Her tip için en az bir birincil CP kaynağı vardır; hiçbir Ada Seviyesi (AS) belirli bir kaynağı şart koşmaz.
- Tipler **etiket değil eğilimdir.** Oyuncuya tip sorulmaz, tip saklanmaz, tip gösterilmez. Bir oyuncu aynı oturumda üç tip gibi davranabilir.
- Tipler ile 10 **Eğilim** (meraklı, yaratıcı, sportif, müzikal, kâşif, koleksiyoncu, inşaatçı, gurme, bilimci, sanatçı) aynı şey değildir. Eğilim karakterin oyun içi izidir; tip, tasarımcının denge ve kapsam aracıdır.
- Yaş katmanı ekseni `docs/04`'tedir; bu doküman **motivasyon** eksenidir.

## 2. Kararlar

| Karar | Tiplere etkisi |
|---|---|
| K3 | Tek ilerleme ekseni (AS); Eğilimler kilit yaratmaz, sıfırlanmaz |
| plan §3.2 | CP kaynakları kasıtlı olarak çoğul: bina kurma ve yükseltme, benzersiz nesne yerleştirme, yaratım tamamlama, keşif, koleksiyon sayfası, ziyaretçi isteği, fotoğraf görevi |
| plan §3.2 | Kopya spam'i CP vermez; ilk 3 kopya azalan verim |
| plan §3.1 | Bölge bonusu yok (optimizasyon baskısı yaratmamak için) |
| plan §3.3 | Müze: koleksiyon sergisi -> kalıcı CP |
| K20 | Yaratıcılık ne paraya ne öğütmeye kilitlenir |
| K15 | Zamanlayıcı yok: gündelik oyuncu cezalanmaz, optimizasyoncu saat yönetmez |
| K10, K0 | 1.0'da sosyal = dışa paylaşım + plan kodu + örnek adalar |
| K5 | Çeşit satılır, yetenek satılmaz: hiçbir tipin ilerlemesi satın almaya bağlı değil |
| plan §3.10 | Günlük "3 öneri, istersen"; tek görev balonu; öğütme başarımı yok |

## 3. Kurallar ve akışlar

### 3.1 CP kaynakları (kısa kod)

| Kod | Kaynak | Not |
|---|---|---|
| C-BİNA | Bina kurma ve yükseltme | Her seviye yeni eylem açar |
| C-NESNE | Benzersiz nesne yerleştirme | Aynı nesnenin 2. ve 3. kopyası azalan, 4. ve sonrası 0 CP |
| C-YARATIM | Yaratım tamamlama | Kalite ölçülmez; ayrıntı `docs/06` §3.6 |
| C-KEŞİF | Keşif | Parsel keşif işaretleri, koşullu keşifler, Keşif Balonu (1.1) |
| C-KOLEKSİYON | Koleksiyon sayfası tamamlama | Ada Defteri |
| C-İSTEK | Ziyaretçi ve sakin isteği | Reddetmenin cezası yok |
| C-FOTO | Fotoğraf görevi | Dışa paylaşım gerekmez |
| C-MÜZE | Müze sergisi (1.1) | Kalıcı CP; kendi yaratımların da sergilenir |

CP değerleri ve formüller: `docs/24` (öneri değerler `docs/06` §8).

### 3.2 Ana tablo

| Tip | Ne yapar | Hizmet eden sistemler | CP'yi nereden kazanır | Neyi asla zorlamayız |
|---|---|---|---|---|
| Dekoratör | Hazır nesnelerle alan düzenler; renk ve tema uyumu arar; sık sık yeniden düzenler | Kur modu, katalog ve filtreler, renk kanalları, palet kaydetme, bölge etiketleme, temalar, çizgi-sürükle yol ve çit, yerleşim ön ayarları (S), foto modu | Birincil C-NESNE; ikincil C-FOTO, C-İSTEK | Verim için çirkin yerleşim (bölge bonusu yok); görev için nesneyi belirli bir yere koyma; yeniden düzenlemenin bedeli (kaldırmada %100 iade) |
| Koleksiyoncu | Tarif, kıyafet, tohum, balık, plak, keşif toplar; rafları doldurur | Ada Defteri, Müze (1.1), İskele, Bahçe tohumları, Müzik Stüdyosu plakları, Pazar dönen tüccarı, Anı Dükkânı | Birincil C-KOLEKSİYON; ikincil C-MÜZE, C-KEŞİF | Rastgele ödülle (kumar) toplama; kaçınca geri gelmeyen eşya; ücretsiz sayfayı tamamlamak için satın alma |
| İnşaatçı | Bina kurar, yükseltir, adayı büyütür, kilometre taşı projelerini bitirir | Bina ve yükseltme sistemi, parsel açma, Usta Kulübesi, Depo, uzmanlaşma (L4), arazi yükseklik düzenleme | Birincil C-BİNA; ikincil C-İSTEK, C-KEŞİF (parsel işaretleri) | Bekleme ve inşaat yuvası; AS için dekor veya yaratım şartı; bina yerini dayatma |
| Kâşif | Adanın kenarlarını, geceyi, havayı, gizli şeyleri arar; "ne olur" diye dener | Keşif işaretli parseller, koşullu keşifler (gece, hava, mevsim), Gözlemevi ve Gök Kadranı, Keşif Balonu (1.1), örnek adalar, gizli etkileşimler | Birincil C-KEŞİF; ikincil C-KOLEKSİYON (keşif sayfası), C-FOTO | Gerçek saatte veya belirli günde oynama; ipucusuz piksel avı; tehlike, savaş, kayıp |
| Tamamlayıcı | Her listeyi %100 yapmak ister; başarım ve sayfa kovalar | Ada Defteri sayfaları, başarımlar, sakin öyküleri (5 adım), araştırma ağacı, bina seviye tabloları, Defter'de ilerleme özeti | C-KOLEKSİYON ve C-BİNA ağırlıklı; tüm kaynaklardan dengeli | %100 için satın alma, çevrim içi veya kaçmış etkinlik; "10.000 kez topla" türü sayaç; seri koruma |
| Sosyal oyuncu | Gösterir, karşılaştırır, başkasının adasına bakar, birlikte konuşur | 1.0: foto modu, paylaşım kartı, plan kodu, örnek adalar, sakinler ve istekleri, yan yana gösterme. 1.5+: arkadaş, salt-okunur ziyaret, 8 çıkartma. 1.6: meydan okuma, keşif rafları | Birincil C-İSTEK, C-FOTO; ikincil C-MÜZE | Arkadaş ekleme, hesap açma, dışa paylaşım (paylaşım **ödülsüzdür**); beğeni toplama; sıralama |
| Karakter özelleştirici | Karakterini ve hayvanını giydirir; kıyafet kaydeder; poz verir | 19 yuvalı karakter sistemi, renk kanalları, Terzi (1.1), Ev gardırobu ve kıyafet yuvaları, Resim Tahtası baskısı, hayvan kozmetikleri, Foto Stüdyosu pozları (1.2), emote | Birincil C-KOLEKSİYON (kıyafet, saç sayfaları); ikincil C-FOTO (pozlu görevler), C-BİNA (1.1: Terzi; 1.2: Foto Stüdyosu) | Kıyafeti istatistik için giyme (kıyafette güç yok); kumarla kıyafet; ada kurmadan karakterle ilgilenememe |
| Gündelik oyuncu | Günde 1–2 kısa oturum; bir iki şey yapıp çıkar | Açılış <= 5 sn, otomatik kayıt, tek görev balonu, "3 öneri, istersen", oturum sonu doğal durak, "kaldığın yer" balonu, anında inşaat | Karışık: C-İSTEK, C-NESNE, C-BİNA (öneriler bu kaynaklara yönlendirir) | Günlük giriş; biriken iş; uzun oturum; dönünce ceza; bildirim |
| Yaratıcı oyuncu | Parçalardan katalogda olmayan şeyler kurar; saatlerce editörde kalır | Yaratım Editörü (üç kademe), bedelsiz temel parçalar, Serbest Atölye, şekil tutamaçları, Canlandır, Resim Tahtası, iç içe modüller, aç ve değiştir, planlar, İlham kartları, Usta İşleri (2.0) | Birincil C-YARATIM; ikincil C-NESNE (yerleştirilen yaratım), C-MÜZE (kendi eserleri) | Malzeme toplama (temel parçalar bedelsiz); puan, yıldız, değerlendirme; şablona uyma; süre baskısı |
| Optimizasyoncu | Verimi, kısa yolu, en iyi sırayı arar; sayıları izler | Ekonomi (Sikke, malzeme, Depo tavanı), Pazar kuru, araştırma sırası, uzmanlaşma seçimi, Defter'de CP dökümü, benzersizlik takibi | C-BİNA ve C-NESNE (çeşitlilik planlaması); tüm kaynaklar | Estetikten ödün gerektiren tek "en iyi" yerleşim; gizli formül; saat yönetimi; para ile kısa yol |

### 3.3 Tip ayrıntıları

Her tip için: ilk 60 dakikadaki kanca, uzun vade hedefi, en yakın Eğilimler, tipe özgü risk ve sağlık göstergesi.

#### 3.3.1 Dekoratör

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 5–10. dakika: 3 dekoru yerleştirip döndürme; "pıt" zıplaması ve malzeme sesi |
| Uzun vade hedefi | Tema bölgeleri; bölge rozetleri; 2. tema; mevsim setleri |
| Eğilimler | Sanatçı, yaratıcı |
| Tasarım kuralları | Aynı nesnenin renk varyantı "benzersiz" sayılmaz (CP için); ama dekoratör bundan cezalanmaz: CP yerleşimden değil çeşitten gelir ve bu açıkça gösterilir. Çakışma matrisi bitki-bitki serbest, dekor-dekor %40'a kadar serbest: yoğun dekor mümkündür |
| Risk | Detay Puanı bütçesine en önce bu tip çarpar |
| Çözüm | Gösterge her zaman görünür, %90'da sarı; bölge/bitki fırçası (1.0) yoğun dekoru tek nesne sayar |
| Sağlık göstergesi | Oturum başına yerleştirme ve taşıma komutu sayısı; geri al oranı (yüksek geri al = güvenle deniyor) |

#### 3.3.2 Koleksiyoncu

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | Ada Defteri'nin ilk açılışı (30–45. dakika): dolu ve silüet hücreler |
| Uzun vade hedefi | Tüm ücretsiz sayfalar; koşullu nadir keşifler; mevsim arşivi |
| Eğilimler | Koleksiyoncu, meraklı |
| Tasarım kuralları | Her silüet hücresine dokununca **nasıl elde edileceğinin resmi** görünür. Nadirlik = koşul kombinasyonu, düşük olasılık değil. Ücretli paket eşyaları ayrı "paket sayfaları"nda durur; ücretsiz sayfaların tamamı ücretsiz tamamlanır (§8) |
| Risk | Sayfa tamamlandıktan sonra boşluk |
| Çözüm | Müze sergisi (1.1; düzenleme bir dekor işidir), mevsim sayfaları, yaratımlar sayfası (kendi portfolyosu sonsuzdur) |
| Sağlık göstergesi | Sayfa tamamlama oranı; silüet hücresine dokunma sayısı (ipucu kullanımı) |

#### 3.3.3 İnşaatçı

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 0–5. dakika: Ev'in kutudan çıkması; 10–20. dakika: ilk yükseltmede silüet değişimi |
| Uzun vade hedefi | 1.0: 16 binanın tamamı L5 ve uzmanlaşmalar; 22 parsel (1.0 tavanı). Sonra: 26 / 30 / 33 / 36 parsel (1.1 / 1.2 / 1.3 / 1.4), L6–7, kalan 8 bina, 96x96 (2.0) |
| Eğilimler | İnşaatçı, bilimci |
| Tasarım kuralları | Her seviye silüeti değiştirir ve en az bir yeni eylem açar. Her 5. parselde kilometre taşı projesi. Yükseltme öncesi hayalet önizleme |
| Risk | Zamanlayıcı olmadığı için tek oturumda tüketme |
| Çözüm | AS ve araştırma şartı, malzeme emeği, Depo tavanı; simülatörde "tek oturumda bitirme" alarmı |
| Sağlık göstergesi | AS başına oynanan süre; yükseltmeler arası süre |

#### 3.3.4 Kâşif

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 20–30. dakika: sis perdesinin kalkması ve parseldeki keşif işareti |
| Uzun vade hedefi | Tüm koşullu keşifler; Keşif Balonu rotaları (1.1); ikinci ada ve biyomlar (2.0) |
| Eğilimler | Kâşif, meraklı |
| Tasarım kuralları | Koşullu keşifler Gök Kadranı ile erişilebilir; gerçek saat şartı yok. Defter'de her keşfin silüeti ve koşul resmi (ör. ay + çalı) bulunur. Sınır parsellerinde keşif işareti dışarıdan görünür |
| Risk | Keşif havuzu sonludur |
| Çözüm | Mevsim keşifleri, örnek adalardaki gizli ayrıntılar, yeni içerik paketleri; keşif "nesne" değil "an" da olabilir (ateş böcekleri) |
| Sağlık göstergesi | Keşif başına oynanan süre; Gök Kadranı kullanım sayısı |

#### 3.3.5 Tamamlayıcı

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 30–45. dakika: görev balonundaki ilerleme halkasının dolması; Defter'de ilk sayfa |
| Uzun vade hedefi | Defter %100 (ücretsiz içerik); tüm başarımlar; tüm sakin öyküleri |
| Eğilimler | Koleksiyoncu, bilimci |
| Tasarım kuralları | En yüksek sayaç eşiği simülatörde <= 30 gün gündelik oynanışa denk. %100 hesabına ücretli paket, çevrim içi özellik ve geçmiş etkinlik girmez; bunlar ayrı, isteğe bağlı sayfalardır. Defter'de tek bakışta "kalanlar" görünümü |
| Risk | Tamamlanamayan tek madde tüm deneyimi zehirler |
| Çözüm | İçerik doğrulayıcı: ücretsiz sayfadaki her öğenin `unlock` yolu ücretsiz ve 1.0'da erişilebilir olmalı |
| Sağlık göstergesi | Defter tamamlama yüzdesinin AS'ye göre dağılımı |

#### 3.3.6 Sosyal oyuncu

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 20–30. dakika: ilk fotoğraf ve paylaşım kartı; 30–45. dakika: ilk ziyaretçi; 45–60. dakika: örnek ada gezisi |
| Uzun vade hedefi | 1.0: fotoğraf arşivi, plan kodu alışverişi (ebeveynle), sakin dostlukları. 1.5+: arkadaş adaları, çıkartmalar. 1.6: meydan okuma vitrinleri |
| Eğilimler | Müzikal, gurme, sanatçı (paylaşılan etkinlikler) |
| Tasarım kuralları | 1.0'da "sosyal his" sakinlerden ve örnek adalardan gelir. Dışa paylaşım ebeveyn kapısı arkasındadır ve hiçbir ödül vermez (çocuğu paylaşmaya teşvik etmemek için). Foto görevi çekimle tamamlanır, paylaşımla değil |
| Risk | 1.0'da arkadaş olmaması hayal kırıklığı yaratır |
| Çözüm | Dünya sekmesinde dürüst durum; yan yana gösterme akışları (genel bakış, Ada Günlüğü dizisi); plan kodu QR |
| Sağlık göstergesi | Foto modu açılma sayısı; kart oluşturma sayısı (paylaşım sayısı ölçülmez) |

#### 3.3.7 Karakter özelleştirici

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 0–5. dakika: saç, renk, üst seçimi ve aynaya bakma |
| Uzun vade hedefi | Kıyafet ve saç sayfaları; kayıtlı kıyafet yuvaları; kendi baskıları; hayvan kozmetikleri; emote ve poz setleri |
| Eğilimler | Sanatçı, sportif, müzikal (etkinlik animasyonları açar) |
| Tasarım kuralları | Tam palet ilk günden açık. Her parçada 1–3 renk kanalı. Kıyafet hiçbir oynanış gücü vermez. Gardırop "Ben" düğmesinden her zaman erişilir (Ev'e gitmek gerekmez; Ev kıyafet **yuvalarını** artırır) |
| Risk | Bu tip ada kurmayı angarya görebilir |
| Çözüm | İlk 5 dakikada karakter; kıyafet sayfaları ve pozlu foto görevleri CP verir; Terzi 1.1'de gelir (AS 9, `docs/10`); 1.0'da kıyafet Ev gardırobundan giyilir, kumaş Atölye'de üretilir |
| Sağlık göstergesi | Gardırop oturum süresi; kayıtlı kıyafet sayısı |

#### 3.3.8 Gündelik oyuncu

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | İlk 5 dakikada anlamlı sonuç (Ev); her 5–10 dakikada bir açılım |
| Uzun vade hedefi | Yavaş ama kesintisiz büyüme; mevsim değişimleri; "adamda ne değişti"; AS 40 yaklaşık 4–5 yılda (ömürlük ilerleme, `docs/24` §3.4) |
| Eğilimler | Hepsi; hangisi denk gelirse |
| Tasarım kuralları | 2 dakikalık oturum da anlamlıdır: bir istek karşılanır veya bir nesne yerleşir. 30 gün girmeyen hiçbir şey kaybetmez. Öneriler birikmez. Açılışta en fazla 1 balon, 0 zorunlu pencere (`docs/07`) |
| Risk | Uzun aradan sonra "ne yapıyordum" |
| Çözüm | "Kaldığın yer" balonu (yarım projenin resmi); tek görev balonu |
| Sağlık göstergesi | Oturum başına en az 1 anlamlı sonuç oranı; açılıştan ilk eyleme süre |

#### 3.3.9 Yaratıcı oyuncu

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 20–30. dakika: ilk yaratım, amblem ve plaka |
| Uzun vade hedefi | Portfolyo (Defter yaratımlar sayfası), plan rafı, modül kütüphanesi, Usta İşleri (2.0) |
| Eğilimler | Yaratıcı, sanatçı, inşaatçı |
| Tasarım kuralları | Temel parçalar malzeme harcamaz. Serbest Atölye'de açılmış her parça bedelsiz denenir. Sağlık göstergesi yalnızca bilgi verir, asla "kötü" demez. İlerleme araç ve çeşit ekler, izin vermez veya yasaklamaz |
| Risk | Araçlar araştırmaya bağlı olduğundan erken dönemde "aynala yok, simetri yok" hissi |
| Çözüm | İlk araçlar (kopyala, aynala) Atölye L2'de; araştırma İlham ister ve İlham yaratım **yaparak** da kazanılır (§8) |
| Sağlık göstergesi | Editörde geçen süre oranı; yaratım başına parça çeşidi; ikinci yaratım oranı |

#### 3.3.10 Optimizasyoncu

| Başlık | İçerik |
|---|---|
| İlk 60 dk kancası | 10–20. dakika: yükseltme önizlemesinde maliyet ve kazanım; AS çubuğunun hızla dolması |
| Uzun vade hedefi | En kısa sürede sürüm AS tavanı (AS 40 = "Ada Ustası"; aktif tempoda ~2 yıl, yenilikle sınırlı, öğütmeyle hızlanmaz); tam araştırma ağacı; Depo ve Pazar dengesi |
| Eğilimler | Bilimci, inşaatçı |
| Tasarım kuralları | Formüller açık ve Defter'de görünür (CP dökümü: hangi kaynaktan ne kadar). Optimizasyon **çeşitlilik** yönünde ödüllenir: en verimli strateji farklı şeyler yapmaktır, aynı şeyi tekrarlamak değil. Bölge bonusu yok. İnci -> Sikke yok |
| Risk | Verim arayışı adayı çirkinleştirir (kopya spam) veya tek kaynağı sömürür |
| Çözüm | Kopyada azalan verim; kaynak noktaları oynadıkça (başka etkinlikle) yenilenir; Pazar düşük kur |
| Sağlık göstergesi | CP kaynak dağılımının çeşitliliği; en baskın kaynağın payı |

### 3.4 Tip x CP kaynağı matrisi

B = birincil, İ = ikincil, boş = tesadüfi.

| Tip | C-BİNA | C-NESNE | C-YARATIM | C-KEŞİF | C-KOLEKSİYON | C-İSTEK | C-FOTO | C-MÜZE |
|---|---|---|---|---|---|---|---|---|
| Dekoratör | | B | | | | İ | İ | |
| Koleksiyoncu | | | | İ | B | | | İ |
| İnşaatçı | B | | | İ | | İ | | |
| Kâşif | | | | B | İ | | İ | |
| Tamamlayıcı | B | | | | B | İ | | İ |
| Sosyal oyuncu | | | | | | B | B | İ |
| Karakter özelleştirici | İ | | | | B | | İ | |
| Gündelik oyuncu | İ | İ | | | | B | | |
| Yaratıcı oyuncu | | İ | B | | | | | İ |
| Optimizasyoncu | B | B | | | | İ | | |

Denge kuralları:

1. Her sütunda en az bir B vardır: hiçbir CP kaynağı sahipsiz değildir.
2. Her satırda en az bir B vardır: hiçbir tip kaynaksız değildir.
3. **Tek-tip ölçütü:** CP'sinin en az %50'sini yalnızca kendi B kaynaklarından alan bir oyuncu, hedef AS eğrisine en fazla 1.5 kat sürede ulaşır (§8; ekonomi simülatörüyle doğrulanır).
4. **Zorunluluk yasağı:** hiçbir AS eşiği, parsel, bina veya araştırma şartı belirli bir CP kaynağından puan istemez. Şartlar yalnızca AS, Sikke, malzeme, araştırma ve kilometre taşı projesidir.
5. **Baskınlık sınırı:** dengeli oynayan bir oyuncuda hiçbir kaynak toplam CP'nin %45'ini geçmez (§8).

### 3.5 Tipler ve ilk 60 dakika

İlk oturum her tipe en az bir kez "bu oyun benim için" dedirtmelidir.

| Dakika | Kanca verilen tipler |
|---|---|
| 0–5 | Karakter özelleştirici, inşaatçı, gündelik |
| 5–10 | Dekoratör, optimizasyoncu (AS çubuğu) |
| 10–20 | İnşaatçı, optimizasyoncu |
| 20–30 | Yaratıcı, kâşif, sosyal (foto) |
| 30–45 | Sosyal (ziyaretçi), koleksiyoncu, tamamlayıcı (Defter) |
| 45–60 | Kâşif (örnek ada), optimizasyoncu (araştırma seçimi), tamamlayıcı (araştırma ağacı) |

Ayrıntı: `docs/61`.

### 3.6 Tipler ve Eğilimler

Eğilim XP'si etkinlik türünden gelir; tipten bağımsızdır. Aşağıdaki tablo yalnızca içerik planlaması içindir: her tipin doğal olarak yükselteceği Eğilimler için yeterli kozmetik ve diyalog ödülü olmalıdır.

| Eğilim | Besleyen etkinlik | En çok yükselten tipler |
|---|---|---|
| Meraklı | Okuma, inceleme, keşif işaretleri | Kâşif, koleksiyoncu |
| Yaratıcı | Editörde yaratım, Resim Tahtası | Yaratıcı, dekoratör |
| Sportif | Spor Sahası, Plaj ve Havuz (1.2) | Gündelik, karakter özelleştirici (emote) |
| Müzikal | Müzik Stüdyosu, ritim mini oyunu | Sosyal, koleksiyoncu (plak) |
| Kâşif | Gece keşifleri; Keşif Balonu (1.1) | Kâşif |
| Koleksiyoncu | Sayfa tamamlama, Müze (1.1) | Koleksiyoncu, tamamlayıcı |
| İnşaatçı | Bina kurma, yükseltme, arazi | İnşaatçı, optimizasyoncu |
| Gurme | Kafe tarifleri, yemek etkinlikleri | Sosyal, gündelik |
| Bilimci | Laboratuvar, Gözlemevi, araştırma | Optimizasyoncu, tamamlayıcı |
| Sanatçı | Sanat Stüdyosu (1.1), foto modu, Terzi (1.1) | Karakter özelleştirici, dekoratör, sosyal |

### 3.7 Tipe göre "zorlamama" denetim listesi

Her yeni görev, etkinlik ve açılım şartı için (`docs/03` sınama formunun "oyuncu tipi" alanı):

| Soru | "Evet" ise |
|---|---|
| Bu şart oyuncuyu editöre girmeye mecbur ediyor mu? | Ret; öneri görevine çevrilir |
| Bu şart belirli sayıda dekor yerleştirmeyi mecbur ediyor mu? | Ret; alternatif yol eklenir |
| Bu şart dışa paylaşım, hesap veya arkadaş istiyor mu? | Ret |
| Bu şart gerçek gün veya saat istiyor mu? | Ret |
| Bu şart satın alma gerektiriyor mu? | Ret |
| Bu şart aynı eylemi 30 günlük gündelik oynanıştan fazla tekrar ettiriyor mu? | Ret; eşik düşürülür |
| Bu görev reddedilince veya atlanınca oyuncu bir şey kaybediyor mu? | Ret |

Öğretici istisnası: ilk 60 dakikadaki yönlendirilmiş adımlar (ilk yaratım, ilk fotoğraf dahil) birer **öneridir** ve her biri atlanır; atlayan oyuncunun AS ilerlemesi durmaz (`docs/61` §3.7).

## 4. Veri

Oyuncu tipi **saklanmaz**. Denge ve test için iki veri yapısı kullanılır.

İçerik etiketleri (her görev, öneri ve başarım tanımında; şema `docs/47`):

```json
{
  "id": "quest.suggest.place_bench_01",
  "servesTypes": ["dekorator", "gundelik"],
  "cpSource": "C-NESNE",
  "forcesTypes": [],
  "skippable": true
}
```

Simülatör bot profili (`tools/econ-sim`; `docs/24`):

```json
{
  "id": "bot.type.yaratici_01",
  "sessionPattern": { "perDay": 2, "minutes": 20 },
  "cpMix": {
    "C-YARATIM": 0.5,
    "C-NESNE": 0.2,
    "C-MUZE": 0.1,
    "C-BINA": 0.1,
    "C-ISTEK": 0.1
  },
  "neverDoes": ["C-FOTO"],
  "targetCurveMultiplierMax": 1.5
}
```

CP dökümü (Defter'de gösterilen; oyuncu durumunda tutulur):

```json
{
  "cpLedger": {
    "C-BINA": 1240,
    "C-NESNE": 860,
    "C-YARATIM": 480,
    "C-KESIF": 210,
    "C-KOLEKSIYON": 300,
    "C-ISTEK": 360,
    "C-FOTO": 90,
    "C-MUZE": 0
  }
}
```

Döküm yalnızca oyuncuya bilgi verir; herhangi bir şartta kullanılmaz (§3.4 kural 4).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Bir tip ilerleyemez | Birincil kaynağının CP değeri düşük veya havuzu sığ | Tek-tip ölçütü | Simülatörde tek-tip botu hedefin 1.5 katını aşar | CP değeri veya havuz büyütülür (`docs/24`) |
| Tek kaynak baskınlaşır | Bir kaynak fazla verimli | Baskınlık sınırı | Simülatörde dengeli botta pay > %45 | Değer düşürülür veya azalan verim eklenir |
| Kopya spam | Optimizasyoncu aynı nesneyi dizer | 2. ve 3. kopya azalan, 4.+ sıfır CP | Bot senaryosu | — |
| Yaratım spam | Tek parçalı "yaratım"lar CP için üretilir | Asgari parça sayısı ve AS başına CP veren yaratım sınırı (`docs/06` §8) | Bot senaryosu | Sınır ayarı; oyuncuya ceza veya uyarı gösterilmez |
| Foto görevi paylaşıma bağlanır | Görev tanımı hatası | Koşul dilinde `share` türü koşul yok | Görev doğrulayıcı | Koşul `photo_take` yapılır |
| Zorunlu yaratım görevi sızar | Hikâye görevi "bir şey yap" der | `forcesTypes` boş olmalı; öğretici dışı görevlerde `type: creation_finish` yalnızca öneri görevlerinde | Doğrulayıcı | Görev türü "öneri"ye çevrilir |
| Ücretsiz sayfada ücretli öğe | Paket eşyası yanlış sayfaya eklenir | Doğrulayıcı: ücretsiz sayfadaki her öğenin `unlock` yolu ücretsiz | İçerik derlemesi | Öğe paket sayfasına taşınır |
| Sosyal oyuncu 1.0'da boşlukta | Çevrim içi beklentisi | Dünya sekmesinde açık durum; örnek adalar | Oynatma testi çıkış sorusu | Örnek ada sayısı artırılır; 1.5 kararına veri |
| Karakter özelleştirici için içerik sığ | 120 karakter parçası hedefi | Renk kanalları ve desenlerle kombinasyon; Resim Tahtası baskısı | Gardırop süresinin 3. oturumdan sonra düşmesi | Kıyafet paketleri öne alınır (1.1) |
| Gündelik oyuncu uzun aradan sonra kaybolur | Bağlam kaybı | "Kaldığın yer" balonu | Açılıştan ilk eyleme süre > 30 sn | Balon içeriği sadeleştirilir |
| Tamamlayıcı için erişilemez madde | Etkinlik kaçtı | Anı Dükkânı; etkinlik sayfaları %100'e dahil değil | Doğrulayıcı | — |

## 6. Test ve kabul ölçütleri

- **Simülatör:** 5 temel profile ek olarak 10 tek-tip botu koşar. Her biri §3.4 kural 3'ü sağlar. Dengeli bot kural 5'i sağlar.
- **Zorunluluk taraması:** içerik doğrulayıcı tüm açılım şartlarını tarar; CP kaynağına, paylaşıma, satın almaya veya gerçek zamana bağlı şart sayısı 0.
- **Yaratımsız ilerleme:** hiç yaratım yapmayan bot AS tavanına ulaşır.
- **Dekorsuz ilerleme:** öğretici dışında hiç dekor yerleştirmeyen bot 1.0 içeriğiyle en az AS 24'e, 1.1 içeriğiyle 1.0 tavanına (AS 25) ulaşır (dekor 1.0 CP arzının ~%19'u; kapsama oranı 1,2, `docs/24` §3.1).
- **Fotosuz ilerleme:** foto modunu hiç açmayan bot AS tavanına ulaşır.
- **Tamamlanabilirlik:** ücretsiz Defter sayfalarındaki her öğenin 1.0'da, ücretsiz, çevrimdışı bir elde etme yolu vardır (doğrulayıcı + bot).
- **İlk oturum kapsaması:** `docs/61` akışındaki her 6 zaman diliminde §3.5'teki tiplere ait en az bir eylem bulunur (akış tablosuyla çapraz denetim).
- **Oynatma testi:** T-D (15+) ve T-B (7–10) katılımcılarına oturum sonunda "en çok neyi yapmak istedin" sorulur; yanıtlar 10 tipe eşlenir; en az 6 farklı tip gözlenmeli (tek tarz dayatılmadığının göstergesi).
- **Defter CP dökümü:** toplamı `Island.cp` ile her zaman eşittir (özellik tabanlı test).

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/04` | Yaş ve yetenek ekseni |
| `docs/06` | CP kaynaklarının çekirdek döngüdeki yeri ve öneri değerleri |
| `docs/24` | CP değerleri, simülatör profilleri |
| `docs/26` | Ada Defteri sayfaları, paket sayfaları ayrımı |
| `docs/27` | Görev koşul dili, öneriler |
| `docs/12`, `docs/13` | Karakter yuvaları, Eğilimler |
| `docs/14` | Editör kademeleri |
| `docs/29`, `docs/30` | Sosyal ve paylaşım (1.0 ve 1.5+) |
| `docs/61`, `docs/62`, `docs/63` | Yolculuk boyunca tip kancaları |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| CP kaynak kodları | C-BİNA, C-NESNE, C-YARATIM, C-KEŞİF, C-KOLEKSİYON, C-İSTEK, C-FOTO, C-MÜZE | Plan §3.2 ve §3.3'teki kaynakların kısa adları; veri alanlarında ASCII (`C-BINA` vb.) |
| `balance.single_type.primary_share_min` | 0.5 | Tek-tip botunun birincil kaynaklardan aldığı asgari CP payı |
| `balance.single_type.curve_multiplier_max` | 1.5 | Tek-tip botunun hedef eğriye göre azami süre katsayısı; simülatörle doğrulanır |
| `balance.source_dominance_max` | 0.45 | Dengeli oyuncuda tek kaynağın azami CP payı; simülatörle doğrulanır |
| Tek-tip bot sayısı | 10 | `tools/econ-sim` profillerine ek |
| `cpLedger` | Oyuncu durumunda kaynak başına CP dökümü | Defter'de gösterilir; `docs/47`'ye eklenecek |
| Paket sayfaları kuralı | Ücretli paket eşyaları ayrı Defter sayfalarında; %100 hesabına girmez | `docs/26` ile doğrulanacak |
| İlham'ın yaratımdan kazanılması | Yaratım tamamlama bir "etkinlik" sayılır ve İlham verir | Plan İlham kaynaklarını "etkinlikler (oku, çal, spor yap, keşfet...)" olarak sayar; yaratım açıkça geçmez. `docs/23` ile doğrulanacak |
| Oynatma testinde gözlenen tip sayısı | >= 6 farklı tip | Tek tarz dayatılmadığının göstergesi |
| İçerik alanları | `servesTypes`, `forcesTypes`, `cpSource` | Görev, öneri, başarım tanımlarına eklenecek |
