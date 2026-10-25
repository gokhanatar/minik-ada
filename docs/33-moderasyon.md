# 33 — Moderasyon ve Çocuk Koruma

> Kapsam: **1.0** = sunucu moderasyonu yok; Çocuk Modu (varsayılan koruma profili), ebeveyn ayarları, yerel süzgeç (docs/32), yerel "verilerimi sil", `ModerationService` arayüzü + `LocalModerationService`, sözleşme testleri. **Çevrim içi (1.5)** = sunucu süzgeci, ön denetim hattı, şikâyet, inceleme kuyruğu, onay kaydı, ebeveyn paneli, silme akışı, hukuki uyum (COPPA / GDPR-K / KVKK). **1.6** = herkese açık yüzeyler için yayın öncesi insan incelemesi ve operasyon kapasitesi kuralları.

---

## 1. Amaç ve ilkeler

1. **Moderasyon ihtiyacını tasarımla küçült.** En ucuz moderasyon, denetlenecek yüzeyin hiç var olmamasıdır: sohbet yok, serbest metin üç yüzeyle sınırlı, arkadaşlık yüz yüze, keşif çocuklara kapalı.
2. **Varsayılan korumalıdır.** 1.0'da yaş sorulmaz; herkes çocuk gibi korunur (K14). Koruma gevşetmek yetişkin eylemi gerektirir.
3. **Görünmeden önce denetle.** Çevrim içi dönemde başkasına görünecek her içerik, görünmeden önce denetimden geçer. "Önce yayınla, şikâyet gelirse kaldır" modeli çocukların bulunduğu hiçbir yüzeyde kullanılmaz.
4. **İstemciye güvenme.** Koruma kuralları sunucuda (Güvenlik Kuralları + Cloud Functions) uygulanır; istemci yalnızca arayüzü uyarlar.
5. **Veri asgarisi.** Toplanmayan veri sızmaz, silinmesi gerekmez, rıza gerektirmez.
6. **Kapatılabilirlik.** Her çevrim içi yüzeyin uzaktan acil kapatma anahtarı vardır; kapanınca oyun eksiksiz çalışır.
7. **Operasyon gerçeği.** Ekip tek kişidir. Bir yüzeyin gerektirdiği inceleme yükü karşılanamıyorsa o yüzey açılmaz; kuyruk taşarsa yüzey otomatik duraklar.
8. **Nazik yaptırım.** Yaptırım içeriğe yöneliktir, çocuğa değil. Oyunun çevrimdışı bölümü hiçbir yaptırımla kısıtlanmaz.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0 | 1.0'da inceleme kuyruğu, şikâyet, sunucu süzgeci yok. |
| K10 | Serbest sohbet yok; moderasyon yüzeyi adlar, çizimler, yaratım/ada görselleri, çıkartma kötüye kullanımıyla sınırlı. |
| K11 | Yayınlanan UGC sunucu-otoriterdir: `nameStatus` ve görünürlük kararını sunucu verir. |
| K12 | 1.0'da üçüncü taraf veri toplayan SDK yok. 1.5'te işleyen: Firebase (Auth, Firestore, Storage, Functions, App Check). |
| K14 | Kids Category / Google Families kurallarına uyumlu tasarım; ebeveyn kapıları; herkes çocuk gibi korunur. |
| Plan §3.12 | Hat: istemci ön süzgeç -> sunucu süzgeç -> onaya kadar yalnızca sahibine görünür -> şikâyet -> insan incelemesi. Engelleme, şikâyet, yayın geri çekme, hesap/veri silme uygulama içinden. |
| Plan §7.5 | Hassas veri tutulmaz: doğum tarihi yerine yaş bandı. Hesap silme uygulama içinden, 30 gün geri alma. |
| Plan §7.10 | "Çevrim içi açılırken vazgeçilmez çocuk koruma şartları" 1.5 tasarım sözleşmesidir (bkz. §3.9). |
| Plan §13 | Madde 81–89: yaş bandı ve onay akışı, veri envanteri, gizlilik formları, görsel UGC, taklit/telif, kuyruk + SLA + itiraz, toplu şikâyet koruması, iptal edilebilir bağlantılar, tepki hız sınırı. |
| Plan §15 soru 9 | "Moderasyonu kim yapacak?" 1.5 öncesi cevaplanmadan 1.5 başlamaz (bkz. §3.14). |

---

## 3. Kurallar ve akışlar

### 3.1 Kapsam çizgisi

| Öğe | 1.0 | 1.5 | 1.6 |
|---|---|---|---|
| Çocuk Modu + ebeveyn ayarları | var | var (çevrim içi anahtarları eklenir) | var |
| Yerel metin süzgeci | var | var (ilk katman) | var |
| Sunucu metin süzgeci | yok | var | var |
| Anlık görüntü ön denetimi | yok | otomatik | otomatik + insan (herkese açık) |
| Şikâyet düğmesi | yok | var (arkadaş çemberi) | var (herkese açık) |
| İnceleme kuyruğu ve aracı | yok | var | var |
| Onay kaydı (`ConsentRecord`) | yok | var | var |
| Ebeveyn paneli (özet, anahtarlar, silme) | yerel ayarlar | tam | tam |
| "Verilerimi sil" | yerel (cihazdaki her şeyi siler) | yerel + sunucu | yerel + sunucu |
| Yaptırım merdiveni | yok | var | var |
| Yasal talep süreci (telif, taklit) | destek e-postası | süreç + kayıt | süreç + kayıt |

### 3.2 Çocuk Modu ve ebeveyn ayarları (1.0)

"Çocuk Modu" tek bir anahtar değil, **varsayılan koruma profilidir**: aşağıdaki ayarların varsayılan değerlerinin toplamı. Ayarların tamamı Ebeveyn alanındadır (ebeveyn kapısı arkasında, docs/42 §3.3).

| Ayar | Varsayılan | Değiştirilebilir mi | Etkisi |
|---|---|---|---|
| Klavyeyle yazma | kapalı | evet | kapalıyken adlar yalnızca amblem + kelime seçici (docs/32 §3.2) |
| Dışarıdan gelen yazıları göster | kapalı | evet (klavye açıksa) | kapalıyken içe aktarılan ad/başlık metni amblemle değişir |
| Dışarıdan gelen çizimleri göster | kapalı | evet | içe aktarılan plan/adadaki Resim Tahtası çizimleri sade görünür |
| Dışa paylaşım | her seferinde ebeveyn kapısı | hayır | docs/30 |
| İçe aktarma (plan, ada) | her seferinde ebeveyn kapısı | hayır | docs/30, docs/41 |
| Mağaza erişimi | yalnızca Ebeveyn alanından | hayır | çocuk HUD'ında mağaza, fiyat, dış bağlantı yok (plan §5.4) |
| Satın alma öncesi ebeveyn kapısı | açık | **mağaza listelemesine bağlı** (aşağıda) | docs/25 |
| Aylık harcama sınırı | 250 TL (seçenekler: kapalı / 100 / 250 / 500 / özel; docs/25 §3.9) | evet | docs/25 |
| Nazik mola önerisi | kapalı (MVP sonrası) | evet | plan §13 madde 20 |
| Tanılama günlüğünü dışa aktar | yalnızca istenince | — | docs/43 §3.8 |
| Verilerimi sil | — | — | §3.12 |

