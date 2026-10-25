# 30 — Paylaşım

> Kapsam: **1.0** = sistem paylaşım sayfası (ebeveyn kapısı arkasında), paylaşım kartı şablonları, çevrimdışı plan kodu (metin / QR / dosya), plan içe aktarma doğrulayıcısı. **1.1–1.2** = yörünge klibinin paylaşımı, yeni kart şablonları. **Çevrim içi (1.5)** = arkadaşlara plan yayınlama. **1.6** = herkese açık adalar için derin bağlantı. **2.0** = plan pazarı (yalnızca Sikke; bu dosyanın kapsamı dışında).

---

## 1. Amaç ve ilkeler

1. **Kırpma gerekmez.** Oyuncu tek dokunuşla paylaşılmaya hazır, doğru oranda, markalı bir görsel elde eder.
2. **Tek çıkış kapısı.** Oyundan dışarı çıkan her şey (görsel, plan kodu, dosya) tek bir yoldan geçer: `ShareGateway` -> ebeveyn kapısı -> sistem paylaşım sayfası. Hiçbir sosyal ağ SDK'si yoktur.
3. **Dışarı çıkan içerik denetlenebilir.** Ebeveyn, paylaşım sayfası açılmadan önce tam olarak neyin çıkacağını önizlemede görür.
4. **Paylaşım kişisel veri üretmez.** Görselde ve plan kodunda oyuncu kimliği, cihaz kimliği, konum, zaman damgası (EXIF dahil) bulunmaz.
5. **İçe gelen her şey güvenilmezdir.** Plan kodu, QR ve dosya; boyut, biçim, şema, bütçe ve ad süzgecinden geçmeden duruma yazılmaz.
6. **Paylaşım ödüle bağlanmaz.** "Paylaş, Sikke kazan" yoktur. İlk paylaşım kartının oluşturulması bir "Vay!" anıdır (14) ve Ada Defteri'ne yapışır; kartın gerçekten dışarı gönderilip gönderilmediği ölçülmez ve ödüllendirilmez.
7. **Aynı doğrulayıcı.** 1.0'daki plan içe aktarma doğrulayıcısı saf `core` kodudur; 1.5'te Cloud Functions içinde aynen çalışır.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0, K10 | 1.0'da tek sosyal çıkış: foto / kart / plan kodu. Sunucu yok, kısa kod yok, bağlantı yok. |
| K2 | Kart oranları cihazdan bağımsız: 9:16, 1:1, 4:5, 16:9. |
| K6, plan §4.9 | Plan = MessagePack + deflate; 150 parça yaklaşık 2–4 KB. |
| K8 | Plan içindeki tüm konum/açı/ölçek tamsayıdır; içe aktarmada aralık denetimi yapılır. |
| K12 | Sosyal ağ SDK'si yok; yalnızca sistem paylaşım sayfası. |
| K14, plan §5.4 | Dışa paylaşım ve içe/dışa aktarma ebeveyn kapısı arkasındadır. Kartta tıklanabilir dış bağlantı yoktur. |
| K17 | Kart metinleri ICU anahtarlarıdır; cümle parçalardan birleştirilmez. |
| K18 | Kartın kimliği amblemle de taşınabilir; yazısız kart şablonu vardır. |
| K19 | Kart süslemeleri ve filigran oyunun geometri dilinden üretilir. |
| Plan §3.13 (G0) | 1.0'da kartta yalnızca oyun adı + amblem; bağlantı/URL/mağaza bağlantısı yok; derin bağlantı 1.5+. QR yalnızca gösterilir; QR okuma ve kamera izni 1.0'da yok. |
| Plan §7.10 | Plan paylaşımı çevrimdışı kod/QR/dosya; içe aktarma doğrulayıcısı 1.5'te sunucuda da çalışır. |

---

## 3. Kurallar ve akışlar

### 3.1 Kapsam çizgisi

| Öğe | 1.0 | 1.1–1.2 | 1.5 | 1.6 |
|---|---|---|---|---|
| Fotoğrafı oyun içi albüme kaydetme | var, kapısız | var | var | var |
| Fotoğraf/kartı cihaz galerisine kaydetme | var, ebeveyn kapısı | var | var | var |
| Sistem paylaşım sayfası | var, ebeveyn kapısı | var | var | var |
| Paylaşım kartı şablonları | 8 şablon | +mevsim şablonları | var | var |
| Plan kodu: metin (kopyala/yapıştır) | var | var | var | var |
| Plan kodu: QR (tek kare / çok kare) | var | var | var | var |
| Plan dosyası `.minikplan` | var | var | var | var |
| Yörünge klibi paylaşımı | yok | var (docs/31) | var | var |
| Arkadaşlara plan yayınlama | yok | yok | var | var |
| Derin bağlantı | yok | yok | yok | var (yalnızca `public` adalar) |
| Kısa paylaşım kodu (sunucuda saklanan) | yok | yok | var (arkadaş çemberi) | var |

