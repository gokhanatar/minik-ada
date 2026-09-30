# 41 — Çevrimdışı Çalışma, Dışa/İçe Aktarma, OS Yedeği

> Kapsam: **1.0** = oyunun tamamı çevrimdışı; uçak modu garantisi; `.minik` dosya biçimi; ada dışa/içe aktarma (yedek ve "arkadaşa göster"); işletim sistemi yedeği yapılandırması (iCloud cihaz yedeği, Android Otomatik Yedekleme); `RemoteContentService` arayüzü + `BundledContentService`; nazik yedek önerisi. **1.1–1.2** = değişiklik yok (yeni içerik mağaza güncellemesiyle). **Çevrim içi (1.5+)** = çevrimdışı garantisi aynen sürer; yalnızca hangi işlemlerin ağ istediği ve içerik paketlerinin CDN'den inmesi eklenir.

---

## 1. Amaç ve ilkeler

1. **Uçak modu garantisi.** 1.0'da satın alma dışındaki her şey, ilk açılış dahil, ağ olmadan çalışır. Bu bir özellik değil, değişmezdir: DoD maddesidir (plan §16).
2. **Ağ yokluğu bir hata durumu değildir.** Oyunda "bağlantı yok" ekranı, yeniden dene düğmesi, bağlantı göstergesi yoktur (1.0). Kod hiçbir yerde "çevrim içi mi" diye sormaz.
3. **Ada oyuncunundur ve taşınabilir.** Tek dosya (`.minik`) ile dışarı alınır, başka cihaza (iOS <-> Android dahil) taşınır, oyun kapansa bile elde kalır (plan §13 madde 100).
4. **Sunucumuz olmadan kayıp koruması.** İki bağımsız yol: işletim sistemi yedeği (otomatik, güvencesiz) + elle dışa aktarma (kesin). Ebeveyn, adanın yalnızca cihazda durduğunu açıkça bilir.
5. **İçe gelen dosya güvenilmezdir.** Boyut, biçim, şema, bütçe, makullük ve ad süzgecinden geçmeden duruma yazılmaz; mevcut ada içe aktarmadan önce her zaman yedeklenir.
6. **Bir dosya, iki bölüm.** `.minik` içinde görünür ada (`snapshot`) ile özel ilerleme (`private`) ayrıdır. Ziyaret yalnızca `snapshot`'ı okur; aynı bölüm 1.5'te ziyaret yükü olur (plan §7.10).
7. **Çevrim içi dönemde de aynı.** 1.5'ten sonra çevrimdışı oynanış aynen kalır; ağ isteyen işlemler kapalı bir listedir (§3.11).

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0 | 1.0 tamamen çevrimdışı; kendi sunucumuz yok. |
| K8 | Tamsayı koordinatlar + MessagePack: dosya platformdan bağımsız; iOS'ta yazılan dosya Android'de bayt düzeyinde aynı anlamı taşır. |
| K11 | 1.0'da her şey cihazda; yetkiler mağazadan yeniden okunur, dosyayla taşınmaz. |
| K12 | Üçüncü taraf SDK yok; ağ yalnızca mağaza faturalandırması (yerel eklenti) ve işletim sisteminin kendi hizmetleri. |
| K14 | Dışa/içe aktarma ebeveyn kapısı arkasında. |
| K15 | Zamanlayıcı yok: çevrimdışıyken "kaçırılan" bir şey yoktur; yalnızca gömülü etkinlik pencereleri cihaz tarihine bakar. |
| Plan §7.4 | Kayıt Capacitor Filesystem'de (uygulama veri dizini); WebView depolaması yalnızca önbellek. |
| Plan §7.5 | (a) kayıt dosyaları OS yedeğine dahil; (b) `.minik` tek dosya, imzalı + checksum; içe aktarmada sürüm + şema + bütçe doğrulaması, mevcut ada otomatik yedeklenir; (c) "Adan bu cihazda saklanır" bilgisi. |
| Plan §7.10 | `.minik` = ziyaret yükünün aynısı (`IslandSnapshot`); içerik manifesti + hash'li paketler uygulama içinde; `RemoteContentService` arayüzü. |
| Plan §14 | Cihaz kaybı riski: OS yedeği + dışa aktarma + açık bilgilendirme + haftalık nazik "yedek al" önerisi. |
| Plan §16 | DoD: uçak modunda tam oynanış; dışa aktar -> başka cihazda içe aktar (iOS <-> Android); OS yedeğinden dönüş; ağ izlemesiyle veri çıkmadığının doğrulanması. |

---

## 3. Kurallar ve akışlar

### 3.1 Uçak modu garantisi

**Özellik x ağ tablosu (1.0)**