**"Bu cihazı yetişkin kullanıyor" kısayolu:** klavyeyi, dış yazıları ve dış çizimleri birlikte açar. Satın alma kapısını kaldırıp kaldırmayacağı mağaza listeleme kararına bağlıdır: oyun Apple Kids Category veya Google "Aileler için" programında listelenirse satın alma ve dış bağlantı kapıları **kaldırılamaz**; bu durumda kısayol kapıyı etkilemez (derleme bayrağı `child_mode.purchase_gate_locked = true`). Karar plan §15 soru 6'da; varsayılan: kilitli.

1.0'da Çocuk Modunun sunucu tarafı yoktur; ebeveyn gevşetmeleri `Player.settings.relaxations` altında kayıttadır (docs/47; boş dizi = varsayılan Çocuk Modu).

### 3.3 `ModerationService` arayüzü

```
interface ModerationService {
  capabilities(): { serverFilter: boolean, preCheck: boolean, reporting: boolean, appeals: boolean }
  checkText(input: { text: string, locale: LocaleId, surface: TextSurfaceId }): FilterVerdict   // eşzamanlı, yerel core süzgeci
  submit(items: ReviewSubmission[]): Promise<Result<ReviewTicket[]>>
  getStatus(refs: ContentRef[]): Promise<Result<ContentStatus[]>>
  report(input: ReportInput): Promise<Result<void>>
  withdraw(ref: ContentRef): Promise<Result<void>>
  appeal(ticketId: string): Promise<Result<void>>
  onStatusChange(listener: (s: ContentStatus) => void): Unsubscribe
}

type ContentRef =
  | { kind: "name", ownerId: PlayerId, surface: "island" | "creation" | "description", targetId: string }
  | { kind: "drawing", ownerId: PlayerId, contentHash: string }
  | { kind: "snapshot", ownerId: PlayerId, snapshotVer: number }
  | { kind: "plan", planId: string }
  | { kind: "photo", submissionId: string }
type ContentStatus = { ref: ContentRef, status: "local_ok" | "pending" | "approved" | "rejected" | "hidden", reasonCategory?: Category }
type ReportInput = { ref: ContentRef, category: ReportCategory, context: "visit" | "plan_shelf" | "discovery" }
```