### 3.2 Dışa paylaşım akışı (1.0)

```
[Foto modu çıktısı | Yaratım kartı | Plan]
   -> "Paylaş" düğmesi (kâğıt uçak piktogramı)
   -> Önizleme: tam olarak çıkacak görsel/kod
   -> Ebeveyn kapısı (docs/42 §3.3; son 5 dk içinde geçildiyse atlanır)
   -> Çıkış seçimi:  [Galeriye kaydet] [Paylaş...] [Dosya olarak kaydet]
   -> Platform çağrısı (Share / Filesystem)
   -> Dönüş: başarılı / iptal / hata  -> nötr geri bildirim
```

Kurallar:

1. Ebeveyn kapısı **önizlemeden sonra**, platform çağrısından önce gelir. Çocuk kartı oluşturup albüme kaydedebilir; cihazdan dışarı çıkarmak için yetişkin gerekir.
2. Kapı başarısız olursa kart kaybolmaz; oyun içi albümde "paylaşılmayı bekleyenler" rafında durur.
3. Paylaşım sayfası iptal edilirse hata gösterilmez. iOS ve Android paylaşım sayfaları seçilen hedefi güvenilir biçimde bildirmediğinden "hangi uygulamaya paylaşıldı" bilgisi tutulmaz ve sorulmaz.
4. Paylaşım metni (görselin yanındaki yazı) 1.0'da **boştur**: görsel tek başına gider. Mağaza bağlantısı eklenmez (dış bağlantı yasağı). Oyun adı görselin içindedir.
5. Görsel dosyası geçici dizine yazılır, paylaşım dönüşünde ve her açılışta silinir.
6. Görselden tüm üst veri çıkarılır: EXIF, GPS, cihaz modeli, yazılım etiketi, oluşturma zamanı yazılmaz.
7. Dosya adı nötrdür: `minik-ada-kart-0001.png`. Ada adı veya takma ad dosya adına girmez.

**`Share` platform arayüzü (docs/46 platform katmanı)**

```
interface Share {
  canShare(kind: "image" | "file" | "text"): boolean
  shareImage(input: { path: string, mime: "image/png" | "image/jpeg" }): Promise<Result<ShareOutcome>>
  shareFile(input: { path: string, mime: string, displayName: string }): Promise<Result<ShareOutcome>>
  copyText(text: string): Promise<Result<void>>          // pano
  saveToGallery(input: { path: string }): Promise<Result<void>>   // yalnızca ekleme izni
}
type ShareOutcome = "completed" | "dismissed" | "unknown"
```

| Uygulama | Davranış |
|---|---|
| iOS | `UIActivityViewController`; galeri için yalnızca ekleme izni (tam kitaplık erişimi istenmez) |
| Android | `ACTION_SEND` + `FileProvider`; galeri için `MediaStore` (Android 10+ izin gerektirmez) |
| Web sahtesi | `navigator.share` varsa onu, yoksa indirme; testte çağrıları kaydeder |

`ShareGateway` (services katmanı) `Share`'i sarar: önizleme üretir, ebeveyn kapısını çağırır, üst veriyi temizler, geçici dosyayı yönetir, analitik olayını yazar (docs/43: `share_card_create`, `share_gate_pass`, `share_sheet_open`).

### 3.3 Paylaşım kartı şablonları

Kart = foto modu çıktısı (veya otomatik çekilen kare) + şablon katmanı. Şablon bir **veri tanımıdır** (`content/share/cards/*.json`); yeni şablon = yeni tanım, kod yok.

| Kimlik | Konu | Otomatik kare | Başlık anahtarı (Türkçe karşılığı) | Oranlar |
|---|---|---|---|---|
| `share.card.island_welcome_01` | tüm ada | genel bakış kamerası, eğim 45°, gün batımı | "{islandName}" + alt satır "Hoş geldin" | 9:16, 1:1, 4:5, 16:9 |
| `share.card.creation_made_01` | tek yaratım | yaratıma odak, 35° yörünge, nötr zemin | "Ben yaptım" + alt satır "{creationName}" | 9:16, 1:1, 4:5 |
| `share.card.character_01` | karakter | yakın plan, seçili poz | "{islandName}" (alt satır yok) | 9:16, 1:1, 4:5 |
| `share.card.zone_01` | etiketli bölge | bölge sınır kutusuna sığdırılmış | "Minik köşem" | 9:16, 1:1, 16:9 |
| `share.card.before_after_01` | Ada Günlüğü 2 kare | günlükten iki kayıt yan yana/alt alta | "Bir zamanlar / Şimdi" | 9:16, 1:1 |
| `share.card.plan_qr_01` | plan + QR | yaratım render'ı + QR (tek kare sığıyorsa) | "Sen de kur" + "{creationName}" | 9:16, 1:1 |
| `share.card.milestone_01` | AS / Usta İşi / koleksiyon sayfası | kutlama karesi | "Yeni bir adım" | 9:16, 1:1 |
| `share.card.emblem_only_01` | yazısız | herhangi bir kare | yazı yok; amblem + oyun işareti | 9:16, 1:1, 4:5, 16:9 |

