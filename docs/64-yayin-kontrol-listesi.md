# 64 — Yayın Kontrol Listesi ve İzlenebilirlik

> Kapsam: 1.0 (App Store + Google Play yayını; tüm liste) | 1.1–1.2 (her güncellemede yinelenen bölümler) | çevrim içi (1.5+) (ek liste, §3.11) | 2.0 (uygulanmaz).

## 1. Amaç ve ilkeler

- Bu dosya iki şeyi bir araya getirir:
  1. **Mağaza yayın kontrol listesi:** 1.0'ın App Store ve Google Play'e çıkması için yapılacak her iş, sahibi ve kanıtıyla.
  2. **İzlenebilirlik:** brifin 1–111 bölümlerinin ve 111. bölümdeki A–O çıktılarının hangi dokümanda karşılandığı.
- Oyunun mağaza konumu üç cümledir ve her formdaki cevap bundan türer: **cihazdan dışarı veri çıkmaz; reklam yok; satın alma, dış bağlantı ve dışa paylaşım ebeveyn kapısı arkasındadır.**
- Formlardaki her beyan **ölçülerek** doğrulanır (ağ izlemesi, izin listesi, ikili dosya taraması); "öyle olmalı" diye doldurulmaz.
- Mağaza politikaları değişir. Bu dosyadaki politika maddeleri yazım tarihindeki bilgiye dayanır; **her madde gönderimden önce güncel politika metninden yeniden okunur** (§3.2 madde O-10). Çelişki olursa güncel politika geçerlidir ve bu dosya düzeltilir.
- Sahiplik: hesap, sözleşme, vergi, banka, hukuki metin, fiyat ve gönderim kararları **ürün sahibindedir (ÜS)**; derleme, otomasyon, doğrulama **Claude Code (CC)** tarafından yapılır.

## 2. Kararlar

| Karar | Mağaza yayınına etkisi |
|---|---|
| K0, K12 | Gizlilik formlarında "veri toplanmıyor". Üçüncü taraf SDK yok (analitik, çökme, reklam, sosyal). Çökme verisi yalnız mağaza panolarından. |
| K5, K11 | 1.0 ürünleri yalnız **tüketilmeyen**. Abonelik ve tüketilen ürün yok. Sunucu doğrulaması yok; yetki mağazadan okunur. |
| K12 | iOS: StoreKit 2. Android: Google Play Billing. İki mağazada aynı ürün kimlikleri. |
| K14 | Hedef 4+. Oyun Kids Category ve Families kurallarına **uyumlu tasarlanır**; resmen o kategoride listelenip listelenmeyeceği yayın öncesi karardır (plan §15 soru 6). Yaş sorulmaz. |
| K15 | Bildirim izni istenmez; bildirim yeteneği uygulamaya eklenmez. |
| K17 | Mağaza metinleri, ekran görüntüleri ve uygulama yalnız Türkçe. |
| K18, K19 | Uygulama ikonu ve mağaza görselleri de oyunun kendi geometri dilinden üretilir; emoji/stok görsel yok. |
| K2 | Telefon ekran görüntüleri dikey; tablet dikey + yatay. |

## 3. Kurallar ve akışlar

### 3.1 Takvim

| Ne zaman | İş |
|---|---|
| Faz 0 | Oyun adı ve marka araştırması; alan adı (gizlilik politikası sayfası için) |
| Faz 1 öncesi | Min sınıf test cihazları (1 Android, 1 iPhone) |
| Faz 9 başı | Geliştirici hesapları, sözleşmeler, vergi ve banka bilgileri (onay süreleri uzun olabilir) |
| Faz 10 | Uygulama kayıtları, ürün kurulumu, test hesapları, sandbox senaryoları (G10) |
| Faz 11 | Mağaza görselleri otomasyonu, metinler, gizlilik formları taslağı |
| Faz 12 | TestFlight ve Play kapalı testi (50–200 oyuncu); hızlı yama provası; inceleme notları |
| Faz 13 | Yumuşak lansman gönderimi; metrik izleme; genel yayın |

### 3.2 Ortak hazırlık (iki mağaza)

| # | İş | Kanıt | Sahip |
|---|---|---|---|
| O-01 | Oyun adı kesinleşti; iki mağazada ad uygunluğu ve marka çakışması araştırıldı (çalışma adı: Minik Ada; kod adı `minik` değişmez) | Arama kaydı | ÜS |
| O-02 | Alan adı ve statik sayfa: gizlilik politikası, kullanım şartları, destek | Yayında URL'ler | ÜS |
| O-03 | Gizlilik politikası (Türkçe): hangi veri cihazda tutulur, cihazdan çıkmadığı, satın almanın mağaza tarafından işlendiği, çocuklara ilişkin bölüm, iletişim | Metin + URL | ÜS |
| O-04 | Veri envanteri (neredeyse boş): kayıt dosyası, ayarlar, yerel tanılama günlüğü, yerel harcama kaydı — hepsi cihazda | `docs/42` eki | CC |
| O-05 | KVKK aydınlatma metni gerekliliği değerlendirildi (veri sorumlusu sıfatı doğuran işleme var mı); destek e-postasıyla gelen iletiler için saklama kuralı | Yazılı değerlendirme | ÜS |
| O-06 | Destek e-postası, SSS sayfası, uygulama içi destek kodu ekranı (ebeveyn alanında) | Çalışan adres; ekran | Ortak |
| O-07 | Ağ izlemesi: vekil sunucu arkasında 60 dakika oynanış; mağaza uç noktaları dışında 0 istek (DoD D24) | İzleme kaydı | CC |
| O-08 | İkili dosya taraması: uygulamada analitik, reklam, sosyal, çökme SDK'sı yok; reklam kimliği erişimi yok | Bağımlılık listesi + tarama çıktısı | CC |
| O-09 | İzin listesi asgari (§3.8) | Bildirim dosyaları | CC |
| O-10 | Güncel politika okuması: App Store Review Guidelines (çocuklar, gizlilik, uygulama içi satın alma bölümleri), Google Play Families politikaları, veri güvenliği yönergeleri; bu dosyayla fark varsa not | Tarihli okuma notu | ÜS |
| O-11 | Uygulama ikonu ve mağaza görselleri oyunun geometri dilinden üretildi; ikon tüm boyutlarda okunaklı | Görseller | CC |
| O-12 | Ekran görüntüsü otomasyonu: Playwright senaryoları, dil paketinden (Türkçe) | Komut + çıktı klasörü | CC |
| O-13 | Sürüm numaralandırma: pazarlama sürümü (1.0.0) ve derleme numarası kuralı; iki mağazada aynı | `docs/48` | CC |
| O-14 | Yayın ülkeleri kararı (yalnız Türkçe arayüzle): yumuşak lansman ülkesi ve genel yayın ülke listesi | Karar kaydı | ÜS |
| O-15 | Bölgesel fiyat kademeleri seçildi; aldatıcı indirim/çıpa yok | Fiyat tablosu | ÜS |
| O-16 | Hızlı yama provası: küçük bir düzeltmeyle uçtan uca gönderim; hızlandırılmış inceleme talebinin nasıl yapılacağı yazılı | Prova kaydı | Ortak |
| O-17 | DoD (`docs/52` §6.1) D01–D25 tamam | G12 raporu | Ortak |
| O-18 | Yumuşak lansman metrik eşikleri (G13) ve izleme rutini yazılı: haftada 2 kez mağaza panoları (indirme, elde tutma, çökme, puan, yorum) | Rutin | ÜS |
| O-19 | 1.1 içerik takvimi hazır (`docs/54`) | Takvim | ÜS |
| O-20 | Yayın adayı derlemesinin kapsam kilidi dosyası doldurulmuş (`docs/52` §4) | Dosya | CC |