**`LocalModerationService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | hepsi `false` |
| `checkText` | docs/32 §3.5 süzgecini çağırır; her zaman çalışır |
| `submit` | `{ok:false, error:{code:"unavailable"}}`; çağıran taraf `nameStatus`'u `local_ok`'ta bırakır |
| `getStatus` | yerel kayıttaki durumu aynen döner (`local_ok`, `picker_ok`, `emblem_only`); ağ yok |
| `report`, `withdraw`, `appeal` | `unavailable` |
| `onStatusChange` | abone eder, olay yaymaz |

Kural: `checkText` arayüzün tek eşzamanlı ve tek "her zaman var" yöntemidir; UI klavye girişinde doğrudan bunu kullanır.

### 3.4 Ön denetim hattı (1.5 hedef)

**İçerik türü x kitle -> denetim düzeyi**

| İçerik | Arkadaş çemberi (1.5) | Herkese açık (1.6, yalnızca yetişkin profil) |
|---|---|---|
| Kelime seçici adı, amblem | denetim yok (kapalı küme) | denetim yok |
| Serbest metin adı | sunucu süzgeci; belirsizse insan | sunucu süzgeci + insan |
| Açıklama (80 kr) | çocuk profilinde yok; yetişkinde sunucu süzgeci + insan | sunucu süzgeci + insan |
| Anlık görüntü (yerleşim, yaratımlar) | otomatik: şema, bütçe, makullük, denetim görselleri üretimi; insan yalnızca şikâyette | otomatik + denetim görsellerinde yazı sezme + **insan, yayından önce** |
| Resim Tahtası: yalnızca damga | otomatik | otomatik + insan |
| Resim Tahtası: serbest çizim | yayınlanmaz (docs/32 §3.8) | yayınlanmaz; açılırsa insan, yayından önce |
| Plan | otomatik (docs/30 §3.6 hattı) + ad kuralları | otomatik + insan |
| Haftalık vitrin fotoğrafı (B5) | biçim/EXIF/boyut denetimi (otomatik) + **insan, yayından önce** (görüntü sınıflandırıcı yok); 13 altı: ebeveyn izni + kapı | aynı; `public` ayrıca doğrulanmış yetişkin |
| Haftalık vitrin planı (B5) | plan zaten onaylı; arkadaş kitlesi hemen yayında | `public` insan incelemesi |
| Çıkartma | denetim yok (kapalı küme); hız sınırı | aynı |

**İçerik durum makinesi (sunucu)**

```
uploaded -> auto_check
auto_check -> approved                 (kapalı küme / süzgeç temiz / insan gerekmeyen kitle)
auto_check -> rejected                 (süzgeç kesin ret, şema/bütçe ihlali)
auto_check -> needs_review -> approved | rejected
approved -> reported -> hidden -> approved | rejected     (şikâyet eşiği veya ağır kategori)
approved -> withdrawn                  (sahibi geri çekti)
rejected -> appealed -> approved | rejected (kesin)
```

Kurallar:

1. `approved` olmayan içerik yalnızca sahibine görünür. Ziyaretçi son `approved` sürümü görür.
2. Sunucu süzgeci = `core` yerel süzgeci (aynı kod) + sunucuda tutulan genişletilmiş liste + bağlam kuralları (ada adı ile takma ad birleşimi, tekrar eden ret sonrası varyasyon denemesi).
3. Aynı içerik özetine (ad metni normalizasyon özeti, `bakedHash`, `contentHash`) verilen karar önbelleklenir; aynı içerik ikinci kez incelenmez.
4. Ret nedeni sahibine **kategori piktogramı** olarak gösterilir, serbest açıklama yazılmaz.
5. Reddedilen adın metni sunucuda saklanmaz; yalnızca normalizasyon özeti ve kategori saklanır.
6. Tüm hat Cloud Functions'ta çalışır; istemci `pending/` alanına yazar, `approved` içeriğin durduğu yollara yazamaz (docs/40 §3.7).

### 3.5 Şikâyet akışı (1.5 hedef)

- Şikâyet düğmesi: ziyaret HUD'ında ve plan/ada kartında; bayrak değil "bir şey yanlış" piktogramı. Dokununca 4 resimli seçenek: **kırıcı / uygunsuz görüntü-yazı**, **beni rahatsız ediyor**, **başkasını taklit ediyor**, **başka bir şey**.
- Çocuk profilinde şikâyet ebeveyn kapısı **gerektirmez** (çocuğun yardım isteyebilmesi engellenmez). Şikâyet sonrası ekranda "büyüğüne de söyle" piktogramı çıkar ve ebeveyn paneline özet düşer.
- Şikâyet anında etkisi: şikâyet edilen içerik **şikâyet edenin gözünden** hemen gizlenir.
- Serbest metin açıklama alanı yoktur (çocuk profili); yetişkin profilinde isteğe bağlı 200 karakterlik not yalnızca incelemeciye gider.

**Eşikler**

| Bağlam | Otomatik gizleme koşulu |
|---|---|
| Arkadaş çemberi | 1 şikâyet -> kuyruk (öncelikli); içerik diğer arkadaşlardan gizlenmez, ancak ağır kategori ise gizlenir |
| Herkese açık | 24 saat içinde 3 farklı güvenilir şikâyetçi **veya** ağır kategoride 1 şikâyet |
| Ağır kategoriler | cinsel içerik, nefret simgesi, çocuk güvenliği, kişisel veri ifşası |

**Toplu şikâyet (brigading) koruması**

| Kural | Değer |
|---|---|
| Profil başına şikâyet | günde 10 |
| Yeni hesap ağırlığı | hesap yaşı < 7 gün ise şikâyet ağırlığı 0,5 |
| İsabet puanı | son 20 şikâyetin onaylanma oranı < %20 ise ağırlık 0,25 |
| Aynı arkadaş kümesinden gelen şikâyetler | tek şikâyet sayılır |
| Otomatik gizleme sonrası | inceleme SLA'sı ağır kategori süresine çekilir; haksızsa içerik geri açılır, şikâyetçilerin isabet puanı düşer |

**Arayüz (B3):** ziyaret edilen adada HUD'da "bir şey yanlış" düğmesi (yalnızca uzak ziyaretteyken) ve Ziyaret panelinde gelen çıkartmanın yanında aynı düğme; panel iki resimli kategori (`offensive`, `bothering`) + **engelle** sunar, kalan iki kategori (`impersonation`, `other`) sunucu şemasında durur. Çocuk profilinde ebeveyn kapısı yoktur, not alanı yoktur; yetişkinde isteğe bağlı 200 karakterlik not çıkar (istemci yalnızca yetişkin bandında gönderir, sunucu `kids` kipi dahil geçerli banda bakar ve 13 altında notu saklamaz). Engellenenler listesi ve engeli kaldırma yalnızca Ebeveyn alanındadır (docs/29 §3.8).

**Plan yayını, uygulama notu (B4):** arkadaş çemberinde plan: adsız (13 altı, 13-17, ya da adı kapalı yetişkin planı) otomatik `approved`; yetişkinin serbest adı ya da `public` kitle `pending` olur ve `moderationQueue/plan_<id>` kalemi açılır (`name_pending` P3 / `public_submit` P2). Moderatör kararı `moderationDecide` ile verilir (`approve` -> `approved`, `reject` -> `rejected`, `severe` -> `hidden`); sahibi durumu Dünya > Planlar'da görür (bildirim yok), ret nedeni kategori piktogramıdır. Sahibi geri çekince açık kalem silinir. Kural testleri: onaysız (bekleyen/reddedilen/gizli) plan arkadaşa ne belgede ne dosyada görünür; 13 altı `publishPlans` izni olmadan yayın yükleyemez; istemci yayın belgesini/kuyruğu yazamaz.

### 3.6 Hız sınırları ve yayın şartları (1.5 hedef)

| Eylem | Sınır |
|---|---|
| Plan yayınlama | hesap yaşı >= 7 gün; günde 5 |
| Anlık görüntü yayını | senkronla birlikte; en sık 10 dakikada 1 (sunucu tarafı birleştirme) |
| Ad değişikliği (yayınlanmış içerikte) | içerik başına günde 3 |
| Reddedilen ad sonrası yeniden gönderim | 3 ret / 24 saat sonra 24 saat serbest metin gönderimi kapalı (kelime seçici açık kalır) |
| Çıkartma | docs/29 §3.10 |
| Eşleşme belirteci üretimi | profil başına saatte 10 |
| Herkese açık gönderim (1.6) | hesap yaşı >= 14 gün; haftada 3 |

### 3.7 İnceleme kuyruğu ve yaptırımlar (1.5 hedef)

**Kuyruk aracı** (iç web aracı; Firebase Auth özel talep `moderator`):

- Öğe kartı: içerik türü, denetim görselleri (docs/32 §3.9), ad metni (yalnızca inceleme süresince), otomatik süzgeç bulgusu, şikâyet kategorileri, sahibin yaş bandı, önceki yaptırım sayısı.
- Görünmeyenler: e-posta, ebeveyn kimliği, cihaz bilgisi, arkadaş listesi.
- Eylemler: onayla / reddet (kategori seç) / ağır ihlal / yasal bildirime yükselt.
- Her karar `ModerationDecision` kaydı üretir (kim, ne zaman, hangi kural); kayıtlar değiştirilemez.

**SLA**

| Öncelik | Kapsam | Hedef |
|---|---|---|
| P0 | çocuk güvenliği, kişisel veri ifşası | 24 saat; içerik zaten gizli |
| P1 | ağır kategori şikâyetleri, otomatik gizlenenler | 24 saat |
| P2 | diğer şikâyetler, itirazlar | 72 saat |
| P3 | yayın öncesi inceleme (1.6) | 48 saat; içerik zaten görünmüyor |

**Kapasite sigortası:** bekleyen öğe > 200 **veya** en eski P3 öğesi > 72 saat ise `social.publish_paused` bayrağı otomatik açılır: yeni herkese açık gönderimler kabul edilmez (oyuncuya "biraz sonra" piktogramı), var olan içerik etkilenmez. P0/P1 SLA'sı iki kez üst üste aşılırsa herkese açık yüzeyler tümüyle kapatılır (`social.discovery = false`) ve karar gözden geçirilir.

**Yaptırım merdiveni** (profil başına; 90 günde sıfırlanır)

| Basamak | Tetik | Sonuç |
|---|---|---|
| 0 | ilk ret | yalnızca içerik reddi |
| 1 | 3 ret / 30 gün | 7 gün serbest metin ve yayın kapalı |
| 2 | basamak 1 sonrası yeni ret | 30 gün yayın kapalı; ebeveyne e-posta özeti |
| 3 | ağır ihlal veya basamak 2 sonrası tekrar | çevrim içi özellikler kapalı; ebeveyne bildirim; itiraz hakkı |
| — | yasa dışı içerik | derhal kaldırma, hesap çevrim içi erişimi kapalı, yasal bildirim süreci (§3.13) |

Hiçbir basamak oyunun çevrimdışı bölümünü, satın alınmış içeriği veya yerel kaydı etkilemez. Çocuk profilindeki her yaptırım ebeveyne bildirilir.

**İtiraz:** her ret ve yaptırım için bir kez; çocuk profilinde itiraz ebeveyn alanından yapılır. İkinci inceleme farklı bir kişi tarafından yapılmalıdır; tek kişilik operasyonda bu mümkün değilse itirazlar 48 saat bekletildikten sonra yeniden değerlendirilir (soğuma süresi).

### 3.8 Kültürel inceleme (kapalı kümeler)

Çıkartmalar, amblem piktogramları, kelime seçici havuzu, damgalar, hazır başlık cümleleri yayın öncesi şu denetimden geçer:

1. Her öğe tek başına: jest/simge/renk anlamı hedef pazarlarda zararsız mı (plan §13 madde 92).
2. Çiftler/üçlüler: yan yana gelince uygunsuz okunuyor mu (engel listesi üretimi).
3. Yeni dil eklenirken kelime havuzu o dilde yeniden denetlenir.
4. Sonuç `docs/kararlar/` altında kısa kayıt olarak saklanır.

### 3.9 Çevrim içi açılırken vazgeçilmez çocuk koruma şartları

Plan §7.10'daki dokuz şart; her birinin kuralı, uygulandığı yer ve kabul testi:

| # | Şart | Kural | Uygulama noktası | Kabul testi |
|---|---|---|---|---|
| 1 | Varsayılan kapalı; ebeveyn kapısı + doğrulanabilir onay | `ConsentRecord.state == granted` olmadan hiçbir sosyal/bulut belgesi yazılamaz | Güvenlik Kuralları (`hasConsent()`), Functions girişinde denetim, istemcide `capabilities()` | MOD-C01, kural testi: onaysız yazma reddi |
| 2 | Hesap ebeveyne ait; çocuk takma ad + amblemle görünür; gerçek ad/foto/konum yok | çocuk profili şemasında bu alanlar **yok**; takma ad kimlik çifti | şema (docs/40 §4), docs/29 §3.7 | şema testi; profil belgesinde serbest metin alanı yok |
| 3 | Arkadaşlık yalnızca yan yana QR veya ebeveyn kodu; yabancıdan istek yok | arama/öneri uç noktası yok; `friends` belgesi yalnızca eşleşme Function'ı yazar | docs/29 §3.8; Güvenlik Kuralları (`friends` istemci yazımına kapalı) | SOC-C05–C09 |
| 4 | Serbest metin ve sohbet yok; iletişim yalnızca hazır çıkartma | `reactions` belgesinde yalnızca `stickerId` (kapalı küme) + hücre | şema + kural: `stickerId in allowedStickers` | kural testi: serbest alan içeren yazma reddi |
| 5 | Ziyaret salt-okunur; ziyaretçi ev sahibine ulaşamaz | ziyaretçi yalnızca `reactions` ve kendi `visits` kaydına yazar | docs/29 §3.3; Güvenlik Kuralları | kural testi: başkasının `islands`/`saves` yoluna yazma reddi |
| 6 | Herkese açık keşif çocuk profillerine kapalı (ne görünür ne yayınlar) | `visibility == "public"` yalnızca `ageBand == "adult"`; raf sorgusu çocuk profiline `denied` | docs/29 §3.11; Functions + Kurallar | SOC-C12 + kural testleri |
| 7 | Paylaşılan her içerik ön denetimden geçmeden başkasına görünmez | §3.4 hattı; istemci `approved` yollarına yazamaz | Functions; Storage Kuralları | SOC-C15, MOD-C03 |
| 8 | Veri asgarisi + ebeveyn panelinden tek dokunuşla silme | §3.11 envanteri dışında alan toplanmaz; §3.12 silme | şema incelemesi; silme Function'ı | MOD-C06: silme sonrası sorguda 0 belge |
| 9 | Çevrim içi kapatılınca oyun eksiksiz çalışır | hiçbir oyun sistemi çevrim içi servise bağımlı değil | docs/41 §3.1 uçak modu garantisi | G10/G14: onay iptali sonrası tam oynanış testi |

### 3.10 Hukuki uyum listesi (1.5 öncesi hukuk incelemesiyle kesinleşir)

Bu liste tasarım girdisidir, hukuki görüş değildir. 1.5 başlamadan önce çocuk verisi alanında deneyimli bir hukukçuya inceletilir; inceleme çıktısı ADR olarak yazılır.

| Gereklilik | COPPA (ABD, 13 yaş altı) | GDPR (AB; md. 8 çocuk rızası, üye devlete göre 13–16) | KVKK (Türkiye) | Tasarımdaki karşılığı |
|---|---|---|---|---|
| Doğrudan, anlaşılır bildirim | ebeveyne doğrudan bildirim | md. 12–14; çocuğa uygun dil | md. 10 aydınlatma yükümlülüğü | docs/29 §3.6 adım 2; gizlilik politikası sade Türkçe; çocuk için resimli özet |
| Ebeveyn onayı | doğrulanabilir ebeveyn onayı (VPC) | velinin onayı için makul çaba | açık rıza; küçükler için veli rızası (temkinli varsayım: 18 yaş altı) | hesap her durumda ebeveynindir; VPC adımı; `ConsentRecord` |
| Üçüncü kişilere ifşa için ayrı onay | gerekli | amaçla sınırlılık | aktarım için açık rıza/şartlar | "arkadaşlar ve ziyaret" ayrı anahtar; bulut kayıt tek başına açılabilir |
| Veri asgarisi | katılım için gerekenden fazlası istenemez | md. 5(1)(c), md. 25 | md. 4 ölçülülük | §3.11; doğum tarihi/ad/foto/konum toplanmaz |
| Ebeveynin erişim ve silme hakkı | inceleme, silme, daha fazla toplamayı durdurma | md. 15, 17 | md. 11 | ebeveyn paneli: dışa aktar, sil, anahtar kapat |
| Saklama sınırı | yazılı saklama politikası, amaç bitince silme | md. 5(1)(e) | silme/yok etme/anonimleştirme yükümlülüğü | §3.11 saklama süreleri; otomatik silme işleri |
| Güvenlik | makul güvenlik; yazılı program | md. 32 | md. 12 | docs/42; Güvenlik Kuralları, App Check, erişim günlüğü |
| Onayın geri alınması | her an | md. 7(3) | her an | docs/29 §3.6; e-posta bağlantısı + panel |
| Etki değerlendirmesi | — | md. 35 DPIA (çocuk verisi; büyük olasılıkla gerekli) | — | 1.5 öncesi DPIA belgesi |
| İşleyen sözleşmesi | hizmet sağlayıcı sorumluluğu | md. 28 | veri işleyen ilişkisi | Firebase veri işleme ekleri; işleyenler listesi gizlilik politikasında |
| Veri konumu / yurt dışı aktarım | — | bölüm V | md. 9 | Firebase bölgesi: AB; Türkiye'den aktarım için md. 9 mekanizması hukukçuyla belirlenir |
| Kayıt / envanter | — | md. 30 işleme kayıtları | VERBİS yükümlülüğü değerlendirmesi | veri envanteri (§3.11) tek kaynak |
| Davranışsal reklam / profilleme | yasak | çocuklarda kaçınılmalı | — | reklam yok, profilleme yok, öneri algoritması yok |
| İhlal bildirimi | — | 72 saat | 72 saat (Kurul kararı) | olay müdahale el kitabı (plan §13 madde 104) |

**Açık hukuki sorular (1.5 kapısında kapatılır)**

1. VPC yöntemi ve sağlayıcısı (docs/29 §3.6 adım 5).
2. Türkiye'de veli rızası için yaş eşiği ve kanıt düzeyi.
3. Firebase bölgesi ve Türkiye'den yurt dışına aktarım mekanizması.
4. VERBİS kayıt yükümlülüğünün doğup doğmadığı.
5. 1.6 herkese açık yüzeyler için ek platform yükümlülükleri (AB Dijital Hizmetler Yasası'nın bildirim-ve-eylem kuralları, Türkiye'de içerik/yer sağlayıcı yükümlülükleri).
6. Birleşik Krallık pazarı açılırsa çocuklara uygun tasarım kuralları.

**Mağaza politikaları** (Apple Kids Category, Google Families): uyum listesi docs/42 §3.10'dadır.

### 3.11 Veri envanteri ve saklama

**1.0:** cihazdan dışarı çıkan veri yoktur. Cihazda tutulanlar: kayıt, yedekler, albüm, tanılama günlüğü, yerel analitik halka tamponu (docs/43), yetki önbelleği. Mağazaların kendi topladıkları (satın alma kayıtları, çökme verisi) mağazanın gizlilik koşullarına tabidir ve gizlilik politikasında belirtilir.

**1.5 hedef envanteri** (bundan fazlası toplanmaz; yeni alan eklemek ADR + gizlilik politikası güncellemesi + gerekirse yeniden onay gerektirir)

| Veri | Amaç | Nerede | Saklama |
|---|---|---|---|
| Ebeveyn e-postası, kimlik sağlayıcı kimliği | hesap, onay, bildirim | Firebase Auth | hesap silinene kadar |
| Onay kaydı (yöntem, zaman, politika sürümü) | yasal kanıt | Firestore `consent` | hesap silindikten sonra hukukçunun belirleyeceği süre (öneri: 3 yıl) |
| Yaş bandı | koruma kuralları | Firestore profil | hesap silinene kadar |
| `playerId`, `deviceId`'ler | senkron | Firestore | hesap silinene kadar; kullanılmayan cihaz 180 günde düşer |
| Takma ad kimlikleri, amblem | sosyal görünüm | Firestore profil | hesap silinene kadar |
| Kayıt dosyası (tam) | bulut yedek | Storage `saves/` | güncel + 3 geçmiş; çatışma kopyası 30 gün |
| Yayınlanan anlık görüntü + denetim görselleri | ziyaret, inceleme | Storage `snapshots/`, `review/` | görünürlük kapatılınca 30 gün; denetim görselleri karar + 90 gün |
| Arkadaş listesi | ziyaret | Firestore | arkadaşlık bitince anında |
| Ziyaret kayıtları | hız sınırı, kötüye kullanım | Firestore | 30 gün |
| Çıkartmalar | oyun | Firestore | toplanana/düşene kadar; en çok 180 gün |
| Şikâyetler ve kararlar | güvenlik, itiraz | Firestore (yalnızca sunucu) | 1 yıl; ağır ihlalde yasal süre |
| Satın alma doğrulama kayıtları | yetki, iade | Firestore (yalnızca sunucu) | yasal saklama süresi |
| Ürün analitiği (toplulaştırılmış) | ürün kararları | docs/43 §3.9 | 14 ay |

**B5 eklemeleri:**

| Veri | Amaç | Nerede | Saklama |
|---|---|---|---|
| Vitrin öğesi (`showcaseEntries`: hafta, tür, durum, kitle) + tepki kimlikleri (`stickers`, öğe başına izleyici başına tek hazır çıkartma, sayı gösterilmez) | haftalık tema vitrini | Firestore | yayın haftası + 52 hafta (+ 7 gün pay); tepkiler en çok 180 gün |
| Vitrin fotoğrafı (≤ 192 KB JPEG, **oyun içi ham çekim**, üst veri yok) | vitrin | Storage `showcase/{id}/photo.jpg` | öğeyle aynı ömür; yükleme kutusu 24 saat |
| Küratörlük işareti (`curated`, `kidSafe`), kategori | Keşfet | `publishedBlueprints` / `showcaseEntries` | yayın süresince |

**Toplanmayanlar (kesin liste):** gerçek ad, doğum tarihi, **kamera** fotoğrafı (yalnız oyun içi ekran çekimi vitrine gider, B5), ses, konum, rehber, reklam kimliği, IP adresine dayalı konum kaydı, cihaz parmak izi, serbest metin mesaj, tarama geçmişi.

#### 3.11.1 Saklama uygulaması (U-03, B5)

Tablo kodda `apps/server/src/config.ts` `RETENTION` / `DELETION` sabitlerindedir. **Birincil** temizlik zamanlanmış `cleanupDaily` (her gün 03:30 İstanbul) + saatlik `processDeletionsHourly`; **yedek ağlar**: Firestore TTL (`expireAt`, `apps/server/firestore.indexes.json` `fieldOverrides[].ttl`; sürücü `FirestoreDb` yazarken sayısal ms'yi Timestamp'e çevirir, süre + 7 gün pay) ve Storage yaşam döngüsü kuralı (`apps/server/storage-lifecycle.json`; `gcloud storage buckets update gs://<kova> --lifecycle-file=...` ile ELLE uygulanır, deploy bu depodan yapılmaz). Emülatörde zaman ilerletmeli test: `apps/server/emulator-tests/retention.test.ts`.