**Şablon kuralları**

1. **Ek almayan cümle.** Değişken, Türkçe ek gerektirecek konuma konmaz. "Gökhan'ın Adasına Hoş Geldin" kalıbı kullanılmaz (iyelik ve yönelme ekleri ada göre değişir, K17 cümle birleştirmeyi yasaklar). Değişken kendi satırında yalın durur; sabit cümle ayrı satırdadır.
2. Değişkenler yalnızca paylaşılabilir metin yüzeylerinden gelir: `islandName`, `creationName` (docs/32 §3.1). Yerel etiketler karta giremez.
3. Değişkenin `nameStatus` değeri `local_ok` veya `picker_ok` değilse ya da cihaz Çocuk Modundaysa yazı yerine **amblem** basılır; şablonun amblemli düzeni her şablonda zorunludur.
4. Güvenli alan: her oranda kenarlardan %6 boşluk; 9:16'da üst %12 ve alt %18 bölgeye önemli öğe konmaz (hedef uygulamaların arayüz bindirmeleri).
5. Yazı: en çok 2 satır + otomatik küçültme; taşma yerleşim taramasında denetlenir (docs/45).
6. Filigran: sağ altta oyun işareti (piktogram) + "Minik Ada" yazısı. Aç/kapa foto modu ayarıdır (docs/31 §3.9); varsayılan açık. Filigran tıklanabilir bağlantı değildir.
7. Çıktı çözünürlüğü docs/31 §3.10 tablosundaki ön ayarlardan gelir; kart katmanı 2B tuvalde hedef çözünürlükte birleştirilir.
8. Renk: şablon palet dışı renk kullanamaz (stil doğrulayıcı, docs/35).
9. Şablon başlıkları önceden yazılmış cümlelerdir; oyuncu başlığı **seçer**, yazmaz (docs/31 §3.8).

**Örnek şablon tanımı**

```json
{
  "id": "share.card.creation_made_01",
  "ver": 1,
  "ratios": ["9:16", "1:1", "4:5"],
  "autoShot": { "preset": "photo.preset.orbit_focus_01", "phase": "day" },
  "layers": [
    { "type": "photo", "fit": "cover" },
    { "type": "band", "anchor": "bottom", "heightPct": 22, "paletteIndex": 3, "cornerRadius": 28 },
    { "type": "text", "key": "share.card.creation_made_01.title", "anchor": "band.top", "maxLines": 1, "style": "title" },
    { "type": "name", "source": "creationName", "fallback": "emblem", "anchor": "band.center", "maxLines": 1, "style": "subtitle" },
    { "type": "watermark", "anchor": "bottom-right" }
  ],
  "unlock": { "type": "always" }
}
```

### 3.4 Plan paylaşımı: üç taşıyıcı, tek zarf

Plan (Blueprint, docs/14) tek bir ikili **zarfa** konur; metin kodu, QR ve dosya aynı zarfın üç taşıyıcısıdır.

**Zarf (`MNKP`)**

| Bölüm | Boyut | İçerik |
|---|---|---|
| `magic` | 4 bayt | ASCII `MNKP` |
| `envVer` | 1 bayt | zarf sürümü, 1.0'da `1` |
| `flags` | 1 bayt | bit0: çizim verisi var; bit1: hareketli parça var; bit2: iç içe modül var |
| `payloadLen` | 4 bayt (LE) | sıkıştırılmış yük uzunluğu |
| `payload` | değişken | MessagePack(Blueprint) + raw deflate |
| `crc32` | 4 bayt (LE) | `magic..payload` üzerinde CRC-32 |

Zarfta **bulunmayanlar:** `playerId`, `deviceId`, zaman damgası, küçük resim (alan kazanmak ve güvenilmez görsel taşımamak için; küçük resim alıcıda yeniden üretilir), pişmiş mesh (alıcıda yeniden pişirilir).

**Taşıyıcılar**