### 3.3 App Store (iOS)

**Hesap ve sözleşmeler**

| # | İş | Not | Sahip |
|---|---|---|---|
| A-01 | Apple Developer Program üyeliği (99 ABD doları/yıl) | Bireysel ya da kuruluş; satıcı adı mağazada görünür | ÜS |
| A-02 | Ücretli uygulamalar sözleşmesi, vergi formları, banka bilgisi | Uygulama içi satın alma bu olmadan satışa açılmaz | ÜS |
| A-03 | Küçük işletme programına başvuru değerlendirmesi (komisyon) | `docs/57` madde 80 | ÜS |
| A-04 | AB'de dağıtım yapılacaksa tacir beyanı (Dijital Hizmetler Yasası) | O-14 kararına bağlı | ÜS |

**Uygulama kaydı ve derleme**

| # | İş | Not | Sahip |
|---|---|---|---|
| A-10 | Paket kimliği (bundle ID), uygulama kaydı, birincil dil Türkçe | - | Ortak |
| A-11 | Asgari iOS 16; cihaz: iPhone + iPad; telefonda yalnız dikey, iPad'de dikey + yatay | K2; plan §7.6 | CC |
| A-12 | Gönderim anında Apple'ın zorunlu tuttuğu Xcode/SDK sürümüyle derleme | Doğrulanır | CC |
| A-13 | Gizlilik bildirimi dosyası (privacy manifest): izleme yok, toplanan veri türü yok; kullanılan "gerekçe isteyen API" kategorileri (dosya zaman damgası, disk alanı, kullanıcı varsayılanları vb.) gerekçeleriyle beyan edilir; Capacitor ve eklentilerin kendi bildirimleri denetlenir | Eksik beyan gönderimi engeller | CC |
| A-14 | Şifreleme beyanı: yalnız işletim sisteminin standart şifrelemesi ve kimlik doğrulama amaçlı özet/imza kullanımı -> muafiyet beyanı | `.minik` imzası ve kayıt checksum'ı bu kapsamda değerlendirilir | ÜS |
| A-15 | İzin açıklama metinleri yalnız kullanılan izinler için (§3.8) | Kullanılmayan izin anahtarı bulunmamalı | CC |
| A-16 | Kayıt dosyalarının konumu: cihaz yedeğine **dahil** dizin; önbellekler (küçük resim, pişirme) yedek dışı dizinde | DoD D09 | CC |
| A-17 | Uygulama boyutu bütçe içinde | `docs/37` | CC |

**Mağaza sayfası**

| # | İş | Not | Sahip |
|---|---|---|---|
| A-20 | Ad (<= 30 karakter), alt başlık (<= 30), tanıtım metni, açıklama, anahtar sözcükler — Türkçe | Metinler dil paketi kaynaklı | ÜS |
| A-21 | Ekran görüntüleri: Apple'ın o tarihte zorunlu tuttuğu iPhone ve iPad boyutları; dikey | Otomasyon (O-12) | CC |
| A-22 | Kategori: birincil Oyunlar; alt kategoriler (öneri: Simülasyon, Aile) | - | ÜS |
| A-23 | **Kids Category kararı** (§3.5): listelenecekse yaş bandı seçimi | Plan §15 soru 6 | ÜS |
| A-24 | Yaş derecelendirme anketi (§3.6) | Hedef: 4+ | ÜS |
| A-25 | Uygulama gizliliği beyanı: "Veri toplanmıyor" | O-07, O-08 ile kanıtlı | ÜS |
| A-26 | Gizlilik politikası URL'si, destek URL'si | O-02 | ÜS |
| A-27 | İnceleme notları (§3.9) | - | Ortak |
| A-28 | Telif/içerik hakları beyanı: üçüncü taraf içerik yok (tüm varlıklar prosedürel, özgün); yazı tiplerinin lisansları dosyada | K13 | ÜS |

**StoreKit 2 ürün kurulumu**

| # | İş | Not | Sahip |
|---|---|---|---|
| A-30 | Ürünler App Store Connect'te **tüketilmeyen** türünde; kimlikler §3.7'deki listeyle aynı | Silinen ürün kimliği yeniden kullanılamaz; kimlikler baştan doğru seçilir | Ortak |
| A-31 | Her ürün için görünen ad, açıklama (Türkçe), fiyat kademesi, inceleme ekran görüntüsü | İçerik tam listelenir | ÜS |
| A-32 | Aile Paylaşımı ayarı ürün başına kararlaştırıldı (öneri: açık) | Açıldıktan sonra kapatılamayabilir; karar bilinçli verilir | ÜS |
| A-33 | İlk ürünler ilk uygulama sürümüyle birlikte incelemeye gönderilir | - | ÜS |
| A-34 | Yerel StoreKit yapılandırma dosyası (Xcode): otomatik ve elle test için; "Ask to Buy" ve hata enjeksiyonu açık senaryolar | `Iap` eklentisi testi | CC |
| A-35 | Uygulama: `Product` sorgusu, `Transaction.currentEntitlements` ile yetki, `Transaction.updates` dinleyicisi uygulama açılışında, doğrulanmış işlem denetimi, iade (revocation) sonrası yetkinin kalkması, "Satın alımları geri yükle" düğmesi | Plan §7.5 | CC |
| A-36 | Fiyat ekranda mağazadan okunan yerel biçimle gösterilir; koda gömülü fiyat yok | - | CC |

**Test hesapları (iOS)**

| # | İş | Not | Sahip |
|---|---|---|---|
| A-40 | En az 3 sandbox test hesabı: (1) normal, (2) "Ask to Buy" açık çocuk hesabı senaryosu, (3) temiz hesap (geri yükleme testi) | Gerçek ödeme bilgisi girilmez | ÜS |
| A-41 | TestFlight: iç test grubu (ekip) + dış test grubu (50–200 oyuncu); dış test için beta inceleme | Faz 12 | ÜS |
| A-42 | §3.10 senaryo matrisi iOS sütunu yeşil | G10 | CC |

### 3.4 Google Play (Android)

**Hesap**

| # | İş | Not | Sahip |
|---|---|---|---|
| G-01 | Play Console geliştirici hesabı (25 ABD doları, tek seferlik); kimlik doğrulama | - | ÜS |
| G-02 | Ödeme profili, vergi ve banka bilgisi | Uygulama içi ürün satışı için şart | ÜS |
| G-03 | Yeni kişisel hesaplar için üretim öncesi kapalı test şartı (yazım tarihindeki bilgi: en az 12 test kullanıcısı, 14 gün kesintisiz) planlandı | Faz 12 ile birleştirilir; güncel şart doğrulanır | ÜS |
| G-04 | Komisyon indirim programı koşulları değerlendirildi | - | ÜS |

**Uygulama kaydı ve derleme**