| Veri | Süre | Anahtar / mekanizma |
|---|---|---|
| Ziyaret kayıtları | 30 gün | `visits.createdAtMs`; TTL |
| Çıkartmalar (+ gelen kutusu satırı) | en çok 180 gün | `reactions.createdAtMs`; gelen kutusu aynı turda silinir; TTL |
| Vitrin öğesi + tepkileri + fotoğraf | hafta sonu + 52 hafta | `showcaseEntries.expireAt`; liste de süresi dolanı göstermez |
| Şikâyetler | 1 yıl | `reports.createdAtMs`; TTL |
| Karar kayıtları (karara bağlı kuyruk, karar, kapanmış itiraz, denetim günlüğü) | 1 yıl | `moderationQueue.enqueuedAt` (state=decided), `moderationDecisions.at`, `appeals.createdAt` (açık olanlar kalır), `auditLog.at`; TTL |
| Çatışma yedekleri | 30 gün | `saves/*/conflict/`; Storage yaşam döngüsü |
| Yükleme kutuları (kayıt, plan, vitrin fotoğrafı) | 24 saat | `*/incoming/`, `plans-incoming/`, `showcase-incoming/` |
| Denetim görselleri | 90 gün | `review/` |
| Veri indirme paketi | 7 gün | `exports/` |
| Silinen hesap/profil verisi | 30 gün geri alma + kalıcı silme (en geç 60 gün, yedekler dahil) | `processDeletionsHourly` -> `purgePlayer` (plan ve vitrin dosyaları belge silinmeden ÖNCE toplanır; başkasının öğesine bıraktığı çıkartmalar dahil); 60 günü aşan bekleyen silme `stuckDeletions` alarmı; yetim dosya taraması (`saves/`, `snapshots/`, `plans/`, `showcase/`) |
| İdempotency, hız sınırı, eşleşme/ebeveyn kodu | 24 saat / 1 gün / 1 gün | TTL |