| Taşıyıcı | Biçim | Ne zaman | Sınır |
|---|---|---|---|
| Metin kodu | `MNK1.` + Base64url(zarf), dolgusuz | her zaman; **kopyala/yapıştır** içindir, elle yazılmaz | en çok 24.000 karakter |
| QR tek kare | yukarıdaki metin, bayt kipinde, hata düzeltme M | metin <= 1.000 karakter | QR sürümü <= 27 |
| QR çok kare | kare başına `MNK1/<k>/<n>/<crc8>/` + metnin dilimi; ekranda 4 kare/sn dönen dizi | metin > 1.000 karakter | en çok 8 kare |
| Dosya | zarfın kendisi, uzantı `.minikplan`, MIME `application/x-minik-plan` | her zaman; büyük planlar için tek güvenilir yol | en çok 64 KB |

Seçim kuralı (dışa aktarma ekranında otomatik): metin <= 1.000 karakter ise üç taşıyıcı da sunulur. 1.000–8.000 karakter arası: metin + çok kare QR + dosya. 8.000 üstü: metin + dosya (QR sunulmaz). Arayüz taşıyıcıyı piktogramla gösterir (pano, kare desen, kâğıt).

Boyut beklentisi: 40 parçalık yaratım yaklaşık 0,7–1,2 KB -> çoğu tek QR'a sığar. 150 parça yaklaşık 2–4 KB -> 4–6 kare. 300 parça (v1.2) -> dosya veya metin.

**Plan QR'ının kartta kullanımı:** `share.card.plan_qr_01` yalnızca tek kareye sığan planlarda sunulur; sığmıyorsa şablon listede görünmez ve dosya paylaşımı önerilir.

### 3.5 Plan dışa aktarma akışı

1. Atölye plan rafı veya yaratım bağlam halkası -> "Paylaş".
2. Ön koşul denetimi: yaratım "Bitir" durumunda (taslak plan dışa aktarılamaz; desteksiz parça olabilir).
3. Ad denetimi: `nameStatus` uygun değilse zarfa ad yazılmaz, yalnızca amblem yazılır.
4. Zarf üretilir (worker), taşıyıcı seçenekleri gösterilir.
5. Ebeveyn kapısı.
6. Seçilen taşıyıcı: `copyText` / QR ekranı (yalnızca ekranda gösterme; kapı yine gerekir, çünkü karşı cihaza veri çıkar) / `shareFile` / kart.

### 3.6 Plan içe aktarma akışı

Giriş noktaları (hepsi Dünya -> "Plan getir", ebeveyn kapısı arkasında):

| Giriş | Yol | İzin |
|---|---|---|
| Panodan yapıştır | "Yapıştır" düğmesi; pano yalnızca bu dokunuşta okunur | izin gerekmez (iOS yapıştırma bildirimi çıkar) |
| QR tara (1.5+) | kamera önizlemesi; çok karede ilerleme halkası (k/n) | kamera izni, ilk kullanımda, kapı arkasından. 1.0'da yok (G0: QR yalnızca gösterilir) |
| QR görselinden (1.5+) | sistem foto seçici ile görsel seç | izin gerekmez; 1.0'da yok (QR okuma yok) |
| Dosya aç | sistem dosya seçici veya başka uygulamadan "birlikte aç" | izin gerekmez |

Başka uygulamadan `.minikplan` ile açılış: uygulama açılır, dosya geçici alana kopyalanır, **ebeveyn kapısı** gösterilir; geçilmezse dosya silinir.

**Doğrulama hattı (sıra sabittir; ilk hatada durur)**

| # | Adım | Ret nedeni kodu |
|---|---|---|
| 1 | Taşıyıcı sınırı: metin <= 24.000 kr, dosya <= 64 KB, QR kare sayısı <= 8 | `too_large` |
| 2 | Önek/`magic` ve `envVer` tanınıyor | `not_a_plan` / `newer_envelope` |
| 3 | CRC-32 tutuyor (çok karede ayrıca kare başı crc8) | `corrupt` |
| 4 | Deflate açma, çıktı tavanı 512 KB (sıkıştırma bombası koruması) | `too_large` |
| 5 | MessagePack çözme: derinlik <= 8, dizi/harita öğe sayısı <= 4.096, dize <= 256 bayt | `corrupt` |
| 6 | Zod şeması (`Blueprint`, docs/47) | `schema` |
| 7 | `formatVer` <= desteklenen; `contentVer` <= uygulama içerik sürümü | `newer_format` / `newer_content` |
| 8 | Aralık denetimi: konumlar boyut kutusu içinde, açı 0–359, ölçek sınıfına uygun adım, renk/palet indeksleri aralıkta | `out_of_range` |
| 9 | Varlık çözümleme: aynı sürüm -> remap -> miras mesh -> yer tutucu (plan §4.9). Hiçbir varlık "bilinmiyor" diye planı düşürmez | — (uyarı: `legacy_parts`) |
| 10 | Bütçe: parça sayısı <= mutlak teknik tavan, boyut kutusu, hareketli parça <= 8, modül iç içelik derinliği <= 3 | `over_budget` |
| 11 | Bağlantı grafı: kenarlar var olan parçalara işaret ediyor; destek BFS'i; döngüsel modül başvurusu yok | `bad_graph` |
| 12 | Çizim verisi: 64x64, palet indeksleri geçerli, çizim sayısı <= 8 | `bad_drawing` |
| 13 | Ad: yerel süzgeç (docs/32 §3.5) -> geçmezse ad atılır, amblem kalır; Çocuk Modunda ad her durumda gizlenir | — (uyarı: `name_dropped`) |
| 14 | `hash` yeniden hesaplanır; zarftaki değerle uyuşmuyorsa plan yine kabul edilir ama `hash` yerel değerle değiştirilir | — |
| 15 | Yeniden pişirme + küçük resim üretimi (worker) | `bake_failed` |