| Özellik | Ağ gerekir mi | Not |
|---|---|---|
| İlk açılış, öğretici, ilk 60 dakika | hayır | tüm içerik paketleri uygulamanın içinde |
| İnşa, yükseltme, zanaat, araştırma, keşif (Keşif Balonu 1.1'de Liman ile gelir, docs/10) | hayır | — |
| Yaratım Editörü, Serbest Atölye, pişirme | hayır | — |
| Kayıt, geri al, yedekler, geri yükleme | hayır | — |
| Foto modu, albüm, paylaşım kartı üretimi | hayır | paylaşım sayfasında seçilen hedef uygulama kendi ağını kullanabilir; bu oyunun dışıdır |
| Plan kodu dışa/içe aktarma, QR | hayır | — |
| Örnek adalar, içe aktarılan adayı gezme | hayır | — |
| Ada dışa/içe aktarma (`.minik`) | hayır | — |
| Görevler, koleksiyon, başarımlar, Ada Günlüğü | hayır | — |
| Gömülü mevsim etkinliği, haftalık tema | hayır | cihaz tarihi (§3.3) |
| Sahip olunan ücretli içeriğin kullanımı | hayır | yetki önbelleği (docs/42 §3.5) |
| Dil paketi, yazı tipleri, sesler | hayır | pakette |
| Mağaza: ürün listesi ve fiyatlar | **evet** | yalnızca Ebeveyn alanında; ağ yoksa "şu an ulaşılamıyor" + sahip olunanlar listesi |
| Satın alma, satın alımları geri yükleme | **evet** | mağaza gereği |
| Gizlilik politikası sayfası | yerel kopya var | çevrim içi sürüm bağlantısı Ebeveyn alanında, kapı arkasında |

**1.0'da ağ kullanan her şeyin tam listesi**

| Kullanım | Kim yapar | Ne zaman | Ağ yoksa |
|---|---|---|---|
| Ürün bilgisi / fiyat | StoreKit 2 / Play Billing (yerel eklenti) | mağaza ekranı açılınca | ekran sahip olunanları gösterir |
| Satın alma / geri yükleme | aynı | ebeveyn başlatınca | başlatılamaz; bekleyen işlem sonra uzlaştırılır |
| Yetki yenileme | aynı | açılışta, arka planda, beklemeden | yerel önbellek geçerli |
| Çökme raporu | işletim sistemi / mağaza | OS'in kendi kullanıcı rızasıyla | — |
| Cihaz yedeği | işletim sistemi | OS zamanlar | — |

WebView içinden çıkan ağ isteği sayısı: **0**.

**Garantiyi zorlayan kurallar**

| # | Kural | Nasıl zorlanır |
|---|---|---|
| 1 | Ağ API'leri yasak: `fetch` (yerel varlık yükleyici hariç), `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, uzak `src`/`href` | lint kuralı; yalnızca `packages/platform` içindeki yerel varlık yükleyicisine izin |
| 2 | İçerik Güvenlik Politikası | `default-src 'self'`; `connect-src 'self'`; `img-src 'self' data: blob:`; `script-src 'self'`; satır içi betik ve `eval` yok |
| 3 | WebView gezinme kısıtı | Capacitor yapılandırması: `server.url` yok, `allowNavigation` boş; Android'de düz metin trafik kapalı; iOS'ta ATS istisnası yok |
| 4 | Pakette uzak adres yok | derleme sonrası paket taraması: `http://`, `https://`, `wss://` dizgileri izin listesiyle karşılaştırılır (1.0 izin listesi: yalnızca Ebeveyn alanında gösterilen gizlilik politikası ve destek adresleri) |
| 5 | Bağlantı durumuna bakma yasağı | `navigator.onLine` ve ağ durumu eklentisi `core`, `ui`, `render` katmanlarında lint hatası; yalnızca `services` uyarlayıcıları kullanabilir (1.0'da hiçbiri kullanmaz) |
| 6 | Hiçbir söz (promise) ağa bağlı bekleyemez | servis sözleşme testleri: `Local*/Null*` uygulamalar 50 ms içinde çözülür |
| 7 | Yetki yenileme açılışı bloklamaz | açılış akışı mağaza yanıtını beklemez; yanıt gelirse sonradan uygulanır |
| 8 | Bağımlılık denetimi | üçüncü taraf paket eklemek ADR gerektirir; paket kaynağı ağ API'si taramasından geçer |

**İlk açılış:** uygulama ilk kez uçak modunda açılabilir. Mağaza yanıtı yoksa yetki önbelleği boş başlar (ücretsiz içerik tam); ağ gelince arka planda yenilenir.

### 3.2 Depolama düzeni

Uygulama veri dizini altında (Capacitor Filesystem). Dizin düzeni ve dosya adları docs/39 §3.1'de tanımlıdır; bu tablo yalnızca OS yedeği kapsamını gösterir:

| Dizin | İçerik | OS yedeği |
|---|---|---|
| `minik/slot0/` (`snap-*.mks`, `journal-*.mkj`) | güncel anlık görüntü + son 3 + komut günlüğü | **dahil** |
| `minik/slot0/daily/` | günlük otomatik yedekler (7) | iOS dahil; Android hariç (§3.8) |
| `minik/slot0/named/` | adlandırılmış yedekler, içe aktarma öncesi yedek, çatışma yedeği | iOS dahil; Android hariç |
| `minik/slot0/safety/`, `minik/slot0/corrupt/` | güvenlik yedekleri, bozuk dosya kopyaları | hariç |
| `minik/slot0/photos/` | Ada Günlüğü görselleri (540 px; 1.1) | iOS dahil; Android hariç |
| `minik/media/album/` | foto albümü | **hariç** |
| `minik/cache/` | küçük resim, pişirme, gezilen adalar | hariç |
| `minik/diag/` | tanılama günlüğü, analitik halka tamponu | hariç |
| `minik/device/` | `deviceId`, `installSalt`, yetki önbelleği | **hariç (zorunlu)**; yetki önbelleğinin Android kopyası `osbackup/` içindedir |
| `minik/tmp/` | geçici dosyalar | hariç; açılışta silinir |

WebView depolaması (IndexedDB, localStorage) kalıcı veri için kullanılmaz.

### 3.3 Çevrimdışıyken tarih ve saat

- Oyunda zamanlayıcı yoktur (K15); saat yalnızca gömülü etkinlik pencerelerini (docs/28) ve günlük otomatik yedek sayacını etkiler.
- Etkinlik penceresi cihazın yerel tarihine göre açılır/kapanır. Uçak modunda etkinlik biterse: kalan jetonlar bir sonraki açılışta Sikke'ye çevrilir (docs/28); ağ gerekmez.
- Saat geri alınırsa: `integrity.flags` içine `clock_rollback` yazılır (docs/42 §3.6); oyun davranışı değişmez. Günlük yedek sayacı "son yedekten bu yana en az 1 oturum ve tarih farklı" kuralıyla çalışır; geri alınmış saat yedek spam'i üretmez (günde en çok 1, toplam 7).
- Saat dilimi değişimi: etkinlik penceresi yerel tarihe göre yeniden hesaplanır; pencere bir kez açıldıysa aynı yıl içinde saat dilimi yüzünden yeniden kapanıp açılmaz (pencere durumu kayıtta tutulur).

### 3.4 Ada dışa aktarma

Giriş: Ebeveyn alanı -> "Adamı sakla / taşı" (ebeveyn kapısı arkasında).

| Seçenek | `kind` | İçerik | Ne için |
|---|---|---|---|
| **Yedek (tam)** | `island_full` | `snapshot` + `private` (+ isteğe bağlı Ada Günlüğü görselleri) | cihaz değişimi, güvenlik kopyası |
| **Arkadaşa göster** | `island_snapshot` | yalnızca `snapshot` | başkası kendi cihazında gezsin |

Akış:

1. Seçenek seçilir. "Arkadaşa göster"de ek anahtar: "çizimleri dahil et" (varsayılan: açık; dosya ebeveyn eliyle gidiyor).
2. Yeni bir anlık görüntü yazılır (en güncel durum), dosya işçi iş parçacığında üretilir.
3. Önizleme kartı: küçük resim, ada adı/amblem, boyut, "bu dosya şunları içerir" listesi.
4. Çıkış: sistem paylaşım sayfası (`Share.shareFile`, docs/30 §3.2) veya "Dosyalar'a kaydet".
5. Dosya adı: `minik-ada-YYYYAAGG.minik` (tarih yalnızca dosya adında; ada adı/oyuncu adı dosya adına girmez).
6. Başarıda `lastExportAt` ve `lastExportSeq` kayda yazılır (yedek önerisi bunu kullanır).

Dışa aktarılan dosyada bulunmayanlar: yetki önbelleği, `deviceId`, `installSalt`, albüm, tanılama günlüğü, analitik tamponu, geri al geçmişi, Geri Dönüşüm Kutusu, ebeveyn kapısı durumu. `island_snapshot` türünde ayrıca: `playerId`, envanter, para birimleri, görevler, ayarlar, yerel etiketler (docs/32 §3.1).

### 3.5 Ada içe aktarma

Giriş noktaları: Ebeveyn alanı -> "Ada getir" (dosya seçici) veya başka uygulamadan `.minik` ile "birlikte aç". Her iki yolda da ebeveyn kapısı; geçilmezse geçici kopya silinir.

```
Dosya seçildi -> geçici alana kopyala -> doğrulama hattı (§3.6)
  -> REJECTED: neden + (varsa) "güncelle" yönlendirmesi
  -> OK:
       kind = island_snapshot  -> [Gez]
       kind = island_full      -> [Gez] [Bu cihaza geri yükle]
```

**Gez:** docs/29 §3.4. Oyuncu durumuna dokunulmaz.

**Bu cihaza geri yükle:**

| # | Adım |
|---|---|
| 1 | Karşılaştırma ekranı: "şimdiki ada" ve "dosyadaki ada" kartları (docs/40 §3.5 çatışma kartlarının aynı bileşeni). Uyarılar: dosya daha eski / dosya başka bir adaya ait (`playerId` farklı) / dosya değiştirilmiş olabilir (MAC uyuşmuyor) / N nesne karantinaya alınacak. |
| 2 | Açık onay: "Şimdiki adanın yerine bu gelecek. Şimdiki ada yedeklere kaydedilecek." |
| 3 | Mevcut kaydın yedeği: `slot0/named/` altına "içe aktarma öncesi" (otomatik silinmez; yedek yuvası sınırına sayılmaz, en çok 3 tutulur). |
| 4 | Atomik değiştirme (geçici dosya -> flush -> yeniden adlandır). |
| 5 | Kimlik kuralları: dosyadaki `playerId` benimsenir (cihaz taşıma anlamı); `deviceId` bu cihazınki kalır; `seq = max(yerel seq, dosyadaki vv[deviceId] veya 0) + 1`; `vv` = dosyadaki `vv` + bu cihazın girişi; `lineage`'a `file_restore` eklenir. |
| 6 | Bu cihazın ebeveyn ayarları (`GuardianSettings`, docs/33 §3.2) **korunur**; dosyadakiler yok sayılır. |
| 7 | Yetkiler mağazadan yeniden okunur; dosyadaki ücretli paket tarifleri yetki yoksa "askıda" olur: yerleştirilmiş nesneler kalır ve görünür, yeni kopya yerleştirilemez (docs/42 §3.5). |
| 8 | Çekirdek yeniden başlatılır; ada açılır; sakin "adan geldi" anı. |

Sürüm kuralları:

| Dosya | Uygulama | Sonuç |
|---|---|---|
| `saveVersion` daha eski | — | geçiş zinciri çalışır (docs/39); en az 2 sürüm geriden destek DoD'dadır, pratikte tüm eski sürümler |
| `saveVersion` daha yeni | — | ret `newer_save`; "güncelle" |
| `contentVersion` daha yeni | — | ret `newer_content`; "güncelle" |
| `containerVer` bilinmiyor | — | ret `newer_container` |
| başka platformda üretilmiş | — | fark yok; `header.platform` yalnızca tanılama içindir |

### 3.6 İçe aktarma doğrulama hattı

Saf `core` kodu; istemcide, sahte sunucuda ve 1.5'te Cloud Functions'ta (docs/40 §3.4 adım 4) aynı kod. Sıra sabittir.

| # | Adım | İhlalde |
|---|---|---|
| 1 | Dosya boyutu <= 24 MB | `too_large` |
| 2 | `magic == "MNKA"`, `containerVer` tanınıyor, `kind` geçerli | `not_a_minik` / `newer_container` |
| 3 | Bölüm özetleri (SHA-256) tutuyor | `corrupt` |
| 4 | Kap MAC'i doğrulanıyor | ret **değil**: `unverified` işareti + ebeveyne uyarı (docs/42 §3.6: MAC güvence değil, kurcalama işaretidir) |
| 5 | Deflate açma; çıktı tavanları: `SNAP` 24 MB, `PRIV` 8 MB | `too_large` |
| 6 | MessagePack çözme: derinlik <= 16, tek koleksiyonda <= 65.536 öğe, toplam düğüm <= 2.000.000 | `corrupt` |
| 7 | `saveVersion`/`contentVersion` denetimi -> geçiş zinciri | `newer_save` / `newer_content` / `migration_failed` |
| 8 | Zod şeması (hedef sürümde) | `schema` |
| 9 | Mutlak tavanlar: mantıksal nesne <= 20.000; parsel <= içerik sürümü tavanı; yaratım <= 1.000; çizim <= 60; plan rafı <= 200 | `over_budget` ("1 milyon nesneli kayıt reddedilir, çökmez": plan §9) |
| 10 | Nesne başına doğrulama (aralık, referans, ayak izi, NaN olanaksız ama tür denetimi) | geçersiz nesne **karantinaya**; dosya reddedilmez (plan §7.4) |
| 11 | Makullük (docs/40 §3.6 satır 3–11) | ret değil: bayraklar `integrity.flags`'e |
| 12 | Adlar yerel süzgeçten yeniden (docs/32 §3.6) | ad atılır, amblem kalır |
| 13 | Çizim verisi denetimi | bozuk çizim boş tuvale düşer |

Çıktı: `ImportReport { outcome, kind, header, quarantined, legacyParts, droppedNames, flags, unverified }`.

### 3.7 Ebeveyne açık bilgilendirme ve nazik yedek önerisi

- Ebeveyn alanının ilk ekranında kalıcı satır: **"Adan bu cihazda saklanır. Uygulama silinirse veya cihaz kaybolursa ada da gider. Yedek almak için dokun."**
- Aynı bilgi ilk mağaza ziyaretinde ve ilk dışa aktarmada bir kez daha gösterilir.
- **Yedek önerisi:** koşul = son `.minik` dışa aktarmadan (hiç yoksa ilk açılıştan) bu yana >= 7 takvim günü **ve** >= 60 dk oynama **ve** AS en az 1 artmış veya >= 1 yaratım bitmiş. Koşul sağlanınca: Ebeveyn alanı girişinde küçük rozet + Defter'de tek kart (doğal durakta). Bildirim yok, açılır pencere yok, 7 günde en çok 1 kez; "bir daha önerme" anahtarı var.
- Öneri kartı çocuğa yöneliktir ve metinsizdir: ada + kutu piktogramı + "büyüğüne göster" işareti; dokununca ebeveyn kapısı.

### 3.8 İşletim sistemi yedeği

OS yedeği **güvence değildir** (kullanıcı kapatmış olabilir, kota dolmuş olabilir, zamanlaması OS'e aittir); dışa aktarmanın yerini tutmaz. Amaç: hiçbir şey yapmayan ailenin de cihaz değişiminde adasını büyük olasılıkla bulması.

**iOS (iCloud cihaz yedeği ve bilgisayar yedeği)**

| Kural | Değer |
|---|---|
| Kayıt kökü | `Library/Application Support/minik/` (varsayılan olarak yedeklenir) |
| Yedekten çıkarılanlar | iCloud yedeğine kayıt, yedek geçmişi ve planların tamamı girer (G0 kararı). Yalnızca `media/album/`, `cache/`, `diag/`, `device/`, `tmp/`, `slot0/safety/`, `slot0/corrupt/` dizinlerine "yedekten hariç tut" öz niteliği; her açılışta öz nitelik doğrulanır (dizin yeniden oluşturulursa kaybolur) |
| `Documents/` | kullanılmaz (Dosyalar uygulamasında görünmesin; `UIFileSharingEnabled` kapalı) |
| iCloud Drive / CloudKit / anahtar-değer deposu | **kullanılmaz** (bizim "bulut kaydımız" olurdu; K0) |
| Anahtar Zinciri | `deviceId` için kullanılmaz (öğeler yedekle/aktarımla taşınabilir) |
| Uygulama boşaltma (offload) | veri korunur; ek iş yok |
| Uygulama silme | veri silinir; Ebeveyn alanı bilgisi bunu söyler |

**Android (Otomatik Yedekleme + cihazdan cihaza aktarım)**

| Kural | Değer |
|---|---|
| Bildirim (manifest) | `allowBackup = true`; `fullBackupContent` (Android 11 ve altı) ve `dataExtractionRules` (Android 12+) aynı kümeyi tanımlar |
| Dahil | yalnızca `files/minik/osbackup/`: son anlık görüntü + profil + yetki önbelleği kopyası (G0 kararı; 25 MB sınırı) ve `files/minik/meta.json` |
| Hariç | `files/minik/slot0/` (günlük, yedek geçmişi `daily/`, `named/`, planlar ve `photos/` dahil; bunlar `.minik` dışa aktarma dosyasıyla taşınır), `files/minik/media/`, `files/minik/cache/`, `files/minik/diag/`, `files/minik/tmp/`; `device/` dizini `noBackupFilesDir` altında tutulur (yapı gereği hariç) |
| Kota | uygulama başına 25 MB; hedef yedek kümesi <= 20 MB |
| Şifreleme koşulu | zorunlu tutulmaz (çocuk tabletlerinde ekran kilidi olmayabilir; koşul koymak yedeği tümden kapatır) |
| Özel yedek aracı | yok (varsayılan tam yedek) |
| Cihazdan cihaza aktarım | `dataExtractionRules` içindeki aktarım bölümü bulut bölümüyle aynı dahil/hariç kümesi |

Yapılandırma taslağı (niyet; gerçek dosyalar Faz 10'da yazılır):

```
cloud-backup / device-transfer:
  include  domain=file  path=minik/osbackup/
  include  domain=file  path=minik/meta.json
  exclude  domain=file  path=minik/slot0/
  exclude  domain=file  path=minik/media/
  exclude  domain=file  path=minik/cache/
  exclude  domain=file  path=minik/diag/
  exclude  domain=file  path=minik/tmp/
  (minik/device/ -> noBackupFilesDir, kural gerekmez)
```

**Android yedek kümesi (`osbackup/`)**

G0 kararı (plan §7.4): Android OS yedeği 25 MB sınırlıdır; `osbackup/` yalnızca son anlık görüntünün kopyasını, profili (ayarlar, ebeveyn gevşetmeleri) ve yetki önbelleğinin MAC'li kopyasını tutar; her anlık görüntü yazımından sonra yenilenir. Planlar, yedek geçmişi ve fotoğraflar Android OS yedeğine girmez; `.minik` dışa aktarma dosyasıyla taşınır (Ebeveyn alanı bilgisi bunu söyler). Küme 20 MB'ı aşarsa tanılama günlüğüne ve Ebeveyn alanına ("cihaz yedeği kısmi") yazılır. iOS'ta iCloud yedeği kaydın tamamını kapsar.

**`deviceId` kuralı (kritik):** `deviceId` ve `installSalt` yedeğe **girmemelidir**; girerse iki cihaz aynı `deviceId` ile `seq` üretir ve sürüm vektörü anlamını yitirir (docs/40 §5). Bu yüzden `device/` dizini iki platformda da yedekten hariçtir.

**Yedekten dönüş akışı (ilk açılış)**

| Durum | Tespit | Eylem |
|---|---|---|
| Temiz kurulum | `slot0/` yok, `device/` yok | ilk açılış akışı |
| Normal açılış | ikisi de var | — |
| OS yedeğinden dönüş | `slot0/` var, `device/` yok | yeni `deviceId` + `installSalt`; `lineage`'a `os_restore` (eski `deviceId` ile); kayıt normal doğrulamadan geçer (kayıt MAC'i cihaza bağlı değildir, docs/42 §3.6; aynen doğrulanır); iOS'ta yetki önbelleği (`device/`) yedeğe girmediğinden yetkiler mağazadan okunur; Android'de `osbackup/` kopyasından gelir ve çevrim içiyken sessizce yenilenir; sakin "adan geri geldi" anı |
| `device/` var, `slot0/` yok | veri temizlenmiş / bozulma | `osbackup/`, `slot0/daily/` ve `slot0/named/` denenir (docs/39 açılış sırası: anlık görüntü -> günlük -> önceki anlık görüntü -> günlük yedek -> kurtarma ekranı); hiçbiri yoksa kurtarma ekranı: "Ada getir" (`.minik`) veya yeni başla |

iOS'ta cihazdan cihaza doğrudan aktarımın "yedekten hariç" dosyaları taşıyıp taşımadığı G10'da gerçek cihazla doğrulanır. Taşıyorsa ek önlem: `device/` kaydına satıcı kimliğinin (`identifierForVendor`) `installSalt` ile tuzlanmış özeti yazılır ve açılışta yalnızca **yerel karşılaştırma** için kullanılır (uyuşmazsa "OS yedeğinden dönüş" dalı). Bu değer hiçbir dosyaya, günlüğe veya ağa çıkmaz.

**Kurtarma sırası (plan §7.4'ün 1.0 okuması):** en yeni anlık görüntü -> günlükten ileri sarma -> önceki anlık görüntüler -> günlük yedekler -> adlandırılmış yedekler -> kurtarma ekranı (`.minik` içe aktarma, destek kodu, ham dosyayı dışa aktarma). Plandaki "o da bozuksa bulut" adımı 1.0'da yoktur; 1.5'te adlandırılmış yedeklerden sonra `SyncService.listCloudBackups` eklenir.

### 3.9 İçerik teslimi: `RemoteContentService`

```
interface RemoteContentService {
  capabilities(): { remote: boolean }
  getManifest(): ContentManifest                         // eşzamanlı; açılışta bellekte
  ensurePack(packId: PackId): Promise<Result<PackHandle>>
  checkForUpdates(): Promise<Result<UpdateInfo>>
  getEventCalendar(): EventWindow[]                      // eşzamanlı
  onPackReady(listener: (packId: PackId) => void): Unsubscribe
}
type ContentManifest = { contentVersion, minAppVersion, packs: PackEntry[], events: EventWindow[] }
type PackEntry = { id, hash, size, kind: "core" | "theme" | "event" | "locale" | "paid", required: boolean }
```

**`BundledContentService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | `{remote:false}` |
| `getManifest` | uygulama paketindeki `manifest.json` (derlemede üretilir, hash'li) |
| `ensurePack` | paket uygulamanın içindedir; hash doğrulanır (ilk kullanımda, sonra önbelleklenir); `ok` |
| `checkForUpdates` | `{ok:true, value:{available:false}}`; ağ yok |
| `getEventCalendar` | manifestteki gömülü yıllık takvim |
| `onPackReady` | abone eder; yalnızca tembel yükleme tamamlanınca yayar |

Kurallar:

1. 1.0'da **tüm** paketler (ücretli paketlerin varlıkları dahil) uygulamanın içindedir; satın alma yalnızca yetkiyi açar, indirme yapmaz. Bu sayede satın alınan içerik uçak modunda hemen kullanılır ve ziyaretçi sahip olmadığı içeriği görebilir.
2. Paket hash'i tutmazsa: paket yok sayılır, bağımlı nesneler yer tutucuyla çizilir, tanılama günlüğü (plan §7.8).
3. Manifest biçimi 1.0 ve 1.5'te aynıdır; 1.5'te kaynağı değişir.

**1.5 hedef (`CdnContentService`)**

| Kural | Değer |
|---|---|
| Kaynak | Hosting/CDN: `content/{contentVersion}/manifest.json`, `packs/{hash}.pack` |
| Bütünlük | manifest imzalıdır (açık anahtar uygulamada gömülü); paketler manifestteki hash ile doğrulanır |
| Çekirdek güvencesi | uygulama paketi her zaman tam oynanabilir bir içerik kümesi taşır; CDN yalnızca **ek** içerik getirir; indirilemeyen paket oyunu engellemez |
| İndirme | fark paketleri; arka planda; Wi-Fi tercihi ayarı; disk alanı denetimi |
| Geri alma | yeni manifest doğrulanamazsa önceki manifest kullanılır |
| `minAppVersion` | manifest uygulamadan yeni sürüm istiyorsa o manifest yok sayılır (eski uygulama eski içerikle sürer) |
| Etkinlik takvimi | uzaktan gelen pencereler gömülü takvimin üstüne yazılır; ağ yoksa gömülü takvim geçerli |

### 3.10 Plan §7.10 hazırlık tablosunun bu dosyadaki karşılığı

| Hazırlık | 1.0'da yapılan (somut) | 1.5'te yapılacak |
|---|---|---|
| Ada anlık görüntüsü | `.minik` kabı, `SNAP`/`PRIV` ayrımı, `deriveSnapshot(state, {includeDrawings})` saf fonksiyonu | aynı `SNAP` bölümü `snapshots/` yoluna |
| Salt-okunur ziyaret | örnek adalar ve içe aktarılan dosyalar aynı yükleyiciyle açılıyor | taşıma katmanı |
| İçe aktarma doğrulayıcısı | §3.6, saf `core` | Cloud Functions'ta aynı kod |
| İçerik teslimi | manifest + hash'li paketler + `BundledContentService` | `CdnContentService` |
| Kayıt alanları | `seq`, `vv`, `lineage`, `integrity` her dosyada | aynı dosya yüklenir |
| Testler | `OFF-Cxx`, `IMP-Cxx`, `CNT-Cxx` | gerçek CDN ve backend'de aynı testler |

### 3.11 Çevrim içi dönemde çevrimdışı kuralları (1.5+ hedef)

| İşlem | Çevrimdışıyken |
|---|---|
| Tüm 1.0 oynanışı | aynen çalışır |
| Bulut senkron | bekler; bağlantı gelince bir kez dener (docs/40 §3.4) |
| İnci satın alma ve harcama | kapalı; bakiye son bilinen değerle gösterilir, harcama düğmesi uyur |
| Kazanılan İnci (başarım, koleksiyon) | yerelde "bekleyen kazanım" olarak birikir; çevrim içi olunca sunucu makullük denetimiyle işler |
| Etkinlik görev ilerlemesi | yerelde birikir; ödül teslimi sunucu-otoriter ödüllerde çevrim içi ister (plan §7.5) |
| Arkadaş adası ziyareti | önbellekteki son anlık görüntü varsa gezilir (en çok 5); çıkartma bırakılamaz |
| Yayınlama, şikâyet, arkadaş ekleme | kapalı; kuyruklanmaz |
| Uzaktan içerik | inmiş paketler çalışır; inmemiş olanlar yer tutucu/kilitli silüet |
| Uzaktan yapılandırma | son bilinen değerler |

Kural: çevrimdışı kuyruğa yalnızca **oyuncunun kendi ilerlemesi** girer (senkron, bekleyen kazanım). Başka oyunculara dokunan eylemler (çıkartma, yayın, istek) asla kuyruklanmaz: gecikmeli ve bağlam dışı teslim çocuk güvenliği açısından istenmez.

1.5'te eklenen tek görünür çevrimdışı işaret: Ebeveyn alanındaki senkron durumu ve çevrim içi gerektiren düğmelerin "uyuması". Çocuk HUD'ında "bağlantı yok" uyarısı yine yoktur.

---

## 4. Veri

### 4.1 `.minik` kap biçimi (`containerVer = 1`)

| Ofset | Boyut | Alan |
|---|---|---|
| 0 | 4 | `magic` = ASCII `MNKA` |
| 4 | 1 | `containerVer` = 1 |
| 5 | 1 | `kind`: 1 = `island_full`, 2 = `island_snapshot` |
| 6 | 2 | `flags` (LE): bit0 `PRIV` var, bit1 `JRNL` var, bit2 çizimler dahil |
| 8 | 4 | `headerLen` (LE) |
| 12 | H | `header`: MessagePack, **sıkıştırılmamış** (dosyayı açmadan önizleme kartı çizilebilsin) |
| 12+H | 1 | `sectionCount` |
| ... | her bölüm | `tag` (4 ASCII) + `compLen` (4) + `rawLen` (4) + `sha256` (32, sıkıştırılmış veri üzerinde) + veri |
| son | 32 | `mac`: HMAC-SHA256(uygulama anahtarı, baştan buraya kadar tüm baytlar) |

Bölümler:

| `tag` | İçerik | Kodlama | Türlerde |
|---|---|---|---|
| `SNAP` | `IslandSnapshot` | MessagePack + raw deflate | ikisinde de |
| `PRIV` | özel ilerleme | MessagePack + raw deflate | yalnızca `island_full` |
| `JRNL` | Ada Günlüğü görselleri (dizin + WebP/JPEG baytları) | sıkıştırmasız kap | isteğe bağlı, `island_full` |

Uzantı `.minik`; MIME `application/x-minik-island`; iOS'ta dışa aktarılan tür tanımı ve Android'de dosya açma amaç süzgeci bu uzantı/MIME ile kaydedilir (yalnızca "görüntüle/içe aktar" rolü).

Aynı kap 1.0'da üç yerde kullanılır: dışa aktarma dosyası, gömülü örnek adalar (`kind = island_snapshot`), günlük/adlandırılmış yedekler (`kind = island_full`). Yerel güncel kayıt (docs/39) ayrı zarftır ama `SNAP` ve `PRIV` içerikleri aynı şemalardan türetilir.

### 4.2 Başlık, `IslandSnapshot`, `PRIV`

```json
{
  "header": {
    "kind": "island_full",
    "saveVersion": 3,
    "contentVersion": "1.0.0",
    "appVersion": "1.0.2",
    "platform": "ios",
    "exportedAt": 0,
    "island": {
      "name": { "kind": "picker", "picker": { "adjId": "nick.adj.sunny_01", "nounId": "nick.noun.harbor_01" }, "nameStatus": "picker_ok" },
      "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 }
    },
    "as": 12,
    "playTimeSec": 21600,
    "objectCount": 640,
    "thumb": "<webp, <= 24 KB>"
  },
  "SNAP": {
    "snapshotFormat": 1,
    "island": {
      "parcels": [], "terrain": {}, "paint": {}, "theme": "theme.tropical_01",
      "zones": [{ "cells": [], "ambience": "music" }],
      "objects": [{ "uid": "o_1", "assetId": "deco.garden.bench_01", "pos": [128, 0, 96], "rot": 90, "scale": 4, "colors": [3] }],
      "buildings": [{ "uid": "b_1", "assetId": "bld.home.house", "level": 2, "spec": null, "skin": null }],
      "level": 12, "dayPhase": "sunset"
    },
    "creations": [{ "id": "cr_0012", "name": {}, "parts": [], "graph": [], "anim": [], "bakedHash": "…" }],
    "drawings": [],
    "character": { "parts": {}, "colors": {}, "pose": null },
    "pets": [{ "species": "pet.cat_01", "cosmetics": [] }],
    "residents": [{ "npcId": "npc.visitor_01", "seed": 4411 }],
    "publishablePlans": ["cr_0012"]
  },
  "PRIV": {
    "player": { "playerId": "p_7f3c…", "settings": {} },
    "inventory": { "recipes": [], "materials": {} },
    "wallet": { "currencies": { "cur.soft.sikke": 0, "cur.play.ilham": 0, "cur.premium.inci": 0 } },
    "progress": { "cp": 0, "affinities": {}, "research": [], "quests": {}, "collections": {}, "achievements": {} },
    "plans": [], "outfits": [], "palettes": [],
    "localLabels": { "zones": {}, "pets": {}, "outfits": {}, "backups": {} },
    "sync": { "seq": 412, "vv": {}, "lineage": [] },
    "integrity": { "scheme": "hmac-sha256-v1", "counters": {}, "flags": [] },
    "lastExportAt": 0, "lastExportSeq": 0
  }
}
```

`SNAP` kuralları:

- `zones[].ambience` bölgenin müzik/ambiyans türüdür; bölge **adı** `SNAP`'ta yoktur (`PRIV.localLabels`'tadır).
- `pets[]` adsızdır.
- `island.level` (AS) `SNAP`'tadır (örnek adalar ve ziyaret bütçesi için gerekir); 1.5'te arkadaş kartında **gösterilmez** (docs/29 §3.8).
- `SNAP` tek başına adayı eksiksiz çizmeye yeter: `PRIV` olmadan yüklenebilir.
- `SNAP`'ta `playerId`, `deviceId`, para birimi, envanter, ayar bulunmaz (doğrulayıcı alan beyaz listesiyle denetler).
- `deriveSnapshot(state, { includeDrawings })`: `includeDrawings = false` ise `drawings` boş gelir ve çizim başvuruları "sade" işaretine çevrilir (docs/32 §3.8).

`PRIV` kuralları:

- Yetki önbelleği **yoktur** (mağazadan okunur).
- `player.settings.relaxations` (ebeveyn gevşetmeleri, K14) dosyada bulunur (OS yedeği senaryosu için) ama `.minik` **içe aktarmada** uygulanmaz (§3.5 adım 6).
- `wallet.currencies` içindeki İnci 1.0'da yereldir; 1.5'te yalnızca cüzdan doğuşunda okunur (docs/40 §3.6).

Tam şemalar: docs/47.

### 4.3 Yerel kayıtlar

```json
{
  "DeviceRecord": { "deviceId": "d_a91e…", "installSalt": "<32 bayt>", "createdAt": 0, "vendorCheck": null },
  "ImportReport": {
    "outcome": "ok | rejected", "reason": null, "kind": "island_full",
    "quarantined": 2, "legacyParts": 0, "droppedNames": 1, "unverified": false, "flags": []
  },
  "BackupHint": { "lastExportAt": 0, "lastExportSeq": 0, "lastHintAt": 0, "muted": false }
}
```

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Ağ yokken mağaza açıldı | uçak modu | mağaza yalnızca Ebeveyn alanında | eklenti `offline` | sahip olunanlar gösterilir; satın alma düğmeleri uyur |
| Bir kod yolu ağa bekliyor | hata | lint + sözleşme testleri + uçak modu botu | CI | derleme hatası |
| Dışa aktarma sırasında disk dolu | cihazda yer yok | üretim öncesi alan denetimi (dosya boyutu x 2) | yazma hatası | geçici dosya silinir; "yer yok" piktogramı; oyun kaydı etkilenmez |
| Dışa aktarma sırasında uygulama kapandı | kullanıcı/OS | dosya `tmp/` altında üretilir | açılış temizliği | geçici dosya silinir |
| Paylaşım sayfası iptal | kullanıcı | — | `dismissed` | `lastExportAt` güncellenmez |
| İçe aktarılan dosya kesik | eksik indirme/aktarım | bölüm özetleri | adım 3 | ret `corrupt`; mevcut ada dokunulmaz |
| Dosya değiştirilmiş | elle düzenleme | MAC | adım 4 | uyarıyla devam; şema/bütçe/makullük belirler |
| Sıkıştırma bombası | kötü niyetli dosya | çıktı tavanları, akış halinde açma | adım 5 | ret `too_large` |
| Dev nesne sayısı | kurcalama | mutlak tavanlar | adım 9 | ret `over_budget`; çökme yok |
| Bazı nesneler geçersiz | bozulma, sürüm farkı | nesne başına doğrulama | adım 10 | karantina; ada yüklenir; rapor |
| Geri yükleme yarıda kesildi | süreç öldürüldü | atomik değiştirme; önce yedek | açılışta geçici dosya | ya eski ya yeni kayıt tam; yarım durum yok |
| Yanlışlıkla eski dosya geri yüklendi | kullanıcı | karşılaştırma ekranı + "daha eski" uyarısı | — | "içe aktarma öncesi" yedeğinden geri dön |
| OS yedeği kotası aşıldı (Android) | büyük ada + günlük görselleri | yedek kümesi bütçesi | küme boyutu ölçümü | sıralı çıkarma; Ebeveyn alanında "kısmi" bilgisi |
| OS yedeğinden dönen kayıt daha yeni uygulama sürümünden | eski uygulama sürümü kurulu | — | `saveVersion` | salt-okunur uyarı + "güncelle" (plan §7.4); asla üzerine yazılmaz |
| `deviceId` yedekle geldi | yanlış yapılandırma / aktarım davranışı | hariç tutma + yerel satıcı kimliği denetimi | açılış karşılaştırması | yeni `deviceId`; `lineage` |
| "Yedekten hariç" öz niteliği kayboldu (iOS) | dizin yeniden oluşturuldu | her açılışta yeniden ayarla | öz nitelik okuma | yeniden ayarlanır |
| İçerik paketi hash'i tutmuyor | paket bozulması | derlemede ve ilk kullanımda hash | `ensurePack` | yer tutucu; tanılama |
| Saat geri alındı | kullanıcı | zamanlayıcı yok | tarih karşılaştırması | bayrak; oyun değişmez |
| Depolama WebView tarafından temizlendi | OS bellek/depolama baskısı | kalıcı veri WebView depolamasında tutulmaz | — | etkilenmez |
| Kurtarma ekranına düşüldü | tüm yerel kopyalar bozuk | çok katmanlı yedek | açılış sırası | `.minik` içe aktar / ham dosyayı dışa aktar + destek kodu / yeni başla |

---

## 6. Test ve kabul ölçütleri

**Uçak modu (`OFF-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| OFF-C01 | İlk 60 dakika botu, tüm ağ istekleri engellenmişken (Playwright: çevrimdışı bağlam + tüm rotalar iptal) baştan sona tamamlanır |
| OFF-C02 | Aynı koşuda WebView'dan denenen ağ isteği sayısı 0 (istek günlüğü) |
| OFF-C03 | Tüm `Local*/Null*/Bundled*` servis yöntemleri 50 ms içinde çözülür |
| OFF-C04 | Paket taraması: izin listesi dışı uzak adres yok |
| OFF-C05 | Lint: yasak ağ API'si ve `navigator.onLine` kullanımı 0 |
| OFF-C06 | Gerçek cihaz, uçak modu, temiz kurulum: ilk açılış <= soğuk açılış bütçesi; oynanış tam (iOS ve Android min cihaz) |
| OFF-C07 | Gerçek cihaz, ağ açık, vekil sunucuyla izleme: 30 dk oynanışta uygulama sürecinden mağaza/OS dışı istek 0 (plan §16) |
| OFF-C08 | Uçak modunda etkinlik bitişi: jeton dönüşümü sonraki açılışta doğru (plan §9 kenar senaryosu) |

**İçe/dışa aktarma (`IMP-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| IMP-C01 | Gidiş-dönüş: dışa aktar -> temiz cihazda geri yükle -> durum hash'i eşit (`deviceId`, `seq`, `lineage`, yetki önbelleği hariç) |
| IMP-C02 | iOS -> Android ve Android -> iOS gidiş-dönüş eşit |
| IMP-C03 | `island_snapshot` dosyasında `PRIV` yok ve `SNAP` alan beyaz listesini geçiyor (bayt taraması: `playerId`, `deviceId` yok) |
| IMP-C04 | Her ret kodu için altın dosya; doğrulayıcı doğru kodu dönüyor |
| IMP-C05 | Bulanıklaştırma: rastgele bozulmuş 10.000 dosya -> istisna yok, tavan üstü tahsis yok, mevcut kayıt bayt-eşit |
| IMP-C06 | 1 milyon nesneli dosya -> `over_budget`, <= 2 sn, çökme yok |
| IMP-C07 | Geri yüklemenin her yazma adımında süreç öldürme -> açılışta ya eski ya yeni kayıt tam |
| IMP-C08 | Her eski `saveVersion` altın dosyası içe aktarılıyor (geçiş zinciri) |
| IMP-C09 | Daha yeni `saveVersion`/`contentVersion` -> ret, mevcut kayıt dokunulmamış |
| IMP-C10 | Geri yükleme sonrası cihazın `GuardianSettings` değeri değişmemiş |
| IMP-C11 | MAC'i bozulmuş ama bölüm özetleri doğru dosya -> uyarıyla kabul, `unverified` işaretli |
| IMP-C12 | Geçersiz nesneler karantinada, geri kalan ada yüklü |

**OS yedeği (elle, cihazda; G10)**

| Senaryo | Ölçüt |
|---|---|
| iOS: iCloud yedeği -> cihazı sıfırla -> geri yükle | ada geri geldi; yeni `deviceId`; albüm yok (beklenen) |
| iOS: cihazdan cihaza doğrudan aktarım | ada geldi; `deviceId` davranışı belgelendi; gerekiyorsa yerel satıcı kimliği denetimi devrede |
| Android: bulut yedeği -> yeni cihaz | aynı |
| Android: cihazdan cihaza aktarım | aynı |
| Android: yedek kümesi > 20 MB sentetik | sıralı çıkarma çalışıyor; `save/` yedekte |
| Eski uygulama sürümü + yeni kayıt | salt-okunur uyarı; üzerine yazma yok |

**İçerik (`CNT-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| CNT-C01 | `getManifest` eşzamanlı ve her pakette hash var |
| CNT-C02 | Bozuk paket -> yer tutucu, oyun sürer |
| CNT-C03 | (sahte CDN) imzası geçersiz manifest yok sayılır, önceki manifest kullanılır |
| CNT-C04 | (sahte CDN) indirme ortasında kopma -> kısmi paket kullanılmaz |

**Kabul ölçütleri (1.0)**

1. OFF-C01–C08, IMP-C01–C12, CNT-C01–C02 yeşil.
2. OS yedeği senaryolarının altısı da geçti ve sonuçları belgelendi.
3. Ebeveyn alanında "Adan bu cihazda saklanır" bilgisi ve dışa aktarma girişi var.
4. 5.000 nesneli adanın tam yedeği min cihazda <= 3 sn'de üretiliyor, dosya <= 1,5 MB (Ada Günlüğü hariç).
5. İçe aktarma doğrulaması 5.000 nesnede min cihazda <= 1,5 sn.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/39 | kayıt zarfı, anlık görüntü yazımı, yerel yedekler, geçiş zinciri, açılış kurtarma sırası |
| docs/40 | `vv`/`seq`/`lineage`, makullük doğrulayıcısı, çatışma kartı bileşeni, bulut yedekler |
| docs/42 | kap MAC'i, `integrity`, yetki önbelleği, ebeveyn kapısı, ayrıştırıcı sertleştirme |
| docs/29 | ziyaret modu, örnek adalar |
| docs/30 | `ShareGateway`, plan zarfı (ayrı biçim) |
| docs/32 | `SNAP`/`PRIV` ayrımında yerel etiketler, adların yeniden süzülmesi, çizimler |
| docs/33 | `GuardianSettings`, "Verilerimi sil" |
| docs/28 | gömülü etkinlik takvimi, çevrimdışı etkinlik bitişi |
| docs/48 | içerik derleme hattı, manifest üretimi |
| docs/46 | platform katmanı (Filesystem, Lifecycle), servis kaydı, lint kuralları |
| docs/63 | Ada Günlüğü görselleri |
| docs/47 | `IslandSnapshot`, `ImportReport`, kap başlığı şemaları |
| docs/64 | yayın kontrol listesi: uçak modu, ağ izleme, yedek testleri |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kap `magic` / sürüm | `MNKA` / 1 | — |
| Dosya boyutu tavanı | 24 MB | — |
| Deflate çıktı tavanı | `SNAP` 24 MB, `PRIV` 8 MB | — |
| MessagePack sınırları (ada) | derinlik 16; koleksiyon 65.536; toplam düğüm 2.000.000 | — |
| Mutlak mantıksal nesne tavanı | 20.000 | 1.0; plan 10k+ hedefini 2.0'a bırakır; docs/37 ile uzlaştırılır |
| Mutlak yaratım tavanı | 1.000 | docs/14 ile uzlaştırılır |
| Başlık küçük resmi | <= 24 KB WebP | — |
| Tam yedek hedef boyutu | <= 1,5 MB (5.000 nesne) | kayıt boyutu bütçesi (docs/39) ile doğrulanır |
| Yedek üretim süresi | <= 3 sn (min cihaz, 5.000 nesne) | cihazda ölçülür |
| İçe aktarma doğrulama süresi | <= 1,5 sn (min cihaz, 5.000 nesne) | cihazda ölçülür |
| "İçe aktarma öncesi" yedek | en çok 3 | — |
| OS yedek kümesi hedefi | <= 20 MB (Android kotası 25 MB) | cihazda doğrulanır |
| OS yedeğine giren günlük yedek | en yeni 2 | — |
| OS yedeğine giren adlandırılmış yedek | en yeni 3 | — |
| Yedek önerisi koşulu | >= 7 gün ve >= 60 dk oynama ve ilerleme | plan §14 "haftalık" |
| Yedek önerisi sıklığı | 7 günde en çok 1 | — |
| Servis çözülme süresi (yerel) | <= 50 ms | sözleşme testi |
| Ağ izleme testi süresi | 30 dk oynanış | plan §16 |