`purchases` (yasal saklama) silinmez, yalnız `playerId` boşaltılır. **Açık (Hukuk):** onay kaydı için "hesap silindikten sonra 3 yıl" önerisi henüz uygulanmadı; şimdi `purgePlayer` onay kaydını profille birlikte siler. Hukuk görüşü gelince ayrı bir saklama koleksiyonuna taşınır.

### 3.12 Silme akışları

**1.0 — "Verilerimi sil"** (Ebeveyn alanı):

1. Ebeveyn kapısı.
2. Ne silineceğinin resimli + yazılı özeti: ada, karakter, planlar, albüm, yedekler, ayarlar. Satın alımlar silinmez (mağaza hesabına bağlıdır; "geri yükle" ile geri gelir).
3. Öneri: "Önce adamı dışa aktar" (docs/41).
4. Onay: ekranda gösterilen 4 haneli sayıyı yazma.
5. Tüm uygulama veri dizini, önbellekler, yedek kapsamındaki dosyalar silinir; yeni `playerId`/`deviceId` üretilir; ilk açılış akışı başlar.
6. İşletim sistemi yedeğindeki eski kopya için bilgi notu: bir sonraki yedeklemede üzerine yazılır.

**1.5 — ebeveyn panelinden silme:**

| Seçenek | Etki |
|---|---|
| Çevrim içi özellikleri kapat | §3.9 şart 9; sunucu verisi 30 gün sonra silinir |
| Çocuk profilini sil | profil, arkadaşlıklar, çıkartmalar, anlık görüntü, bulut kayıt: **hemen** başkalarına görünmez; 30 gün geri alma penceresi; sonra kalıcı silme (yedekler dahil en geç 60 günde) |
| Hesabı sil | tüm profiller + Auth kaydı; aynı 30 gün penceresi |
| Hemen ve kalıcı sil | 30 gün penceresinden feragat; onay e-postasıyla; 72 saat içinde kalıcı |
| Verilerimi indir | kayıt dosyası (`.minik`) + profil ve onay özetinin okunabilir dökümü |

