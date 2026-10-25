# 29 — Sosyal

> Kapsam: **1.0** = sunucusuz; gömülü örnek adalar + salt-okunur ziyaret modu + içe aktarılan anlık görüntüyü gezme + `SocialService` arayüzü ve `LocalSocialService`. **1.1–1.2** = değişiklik yok (yeni örnek adalar içerik olarak gelebilir). **Çevrim içi (1.5)** = ebeveyn onayı, çocuk profili, yan yana QR arkadaşlık, uzaktan salt-okunur ziyaret, 8 hazır çıkartma. **1.6** = gönderimli meydan okuma ve herkese açık keşif (çocuk profillerine kapalı). **2.0** = arkadaşa özel ortak parsel (bu dosyada yalnızca sınır olarak anılır).

---

## 1. Amaç ve ilkeler

Sosyal katmanın görevi: oyuncuya "başkaları da kuruyor, benimki de görülmeye değer" duygusunu vermek. Rekabet, sohbet, takip baskısı üretmek değildir.

1. **Kesin çizgi.** 1.0'da ağ üzerinden başka bir oyuncuya ulaşan tek bir bayt yoktur. Bu dosyada "1.5 hedef tasarımı" başlığı altındaki her şey tasarım sözleşmesidir; 1.0'da yalnızca arayüzü, veri şeması ve sözleşme testi vardır.
2. **Ziyaret her zaman salt-okunurdur.** Ziyaretçi ev sahibinin adasında hiçbir kalıcı değişiklik yapamaz; ev sahibine doğrudan ulaşamaz (mesaj, istek, çağrı yok).
3. **Asenkron.** Ziyaret, adanın anlık görüntüsünün (`IslandSnapshot`, docs/41) gezilmesidir; ev sahibi çevrim içi olmak zorunda değildir, "şu an çevrim içi" bilgisi hiç gösterilmez.
4. **İletişim = hazır çıkartma.** Serbest metin ve sohbet hiçbir sürümde yoktur.
5. **Yabancı yok.** Arkadaşlık yalnızca fiziksel yakınlık (yan yana QR) veya ebeveynin girdiği kodla kurulur. Arama, öneri, "arkadaşının arkadaşı" listesi yoktur.
6. **Varsayılan kapalı.** Çevrim içi her özellik ebeveyn kapısı + doğrulanabilir ebeveyn onayı olmadan açılmaz; kapatılınca oyun eksiksiz çalışır.
7. **Ceza ve sayaç yok.** Ziyaret sayısı, takipçi sayısı, beğeni sıralaması gösterilmez. Çıkartmalar sayı olarak değil, adada bulunan küçük nesneler olarak görünür.
8. **Aynı kod yolu.** 1.0'daki yerel ziyaret modu ile 1.5'teki uzaktan ziyaret aynı `VisitSession` kodunu kullanır; fark yalnızca anlık görüntünün nereden geldiğidir.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0 | 1.0'da sunucu, hesap, arkadaş, uzaktan ziyaret yok. `SocialService` = `LocalSocialService`. |
| K10 | Asenkron, salt-okunur ziyaret; hazır tepkiler; serbest sohbet yok. 1.0'da yalnızca dışa paylaşım (docs/30). |
| K11 | Yayınlanan UGC ve çıkartma kayıtları 1.5'te sunucu-otoriterdir; istemci yalnızca istek gönderir. |
| K12 | Çevrim içi hedef Firebase: arkadaş/ziyaret/tepki belgeleri Firestore'da, anlık görüntü Cloud Storage'da (docs/40). |
| K14 | 1.0'da yaş sorulmaz; herkes çocuk gibi korunur. Çevrim içi dönemde hesap ebeveyne aittir. |
| K15 | Ziyarette bekleme, "yarın tekrar gel" mekaniği, süreli ödül yok. |
| K18 | Ziyaret, arkadaş ekleme ve çıkartma bırakma akışları metinsiz tamamlanabilir (ebeveyn alanı hariç; orası bilinçli olarak yazılıdır). |
| K19 | Çıkartmalar emoji değildir; `tools/icon-forge` ile üretilen özgün piktogramlardır. |
| Plan §3.12 | Gizlilik varsayılanı: ada yalnızca arkadaşlara. Herkese açık olmak açık bir tercih; çocuk profilinde bu tercih yoktur. |
| Plan §7.10 | Servis arayüzü, `Friend/Visit/Reaction/visibility` şemaları, kapalı Dünya alt sekmeleri ve sahte sunucu sözleşme testleri 1.0'da yazılır. |

---

## 3. Kurallar ve akışlar

### 3.1 Kapsam çizgisi

| Özellik | 1.0 | 1.5 | 1.6 | 2.0 |
|---|---|---|---|---|
| Gömülü örnek adaları gezme | var | var | var | var |
| İçe aktarılan `.minik` anlık görüntüsünü gezme | var (ebeveyn kapısı arkasında içe aktarma) | var | var | var |
| Salt-okunur ziyaret modu (`VisitSession`) | var | var (taşıma katmanı eklenir) | var | var |
| Ziyarette fotoğraf çekme | var | var | var | var |
| Ziyarette yayınlanmış planı kaydetme | var (örnek adalardaki planlar) | var | var | var |
| Arkadaş listesi | yok (şema boş) | var | var | var |
| Yan yana QR arkadaşlık | yok | var | var | var |
| Ebeveyn kodu ile arkadaşlık | yok | var | var | var |
| Çıkartma bırakma / bulma | yok | var | var | var |
| Çevrim içi ebeveyn onayı akışı | yok | var | var | var |
| Haftalık tema vitrini (yarış değil: puan/sıralama yok, docs/28 §3.7.1) | yok (yerel tema, docs/28) | var (B5, `online.challenge`; çocuk: arkadaşlarla + küratörlü) | var (`public` kitle yetişkin doğrulanmış) | var |
| Keşfet (yalnız onaylı; arama yok, kategori ile göz atma) | yok | var (B5, `online.discover`: 13 altı yalnız küratörlü "çocuklara uygun" + arkadaş planları) | var (`public` onaylı + küratörlü) | var |
| Ortak parsel (arkadaşa inşa izni) | yok | yok | yok | var |

1.0'da Dünya sekmesi (AS 8'de belirir) üç öğe gösterir: **Örnek Adalar**, **Plan kodu içe/dışa aktarma** (docs/30), **Haftalık tema** (docs/28). Arkadaşlar, Ziyaret, Meydan Okuma, Harita alt sekmeleri bileşen olarak yazılıdır; `social.friends`, `social.visit_remote`, `social.challenge`, `world.map` bayrakları kapalı olduğundan DOM'a hiç eklenmez (kilitli silüet olarak da gösterilmez; çocuğa erişemeyeceği bir şey vaat edilmez).

### 3.2 Örnek adalar (1.0)