Sonuç ekranı (resimli): planın önizlemesi, parça sayısı, **eksik tarifler listesi** ("3 parça eksik" + her eksik için açan şeyin resmi, plan §4.9), miras parça uyarısı. Düğmeler: "Rafa koy" / "Vazgeç".

Kabul edilen plan plan rafına `origin: "imported"` ile yazılır. Rafa koymak her zaman serbesttir; adaya **kurma** şartları (tarif sahipliği, Atölye bütçesi) docs/14'tedir. İçe aktarılan plan Serbest Atölye'de bedelsiz açılabilir.

**Desteksiz parça içeren plan** (adım 11'de BFS ile erişilemeyen parça): reddedilmez; "taslak" olarak rafa girer, editörde mor hayaletlerle açılır (plan §4.4 davranışı).

### 3.7 Ada dosyası (`.minik`) paylaşımı

Ada yedeği/anlık görüntüsü dışa/içe aktarma docs/41'in konusudur. Bu dosyadaki `ShareGateway` aynı kapıdan geçirir; fark yalnızca MIME (`application/x-minik-island`) ve boyuttur.

### 3.8 Oyun içi albüm ve galeri

- Foto modu çıktıları önce **oyun içi albüme** düşer (docs/31 §3.11). Albümden silmek cihaz galerisindeki kopyayı etkilemez.
- "Galeriye kaydet" ebeveyn kapısı arkasındadır: görsel cihazın ortak alanına çıktığı an oyunun denetiminden çıkar.
- Galeri kaydı için yalnızca **ekleme** izni istenir; kitaplık okunmaz.

### 3.9 Çevrim içi dönem hedef tasarımı (1.5+)

| Öğe | Tasarım |
|---|---|
| Arkadaşlara plan yayınlama (1.5) | Plan zarfı `plans-incoming/{playerId}/{planId}.minikplan` yoluna yüklenir (Storage kuralı: sahip + `publishPlans` onayı + 64 KB + `application/x-minik-plan` + kitle üst verisi) -> Storage tetikleyicisi `planPublish` §3.6 hattının 1–14 adımlarını **aynı kodla** koşturur -> ad sunucu süzgecinden geçer -> `publishedBlueprints/{planId}` üst verisi yazılır -> yalnızca ONAYLI plan yalnızca arkadaşlara görünür. İstemcinin gönderdiği küçük resim kullanılmaz; sunucu veya alıcı üretir. Ayrıntı §3.9.1. |
| Kısa kod (1.5) | 10 karakterli, sunucuda saklanan plan kimliği; yalnızca arkadaş çemberinde çözülür. Çevrimdışı zarf biçimi değişmeden kalır ve her zaman çalışır. |
| Derin bağlantı (1.6) | Yalnızca `adult` doğrulanmış profilin `public` adası için. Bağlantı = tahmin edilemez 128 bit belirteç; sahibi tek dokunuşla iptal eder; iptalde eski bağlantı `not_found` döner. Çocuk profili için bağlantı üretilemez. Bağlantıdan açılan uygulama ziyaret öncesi ebeveyn kapısı gösterir (dış kaynaktan gelen içerik). |
| Kartta bağlantı/QR (1.6) | Yalnızca derin bağlantısı olan adalarda, isteğe bağlı. |
| Yayın hız sınırı | hesap yaşı >= 7 gün; günde 5 plan yayını (docs/33 §3.6) |
| Geri çekme | sahibi anında geri çeker; arkadaşların raflarına **zaten kaydedilmiş** kopyalar kalır (yerel veri); sunucudaki kopya silinir |

`SocialService` tarafındaki plan yayın yöntemleri (`publishPlan`, `unpublishPlan`, `listPublishedPlans`, `listFriendPlans`) 1.0'da tanımlı, `LocalSocialService`'te `unavailable` (listeler boş) döner (docs/29 §3.5 kuralları geçerli). Kapasite bayrağı `publishPlans` (çevrim içi + yayın onayı).

#### 3.9.1 Plan yayını: uygulama (B4, `VITE_ONLINE` + `online.publish` arkasında)

**Akış (istemci):** Dünya > Planlar > "Yayınla" (`online.publish` paneli) -> plan seç -> önizleme (küçük resim YEREL üretilir, `-<yaratımId>` ref'i; sunucuya gitmez, SHR-C05) -> yayınla -> durum: **bekliyor / yayında / reddedildi / inceleniyor** (inceleniyor = şikâyetle gizlenen plan, bekleme değil; Dünya'da durum; bildirim yok, bekleyen planda panel 4 sn'de bir yoklar) -> "Kaldır" (anında). Fotoğraf incelemesindeki "çevrim içi paylaş" düğmesi aynı akışı açar: Çevrim içi paylaş düğmesinde fotoğrafın kendisi sunucuya GİTMEZ; yalnızca ayrı "vitrine gönder" düğmesi (Haftalık vitrin, B5, docs/28 §3.7.1) oyun içi ham çekimi ≤ 640 px JPEG olarak, üst verisiz ve insan incelemesine yollar ve dış ağa açık bağlantı YOKTUR (derin bağlantı 1.6, yalnız `public` yetişkin adası); çevrim içi paylaşım = arkadaşlara plan yayını. Sistem paylaşım sayfası (ebeveyn kapısı) olduğu gibi kalır.

**Yaş bandına göre ad ve kapı (ADR 0010):**

| Bant | Ad | Kapı / izin | Sunucu kararı |
|---|---|---|---|
| 13 altı (ve `audienceMode = kids`) | YOK: yalnız amblem (plan gövdesinde `ad = null`; kapalı küme adı kimlik olarak tel biçimine girene kadar) | ebeveyn izni kapsamı `publishPlans` (doğrulanmış VPC) + ebeveyn kapısı (`share`) | adsız plan otomatik `approved`; adlı plan `name_not_allowed` ile reddedilir |
| 13-17 | YOK (kapalı küme) | kapsam `publishPlans`; kapı yok | aynı |
| Yetişkin | serbest ad (isteğe bağlı, arayüzde "adı ekle" anahtarı); önce `moderationCheck` (sunucu süzgeci), reddedilen ad hiç yüklenmez | kendi onayı (kapsam) | adlı plan insan incelemesine düşer (`pending`, kuyruk `plan_<id>`, P3); adsız plan otomatik `approved` |

**Sunucu otoriter kontroller (`planPublish`, istemciye güvenilmez):** yükleme onayı (`publishPlans`, Storage kuralında da), hesap yaşı >= 7 gün, günde 5 yayın (hız sınırı; yeniden deneme kota harcamaz), boyut <= 64 KB, zarf/CRC/şema/parça bütçesi/ad süzgeci (§3.6 hattı, `core` ile aynı kod), 13 altı + 13-17 için ad yasağı, `public` yalnız doğrulanmış yetişkin ve her zaman insan incelemesi, `planId` başka profilin planıyla çakışırsa belge ele geçirilmez (`plan_id_taken`). `publishedBlueprints` ve plan dosyası YALNIZ `approved` iken arkadaşa görünür (Firestore + Storage kuralı, emülatör testli); sahibi her durumu görür. Ret nedeni sahibine KATEGORİ olarak gider (`name | plan | limit | consent | review`; ham kod ve serbest açıklama yok). Geri çekme `planUnpublish`: blob, belge ve açık inceleme kaydı silinir.

**Tel sözleşmesi:** `packages/schema/src/plan-wire.ts` (`planList({scope: mine|friends})`, `planUnpublish({planId})`, yol/tür sabitleri). Serbest plan adı 13 altı izleyiciye hiç gönderilmez (`planList` friends kapsamı).

---

## 4. Veri

```json
{
  "Blueprint": {
    "formatVer": 1,
    "contentVer": "1.0.0",
    "name": "Rüya Fenerim",
    "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 },
    "parts": [
      { "a": "part.basic.cylinder_01", "v": 1, "p": [0, 0, 0], "r": [0, 0, 0], "s": [4, 12, 4], "c": [14], "g": 0, "h": {} }
    ],
    "graph": [[0, 1, "socket"], [1, 2, "surface"]],
    "anim": [{ "part": 5, "behavior": "anim.spin_01", "param": 2 }],
    "drawings": [],
    "modules": [],
    "budget": { "parts": 9, "cost": 41 },
    "hash": "b3a1c9e27f104d55"
  },
  "PlanShelfEntry": {
    "planId": "pl_0012",
    "origin": "own | imported | sample | friend",
    "nameStatus": "local_ok",
    "missingRecipes": ["research.curved_parts_01"],
    "legacyParts": 0,
    "importedAt": 0
  },
  "ShareRecord": {
    "kind": "card | photo | plan_text | plan_qr | plan_file | island_file",
    "templateId": "share.card.creation_made_01",
    "ratio": "9:16",
    "outcome": "completed | dismissed | unknown"
  }
}
```

- Zarftaki alan adları kısadır (`a, v, p, r, s, c, g, h`) — QR sığması için. Anlamları: varlık kimliği, varlık sürümü, konum (alt-birim tamsayı), dönüş (derece tamsayı), ölçek (0.25 adımın tamsayı katı: 4 = 1.0), renk kanalları, grup, şekil tutamacı değerleri.
- `ShareRecord` kayda yazılmaz; yalnızca analitik olayının alanlarıdır (docs/43).
- Varlık kimlikleri zarfta tam dize olarak değil, zarf başındaki **sözlük tablosuna** indeksle yazılır (tekrarlayan kimlikler bir kez geçer).

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Paylaşım sayfası açılamadı | platform hatası, dosya yazılamadı | geçici dizinde alan denetimi | `Share` -> `internal` | kart albümde kalır; "olmadı" tınısı; tanılama günlüğü |
| Galeri izni reddedildi | kullanıcı reddetti | izin yalnızca kapı arkasında, kullanım anında istenir | `denied` | paylaşım sayfası seçeneği hâlâ açık; ayarlara yönlendirme yalnızca ebeveyn alanında |
| Yapıştırılan metin plan değil | yanlış pano içeriği | önek denetimi | adım 2 | "bu bir plan değil" piktogramı; pano içeriği saklanmaz |
| Kod kesilmiş (mesajlaşma uygulaması kırpmış) | uzun metin | CRC; 8.000 kr üstünde dosya önerisi | adım 3 | "eksik geldi" piktogramı + "dosya olarak iste" önerisi (ebeveyn alanı metni) |
| Çok kare QR'da kare eksik | kamera kaçırdı | dizi sonsuz döner; kare başı `k/n` | toplanan kare kümesi | ilerleme halkası eksik dilimleri gösterir; tarama sürer |
| Sıkıştırma bombası | kötü niyetli dosya | çıktı tavanı 512 KB | adım 4 | ret `too_large`; bellek tahsisi tavanı aşmaz |
| Daha yeni sürüm planı | alıcı uygulaması eski | `formatVer`/`contentVer` | adım 7 | "güncelle" piktogramı; plan saklanmaz |
| Kaldırılmış varlık | içerik değişti | kalıcı kimlik + remap | adım 9 | miras mesh veya yer tutucu; plan kabul edilir |
| Bütçe üstü plan | kurcalanmış | mutlak tavan | adım 10 | ret `over_budget` |
| Pişirme başarısız | bellek, beklenmeyen geometri | worker + zaman aşımı | adım 15 | plan rafa **girmez**; tanılama günlüğüne zarf hash'i |
| Adı uygunsuz plan | dış kaynak | yerel süzgeç | adım 13 | ad atılır, amblem kalır |
| Kart yazısı taştı | uzun ad | 24 grafem sınırı + küçültme | yerleşim taraması | 2 satır + küçültme alt sınırı; hâlâ taşarsa kırpma yerine amblem düzeni |
| Geçici dosya birikmesi | paylaşım yarıda kaldı | açılışta temizlik | dizin boyutu | geçici dizin boşaltılır |

---

## 6. Test ve kabul ölçütleri

**Birim / özellik**

- Gidiş-dönüş: rastgele geçerli yaratım -> zarf -> metin -> zarf -> Blueprint; sonuç `hash` eşit (fast-check, 10.000 örnek).
- Çok kare QR: dilimle -> karıştır -> birleştir = özgün metin; eksik karede birleştirme reddedilir.
- Bulanıklaştırma (fuzz): zarfın rastgele baytları bozulur -> doğrulayıcı asla istisna fırlatmaz, asla 512 KB üstü tahsis yapmaz, her zaman tanımlı bir ret kodu döner.
- Her ret kodu için en az bir altın dosya (`tests/fixtures/plans/bad_*.minikplan`).
- Eski `formatVer` altın planları her derlemede yüklenir.
- Doğrulayıcı `core` içinde saf fonksiyondur: Node ortamında (Cloud Functions eşdeğeri) aynı testler geçer.

**Sözleşme testleri (`SHR-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| SHR-C01 | `ShareGateway` ebeveyn kapısı geçilmeden `Share` yöntemlerini asla çağırmaz |
| SHR-C02 | Üretilen PNG/JPEG'de EXIF/metin parçası yok |
| SHR-C03 | Zarfta `playerId`, `deviceId`, zaman damgası yok (bayt taraması) |
| SHR-C04 | `publishPlan` `LocalSocialService`'te `unavailable`; sahte sunucuda doğrulama hattı istemciyle aynı ret kodlarını üretir (testkit `PLN-W01..W14`, 3 arka uçta) |
| SHR-C05 | Sunucu, istemcinin küçük resmini ve pişmiş mesh'ini yok sayar (tel şemasında alan yok; e2e: Storage'a yalnız `plans-incoming/*.minikplan` gider) |

**Playwright / cihaz**

- 8 şablon x desteklenen oranlar x (Türkçe, pseudo-long, pseudo-rtl, pseudo-cjk, empty): taşma 0, güvenli alan ihlali 0.
- Varsayılan durumda (Çocuk Modu; serbest metin gevşetmesi yokken) hiçbir kartta serbest metin yok (görüntüden OCR ile değil, katman ağacından denetlenir).
- iOS <-> Android: metin ve dosya ile plan aktarımı dört yönde de çalışıyor (1.0'da QR okuma yok).
- QR okunabilirliği (1.5+ okuma için hazırlık; 1.0'da QR yalnızca üretilir ve çözücüyle gidiş-dönüş testinden geçer): min cihaz ekranında gösterilen tek kare QR, min cihaz kamerasıyla 30 cm'den 3 sn içinde okunuyor; çok kare (6 kare) 15 sn içinde tamamlanıyor.

**Kabul ölçütleri (1.0)**

1. Foto modundan paylaşım sayfasına kadar en çok 3 dokunuş + ebeveyn kapısı.
2. 150 parçalık planın zarfı <= 4 KB (hedef; aşılırsa kısa alan adları ve sözlük tablosu gözden geçirilir).
3. İçe aktarma doğrulaması 150 parçada min cihazda <= 300 ms (pişirme hariç).
4. Bulanıklaştırma testinde çökme 0.
5. Ağ izlemesinde paylaşım akışından çıkan istek 0 (paylaşım sayfasının kendisi hariç; o işletim sistemidir).

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/14 | Blueprint içeriği, kurma şartları, bütçeler, pişirme |
| docs/31 | foto modu çıktısı, çözünürlük ön ayarları, albüm, filigran ayarı |
| docs/32 | paylaşılabilir metin yüzeyleri, `nameStatus`, amblem, yerel süzgeç |
| docs/41 | `.minik` kabı, ada dışa/içe aktarma |
| docs/42 | ebeveyn kapısı, içe aktarma ayrıştırıcısının sertleştirilmesi, izinler |
| docs/29 | `SocialService`, arkadaş çemberi, görünürlük |
| docs/33 | yayın ön denetimi, hız sınırları |
| docs/43 | paylaşım olayları |
| docs/45 | ICU anahtarları, yerleşim taraması |
| docs/35 | kart süslemeleri, palet, stil doğrulayıcı |
| docs/47 | `Blueprint` şeması |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kart şablonu sayısı (1.0) | 8 | içerik doğrulayıcı sayar |
| Kart güvenli alanı | kenar %6; 9:16'da üst %12, alt %18 | hedef uygulamaların bindirmelerine göre; cihazda doğrulanır |
| Metin kodu öneki | `MNK1.` | zarf sürümü değişirse `MNK2.` |
| Zarf `magic` | `MNKP` | — |
| Metin kodu tavanı | 24.000 karakter | 300 parçalık plan için pay |
| QR kare başı metin | 1.000 karakter, hata düzeltme M, sürüm <= 27 | min cihaz kamerasıyla doğrulanır |
| Çok kare QR | en çok 8 kare, 4 kare/sn | cihazda doğrulanır |
| QR sunma eşiği | metin <= 8.000 karakter | — |
| Plan dosyası tavanı | 64 KB | — |
| Deflate çıktı tavanı (plan) | 512 KB | — |
| MessagePack sınırları | derinlik 8, koleksiyon 4.096 öğe, dize 256 bayt | — |
| Plandaki çizim sayısı | <= 8 | docs/14 ile uzlaştırılır |
| Modül iç içelik derinliği | <= 3 | docs/14 ile uzlaştırılır |
| Ebeveyn kapısı oturum süresi | 5 dk | tek tanım docs/42 |
| Yayın için hesap yaşı (1.5) | 7 gün | docs/33 ile aynı |
| Günlük plan yayını (1.5) | 5 | docs/33 ile aynı |
| Derin bağlantı belirteci (1.6) | 128 bit | — |