| # | İş | Not | Sahip |
|---|---|---|---|
| G-10 | Uygulama kimliği (application ID), Play Uygulama İmzalama, yükleme anahtarı güvenli yerde yedekli | Anahtar kaybı güncelleme yayınını engeller | ÜS |
| G-11 | Android App Bundle biçimi | - | CC |
| G-12 | Asgari Android 10 (API 29); hedef API düzeyi gönderim anında Play'in zorunlu tuttuğu düzey | Doğrulanır | CC |
| G-13 | 16 KB bellek sayfası uyumu (yerel kitaplık içeren her bağımlılık denetlenir) | Yerel faturalandırma eklentisi ve Capacitor | CC |
| G-14 | Asgari WebView sürümü ve açılışta yetenek denetimi; desteklenmeyen cihazda net mesaj | Plan §7.6 | CC |
| G-15 | Cihaz kataloğunda dışlama: RAM < 3 GB ve desteklenmeyen grafik yeteneği | - | Ortak |
| G-16 | Otomatik Yedekleme kuralları: yedeğe **yalnız** en yeni anlık görüntü, profil ve yetki önbelleği girer; planlar ve yedek geçmişi dışa aktarma dosyasıyla taşınır; önbellekler, günlük yedekler ve küçük resimler dışlanır; toplam boyut Android'in uygulama başına yedek sınırının altında (§8) | DoD D09; sınır aşılırsa yedek hiç alınmaz | CC |
| G-17 | Reklam kimliği izni bildirimde yok; "reklam kimliği kullanılmıyor" beyanı | - | CC |
| G-18 | Ağ güvenliği: açık metin trafiği kapalı | - | CC |

**Mağaza sayfası ve beyanlar**

| # | İş | Not | Sahip |
|---|---|---|---|
| G-20 | Başlık (<= 30 karakter), kısa açıklama (<= 80), tam açıklama — Türkçe | - | ÜS |
| G-21 | Simge 512 px, öne çıkan görsel 1024x500, telefon ve tablet ekran görüntüleri | Otomasyon | CC |
| G-22 | Uygulama kategorisi: Oyun; alt tür (öneri: Simülasyon) | - | ÜS |
| G-23 | **Hedef kitle ve içerik** beyanı: hedef yaş grupları (§3.5 kararı) | Çocukları içeren seçim Families politikalarını zorunlu kılar | ÜS |
| G-24 | **Veri güvenliği formu:** veri toplanmıyor, paylaşılmıyor; aktarım sırasında şifreleme ve veri silme sorularına tutarlı cevap | O-07, O-08 ile kanıtlı | ÜS |
| G-25 | **İçerik derecelendirme anketi** (IARC) (§3.6) | Hedef: en düşük yaş derecesi | ÜS |
| G-26 | Reklam beyanı: reklam içermez | - | ÜS |
| G-27 | Gizlilik politikası URL'si | O-02 | ÜS |
| G-28 | Uygulama erişimi beyanı: giriş gerektirmez; ebeveyn kapısının nasıl geçileceği inceleme notunda | §3.9 | ÜS |
| G-29 | Diğer beyanlar (haber, sağlık, finans, devlet uygulaması vb.): uygulanmaz olarak işaretlenir | - | ÜS |

**Play Billing ürün kurulumu**

| # | İş | Not | Sahip |
|---|---|---|---|
| G-30 | Ürünler **tek seferlik ürün** olarak tanımlı; tüketilmeyen davranış: satın alma **tüketilmez**, yalnız onaylanır (acknowledge) | Kimlikler §3.7 ile aynı | Ortak |
| G-31 | Her ürün için ad, açıklama (Türkçe), fiyat; ürünler etkin | - | ÜS |
| G-32 | Uygulama: güncel desteklenen Billing Library; `queryProductDetails`, satın alma akışı, **3 gün içinde acknowledge**, bekleyen satın alma (pending) desteği açık, açılışta ve ön plana dönüşte `queryPurchases`, imza denetimi | Plan §7.5 | CC |
| G-33 | İade/iptal sonrası yetki: `queryPurchases` sonucunda ürün yoksa yetki kalkar | Sunucusuz; gecikme kabul edilir | CC |
| G-34 | Aile paylaşımı notu: Play Aile Kitaplığı uygulama içi ürünleri kapsamaz; aile paylaşımı testi yalnız iOS'ta yapılır | Plan §9'daki "aile paylaşımı" senaryosu iOS'a özgüdür | - |

**Test hesapları ve parkurlar (Android)**