| Kural | Değer |
|---|---|
| Adet | 6 gömülü ada (içerik paketinde, `content/world/samples/`) |
| Biçim | `.minik` kabı, `kind: "island_snapshot"` (docs/41 §4.2); oyuncu kaydıyla aynı yükleyici |
| Boyut | ada başına en çok 200 KB |
| İçerik kuralı | **Yalnızca ücretsiz içerik** kullanır. Ücretli paket parçası içeren örnek ada içerik doğrulayıcıda hata verir (çocuğa vitrin yoluyla satış yapılmaz). |
| Çeşitlilik | 6 ada 6 farklı ada şekli ve 6 farklı baskın eğilim gösterir: küçük başlangıç adası (AS 6 düzeyi), bahçe adası, müzik adası, bilim adası, kıyı kasabası, Usta düzeyi gösteri adası |
| Kaydedilebilir plan | her adada 2–3 plan `publishable: true`; ziyaretçi plan rafına kaydedebilir |
| İlk karşılaşma | ilk 60 dakikanın 45–60 aralığında (docs/61) kıyıya yanaşan tekne; dokununca birinci örnek adaya gidilir; atlanabilir. Bu an Dünya sekmesinden bağımsızdır (sekme AS 8'de belirir). |
| Ödül | ilk ziyaret: kâşif Eğilimi XP + Ada Defteri keşif kaydı. Tekrar ziyaretin ödülü yok (öğütme yüzeyi olmasın). |
| Güncelleme | yeni örnek ada yalnızca mağaza güncellemesiyle (1.0–1.x); 1.5'te aynı biçim `RemoteContentService` üzerinden (docs/41). |

### 3.3 Salt-okunur ziyaret modu (`VisitSession`)

**Durum makinesi**

```
IDLE
  -> LOADING        (kaynak: sample | imported | remote)
LOADING
  -> VALIDATING     (kap + şema + bütçe; docs/41 §3.6 ile aynı doğrulayıcı)
VALIDATING
  -> REJECTED       (neden piktogramı + geri dön)
  -> ENTERING       (tekne animasyonu, 2–4 sn, atlanabilir)
ENTERING -> ACTIVE
ACTIVE
  -> PHOTO          (foto modu, docs/31)
  -> PLAN_PREVIEW   (yayınlanmış plan kartı)
  -> STICKER_PICK   (yalnızca remote + yetki varsa)
  -> LEAVING
LEAVING -> IDLE     (kendi adası yeniden somutlaşır)
```

**Kurallar**

1. `VisitSession` oyuncu durumundan **ayrı** bir durum ağacıdır. Oyuncunun `Island` durumu bellekte kalır, render tarafı boşaltılır (chunk'lar ve pişmiş mesh'ler LRU'ya bırakılır). Ziyaret boyunca oyuncu kaydına yazılan tek şey ziyaret kaydı (`Visit`) ve kaydedilen planlardır.
2. Ziyarette geçerli komut kümesi kapalı listedir: `visit.move`, `visit.emote`, `visit.photo`, `visit.save_plan`, `visit.leave_sticker`, `visit.exit`. Başka her komut komut yolunda `denied` ile reddedilir (UI'da zaten düğmesi yoktur; bu ikinci savunmadır).
3. Kur düğmesi, katalog, envanter, geri al/yinele gizlenir. HUD'da: geri dön (tekne ikonu), kamera, çıkartma (yalnızca remote), planlar (varsa).
4. Ziyaretçi karakteri adada yürür; etkileşim noktalarını kullanabilir (oturur, salıncakta sallanır). Kaynak toplanmaz, CP/İlham/Sikke kazanılmaz, görev ilerlemez (tek istisna: "bir örnek adayı gez" öğretici adımı).
5. Ev sahibinin karakteri anlık görüntüdeki görünümüyle boşta davranışı yapan bir sakin olarak görünür. Anlık görüntüdeki sakinler ve hayvanlar ucuz simülasyon modeliyle (docs/20) dolaşır; istek vermezler.
6. Gün evresi: anlık görüntüde kayıtlı evreyle başlar; ziyaretçi Gök Kadranı'nı yalnızca foto modunda kullanır.
7. Bütçe: ziyaret edilen ada, ziyaretçinin **cihaz katmanının** bütçesine göre işlenir. Detay Puanı cihaz tavanını aşıyorsa uzak temsil katmanı daha erken devreye girer (docs/37); ziyaret reddedilmez.
8. Eksik varlık (daha yeni içerik sürümü, sahip olunmayan paket): ziyaretçi yetkiye sahip olmasa da **görür** (görmek yetki gerektirmez; varlık paketi uygulamada gömülüdür). Uygulamada hiç bulunmayan varlık -> remap -> miras mesh -> gri yer tutucu (plan §4.9 sırası).
9. Anlık görüntünün `contentVersion` değeri uygulamadan yeniyse: REJECTED, "güncelle" piktogramı (mağaza bağlantısı yalnızca ebeveyn alanında).
10. Ziyaretten çıkış her an, tek dokunuşla. Uygulama arka plana geçerse ziyaret oturumu bellekten atılabilir; dönüşte oyuncu kendi adasında açılır (kayıp yok, çünkü ziyaretin kalıcı durumu yok).
11. Yerel etiketler (bölge adı, kıyafet seti adı, yedek adı; docs/32 §3.1) anlık görüntüde bulunmaz; ziyaretçi bunları göremez.

**Ziyarette görünen metin:** ada adı ve yaratım adları yalnızca `nameStatus` uygunsa yazı olarak görünür (docs/32 §3.6); aksi halde amblem görünür. Ziyaretçinin cihazı Çocuk Modundaysa yazı her durumda amblemle değiştirilir.

### 3.4 İçe aktarılan anlık görüntüyü gezme (1.0)

Bir `.minik` dosyası içe aktarılırken (docs/41 §3.5) ebeveyn iki seçenek görür: **Gez** ve **Bu cihaza geri yükle**. "Gez" seçilirse dosyanın yalnızca `snapshot` bölümü okunur ve `VisitSession` `imported` kaynağıyla başlar. Dosya "Gezilen adalar" rafına eklenir (en çok 12 ada, en eski düşer; raf kaydın parçası değildir, önbellek dizinindedir).

Bu akış 1.0'ın sunucusuz "arkadaşımın adasını gördüm" deneyimidir ve 1.5 uzaktan ziyaretin tam provasıdır.

### 3.5 `SocialService` arayüzü

Ortak tipler (docs/46 ile aynı): `Result<T> = { ok: true, value: T } | { ok: false, error: ServiceError }`, `ServiceError = { code, retryable, detail? }`, `code` kümesi: `unavailable | offline | timeout | denied | invalid | conflict | rate_limited | not_found | consent_required | internal`.

```
interface SocialService {
  capabilities(): SocialCapabilities            // eşzamanlı, asla hata vermez
  // Örnek ve içe aktarılan adalar (1.0'da çalışır)
  listSampleIslands(): Promise<Result<IslandCard[]>>
  listVisitedImports(): Promise<Result<IslandCard[]>>
  openSnapshot(ref: SnapshotRef): Promise<Result<IslandSnapshotHandle>>
  // Arkadaşlık (1.5)
  listFriends(): Promise<Result<Friend[]>>
  createPairingToken(): Promise<Result<PairingToken>>
  redeemPairingToken(payload: string): Promise<Result<PairingPreview>>
  confirmPairing(pairingId: string, confirmGlyphs: EmblemGlyphId[]): Promise<Result<FriendRequest>>
  createParentCode(): Promise<Result<ParentCode>>
  redeemParentCode(code: string): Promise<Result<FriendRequest>>
  listPendingRequests(): Promise<Result<FriendRequest[]>>
  resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<Result<void>>
  removeFriend(friendId: PlayerId): Promise<Result<void>>
  blockPlayer(playerId: PlayerId): Promise<Result<void>>
  // Ziyaret ve çıkartma (1.5)
  getFriendIsland(friendId: PlayerId): Promise<Result<IslandCard>>
  recordVisit(target: SnapshotRef): Promise<Result<Visit>>
  leaveSticker(input: StickerInput): Promise<Result<Reaction>>
  listReceivedStickers(sinceCursor?: string): Promise<Result<Page<Reaction>>>
  dismissSticker(reactionId: string): Promise<Result<void>>
  // Görünürlük (1.5)
  getVisibility(): Promise<Result<IslandVisibility>>
  setVisibility(v: IslandVisibility): Promise<Result<void>>
  // Plan yayını (1.5, B4; docs/30 §3.9.1)
  publishPlan(input: { file: Uint8Array }): Promise<Result<{ planId: string }>>
  listPublishedPlans(): Promise<Result<PublishedPlan[]>>     // kendi yayınların: bekliyor / yayında / reddedildi
  listFriendPlans(): Promise<Result<PublishedPlan[]>>        // arkadaşların yalnız ONAYLI planları
  unpublishPlan(planId: string): Promise<Result<void>>
  // Olaylar
  onChange(listener: (e: SocialEvent) => void): Unsubscribe
}

type SocialCapabilities = {
  samples: boolean; imports: boolean;
  friends: boolean; visitRemote: boolean; stickers: boolean;
  challenge: boolean; discovery: boolean   // B5: challenge = Haftalık vitrin (çevrim içi + arkadaş onayı), discovery = Keşfet (herhangi bir granted onay)
}
type SnapshotRef =
  | { source: "sample", id: ContentId }
  | { source: "imported", localId: string }
  | { source: "remote", ownerId: PlayerId, snapshotVer: number }
```

**`LocalSocialService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | `{samples:true, imports:true, friends:false, visitRemote:false, stickers:false, challenge:false, discovery:false}` |
| `listSampleIslands` | içerik manifestinden 6 kart; ağ yok; her zaman `ok` |
| `listVisitedImports` | önbellek rafındaki kartlar |
| `openSnapshot(sample / imported)` | dosyayı okur, docs/41 doğrulayıcısından geçirir, `IslandSnapshotHandle` döner |
| `openSnapshot(remote)` | `{ok:false, error:{code:"unavailable", retryable:false}}` |
| `listFriends`, `listPendingRequests`, `listReceivedStickers` | `{ok:true, value: []}` (boş liste; UI boş durumu çizer) |
| durumu değiştiren tüm uzak yöntemler | `{ok:false, error:{code:"unavailable", retryable:false}}`; **hemen** çözülür, asla askıda kalmaz, asla istisna fırlatmaz |
| `recordVisit(sample / imported)` | yerel `Visit` kaydı yazar (komutla), `ok` |
| `getVisibility` | `{ok:true, value:"private"}` |
| `setVisibility` | `unavailable` |
| `onChange` | abone eder; hiç olay yaymaz |

UI kuralı: hiçbir bileşen "çevrim içi mi" diye sormaz; yalnızca `capabilities()` okur. `friends:false` iken arkadaş alt sekmesi hiç kurulmaz.

### 3.6 Çevrim içi özellikleri açma: ebeveyn onayı akışı (1.5 hedef)

Giriş noktası yalnızca **Ebeveyn alanı -> Çevrim içi özellikler**. Çocuğun HUD'ında bu özelliklere götüren düğme, rozet, teşvik yoktur.

| Adım | Ekran | Kural |
|---|---|---|
| 1 | Ebeveyn kapısı | docs/42 §3.3. Geçilmeden sonraki adım yok. |
| 2 | Doğrudan bildirim | Tek ekranda, sade Türkçe: hangi veri toplanır (takma ad kimlikleri, amblem, ada anlık görüntüsü, arkadaş listesi, çıkartmalar), ne için, kim görür, ne kadar saklanır, nasıl silinir. Gizlilik politikasına bağlantı. "Kabul ediyorum" önceden işaretli değildir. |
| 3 | Yaş bandı beyanı | Ebeveyn, çocuğun yaş bandını seçer: `under_13`, `13_15`, `16_17`, `adult`. Doğum tarihi alınmaz. `adult` seçimi "bu profil bana ait" anlamına gelir ve adım 5'teki doğrulamayı yine gerektirir. |
| 4 | Ebeveyn hesabı | Firebase Auth: Apple ile giriş / Google ile giriş / e-posta bağlantısı. Hesap **ebeveynindir**. Misafir kimliği (anonim) bu hesaba bağlanır, `playerId` değişmez (docs/40 §3.2). |
| 5 | Doğrulanabilir ebeveyn onayı (VPC) | Yöntem: sertifikalı VPC sağlayıcısı üzerinden kart doğrulama işlemi veya eşdeğer kabul görmüş yöntem. "E-posta artı" yöntemi **yetmez** (içerik üçüncü kişilere gösterilecek). Yöntem seçimi 1.5 öncesi hukuk incelemesiyle kesinleşir (docs/33 §3.10). |
| 6 | Özellik anahtarları | Her biri ayrı, hepsi varsayılan kapalı: (a) bulut kayıt, (b) arkadaşlar ve ziyaret, (c) çıkartma alma, (d) plan yayınlama (yalnızca arkadaşlara). (b) kapalıyken (c) ve (d) seçilemez. |
| 7 | Çocuk profili | Takma ad kelime seçiciyle (sıfat + isim, docs/32 §3.4) + amblem (3 piktogram). Gerçek ad, fotoğraf, konum, doğum tarihi alanı **yoktur**. |
| 8 | Onay kaydı | `ConsentRecord` yazılır (docs/33 §4); ebeveyn e-postasına özet + tek dokunuşla iptal bağlantısı gider. |
| 9 | Bitiş | Ebeveyn alanında "Çevrim içi: açık" satırı ve her anahtarın durumu. Çocuk tarafında Dünya sekmesinde Arkadaşlar alt sekmesi belirir. |

**Karma kitle (ADR 0010, B2 kodu):** yukarıdaki adım 3 (yaş bandı beyanı) ve adım 5 (VPC) yaş bandına göre değişir; ayrıntı `docs/backend/ebeveyn-onayi-vpc.md` §3 ve §9.

- **Tarafsız yaş ekranı:** çevrim içi bir özellik ilk kez açılırken (gerçek akış; "Yakında" yer tutucusunda değil) çıkar. Yönlendirmesiz: varsayılan yaş ve ipucu yok; yaş sayısı tekerleği (4+ çocuk için büyük rakam + sayma noktaları). Cihaza yalnızca yaş bandı (+ kaba ülke) yazılır; doğum tarihi tutulmaz. `audienceMode = "kids"` ise ekran atlanır. Değiştirme ebeveyn kapısı arkasında.
- **13 altı:** adım 5 zorunlu (VPC). **Yetişkin:** adım 5 yerine kendi onayı, tek ekranda kapsamlarla (`self_adult`). **13-17:** ülke eşiğine göre biri.
- Adım 4 (ebeveyn hesabı) sırası: misafir kimlik -> profil (`accountLink`) -> `consentRequest`; ebeveyn kimliği sonra bağlanır.

**Onay durum makinesi**

```
none -> pending_verification -> granted -> revoked
granted -> reconsent_required   (politika sürümü maddi olarak değişti)
reconsent_required -> granted | revoked
```

- `pending_verification` 7 günde tamamlanmazsa kayıt silinir, `none`'a döner.
- `revoked` veya `reconsent_required` iken tüm çevrim içi yetenekler `capabilities()`'ten düşer; oyun yerelde eksiksiz sürer; sunucudaki anlık görüntü ziyaretçilere kapanır.
- İptal iki yerden yapılır: ebeveyn alanı (uygulama içi) ve e-postadaki bağlantı (uygulama silinmiş olsa bile).
- Onay kişiye değil **profile** bağlıdır; aynı ebeveyn hesabında birden çok çocuk profili olabilir (en çok 4), her biri ayrı onay ve ayrı anahtar taşır.

### 3.7 Çocuk profili (1.5 hedef)

| Alan | Kural |
|---|---|
| Takma ad | kelime seçiciden iki kimlik (`adjId`, `nounId`); serbest metin yok; sunucuda metin değil kimlik saklanır, her istemci kendi dilinde gösterir |
| Amblem | 3 piktogram + zemin rengi (docs/32 §3.3) |
| Karakter görünümü | anlık görüntüdeki karakter; profil fotoğrafı kavramı yok |
| Görünürlük | yalnızca onaylı arkadaşlar; `public` seçeneği çocuk profilinde arayüzde de kurallarda da yok |
| Aranabilirlik | yok; profil hiçbir listede, rafta, aramada görünmez |
| Tekillik | takma ad benzersiz değildir (benzersizlik baskısı sayı/ek üretir); arkadaşlar amblem + takma ad + karakter ile tanınır |
| Değiştirme | takma ad/amblem değişimi ebeveyn kapısı arkasında, 30 günde en çok 3 kez (taklit ve karışıklığı sınırlamak için) |

### 3.8 Arkadaşlık (1.5 hedef)

**Yol A — yan yana QR eşleşmesi**

| Adım | Cihaz A | Cihaz B |
|---|---|---|
| 1 | Arkadaşlar -> "Arkadaş ekle" -> QR gösterir (`PairingToken`, 120 sn geçerli, tek kullanımlık) | Arkadaşlar -> "Arkadaş ekle" -> "Tara" (kamera izni ilk kullanımda ebeveyn kapısı arkasından istenir) |
| 2 | bekler | QR okunur -> `redeemPairingToken` -> A'nın amblemi + takma adı + karakteri görünür |
| 3 | B'nin amblemi + takma adı görünür; ekranda 3 piktogramlık **eşleşme işareti** çıkar | aynı 3 piktogram görünür |
| 4 | çocuk, B'nin ekranındaki 3 piktogramı kendi ekranında sırayla seçer (`confirmPairing`) | bekler |
| 5 | `FriendRequest` iki taraf için `pending_parent` olur | aynı |
| 6 | ebeveyn kapısı -> onay (hemen veya sonra, ebeveyn alanındaki "bekleyen arkadaşlıklar"dan) | aynı |
| 7 | iki ebeveyn de onaylayınca `Friend` iki tarafta `active` | aynı |

- "Yan yana" kanıtı: 120 sn pencere + karşı ekrandaki işareti seçme zorunluluğu. Konum, Bluetooth, yakındaki cihaz taraması **kullanılmaz** (konum verisi üretmemek için).
- QR'ın ekran görüntüsü başkasına gönderilse bile 120 sn sonra geçersizdir ve adım 4 karşı ekranı görmeyi gerektirir.
- Bir ebeveyn reddederse istek iki tarafta da sessizce düşer; karşı tarafa "reddedildi" bilgisi gitmez (yalnızca 14 gün sonra bekleyen listeden kalkar).
- Ebeveyn, "yan yana eşleşmelerde her seferinde sor" (varsayılan) veya "yan yana eşleşmeyi onaysız kabul et" seçebilir. İkincisi yalnızca `13_15` ve üstü bantlarda sunulur.

**Yol B — ebeveyn kodu**

- Ebeveyn alanı -> "Arkadaş kodu oluştur": 8 karakterli kod (karışan karakterler çıkarılmış 31 harflik alfabe), 48 saat geçerli, tek kullanımlık.
- Diğer ebeveyn kendi ebeveyn alanında kodu girer -> karşı profilin amblemi + takma adı görünür -> onaylar -> kod sahibi ebeveyne onay isteği düşer -> o da onaylar.
- Kod yalnızca ebeveyn alanında üretilir ve girilir; çocuk arayüzünde kod alanı yoktur.
- Hatalı kod denemesi: profil başına saatte 5; aşılırsa 1 saat kilit.

**Ortak kurallar**

| Kural | Değer |
|---|---|
| Arkadaş tavanı | 50 (çocuk profili), 100 (yetişkin doğrulanmış) |
| Bekleyen istek tavanı | 10 |
| Arkadaş silme | tek taraflı, anında, karşı tarafa bildirim yok; iki taraftan da düşer |
| Engelleme | silme + aynı profille yeniden eşleşmeyi kalıcı kapatır; yalnızca ebeveyn alanından kaldırılır |
| Arkadaş listesi görünürlüğü | yalnızca sahibine; hiçbir arkadaş başka bir arkadaşın listesini göremez |
| Arkadaş kartında görünen | amblem, takma ad, karakter, ada küçük resmi. **Görünmeyen:** son görülme, çevrim içi durumu, AS, oynama süresi, satın alımlar |

**Ebeveyn onayı tek tek ve sunucuda (B3, ADR 0010)**

- **13 altı oyuncunun HER arkadaşlığı** (karşı taraf hangi bant olursa olsun, yetişkin dahil) ebeveyni tarafından **tek tek** onaylanır; bir isteğin onayı başkasına geçmez. 13-17 için yerel izin yaşının altında aynı kural (`consentModeFor` ≠ `self`), üstünde kişinin kendi onayı yeter. Kural tek yerdedir: `friendResolve` (`apps/server/src/handlers/social.ts`) + `firestore.rules` (`friends` / `friendRequests` istemci yazımına kapalı; onaysız profil bekleyen isteği bile okuyamaz).
- `friendResolve` sırası: (1) onaylayan tarafın profilinde `friendsVisit` onayı yoksa `consent_required`; (2) ebeveyn izni gereken tarafta onay kaydı VPC doğrulamalı olmalı (kişinin kendi onayı `self_*` ebeveyn izni sayılmaz) yoksa `parent_approval_required`; (3) iki taraf da onaylayınca etkinleştirme anı koşulları **yeniden** denetler: karşı tarafın onayı hâlâ `granted` mı, ebeveyn gereken tarafın `approvedBy` kaydı sahibinin hesabı mı, engel var mı; değilse etkinleşmez. Red her zaman serbesttir ve sessizdir.
- Onay geri çekilince (`consentRevoke`) o profilin bekleyen istekleri sessizce düşer, açık ebeveyn kodları kullanılamaz olur; mevcut arkadaşlıklar silinmez (onay yeniden verilirse sürer).
- **Yetişkin ↔ 13 altı:** yetişkin tek başına arkadaşlık kuramaz (çocuğun ebeveyni de onaylar); çocuğa yetişkinin **serbest takma adı** hiçbir yüzeyde gönderilmez (kart `nickText` yalnız yetişkin izleyiciye gider); yetişkin çocuğun adasına çıkartma bırakabilir ama **yalnız hazır küme** (sıra `0..7`, serbest alan şemada yok). Bu ilişkiye izin verilip verilmeyeceği hâlâ ürün + hukuk kararıdır (`backend/ebeveyn-onayi-vpc.md` §11).
- **Ebeveyn alanı (Ebeveyn alanı -> Çevrim içi -> Arkadaşlıklar):** bekleyen istekler (karşı profilin amblemi + takma ad kimlikleri; hangi tarafın ebeveyni onayladı), kabul/ret; mevcut arkadaşı **kaldır / engelle**; **engellenenler** listesi ve engeli kaldırma (yalnızca burada). Kartlar sunucudan gelir (`friendRequestList`, `friendList`, `blockList`, `blockRemove`); bekleyen isteğin kartı Güvenlik Kurallarıyla okunamaz. Çocuğun kendi Arkadaşlar ekranında kabul/ret/kaldır düğmesi **yoktur**; yalnızca "büyüğün onayı bekleniyor" göstergesi çıkar. Kapı: ebeveyn alanı belirteci geçerliyken yeniden sorulmaz.
- **Raporla / engelle (B3):** ziyaret edilen adada (HUD'da yalnızca ziyaretteyken "bir şey yanlış" düğmesi) ve gelen çıkartmada; iki hazır kategori (`offensive` kırıcı/uygunsuz, `bothering` rahatsız ediyor) + **engelle**. Çocuk için ebeveyn kapısı yok (yardım istemek engellenmez); 13 altında ve gençte not alanı yok, yetişkinde isteğe bağlı 200 karakter (sunucu `kids` kipinde yetişkin beyanını da 13 altı sayar). Gelen çıkartma raporu gönderen **profili** hedefler ve çıkartmayı raporlayanın gözünden kaldırır; ada raporu `sahip:sürüm` hedeflidir. Gönderince "büyüğüne de söyle" gösterilir; ebeveynin **Verilerim** özetinde rapor sayısı artar.

**Arkadaşlık durum makinesi**

```
(yok) -> paired_unconfirmed -> pending_parent -> active -> removed
                    |                 |             \-> blocked
                    \-> expired       \-> declined (sessiz) -> (yok)
```

### 3.9 Uzaktan ziyaret ve gizlilik (1.5 hedef)

| Görünürlük | Kim gezebilir | Kime sunulur |
|---|---|---|
| `private` | kimse | herkes için varsayılan (çevrim içi açılınca da) |
| `friends` | `active` arkadaşlar | ebeveyn "arkadaşlar ve ziyaret" anahtarını açınca seçilebilir |
| `public` | herkes (keşif rafları, 1.6) | yalnızca `adult` doğrulanmış profil; çocuk profilinde seçenek yok |

- Yayınlanan şey adanın kendisi değil **anlık görüntüsüdür**: senkron başarıyla tamamlandığında (docs/40 §3.4) ve görünürlük `friends`/`public` ise sunucu, tam kayıttan `snapshot` bölümünü türetir, ön denetimden geçirir (docs/33 §3.4) ve `snapshots/{playerId}/` yoluna koyar.
- Ön denetimden geçmemiş anlık görüntü başkasına **görünmez**; ziyaretçiler son onaylı sürümü görür. Hiç onaylı sürüm yoksa ada kartı "henüz hazır değil" piktogramı gösterir.
- Ev sahibi "şimdi güncelle" diyemez ve ziyaretçi sayısı göremez; yalnızca "adan arkadaşlarına açık" durumu ve son yayın küçük resmi görünür.
- Ziyaret bağlantısı yoktur (1.5). Ziyaret yalnızca arkadaş kartından başlar. Derin bağlantı 1.6'da yalnızca `public` adalar için ve tahmin edilemez, iptal edilebilir belirteçle gelir (docs/30 §3.9).
- Ziyaret kaydı (`Visit`) ev sahibine "kim, ne zaman" olarak **gösterilmez**. Ev sahibi yalnızca bırakılan çıkartmaları bulur.
- Çevrimdışıyken arkadaş adası: son indirilen anlık görüntü önbellekteyse (en çok 5 ada, LRU) gezilir; çıkartma bırakma kapalıdır (kuyruklanmaz; çevrim içi olunca geriye dönük gönderim yapılmaz).

### 3.10 Hazır çıkartmalar (1.5 hedef)

| Kimlik | Anlam | Keşif rafı eşlemesi (1.6) |
|---|---|---|
| `social.sticker.heart_01` | sevdim | sıcak |
| `social.sticker.cozy_01` | çok rahat | rahat |
| `social.sticker.funny_01` | güldürdü | komik |
| `social.sticker.beautiful_01` | çok güzel | güzel |
| `social.sticker.unusual_01` | hiç görmemiştim | sıra dışı |
| `social.sticker.clap_01` | emeğine sağlık | sıcak |
| `social.sticker.star_01` | harika fikir | güzel |
| `social.sticker.wave_01` | uğradım, selam | (raf etkisi yok) |

Kurallar:

1. Küme kapalıdır; olumsuz, alaycı veya ikili anlama açık çıkartma eklenmez. Yeni çıkartma içerik güncellemesiyle ve docs/33 §3.8 kültürel incelemesinden geçerek gelir.
2. Çıkartma bir **yere** bırakılır: ziyaretçi bir nesneye veya zemine dokunur, çıkartma oraya küçük bir kâğıt figür olarak iliştirilir (`cell` + isteğe bağlı `targetUid`). Ev sahibi adasına döndüğünde onu bulur ("Vay!" anı 15).
3. Ziyaret başına en çok 3 çıkartma; aynı ziyaretçi aynı adaya 24 saatte en çok 3 (sunucu sınırı; oyun içi sayaç gösterilmez, sınıra gelince çıkartma düğmesi uyur).
4. Ada başına saklanan çıkartma: 40. Dolunca en eski düşer. Ev sahibi çıkartmayı dokunarak toplar (Ada Defteri "gelen selamlar" sayfasına yapışır, en çok 200) veya bırakır.
5. Çıkartma, ev sahibine **kimden** geldiğini amblemle gösterir. Engellenen profilin çıkartmaları silinir.
6. Çıkartma ödül vermez (Sikke/CP/İnci yok). Sosyal davranışı para birimine bağlamak tepki çiftçiliği üretir.
7. Ebeveyn "çıkartma alma" anahtarını kapatırsa gelen çıkartmalar sunucuda reddedilir; gönderen tarafta normal görünür (reddedildiği bildirilmez).
8. Çıkartmalar piktogram + kısa animasyon + sestir; üzerinde yazı yoktur.

**Ziyaretçi defteri ekranı (B4, `online.guestbook`, `VITE_ONLINE` + `online.visit` arkasında):** Dünya alt satırındaki "Ziyaretçi defteri" girişi (çevrim içi katmanda "Yakında" yer tutucusunun yerini alır) adaya bırakılan çıkartmaları listeler: çıkartma piktogramı + hazır etiketi, GÖNDEREN (arkadaş kartı: amblem + kapalı küme takma ad; yetişkin izleyiciye yetişkinin serbest adı; 13 altı izleyiciye serbest ad hiç gitmez; arkadaşlığı biten göndericinin kartı yoktur, silüet), tarih (en yeni üstte), **kaldır** (ebeveyn kapısı gerekmez) ve **raporla** (B3 rapor paneli, kapı yok; rapor edilen çıkartma defterden kalkar). Defteri yalnız sahibi okur (`players/{p}/inbox` kuralı, emülatör testli); ödül, yazı ve sayaç yoktur. Çıkartma alma izni (`receiveStickers`) kapalıysa defter yalnız ipucu gösterir.

### 3.11 Keşfe kapalılık (1.6 hedef; kural şimdiden sabit)

| Kural | Uygulama noktası |
|---|---|
| Çocuk profili keşif raflarında **görünmez** | sunucu: raf sorgusu yalnızca `ageBand == "adult"` ve `visibility == "public"` belgeleri döner; Güvenlik Kuralları çocuk profilinin `public` yazmasını reddeder |
| Çocuk profili keşif raflarını **göremez** | istemci: `capabilities().discovery == false`; sunucu: raf uç noktası çocuk profiline `denied` döner (istemciye güvenilmez) |
| Çocuk profili vitrine yalnız **ebeveyn izniyle** gönderir (ADR 0010 madde 5 / B5) | sunucu: `publishPlans` kapsamı yoksa `consent_required`; `public` kitle `public_not_allowed`; fotoğraf her zaman insan incelemesi (docs/28 §3.7.1) |
| Çocuk profili vitrinde ve Keşfet'te yalnız onaylı arkadaşlarının ve küratörlü "çocuklara uygun" içeriği görür | sunucu `showcaseList`/`discoverList` kitleyi belirler; kurallar (Firestore + Storage) aynısını uygular |
| Çocuk profili haftalık temayı yerelde oynar | docs/28; ödül yerel, vitrine gönderim ödülü değiştirmez |
| Yetişkin profilin herkese açık adasına çocuk profili giremez | raf kapalı olduğu için yol yok; doğrudan `remote` isteği de `denied` |

#### 3.11.1 Haftalık vitrin ve Keşfet — B5 uygulaması (ADR 0010; `capabilities().challenge` / `discovery` artık gerçek)

Kural tablosu yukarıdadır; B5 ile şu sunucu uç noktaları ve kontrolleri vardır (hepsi App Check + etkin profil ister, kitleyi **sunucu** belirler):

| Uç | Kontrol |
|---|---|
| `showcaseSubmit({requestId, planId, audience?})` | `publishPlans` onayı; plan kendisinin ve `approved`; `public` yalnız doğrulanmış yetişkin + herkese açık plan; aynı plan haftada bir; haftada en çok 3; günde 3 |
| `showcase-incoming/{p}/{id}.jpg` (Storage) + `showcasePhotoPublish` | kural: sahip + `publishPlans` + ≤ 192 KB + `image/jpeg` + ad + kitle üst verisi; tetikleyici: hesap yaşı, `public` doğrulaması, hız/hafta sınırı, JPEG biçimi + **EXIF/IPTC/yorum yasağı** + kenar 64-1024 px; karar HER ZAMAN `pending` (insan) |
| `showcaseList({scope: week \| archive \| mine})` | `friendsVisit` onayı (kendi öğeleri hariç); görünürlük `canSee`: sahibi; onaylı + engel yok + (aktif arkadaş \| `public` ve izleyici yetişkin \| küratörlü ve (yetişkin \| çocuklara uygun)); bağlı plan yayında değilse öğe görünmez |
| `showcaseReact({requestId, entryId, sticker})` | hazır çıkartma 0..7; yalnız bu haftanın, görünür, başkasının öğesine; öğe başına tek (değişir); sahibi `receiveStickers` kapalıysa sessiz `rejected`; arşivde `archived` |
| `showcaseRemove({entryId})` | yalnız sahibi; belge, tepkiler, dosya, açık inceleme kaydı silinir |
| `discoverList({category?})` | etkin onay; 13 altı/13-17: küratörlü + `kidSafe` + onaylı arkadaş planları; yetişkin: küratörlü + `public` onaylı + arkadaş; **arama/serbest metin yok** (kapalı kategori: ev, doğa, ışıklar, süs, yollar); en çok 60 öğe; ad yalnız yetişkin izleyiciye |
| `moderationCurate` | yalnız moderatör; yalnız onaylı ve `public` (yetişkin sahipli) plan/vitrin öğesi; çocuğun arkadaş kitleli içeriği küratörlüğe ALINAMAZ (`not_public`) |

Hiçbir yanıt/belge `rank`, `score`, `votes`, `likes`, `count` benzeri alan taşımaz (şemalar `.strict()`, sözleşme ve kural testleri denetler). Okuma yolları `publishedBlueprints`/`showcaseEntries` kuralları + `plans/…`, `showcase/…` Storage kurallarıyla aynı kitle mantığını uygular (savunma katmanı).

**Rafa al:** `SocialService.fetchPlanFile(planId)` yayın yolundan okur (Storage kuralı), plan **yerel içe aktarma hattından** geçer (`blueprint.import`, kaynak amblemiyle: `origin.from`), ebeveyn kapısı (`import_export`) arkasındadır; yerel doğrulayıcı reddi / `slots_full` / `duplicate` koduyla döner. Arkadaş adasında (Ziyaret paneli) arkadaşın planları, Keşfet ve vitrin aynı akışı kullanır.

### 3.12 Çevrim içini kapatma

Ebeveyn herhangi bir anahtarı kapattığında:

- İstemci: ilgili yetenek `capabilities()`'ten düşer, alt sekme kaybolur. Yerel arkadaş önbelleği silinir.
- Sunucu: görünürlük `private` olur; anlık görüntü ziyaretçilere kapanır (dosya 30 gün saklanır, sonra silinir; "her şeyi sil" seçilirse hemen).
- Oyun: kayıt, ilerleme, planlar, yaratımlar etkilenmez. Toplanmış çıkartmalar Ada Defteri'nde kalır.

### 3.13 Bildirim

1.0'da yok. 1.5'te de "arkadaşın ziyaret etti" anlık bildirimi **yok**; çıkartmalar oyunu açınca adada bulunur. Bildirim kararı gelecekte değişirse plan §5.3 sınırları geçerlidir (isteğe bağlı, ebeveyn alanından, günde en çok 1).

---

## 4. Veri

Tam şemalar docs/47. Aşağıdakiler 1.0'da **tanımlı ve boş** durur.

```json
{
  "Friend": {
    "friendId": "p_7f3c…",
    "since": 0,
    "method": "qr | parent_code",
    "status": "pending_parent | active | removed | blocked",
    "profile": {
      "nick": { "adjId": "nick.adj.sunny_01", "nounId": "nick.noun.otter_01" },
      "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 }
    },
    "islandCard": { "snapshotVer": 0, "thumbRef": null }
  },
  "Visit": {
    "visitId": "v_01",
    "target": { "source": "sample", "id": "world.sample.garden_01" },
    "at": 0,
    "savedPlanIds": [],
    "stickersLeft": 0
  },
  "Reaction": {
    "reactionId": "r_01",
    "stickerId": "social.sticker.cozy_01",
    "fromId": "p_…",
    "fromEmblem": { "glyphs": ["…", "…", "…"], "bg": 3 },
    "cell": { "x": 212, "z": 96 },
    "targetUid": null,
    "at": 0,
    "state": "placed | collected"
  },
  "IslandVisibility": "private | friends | public",
  "SocialState": {
    "friends": [],
    "visits": [],
    "receivedStickers": [],
    "collectedStickers": [],
    "visibility": "private",
    "sampleVisited": ["world.sample.starter_01"]
  }
}
```

**Örnek ada manifest satırı**

```json
{
  "id": "world.sample.garden_01",
  "ver": 1,
  "nameKey": "world.sample.garden_01.name",
  "file": "samples/world.sample.garden_01.minik",
  "sha256": "…",
  "as": 14,
  "affinity": "creative",
  "plans": ["plan.sample.trellis_01", "plan.sample.pond_bridge_01"],
  "order": 2
}
```

**Eşleşme belirteci (QR içeriği, 1.5)**

```json
{ "v": 1, "t": "pair", "pid": "kJ3…(rastgele eşleşme belgesi kimliği)", "tok": "…(tek kullanımlık belirteç)", "exp": 0 }
```

QR'da oyuncu kimliği, takma ad veya amblem **bulunmaz**; yalnızca sunucudaki kısa ömürlü eşleşme belgesinin kimliği (`pid`) ve tek kullanımlık belirteç (`tok`; sunucuda yalnızca özeti saklanır) bulunur. `exp` ms damgasıdır; geçerlilik sunucuda 120 sn.

**Tel sözleşmesi (docs/40 §3.10; `packages/schema/src/social-wire.ts`)**

| Çağrı | İstek | Yanıt |
|---|---|---|
| `pairingCreate` | `{}` | `{pairingId, token, expiresAt}` (QR içeriği bundan üretilir) |
| `pairingRedeem` | `{pairingId, token}` | `{host: {nick, emblem, snapshotVer, thumbPath}, mark: [0..11 ×3]}` |
| `pairingConfirm` | `{pairingId, mark}` | `{requestId, fromPlayerId}` |
| `parentCodeCreate` | `{}` | `{code (8 kr), expiresAt}` |
| `parentCodeRedeem` | `{code}` | `{requestId, host}` |
| `friendResolve` | `{requestId, approve}` | `{state}` |
| `friendRemove` / `friendBlock` | `{friendId, block}` / `{friendId}` | `{}` |
| `visitRecord` | `{hostId, snapshotVer}` | `{}` |
| `stickerLeave` | `{hostId, sticker (0..7), cell, targetUid?}` | `{id}` |
| `stickerDismiss` | `{reactionId}` | `{}` |
| `report` | `{targetType: island\|plan\|profile, targetId, category: offensive\|bothering\|impersonation\|other, note?}` | `{id}` |

- Servis arayüzündeki `confirmGlyphs: string[]` eşleşme işaretinin piktogram dizinleridir: onluk sayı dizgesi (`"0"`..`"11"`), tam 3 tane. `redeemPairingToken` önizlemesi (`host`, `mark`) arayüze döner; kodu giren profilin kimliği isteğin `fromPlayerId`'sidir.
- Çıkartma bir yere bırakılır (§3.10 madde 2): `cell` zorunludur (zemin hücresi 0..65535), nesneye bırakılıyorsa `targetUid`. Konum seçimi olmayan arayüz `cell: 0` gönderir.
- Bekleyen istekler `friendRequests/{id}` belgelerindedir (yalnızca iki tarafın profili okur); istemci `fromPlayerId == ben` ve `toPlayerId == ben` için iki ayrı sorgu yapar, kendi ebeveyn onayı (`parentOk`) henüz verilmemiş `pending_parent` olanları listeler. `players/{p}/friends` yalnızca `active` arkadaşları taşır.
- Kota: aynı ziyaretçi aynı adaya günde en çok 3 çıkartma (sunucu); kota aşımı `rejected` (`failed-precondition`). Çıkartma işlemi belgeyi kendisi işler (`viaCallable`), Firestore tetikleyicisi ikinci kez saymaz.
- Şikâyet kategorileri docs/33 §3.5'in dört resimli seçeneğidir (§4'teki `hurtful | inappropriate` adları eski taslaktı).

`Visit.at` ve `Friend.since` 1.0'da cihaz saatinden yazılır, 1.5'te sunucu damgasıyla değiştirilir.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Örnek ada dosyası bozuk | paket bozulması | derlemede sha256 + CI'da her örnek adayı yükleme testi | açılışta hash, yüklemede kap doğrulaması | o kart gizlenir, diğerleri çalışır; tanılama günlüğüne kayıt |
| İçe aktarılan anlık görüntü bütçe üstü | kurcalanmış/ileri sürüm dosya | doğrulayıcı mutlak tavanları | VALIDATING | REJECTED + neden piktogramı; oyuncu durumuna dokunulmaz |
| Ziyarette bellek baskısı | büyük ada + min cihaz | kendi adasının render'ı boşaltılır; uzak temsil erken | bellek baskısı olayı | kalite kademesi düşer; yetmezse ziyaret nazikçe sonlanır, kendi adası açılır |
| Ziyaret sırasında uygulama öldürüldü | OS | ziyaretin kalıcı durumu yok | açılışta `VisitSession` yok | kendi adasında açılır |
| Ziyarette yasak komut | hata/kurcalama | kapalı komut listesi | komut yolu `denied` sayacı | komut düşer; tanılama günlüğü |
| QR süresi doldu (1.5) | 120 sn geçti | ekranda eriyen halka (rakamsız süre göstergesi; oyun zamanlayıcısı değil, güvenlik süresi) | `redeemPairingToken` -> `not_found` | "yeniden göster" tek dokunuş |
| Eşleşme işareti yanlış seçildi | çocuk yanlış piktograma bastı | 3 piktogram, büyük hedefler | `confirmPairing` -> `invalid` | 2 deneme daha; sonra belirteç iptal, baştan |
| Ebeveyn onayı gelmedi | ebeveyn meşgul | bekleyen liste ebeveyn alanında | `pending_parent` > 14 gün | sessizce düşer |
| Çıkartma gönderilemedi | ağ yok / hız sınırı | düğme `capabilities` + yerel sayaçla uyur | `offline` / `rate_limited` | çıkartma bırakılmaz, kuyruklanmaz; yumuşak "olmadı" tınısı |
| Arkadaş anlık görüntüsü yok | henüz onaylı sürüm yok | — | `not_found` | kart "henüz hazır değil" piktogramı |
| Onay iptal edildi, istemci çevrimdışı | e-posta bağlantısından iptal | sunucu tarafı anında kapatır | sonraki bağlantıda `consent_required` | istemci yetenekleri düşürür, yerel arkadaş önbelleğini siler |
| Engellenen profilden istek | yeniden eşleşme denemesi | engel listesi sunucuda | `redeem*` -> `denied` | taraflara nötr "olmadı" |
| Servis `unavailable` (1.0) | tasarım gereği | UI yalnızca `capabilities()` okur | sözleşme testi | ilgili yüzey hiç kurulmaz |

---

## 6. Test ve kabul ölçütleri

**Sözleşme testleri (`packages/testkit`, `SOC-Cxx`)** — her biri üç uygulamaya karşı koşar: `LocalSocialService`, sahte sunuculu `FakeSocialService`, 1.5'te `FirebaseSocialService` (emülatör).

| Kimlik | Ölçüt |
|---|---|
| SOC-C01 | `capabilities()` eşzamanlı döner, hiçbir koşulda istisna fırlatmaz |
| SOC-C02 | Yetenek `false` ise ilgili yöntem 50 ms içinde `unavailable` döner; askıda söz kalmaz |
| SOC-C03 | `listFriends` yetenek yokken `ok` + boş liste döner |
| SOC-C04 | `openSnapshot(sample)` 6 örnek adanın hepsinde `ok` |
| SOC-C05 | Eşleşme belirteci tek kullanımlıktır; ikinci `redeem` `not_found` (yalnızca sahte/gerçek sunucu) |
| SOC-C06 | Süresi dolan belirteç `not_found` |
| SOC-C07 | İki ebeveyn onayı olmadan `Friend.status` asla `active` olmaz |
| SOC-C08 | `removeFriend` sonrası iki tarafın listesinde kayıt yok |
| SOC-C09 | `blocked` profille `redeem*` her zaman `denied` |
| SOC-C10 | Ziyaret başına 4. çıkartma `rate_limited` |
| SOC-C11 | `visibility: private` adaya arkadaş `getFriendIsland` -> `denied` |
| SOC-C12 | Çocuk profili `setVisibility("public")` -> `denied` |
| SOC-C13 | Onay `revoked` olunca tüm uzak yöntemler `consent_required` |
| SOC-C14 | Arkadaş olmayan profilin anlık görüntüsü `denied` |
| SOC-C15 | Ön denetimden geçmemiş anlık görüntü arkadaşa dönmez; son onaylı sürüm döner |

**Birim / özellik testleri**

- `VisitSession` içinde rastgele komut dizileri: oyuncu `Island` durumunun hash'i ziyaret öncesi ve sonrası eşit (fast-check değişmezi).
- Ziyaret komut kümesi dışındaki her komut `denied`.
- Ücretli içerik kullanan örnek ada içerik doğrulayıcıda hata verir.
- Anlık görüntüde yerel etiket alanı bulunursa doğrulayıcı hata verir.

**Playwright**

- AS 8 öncesi Dünya sekmesi yok; AS 8'de 3 öğe; kapalı alt sekmeler DOM'da yok.
- Metinsiz derlemede: tekneye dokun -> örnek ada -> gez -> foto -> plan kaydet -> geri dön akışı tamamlanıyor.
- Uçak modunda 6 örnek adanın tamamı açılıyor.

**Kabul ölçütleri (1.0)**

1. 6 örnek ada min cihazda 30 fps ve bütçe içinde geziliyor; giriş animasyonu dahil yükleme <= 4 sn.
2. Ziyaret öncesi/sonrası oyuncu kaydı bayt-eşit (ziyaret kaydı ve kaydedilen plan dışında).
3. iOS'ta dışa aktarılan ada Android'de "Gez" ile açılıyor ve tersi.
4. SOC-C01–C04 `LocalSocialService` ile yeşil; SOC-C05–C15 `FakeSocialService` ile yeşil.
5. Ağ izlemesinde sosyal katmandan çıkan istek sayısı 0.

**Kabul ölçütleri (1.5, G14)**

1. SOC-C01–C15 gerçek backend'de yeşil.
2. Onaysız profil için sunucuya yazılan sosyal belge sayısı 0 (Güvenlik Kuralları testi).
3. Çocuk profili ile keşif/yayın uç noktalarına yapılan tüm isteklerin `denied` döndüğü kural testleri yeşil.
4. 4–6 yaş 5 çocuktan en az 4'ü yan yana QR eşleşmesini (ebeveyn onay adımı hariç) yardımsız tamamlıyor.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/41 | `.minik` kabı, `IslandSnapshot`, içe aktarma doğrulayıcısı, `RemoteContentService` |
| docs/40 | hesap bağlama, Firestore koleksiyonları (`friends`, `pairings`, `reactions`, `islands`), Güvenlik Kuralları |
| docs/33 | ön denetim hattı, Çocuk Modu matrisi, onay kaydı, hukuki uyum listesi, şikâyet/engelleme |
| docs/32 | takma ad kelime seçici, amblem, `nameStatus`, yerel etiketler |
| docs/30 | plan kodu, paylaşım kartı, derin bağlantı |
| docs/31 | ziyarette foto modu |
| docs/42 | ebeveyn kapısı, hız sınırları, eşleşme belirteci güvenliği |
| docs/28 | haftalık tema (1.0), Haftalık vitrin (B5; §3.7.1) |
| docs/20, docs/37 | ziyarette sakin simülasyonu, bütçe ve uzak temsil |
| docs/46, docs/47 | servis kaydı (DI), `ServiceError`, şemalar |
| docs/61 | ilk örnek ada ziyaretinin ilk 60 dakikadaki yeri |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Gömülü örnek ada sayısı | 6 | içerik üretim yüküne göre; G9'da kesinleşir |
| Örnek ada dosya tavanı | 200 KB | paket boyutu bütçesi (docs/37) ile doğrulanır |
| Örnek ada başına kaydedilebilir plan | 2–3 | — |
| Gezilen içe aktarılmış ada rafı | 12 ada, LRU | önbellek dizini, yedeğe girmez |
| Arkadaş adası çevrimdışı önbelleği | 5 ada, LRU | 1.5 |
| Ziyaret giriş animasyonu | 2–4 sn, atlanabilir | plan K15 kutlama aralığıyla aynı |
| Eşleşme belirteci ömrü | 120 sn | 1.5; çocuk oynatma testiyle doğrulanır |
| Eşleşme işareti | 3 piktogram, 3 deneme | 1.5 |
| Ebeveyn kodu | 8 karakter, 31 harflik alfabe, 48 saat, tek kullanım | 1.5 |
| Ebeveyn kodu deneme sınırı | 5 / saat, sonra 1 saat kilit | 1.5 |
| Arkadaş tavanı | 50 çocuk / 100 yetişkin | 1.5; sunucu maliyet bütçesiyle doğrulanır |
| Bekleyen istek tavanı | 10; 14 günde düşer | 1.5 |
| Hesap başına çocuk profili | 4 | 1.5 |
| Takma ad/amblem değişimi | 30 günde 3 | 1.5 |
| Çıkartma kümesi | 8 | plan §3.12 |
| Ziyaret başına çıkartma | 3 | 1.5 |
| Aynı adaya 24 saatte çıkartma | 3 | 1.5, sunucu sınırı |
| Adada saklanan çıkartma | 40 | 1.5 |
| Defterde toplanan çıkartma | 200 | 1.5 |
| Onay doğrulama bekleme süresi | 7 gün | 1.5 |
| Kapatılan anlık görüntünün saklanması | 30 gün | 1.5; docs/33 saklama tablosu |
| Yaş bantları | `under_13`, `13_15`, `16_17`, `adult` | 1.5; hukuk incelemesiyle kesinleşir |