**Ebeveyn paneli veri hakları (B3, uyum C-04, C-05):** Ebeveyn alanı -> Çevrim içi -> **Verilerim**:

| Hak | Uygulama |
|---|---|
| Veriyi incele | `dataSummary`: profil kartı, onay kaydı ve yalnızca **sayılar** (arkadaş, bekleyen istek, engellenen, ziyaret, çıkartma, rapor, plan, yedek); başkasının verisi yok. Onay geri çekilmiş olsa da çalışır |
| Dışa aktar | `exportData({requestId})`: zip (README, `data.json`, `save/current.minik`) Storage'a yazılır, istemci indirip paylaşır/kaydeder (`.minik` "içe aktar" ile açılır). Günde en çok 2 farklı istek; aynı `requestId` yeniden denemesi kota harcamaz |
| Çevrim içini durdur | `consentRevoke` + bulut senkron durur + dinleyiciler kapanır; yedek listesi/geri yükleme kapanır (Storage kuralı `cloudSave` onayı ister); yerel oyun sürer; sunucu verisi 30 gün sonra silinir |
| Hesabı sil | ekrandaki 4 haneli sayıyı yazma + **taze** ebeveyn kapısı (üstteki ebeveyn alanı belirteci yetmez) + `accountDelete({requestId})`; tüm profiller hemen başkalarına gizlenir, **30 gün geri alma penceresi** (`executeAfter`), sonra kalıcı silme. Bekleyen silme varken ikinci istek AYNI pencereyi döner (uzamaz). Panel kalıcı silme **gününü** gösterir (geri sayım yok), "silmeyi geri al" `deletionCancel({requestId})`. Hemen/kalıcı silme istemciden kısaltılamaz (yalnızca e-posta onayı bağlantısı) |

K15: 30 gün geri alma penceresi bir **güvenlik gecikmesidir** (ebeveyn kapısındaki 30 sn bekleme ve İnci 3 dk geri al penceresi gibi), oynanış zamanlayıcısı değildir ve K15 "0 zamanlayıcı" ölçütünde muaftır; çocuk HUD'ında görünmez, ebeveyn alanında geri sayım olarak değil tarih olarak gösterilir.

Silme bir Cloud Function işidir; her koleksiyon ve Storage yolu için silme adımı `deletionManifest` listesinde tanımlıdır. Yeni koleksiyon eklendiğinde listeye eklenmezse CI kural testi kırılır.

### 3.13 Yasal talepler, telif ve taklit

- **Telif/marka/taklit şikâyeti:** destek e-postası + web formu (gizlilik politikası sayfasında). İçerik 72 saat içinde incelenir; haklıysa kaldırılır, sahibine kategori bildirimi gider, itiraz hakkı vardır.
- **Çocuk güvenliğini ilgilendiren yasa dışı içerik:** derhal kaldırma, kanıtın güvenli saklanması, yürürlükteki hukuka göre yetkili mercilere bildirim. Süreç olay müdahale el kitabında yazılıdır; 1.5 öncesi hukukçuyla doğrulanır.
- **Resmî makam talepleri:** yalnızca hukukçu üzerinden; elde tutulan veri zaten asgaridir.