| # | İş | Not | Sahip |
|---|---|---|---|
| G-40 | Lisans test kullanıcıları listesi (en az 3 hesap) | Test kartlarıyla ücret alınmaz | ÜS |
| G-41 | İç test parkuru (ekip) -> kapalı test (50–200 oyuncu; G-03 şartını da karşılar) -> üretim (kademeli yayın) | - | ÜS |
| G-42 | Test kartlarıyla senaryolar: her zaman onaylayan, her zaman reddeden, gecikmeli onaylayan, gecikmeli reddeden | Bekleyen satın alma testi | CC |
| G-43 | §3.10 senaryo matrisi Android sütunu yeşil | G10 | CC |
| G-44 | Yayın öncesi rapor (Play'in otomatik cihaz testi) uyarıları gözden geçirildi | - | CC |

### 3.5 Kids Category / Families politika kontrol listesi

Oyun her iki durumda da (listelensin ya da listelenmesin) aşağıdaki maddelerin tamamına uyar. Listeleme kararının seçenekleri:

| Seçenek | App Store | Google Play | Artı | Eksi |
|---|---|---|---|---|
| S1 — resmen çocuk kategorisi | Kids Category + yaş bandı | Hedef kitle: çocuk yaş grupları dahil; Families programı | Ebeveyn güveni; çocuk vitrinleri | Yetişkin keşfi düşebilir; kategori kuralları her güncellemede bağlayıcı |
| S2 — uyumlu genel oyun (plan varsayılanı) | Oyunlar kategorisi, 4+ | Hedef kitle: karma (çocuklar + yetişkinler) ya da yalnız 13+ **seçilmez**; çocukları içeren beyan Families kurallarını yine getirir | Geniş keşif; "çocuksu değil" konumu | Çocuk vitrinlerinde görünmez |

Not: Google Play'de hedef kitle beyanına çocuk yaş grupları dahil edilirse Families politikaları uygulanır. Oyun 4+ için tasarlandığından ve çocuklara hitap eden görsel dile sahip olduğundan, hedef kitleyi yalnız yetişkin göstermek doğru bir beyan olmaz. Karar ÜS; varsayılan öneri §8.

| # | Gereklilik | Oyundaki karşılığı | Doğrulama |
|---|---|---|---|
| F-01 | Çocuklardan kişisel veri toplanmaz/aktarılmaz | Cihazdan dışarı veri çıkmaz (K12) | O-07 ağ izlemesi |
| F-02 | Üçüncü taraf analitik ve reklam SDK'sı yok | Hiç SDK yok | O-08 tarama |
| F-03 | Reklam yok | K5 | O-08; beyan |
| F-04 | Reklam kimliği ve cihaz tanımlayıcıları kullanılmaz | Yerel `playerId` rastgele UUID; cihaz dışına çıkmaz | Kod taraması; izin listesi |
| F-05 | Satın alma ebeveyn kapısı arkasında | Mağaza profil menüsünden, kapıdan sonra; HUD'da mağaza düğmesi, fiyat yok | Playwright: kapısız satın alma yolu 0 (DoD D16) |
| F-06 | Dış bağlantılar (web, mağaza sayfası, e-posta) ebeveyn kapısı arkasında | Tüm dış bağlantılar ebeveyn alanında | Lint: dış bağlantı açan tek bileşen kapı bileşeninden geçer |
| F-07 | Dışa paylaşım (sistem paylaşım sayfası) ebeveyn kapısı arkasında | Paylaşım kartı, plan kodu, `.minik` dışa aktarma | Aynı |
| F-08 | Ebeveyn kapısı çocukça geçilemez ve her seferinde farklı | Rastgele üretilen yazılı/aritmetik soru (`docs/57` madde 106) | Çocuk oynatma testinde kapıyı geçen çocuk 0 |
| F-09 | Gizlilik politikası var, çocuklara ilişkin bölüm içerir, uygulama içinden ulaşılır (kapı arkasında) | O-03 | Bağlantı testi |
| F-10 | İçerik yaşa uygun: şiddet, korku, kumar, uygunsuz dil yok | Tasarım gereği; loot box yok | Derecelendirme anketleri |
| F-11 | Kullanıcı içeriği başkalarına oyun içinde gösterilmez (1.0) | Oyun içi paylaşım/galeri yok; gömülü örnek adalar ekip üretimi | Tasarım |
| F-12 | Serbest metin varsayılan kapalı | Çocuk Modu varsayılan: kelime seçici ve amblem; serbest metin kapıdan açılır, yerel filtreden geçer | Test |
| F-13 | Sosyal özellik, sohbet, yabancılarla iletişim yok (1.0) | K0, K10 | Tasarım |
| F-14 | Konum, kamera, mikrofon, rehber izni istenmez | §3.8 | Bildirim dosyaları |
| F-15 | Bildirim yok | K15 | Yetenek eklenmemiş |
| F-16 | Satın alma baskısı yok: sayaçlı teklif, "az kaldı", çocuğa dönük satın alma çağrısı yok | Plan §3.9; içerik doğrulayıcı kuralı | İçerik doğrulayıcı |
| F-17 | Aylık harcama sınırı ayarı | Ebeveyn alanı | Test |
| F-18 | Verileri silme yolu | "Verilerimi sil" (yerel) ebeveyn alanında | DoD D16 |
| F-19 | Mağaza sayfası ve görselleri çocuklara uygun, yanıltıcı değil | Gerçek oyun görüntüleri | Gözden geçirme |
| F-20 | Kumar benzeri mekanik yok; rastgele ödül satışı yok | Hayvanlar ve paketler doğrudan, içeriği belli | İçerik doğrulayıcı |
| F-21 | İçe aktarılan içerik (plan kodu, `.minik`) denetimli | Ebeveyn kapısı + şema/bütçe doğrulaması + ad filtresi | Bulanık testler |

### 3.6 Yaş derecelendirme anketleri

Her iki anket de aynı gerçeklerden cevaplanır. Cevap tablosu gönderim kaydına eklenir.

| Soru alanı | 1.0 cevabı | Dayanak |
|---|---|---|
| Şiddet (çizgi film, gerçekçi) | Yok | Tasarım |
| Korku, kan, cinsel içerik, çıplaklık | Yok | Tasarım |
| Kaba dil | Yok (ad filtresi; serbest metin varsayılan kapalı) | `docs/33` |
| Alkol, tütün, uyuşturucu | Yok | İçerik doğrulayıcı etiket denetimi (ör. Kafe tarifleri) |
| Kumar, simüle kumar, ödüllü şans | Yok | K5 |
| Uygulama içi satın alma | Var (tüketilmeyen dijital içerik) | K5 |
| Rastgele içerikli satın alma (loot box) | Yok | K5 |
| Kullanıcılar arası iletişim | Yok | K0 |
| Kullanıcı içeriğinin oyun içinde paylaşımı | Yok (yalnız işletim sistemi paylaşım sayfasıyla dışa) | K10 |
| Konum paylaşımı | Yok | - |
| Kişisel veri paylaşımı | Yok | K12 |
| Sınırsız web erişimi | Yok (tek dış bağlantılar ebeveyn alanında) | F-06 |
| Reklam | Yok | K5 |
| Ebeveyn denetimleri | Var (ebeveyn kapısı, harcama sınırı) | K14 |

Beklenen sonuç: App Store **4+**; Google Play **en düşük yaş derecesi** (IARC). Sonuç farklı çıkarsa neden olan cevap incelenir; cevap doğruysa oyun değil beklenti düzeltilir.

### 3.7 Ürün kataloğu ve kimlikler

Kimlik kuralı: içerik kimliği `iap.<tür>.<isim>_nn` (küçük harf, ASCII, nokta ve alt çizgi) = `Purchase.id`; mağaza ürün kimliği `Purchase.productId` = içerik kimliğiyle **aynı** (`iap.<tür>.<isim>_nn`) ve iki mağazada da aynı (`docs/47` §4.1.15). İki kimlik de asla yeniden kullanılmaz.

| Tür | Kimlik kalıbı | 1.0'da örnek | İçerik |
|---|---|---|---|
| Kurucu Paketi | `iap.pack.founder_01` | 1 ürün | Tek seferlik, iyi değerli başlangıç seti |
| Tema dekor paketi | `iap.deco.<ad>_01` | 2 ürün | Bir temanın dekor ve mobilya tarifleri |
| Kıyafet seti | `iap.outfit.<ad>_01` | 2 ürün | Karakter parçaları seti |
| Bina kaplaması | `iap.skin.<ad>_01` | 1 ürün | Dış görünüm kaplaması seti |
| Hayvan | `iap.pet.<ad>_01` | 1 ürün | Doğrudan fiyatlı, ne alındığı belli |
| Yaratıcı parça paketi | `iap.parts.<ad>_01` | 1 ürün | Özel parça ailesi (temel parçalar hiçbir zaman satılmaz, K20) |
| Ada teması | `iap.theme.<ad>_01` | 1 ürün | Zemin/ağaç/su/gök seti |
| Festival Bileti (1.1–1.2) | `iap.ticket.<sezon>_01` | - | Tüketilmeyen, süresi dolmaz |
| İnci paketi (1.5) | `iap.pearl.<boyut>_01` | - | Tüketilen; sunucu doğrulamalı |
| Ada Kulübü (1.6) | `iap.club.monthly_01` | - | Abonelik |

Her ürün için tutulacak kayıt: içerik kimliği, mağaza ürün kimliği (`productId`), tür, içerik listesi (varlık kimlikleri), ad ve açıklama anahtarı, fiyat kademesi, iki mağazadaki durum, aile paylaşımı (iOS), inceleme ekran görüntüsü.

### 3.8 İzin ve yetenek listesi

| Platform | İstenen | Neden | İstenmeyen (kanıtlanır) |
|---|---|---|---|
| iOS | Fotoğraflara **yalnız ekleme** izni (isteğe bağlı; foto modunda "cihaza kaydet" seçilirse, o anda) | Fotoğrafı galeriye kaydetme | Kamera, mikrofon, konum, rehber, takvim, Bluetooth, izleme izni (ATT), bildirim, fotoğraf okuma |
| iOS yetenekleri | Uygulama içi satın alma | K5 | Push bildirimleri, iCloud kapsayıcısı, oyun merkezi, ilişkili alan adları (1.5'te) |
| Android | `INTERNET` (yalnız faturalandırma ve WebView), `com.android.vending.BILLING`, `VIBRATE` | Satın alma, titreşim | Kamera, mikrofon, konum, rehber, depolama, reklam kimliği, bildirim, arka plan hizmeti |

**QR notu:** plan kodu QR olarak yalnızca **gösterilir** (kartta görünür). 1.0'da QR okuma (kamera ya da görselden) ve kamera izni yoktur (G0 kararı): oyuncu kodu metin olarak yapıştırır ya da dosyadan açar.

### 3.9 İnceleme notları (her iki mağaza için aynı içerik)

1. Oyun hesap ya da giriş gerektirmez; tamamen çevrimdışı çalışır.
2. Cihazdan veri gönderilmez; üçüncü taraf SDK yoktur. Ağ yalnız mağaza faturalandırması için kullanılır.
3. Ebeveyn kapısı: nerede çıktığı (mağaza, dış bağlantı, paylaşım, dışa/içe aktarma, ebeveyn alanı) ve nasıl geçildiği (ekrandaki yazılı/aritmetik soruyu cevaplayın).
4. Mağazaya nasıl ulaşılır: profil menüsü -> ebeveyn kapısı -> Mağaza. Ana ekranda mağaza düğmesi bilinçli olarak yoktur.
5. Satın alma testi: ürün listesi ve geri yükleme düğmesinin yeri.
6. Oyun yazı okumadan oynanacak biçimde tasarlanmıştır; metin azlığı eksiklik değildir.
7. Paylaşım yalnız işletim sisteminin paylaşım sayfasıyla yapılır; oyun içinde kullanıcı içeriği galerisi yoktur.
8. İletişim e-postası.

**"Yakında" yer tutucuları (derleme ayarı).** Sunucu gerektiren özellik girişleri geliştirme derlemesinde "Yakında" düğmesi olarak görünür (Dünya alt satırı, Ebeveyn alanı "Diğer", foto incelemesi). Mağaza gönderimi derlemesi `VITE_SOON_FEATURES=0` ile alınır: Apple 2.1 yer tutucu riski ve Kids denetimi (ayrıntı `docs/store/inceleme-notlari.md`). Denetim: `scripts/check-scope.mjs` yer tutucu dosyalarında ağ/SDK kodu arar; `scripts/check-bundle.mjs` firebase'in ilk pakete girmediğini doğrular.

### 3.10 Satın alma senaryo matrisi

| # | Senaryo | Beklenen | iOS aracı | Android aracı |
|---|---|---|---|---|
| T-01 | Başarılı satın alma | İçerik anında açılır; yetki önbelleğe yazılır | Sandbox hesabı | Lisans test kullanıcısı, onaylayan test kartı |
| T-02 | Kullanıcı iptali | Hiçbir şey değişmez; hata ekranı yok | Sandbox | Satın alma penceresini kapatma |
| T-03 | Ödeme reddi | Sakin "olmadı" durumu | StoreKit yapılandırma dosyasında hata enjeksiyonu | Reddeden test kartı |
| T-04 | Bekleyen satın alma (ebeveyn onayı / gecikmeli ödeme) | "İşleniyor" durumu; onay gelince içerik açılır; ret gelince kapanır | "Ask to Buy" senaryosu | Gecikmeli onaylayan/reddeden test kartı |
| T-05 | Satın alma sırasında uygulama kapanır | Açılışta uzlaştırma; içerik açılır; çift teslim yok | `Transaction.updates` | `queryPurchases` + acknowledge |
| T-06 | Satın alma başarılı, yanıt gecikir / ağ kopar | Ön plana dönüşte uzlaştırma | Ağ kesme | Ağ kesme |
| T-07 | Geri yükleme (temiz kurulum, aynı mağaza hesabı) | Tüm ürünler geri gelir | Temiz sandbox hesabı | Silip kurma |
| T-08 | İade | Yetki kalkar; yerleştirilmiş eşyalar kaldırılmaz, yeni kopya konamaz | Xcode işlem yöneticisinde iade | Play Console'dan iade + iptal |
| T-09 | Çift dokunma | Tek satın alma akışı | - | - |
| T-10 | Aile Paylaşımı | Aile üyesinde içerik açık | Aile grubu sandbox | Uygulanmaz (G-34) |
| T-11 | Çevrimdışı açılış (uçak modu) | Önceden alınan içerik açık; mağaza ekranı sakin "bağlantı yok" durumu | - | - |
| T-12 | Acknowledge yapılmazsa | 3 gün içinde otomatik iade riski; testte acknowledge her zaman doğrulanır | Uygulanmaz | Günlük denetimi |
| T-13 | Harcama sınırı dolu | Satın alma düğmesi uyur; ebeveyn alanına yönlendirir | - | - |
| T-14 | Ebeveyn kapısı yanlış cevap | Satın alma penceresi açılmaz; yeni soru | - | - |
| T-15 | Mağazada ürün bulunamadı (ürün devre dışı) | Ürün kartı gizlenir; çökme yok | Yapılandırma | Ürünü devre dışı bırakma |
| T-16 | Cihaz değişimi (iOS -> iOS, Android -> Android) | Geri yükleme ile içerik gelir | - | - |
| T-17 | Platform değişimi (iOS <-> Android) | Satın almalar **taşınmaz** (mağaza hesapları ayrı); ada `.minik` ile taşınır; oyuncuya açık bilgi | - | - |

### 3.11 Çevrim içi dönem (1.5+) için ek liste

| # | İş |
|---|---|
| E-01 | Gizlilik formları güncellendi: toplanan veri türleri (hesap kimliği, yaş bandı, oyun içeriği), amaç, paylaşım, silme |
| E-02 | Doğrulanabilir ebeveyn onayı akışı hukuken gözden geçirildi |
| E-03 | Yaş derecelendirme anketleri güncellendi: kullanıcı içeriği paylaşımı, kullanıcılar arası etkileşim (hazır çıkartmalar) |
| E-04 | Uygulama içinden hesap silme + web üzerinden silme talebi sayfası |
| E-05 | Uzaktan yapılandırma ve acil kapatma tatbikatı |
| E-06 | Sunucu yedeği geri yükleme tatbikatı |
| E-07 | Olay müdahale el kitabı |
| E-08 | Moderasyon SLA'sı, şikâyet ve itiraz akışı, mağaza UGC politikalarına uyum (şikâyet, engelleme, filtre) |
| E-09 | Tüketilen ürün (İnci) sunucu doğrulaması: App Store Server API, Play Developer API; idempotent teslim |
| E-10 | Abonelik (1.6): mağaza abonelik kuralları, iptal ve yönetim bağlantısı, fiyat açıklığı |
| E-11 | İlişkili alan adları / uygulama bağlantıları (derin bağlantı) |
| E-12 | App Check ve Güvenlik Kuralları testleri |

### 3.12 İzlenebilirlik: brifin 1–111 bölümleri -> doküman

Birincil doküman kalın; ikinciller yanında. Plan karşılığı sütunu `docs/00` bölüm numarasıdır.

| Brif | Konu | Doküman | Plan |
|---|---|---|---|
| 1 | Çekirdek konsept | **02**, 12, 13, 08 | §0, §2 |
| 2 | "Bu benim dünyam" ilkesi | **03** | §2 |
| 3 | Ada ilerlemesi | **09**, 08, 07, 24 | §3.1, §3.2 |
| 4 | Binalar / etkinlikler | **10** | §3.3 |
| 5 | Yükseltme sistemi | **11** | §3.4 |
| 6 | Yaratıcı inşa sistemi | **14** | §4 |
| 7 | Şekil/nesne editörü (ve kamera) | **14**, 18 | §4.7, §5.1 |
| 8 | Nesne fiziksel mantığı | **15** | §4.2, §4.3 |
| 9 | Bağlantı / havada durma | **15** | §4.4 |
| 10 | Yaratıcı özgürlük ve kurallar | **14**, 03 | §4.11 |
| 11 | Dekorasyon | **16** | §3.8 |
| 12 | Çevre düzenleme | **17** | §3.1 |
| 13 | Gün/gece | **17**, 35, 26 | K16, §6 |
| 14 | Karakter yaşam sistemi | **12** | §3.5 |
| 15 | Kişilik | **12**, 05 | §3.2 |
| 16 | NPC | **20** | §3.6 |
| 17 | Evcil hayvanlar | **21** | §3.7 |
| 18 | Kaynak sistemi | **23** | §3.8 |
| 19 | Ekonomi (reklamsız gelir) | **25**, 24 | §3.9 |
| 20 | Reklamsız tasarım | **25**, 24, 58 | K5, K15 |
| 21 | Koleksiyon | **26** | §3.10 |
| 22 | Plan (blueprint) | **14**, 47, 30 | §4.9 |
| 23 | Paylaşım | **30**, 31 | §3.13 |
| 24 | Sosyal ada ziyaretleri | **29** | §3.12 |
| 25 | Sosyal güvenlik | **33**, 42, 29 | §3.12, §7.10 |
| 26 | Kullanıcı üretimi içerik | **32**, 33 | §3.12 |
| 27 | Görev sistemi | **27** | §3.10 |
| 28 | Hikâye | **27**, 20 | §3.10 |
| 29 | Etkinlikler | **28** | §3.11 |
| 30 | Yaratıcı meydan okumalar | **28**, 29 | §3.11 |
| 31 | Foto / video | **31** | §3.13 |
| 32 | Kamera | **18** | §5.1 |
| 33 | Mobil girdi | **19** | §5.2, K2 |
| 34 | Erişilebilirlik | **44** | §5.3, §5.4 |
| 35 | Ses | **34** | §6 |
| 36 | Görsel sistem | **35**, 36 | §6 |
| 37 | Performans | **37** | §7.6 |
| 38 | Büyük ada performansı | **37**, 38 | §7.7 |
| 39 | Kayıt sistemi | **39** | §7.4 |
| 40 | Çevrimdışı mod | **41**, 40 | §7.5 |
| 41 | Hesap sistemi | **40**, 42 | §7.5 |
| 42 | Hile karşıtı / kayıt güvenliği | **42** | §7.5 |
| 43 | İçerik hattı | **48**, 47 | §8 |
| 44 | Modüler mimari | **46** | §7.2 |
| 45 | Hata yönetimi | **46**, 56 ve her dokümanın §5'i | §7.8 |
| 46 | UI/UX, bilgi mimarisi | **19**, 61, 44 | §5.3 |
| 47 | İlk deneyim | **61** | §3.16 |
| 48 | Keşfetme, kademeli açılım | **07**, 62 | §3.16 |
| 49 | Oyuncu tutunması | **07**, 62, 63 | §2 |
| 50 | Bildirim sistemi | **41**, 58 (KK-02) | §5.3, K15 |
| 51 | Envanter | **16**, 23, 19 | §5.3 |
| 52 | Kur modu UX | **19**, 16, 14 | §5.3 |
| 53 | Geri al / yinele | **14**, 46 | §4.10, K9 |
| 54 | Kaza önleme | **14**, 39 | §4.10 |
| 55 | Izgara + serbest hibrit | **15** | §4.5 |
| 56 | Nesne döndürme | **15** | §4.2 |
| 57 | Ölçekleme | **15** | §4.6 |
| 58 | Oyuncu yaratımı şekiller | **14**, 15 | K6, §4.8 |
| 59 | Özel adlandırma | **32**, 33 | §3.12, §5.4 |
| 60 | Yaratım kalite sistemi | **14** | §4.8 |
| 61 | Ada temaları | **08**, 35 | §3.1 |
| 62 | Çoklu ada bölgeleri | **08** | §3.1 |
| 63 | Dünya haritası | **55**, 08 | §10.2 |
| 64 | Zanaat | **22** | §3.8 |
| 65 | Keşif sistemi | **26**, 08 | §3.14 |
| 66 | Başarımlar | **26**, 27 | §3.10 |
| 67 | Günlük/haftalık sistem | **27**, 28 | §3.10, §3.11 |
| 68 | Analitik | **43** | §7.9 |
| 69 | Çökme izleme | **43**, 51 | §7.9 |
| 70 | Test | **49** | §9 |
| 71 | Mobil cihaz matrisi | **37**, 50 | §7.6 |
| 72 | Bellek yönetimi | **38** | §7.6 |
| 73 | Yükleme | **37**, 38 | §7.7 |
| 74 | Yerelleştirme | **45** | §5.5, K17 |
| 75 | Güvenli alan / UI ölçekleme | **19**, 44, 45 | §5.3 |
| 76 | Mağaza | **25** | §3.9 |
| 77 | Premium sistem | **25** | §3.9 |
| 78 | Çocuk dostu tasarım | **04**, 44, 42 | K14, §5.4 |
| 79 | Duygusal tasarım | **36**, 35, 02 | §6 |
| 80 | "Oyuncak kutusu" felsefesi | **02**, 03 | §2 |
| 81 | Çekirdek döngü | **06** | §2 |
| 82 | Oyuncu motivasyonları | **05** | §2 |
| 83 | MVP | **52**, 54, 55 | §10.2 |
| 84 | Geliştirme fazları | **60**, 55 | §11.1 |
| 85 | Dikey dilim | **53** | §10.1 |
| 86 | Teknik mimari, teknoloji seçimi | **46**, 58 | §7.1 |
| 87 | Veri mimarisi | **47** | §7.3 |
| 88 | Kayıt biçimi | **39**, 47 | §7.4 |
| 89 | Geriye uyum | **39**, 14, 48 | §4.9, §7.4 |
| 90 | Hata önleme (hata yüzeyleri) | **56** | §7.8 |
| 91 | Güvenlik | **42** | §7.5 |
| 92 | Erişilebilirlik + aile | **44**, 42, 33 | §5.4, §7.10 |
| 93 | Ürün stratejisi | **55**, 54 | §11.3 |
| 94 | İçerik üretimi | **48** | §8 |
| 95 | Sanat hattı | **48**, 35 | §8, §6.1 |
| 96 | İkon / küçük resim sistemi | **48**, 35 | §6.1, §8 |
| 97 | Hata ayıklama araçları | **51** | §9 |
| 98 | QA araçları | **50** | §9 |
| 99 | Ekonomi simülasyonu | **24**, 51 | §3.8 |
| 100 | Oyuncu psikolojisi | **05**, 07 | §2 |
| 101 | "Vay" anları | **02**, 61, 62 | §3.15 |
| 102 | İlk 60 dakika | **61** | §3.16 |
| 103 | İlk 7 gün | **62** | §3.16 |
| 104 | Uzun vade oyun sonu | **63** | §3.14 |
| 105 | Düşünmediklerim (100+ madde) | **57** | §13 |
| 106 | Varsayımlarıma itiraz | **58** | §12 |
| 107 | Öncelik matrisi | **59** | §10.3 |
| 108 | Tam özellik ağacı | **59** | §10.4 |
| 109 | Tam bağımlılık grafı | **60** | §10.5 |
| 110 | Üretim dokümantasyonu (64 bölüm) | **01–64** | §17 |
| 111 | Son gereklilik (A–O) | **64** (§3.13) | §16 |

İkincil doküman atamaları diğer dokümanların yazarlarınca G0 taramasında doğrulanır; birincil atama brifin 110. bölümündeki 64 başlıkla birebirdir.

### 3.13 Brifin 111. bölümündeki A–O çıktıları

| Harf | İstenen | Karşılandığı yer |
|---|---|---|
| A | Nihai oyun vizyonu | `docs/01`, `docs/02`, `docs/03`; plan §0, §2 |
| B | MVP kapsamı | `docs/52` §3; plan §10.2 |
| C | Tam sistem mimarisi | `docs/46`, `docs/47`, `docs/60`; plan §7 |
| D | Tam geliştirme yol haritası | `docs/60` §3.4 (fazlar), `docs/54`, `docs/55`; plan §11 |
| E | En büyük teknik riskler | `docs/56` §3.3 |
| F | En büyük oyun tasarımı riskleri | `docs/56` §3.4 |
| G | En büyük performans riskleri | `docs/56` §3.5; `docs/37` |
| H | En büyük ekonomi riskleri | `docs/56` §3.6; `docs/24` |
| I | En büyük UX riskleri | `docs/56` §3.7 |
| J | En büyük sosyal/UGC riskleri | `docs/56` §3.8; `docs/33` |
| K | 100+ ek fikir | `docs/57` (120 madde) |
| L | Kodlamadan önce cevaplanması gereken sorular | Plan §15; durum tablosu §3.14 |
| M | Önerilen teknoloji yığını ve gerekçesi | `docs/46`; plan §7.1; `docs/58` İ20, KK-07, KK-08 |
| N | MVP "Bitti" tanımı | `docs/52` §6.1 |
| O | Üretime hazırlık kontrol listesi | Bu dosya §3.2–§3.11 |

### 3.14 Kodlamadan önce cevaplanacak sorular (L) — durum

| # | Soru (plan §15) | Durum | Varsayılan | Son tarih |
|---|---|---|---|---|
| 1 | Referans görsel nerede? | Açık | `docs/35` yönü | G2 (stil onayı) |
| 2 | Ekip ve dış kaynak bütçesi | Açık | 1 kişi + Claude Code; yalnız animasyon için dış destek ihtimali (G6) | Faz 0 |
| 3 | Test cihazları | Açık | 1 Android + 1 iPhone, min sınıf | Faz 1 öncesi (spike şartı) |
| 4 | Geliştirici hesapları, şirket/vergi | Açık | - | Faz 9 başı |
| 5 | Hedef pazar ve dil | **Kapalı** | 1.0 yalnız Türkçe, iOS + Android | - |
| 6 | Kids Category / Families listelemesi; çocuk testçilere erişim | Açık | Uyumlu tasarla; listeleme kararı yayın öncesi (§3.5, öneri §8) | Listeleme: Faz 11; çocuk erişimi: Faz 5 |
| 7 | Oyun adı ve marka | Açık | Çalışma adı Minik Ada | Faz 0 (O-01) |
| 8 | Çevrim içi katman karar ölçütü | Öneriyle cevaplandı | `docs/54` §3.4 (Ç1–Ç9) | Faz 0'da onay |
| 9 | Moderasyonu kim yapacak | Açık | 1.0'da gerekmiyor | 1.5 giriş kapısı |
| 10 | Takvim baskısı | G0'da kapatıldı | Yaklaşık 8 ay (1.0, Faz 0–13) | Faz 0 |

## 4. Veri

Gönderim kaydı (her mağaza gönderiminde doldurulur ve sürüm kontrolüne girer):

```json
{
  "release": "1.0.0",
  "build": 142,
  "store": "app_store",
  "submittedAt": "2027-06-01",
  "locales": ["tr"],
  "countries": ["TR"],
  "ageRating": "4+",
  "kidsCategory": { "listed": false, "ageBand": null },
  "privacy": { "dataCollected": false, "tracking": false, "thirdPartySdks": [] },
  "permissions": ["photo_library_add"],
  "products": ["iap.pack.founder_01", "iap.deco.garden_party_01"],
  "evidence": {
    "networkTrace": "evidence/1.0.0/network-60min.har",
    "sdkScan": "evidence/1.0.0/sdk-scan.txt",
    "iapMatrix": "evidence/1.0.0/iap-matrix.md",
    "dod": "evidence/1.0.0/g12-report.md",
    "policyReadAt": "2027-05-20"
  },
  "reviewNotesVersion": 3,
  "result": null
}
```

Örnekteki tarih ve derleme numarası biçimi göstermek içindir. Ürün tanımı için içerik şeması `Purchase` (`docs/47`):

```json
{
  "id": "iap.pack.founder_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["iap", "bundle"],
  "nameKey": "iap.pack.founder_01.name", "origin": "paid",
  "productId": "iap.pack.founder_01",
  "type": "non_consumable", "section": "bundle", "oneTime": true, "priceTier": "tier_5",
  "parentGate": true, "refundPolicy": "keep_placed",
  "grants": [ { "kind": "recipe", "id": "rcp.deco.founder_fountain_01" },
              { "kind": "item", "id": "part.founder.arch_01" },
              { "kind": "cpart", "id": "cpart.hat.founder_01" } ]
}
```

`grants` içindeki kimlikler içerik doğrulayıcıda var olmalıdır; `parentGate` her zaman `true` olmalıdır (doğrulayıcı `false` değerini reddeder). Fiyat alanı **yoktur**: fiyat mağazadan okunur. Aile paylaşımı (A-32) mağaza konsolu ayarıdır, içerik tanımında alan değildir.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| İnceleme reddi: ebeveyn kapısı anlaşılmadı | İnceleyici mağazaya ulaşamadı | İnceleme notları (§3.9) | Ret mesajı | Notlar netleştirilir; gerekirse kısa video |
| İnceleme reddi: gizlilik beyanı ile davranış uyuşmuyor | Bir bağımlılık ağ isteği yaptı | O-07, O-08 | Ret mesajı; ağ izlemesi | Bağımlılık çıkarılır; izleme yinelenir |
| Gizlilik bildirimi dosyası eksik/yanlış | Eklentinin kullandığı API beyan edilmemiş | A-13 denetimi | Gönderim sırasında otomatik uyarı | Beyan eklenir |
| Ürünler "gönderime hazır değil" | Ücretli uygulamalar sözleşmesi, vergi ya da banka eksik; ürün meta verisi eksik | A-02, A-31, G-02, G-31 erken | Mağaza konsolu durumu | Eksik tamamlanır |
| Ürün kimliği iki mağazada farklı yazılmış | Elle giriş hatası | Kimlikler tek dosyadan; içerik doğrulayıcı mağaza dışa aktarımıyla karşılaştırır | Sandbox'ta ürün bulunamadı (T-15) | Yanlış kimlik kullanılmaz bırakılır; yenisi açılır; `productId` eşlemesi güncellenir |
| Android'de satın alma 3 gün sonra otomatik iade | Acknowledge yapılmadı | G-32; T-12 | Sipariş durumu | Yama; etkilenen oyuncu yeniden satın alabilir |
| Yedekten geri dönüşte ada yok (Android) | Yedek boyut sınırı aşıldı ya da kurallar yanlış | G-16; boyut testi | DoD D09 | Yedek kümesi küçültülür; oyuncuya dışa aktarma önerisi |
| Yedekten geri dönüşte ada yok (iOS) | Kayıt yedek dışı dizinde | A-16 | DoD D09 | Dizin düzeltilir + geçiş |
| Yükleme anahtarı kayboldu (Android) | Yedeksiz anahtar | G-10 | - | Play desteğinden anahtar sıfırlama talebi |
| Play kapalı test şartı takvimi uzattı | Hesap geç açıldı | G-03 erken planlama | - | Kapalı test beta ile birleştirilir |
| Yaş derecesi beklenenden yüksek çıktı | Bir ankette yanlış cevap ya da gerçek bir içerik | §3.6 tablosu | Anket sonucu | Cevap doğruysa içerik düzeltilir; yanlışsa anket yeniden doldurulur |
| Politika değişti | Mağaza duyurusu | O-10 | Konsol uyarısı, e-posta | Bu dosya güncellenir; gerekiyorsa yama |
| Mağaza görselleri oyundan farklı | Eski ekran görüntüsü | O-12 otomasyon | Gözden geçirme | Yeniden üretim |
| Yayın sonrası P0 | - | Kapalı beta | Mağaza panoları, yorum, destek | Hızlı yama süreci (O-16); kademeli yayın durdurulur (Android) |
| Aile Paylaşımı yanlışlıkla açıldı/kapandı | Geri alınamaz ayar | A-32 bilinçli karar | - | Karar kaydı; ürün için kalıcı |

## 6. Test ve kabul ölçütleri

- §3.2, §3.3, §3.4'teki her satır "tamam + kanıt" ya da "uygulanmaz + neden" olarak işaretlenmeden gönderim yapılmaz.
- §3.5'teki F-01–F-21'in tamamı, listeleme kararından bağımsız olarak sağlanır.
- §3.10 senaryo matrisinin tamamı iki mağazada yeşildir (uygulanmaz hücreler dışında).
- Otomatik denetimler CI'da: izin listesi beklenen kümeye eşit; bağımlılık listesinde yasak SDK yok; dış bağlantı/paylaşım/satın alma çağrısı yalnız ebeveyn kapısı bileşeninden; `Purchase` tanımlarında `parentGate: true`; `productId` değerleri iki mağaza dışa aktarımıyla eşleşiyor.
- Ağ izlemesi (60 dk) her yayın adayı için yinelenir.
- İzlenebilirlik: §3.12'deki 111 satırın her birinde en az bir doküman vardır; §3.13'teki 15 harfin her biri karşılanmıştır; G0 taramasında atıf verilen her doküman mevcut ve ilgili başlığı içeriyor olmalıdır.
- Hızlı yama provası yayından önce en az bir kez uçtan uca yapılmıştır.

## 7. Bağımlılıklar

- `docs/00` §16 (yayın hazır listesi), §15 (sorular), §11.1 (Faz 10–13).
- `docs/52` (DoD), `docs/25` (gelir modeli, ürünler), `docs/42` (güvenlik, gizlilik, veri envanteri), `docs/33` (moderasyon), `docs/41` (çevrimdışı, yedek), `docs/39` (kayıt konumu), `docs/43` (tanılama), `docs/45` (mağaza metinleri, dil paketi), `docs/47` (`Purchase` şeması), `docs/48` (sürümleme, mağaza varlıkları hattı), `docs/50` (satın alma testleri).
- `docs/54` (1.5 ek listesinin kapıları), `docs/56` (MH riskleri), `docs/57` (madde 71–83, 106, 115, 118).
- `docs/01`–`docs/63` (izlenebilirlik tablosunun hedefleri).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kontrol listesi kimlikleri | O-01–O-20 (ortak), A-01–A-42 (App Store), G-01–G-44 (Play), F-01–F-21 (çocuk politikaları), T-01–T-17 (satın alma), E-01–E-12 (çevrim içi) | - |
| Ürün kimliği kalıbı | `iap.<tür>.<isim>_nn` | Plan kimlik biçimiyle uyumlu |
| 1.0 ürün sayısı | 9 (1 Kurucu, 2 dekor, 2 kıyafet, 1 kaplama, 1 hayvan, 1 parça paketi, 1 tema) | `docs/25` ile kesinleşir |
| Listeleme kararı için öneri | S2 (uyumlu genel oyun, 4+); Play hedef kitle beyanında çocuk yaş grupları dahil | Plan varsayılanı; karar ÜS |
| Sandbox / lisans test hesabı | her mağazada >= 3 | - |
| Kapalı beta büyüklüğü | 50–200 oyuncu | Plan Faz 12 |
| İşletim sistemi yedeğine giren veri | <= 20 MB (Android uygulama başına yedek sınırı 25 MB kabulüyle; güncel sınır doğrulanır) | G-16; son anlık görüntü + profil + yetki önbelleği (planlar dışa aktarma dosyasıyla) |
| Ağ izleme süresi | 60 dakika oynanış | DoD D24 |
| Mağaza panosu izleme | haftada 2 kez; yayın haftasında günlük | O-18 |
| Politika okuma tazeliği | gönderimden en çok 14 gün önce | O-10 |
| Yumuşak lansman ülkesi | Türkiye | K17 nedeniyle; ikinci ülke Türkçe arayüzle anlamlı değil |

**Planla boşluklar (G0 durumu):**

1. Plan yumuşak lansmanı "1–2 ülke" olarak tanımlar; 1.0 yalnız Türkçe olduğundan fiilen tek ülke (Türkiye) kalır. Genel yayının hangi ülkeleri kapsayacağı (yalnız Türkiye mi, Türkçe arayüzle tüm ülkeler mi) tanımsızdır (O-14).
2. G0'da kapatıldı: aile paylaşımı yalnızca iOS; senaryo yalnız iOS içindir (G-34).
3. G0'da kapatıldı: QR yalnızca gösterilir; QR okuma ve kamera izni 1.0'da yok; içe aktarma kod yazma/yapıştırma veya dosya ile (§3.8).
4. G0'da kapatıldı: Android OS yedeği (25 MB) yalnızca son anlık görüntü + profil + yetki önbelleği; planlar ve yedek geçmişi dışa aktarma dosyasıyla (G-16).
5. Platformlar arası geçişte (iOS <-> Android) ada `.minik` ile taşınır ama satın almalar taşınmaz; plan bunu açıkça söylemez. Oyuncuya açık bilgi gerekir (T-17).
6. G13 eşikleri (D1, D7) yalnız mağaza panolarından okunabilir; panolar küçük örneklemde veri göstermeyebilir (`docs/54` §5).
7. Brifin 46. bölümü (UI/UX, bilgi mimarisi) için 64 başlık arasında ayrı bir doküman yoktur; konu `docs/19`, `docs/61` ve `docs/44`'e dağılmıştır. G0'da bilgi mimarisinin tek bir yerde (öneri: `docs/19`) tam yazıldığı doğrulanmalıdır.
8. G0'da kapatıldı: gün döngüsü ve Gök Kadranı'nın sahibi `docs/08` (+ `docs/10` Gözlemevi).