### 3.14 Operasyon kararı (1.5 kapısı)

1.5'in başlaması için şunların yazılı cevabı gerekir (plan §15 soru 9):

| Soru | Asgari kabul edilebilir cevap |
|---|---|
| İncelemeyi kim yapar? | adı belli en az 1 kişi + yedek; veya sözleşmeli hizmet |
| Haftalık ayrılan süre? | kapasite modeli: 1.5'te yalnızca şikâyet ve belirsiz adlar (beklenen düşük hacim); 1.6'da yayın öncesi inceleme öğe başına 30–60 sn |
| İncelemeci refahı? | ağır içerikle karşılaşma olasılığı düşük ama sıfır değil; yükseltme yolu tanımlı |
| Acil kapatma kim, nasıl? | uzaktan yapılandırma anahtarları (docs/40 §3.10); telefonla 10 dakikada kapatılabilir |
| Maliyet? | sunucu maliyet bütçesi/oyuncu (plan §13 madde 68) içinde |

Cevap yoksa: 1.5 yalnızca **bulut kayıt** ile açılır (sosyal anahtarlar kapalı kalır); bulut kayıt moderasyon gerektirmez.

---

## 4. Veri

```json
{
  "GuardianSettings": {
    "typing": false,
    "showExternalText": false,
    "showExternalDrawings": false,
    "purchaseGate": true,
    "monthlySpendLimit": 250,
    "breakReminder": false
  },
  "ConsentRecord": {
    "profileId": "p_7f3c…",
    "accountUid": "fb_…",
    "state": "none | pending_verification | granted | reconsent_required | revoked",
    "method": "vpc_provider_card",
    "policyVersion": "2027-01",
    "ageBand": "under_13",
    "features": { "cloudSave": true, "friendsVisit": false, "receiveStickers": false, "publishPlans": false },
    "grantedAt": 0,
    "revokedAt": null
  },
  "Report": {
    "reportId": "rp_…",
    "ref": { "kind": "snapshot", "ownerId": "p_…", "snapshotVer": 12 },
    "category": "offensive | bothering | impersonation | other",
    "context": "visit",
    "reporterId": "p_…",
    "weight": 1.0,
    "at": 0
  },
  "ModerationItem": {
    "itemId": "mi_…",
    "ref": { "kind": "name", "ownerId": "p_…", "surface": "creation", "targetId": "cr_0012" },
    "state": "auto_check | needs_review | approved | rejected | hidden | appealed | withdrawn",
    "priority": "P1",
    "autoFindings": [{ "rule": "stem", "category": "profanity" }],
    "contentDigest": "a41c…",
    "ownerAgeBand": "13_15",
    "createdAt": 0,
    "dueAt": 0
  },
  "ModerationDecision": {
    "itemId": "mi_…", "by": "mod_01", "action": "reject", "category": "contact", "ruleRef": "33-3.4", "at": 0
  },
  "Sanction": { "profileId": "p_…", "step": 1, "until": 0, "reason": "three_rejects_30d" }
}
```

- `GuardianSettings` 1.0'da kayıttadır (ebeveyn gevşetmeleri `Player.settings.relaxations`; boş = varsayılan Çocuk Modu). Diğerleri 1.0'da yalnızca şemadır (docs/47), veri yoktur.
- `ConsentRecord.method` değerleri hukuk incelemesinden sonra sabitlenir. B2 kodu: VPC yöntemleri `docs/backend/ebeveyn-onayi-vpc.md` §4; kişinin kendi onayı `self_adult` / `self_teen`; ret `vpc_denied`.
- **Karma kitle (ADR 0010):** onayı kimin vereceği yaş bandı + ülke eşiğiyle sunucuda belirlenir (`age-policy.ts`): 13 altı her zaman doğrulanabilir ebeveyn izni (VPC); yetişkin kendi onayını tek ekranda verir; 13-17 ülke eşiğine göre. `audienceMode = "kids"` herkese 13 altı kurallarını uygular. Tel sözleşmesi: `consentRequest` (VPC oturumu `session`), `consentScopes` (kapsam aç/kapa), `ConsentWebhookBody` (`account-wire.ts`).
- Sunucuya özgü ek kayıt alanları (tel yanıtında yok): `approved` (doğrulanmış azami kapsam), bekleyen VPC oturumu (`vpcSessionId`, `vpcExpiresAt`, `vpcUrl`), `requested`. Ebeveyn e-postası hiçbir belgeye yazılmaz.
- `moderationCheck` tek tel sözleşmesi (B2): istek `{kind: "name", text, locale?}`, yanıt `{status: approved | rejected | pending, category | null}` (`account-wire.ts`; istemci ve sunucu aynı şema). Takma ad: 13 altı ve 13-17 kapalı küme, yetişkin serbest metin (`accountLink.profile.nickText`) sunucu ad süzgecinden geçer.
- `Report.reporterId` şikâyet edilen tarafa hiçbir zaman gösterilmez.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Koruma ayarı kayıtta yok/bozuk | bozulma, eski sürüm | şema varsayılanları | yükleme doğrulaması | **en korumalı** varsayılanlara düşer |
| Ebeveyn ayarı kapı dışından değişti | hata | ayar komutları kapı belirteci ister | komut doğrulayıcı | komut reddi; tanılama günlüğü |
| "Verilerimi sil" yarıda kesildi | süreç öldürüldü | silme işareti dosyası önce yazılır | açılışta işaret dosyası | silme kaldığı yerden tamamlanır |
| Sunucu süzgeci ulaşılamıyor (1.5) | ağ | — | `offline`/`timeout` | içerik `pending` kalır, yalnızca sahibine görünür; oyun sürer |
| Kuyruk taştı (1.6) | hacim | kapasite sigortası | kuyruk ölçümleri | `social.publish_paused` |
| Yanlış ret | süzgeç/insan hatası | `allow` listesi, ikinci inceleme | itiraz oranı | itiraz -> onay; kural/liste düzeltmesi |
| Yanlış onay (uygunsuz içerik yayında) | süzgeç kaçırdı | çok katmanlı hat | şikâyet | gizle -> incele -> reddet; özet engel listesine |
| Toplu haksız şikâyet | brigading | ağırlık kuralları | şikâyet kümelenmesi | içerik geri açılır; şikâyetçi ağırlığı düşer |
| Onay iptal edildi ama veri kaldı | silme işi başarısız | `deletionManifest` + yeniden deneme | günlük uzlaştırma işi: `revoked` profiller için kalan belge sayımı | alarm + elle tamamlama; 60 gün üst sınırı |
| Yaş bandı yanlış beyan | ebeveyn `adult` seçti | VPC + kural: beyan ebeveynin sorumluluğu | şikâyet, inceleme sinyalleri | profil çocuk bandına alınır, herkese açık içerik kapatılır, ebeveyne bildirim |
| İncelemeci kişisel veri gördü | araç hatası | araçta alan kısıtı | erişim günlüğü denetimi | erişim günlüğü + araç düzeltmesi |
| Acil durum | ciddi kötüye kullanım dalgası | acil kapatma anahtarları | izleme | sosyal yüzeyler kapatılır; oyun yerelde sürer |

---

## 6. Test ve kabul ölçütleri

**Sözleşme testleri (`MOD-Cxx`)** — `LocalModerationService`, `FakeModerationService` (sahte sunucu), 1.5'te gerçek backend.

| Kimlik | Ölçüt |
|---|---|
| MOD-C01 | Onay `granted` değilken `submit`/`report` `consent_required` (sahte/gerçek) veya `unavailable` (yerel) döner |
| MOD-C02 | `checkText` her uygulamada eşzamanlıdır ve aynı girdiye aynı kararı verir |
| MOD-C03 | `approved` olmayan içerik, sahibinden başka hiçbir profile dönmez |
| MOD-C04 | Aynı içerik özeti ikinci kez gönderilince önbellekteki karar döner, yeni kuyruk öğesi oluşmaz |
| MOD-C05 | Şikâyet sonrası içerik şikâyet edenin sorgularında görünmez |
| MOD-C06 | Profil silme sonrası `deletionManifest`'teki her yolda 0 belge/dosya |
| MOD-C07 | Çocuk profili için `visibility: public` ve keşif okuma istekleri `denied` |
| MOD-C08 | Yaptırım etkinken yayın istekleri `denied`; yerel oyun komutları etkilenmez |
| MOD-C09 | `social.publish_paused` açıkken herkese açık gönderim `unavailable`; arkadaş çemberi çalışır |

**Güvenlik Kuralları testleri (1.5, emülatör):** §3.9 tablosundaki her şart için en az bir "izin verilmemeli" ve bir "izin verilmeli" testi.

**Birim (1.0)**

- Koruma ayarı bozuk/eksik -> en korumalı varsayılan.
- Ebeveyn ayarı komutları kapı belirteci olmadan reddediliyor.
- "Verilerimi sil": her adımda süreç öldürme enjeksiyonu -> yeniden açılışta silme tamamlanıyor, yarım durum kalmıyor.

**Playwright (1.0)**

- Varsayılan derlemede çocuk HUD'ında: mağaza, fiyat, dış bağlantı, klavye girişi yok.
- "Verilerimi sil" sonrası ilk açılış akışı; eski ada erişilemiyor.

**Kabul ölçütleri (1.0)**

1. Çocuk Modu varsayılanları tabloyla birebir; her ayar kapı arkasında.
2. "Verilerimi sil" çalışıyor (plan §16 DoD).
3. MOD-C01–C02 yerel uygulamada, MOD-C01–C09 sahte sunucuda yeşil.
4. Kids Category / Families kontrol listesi (docs/42 §3.10) eksiksiz işaretli.

**Kabul ölçütleri (1.5, G14)**

1. §3.9'daki dokuz şartın testleri gerçek backend'de yeşil.
2. Hukuk incelemesi ADR'si yazılı; §3.10 açık soruları kapalı.
3. DPIA belgesi tamam.
4. Silme tatbikatı: test profili oluştur -> doldur -> sil -> 0 kalıntı.
5. Acil kapatma tatbikatı: anahtar çevrildikten sonra en geç 10 dakikada tüm istemcilerde sosyal yüzeyler kapalı.
6. §3.14 operasyon soruları yazılı olarak cevaplanmış.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/32 | yerel süzgeç, `nameStatus`, UGC yüzey envanteri, çizim riski |
| docs/29 | onay akışı, arkadaşlık, ziyaret, çıkartma, keşfe kapalılık |
| docs/40 | Firestore/Storage yapısı, Güvenlik Kuralları, uzaktan yapılandırma, silme işleri |
| docs/42 | ebeveyn kapısı, mağaza politika uyum listesi, hız sınırı altyapısı, App Check |
| docs/30 | yayınlanan planın doğrulanması |
| docs/25 | satın alma kapısı, harcama sınırı |
| docs/43 | analitik onayı ve veri envanteri |
| docs/41 | uçak modu garantisi (şart 9), dışa aktarma |
| docs/64 | yayın kontrol listesi: gizlilik politikası, mağaza formları |
| docs/47 | `GuardianSettings`, `ConsentRecord`, `Report`, `ModerationItem` şemaları |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Satın alma kapısı kilidi | `child_mode.purchase_gate_locked = true` | mağaza listeleme kararıyla (plan §15 soru 6) kesinleşir |
| "Verilerimi sil" onay kodu | 4 hane | — |
| Herkese açık otomatik gizleme | 24 saatte 3 güvenilir şikâyetçi veya ağır kategoride 1 | 1.6 |
| Profil başına şikâyet | günde 10 | 1.5 |
| Yeni hesap şikâyet ağırlığı | 0,5 (hesap yaşı < 7 gün) | 1.5 |
| Düşük isabet ağırlığı | 0,25 (son 20'de onay < %20) | 1.5 |
| Plan yayını | hesap yaşı >= 7 gün, günde 5 | 1.5; docs/30 ile aynı |
| Herkese açık gönderim | hesap yaşı >= 14 gün, haftada 3 | 1.6 |
| Ret sonrası bekleme | 3 ret / 24 saat -> 24 saat | 1.5 |
| SLA | P0/P1 24 saat, P2 72 saat, P3 48 saat | 1.5; operasyon kapasitesiyle doğrulanır |
| Kapasite sigortası | kuyruk > 200 veya en eski P3 > 72 saat | 1.6 |
| Yaptırım penceresi | 90 gün | 1.5 |
| Yaptırım süreleri | 7 gün / 30 gün | 1.5 |
| Silme geri alma penceresi | 30 gün (plan §7.5); kalıcı silme en geç 60. gün | 1.5 |
| "Hemen sil" süresi | 72 saat | 1.5 |
| Saklama: ziyaret kaydı | 30 gün | 1.5 |
| Saklama: çıkartma | en çok 180 gün | 1.5 |
| Saklama: şikâyet/karar | 1 yıl | hukuk incelemesiyle |
| Saklama: onay kaydı | hesap silindikten sonra 3 yıl (öneri) | hukuk incelemesiyle |
| Saklama: toplulaştırılmış analitik | 14 ay | docs/43 |
| Kullanılmayan cihaz kaydı | 180 gün | docs/40 |
| Acil kapatma yayılma süresi | <= 10 dk | docs/40 uzaktan yapılandırma |
