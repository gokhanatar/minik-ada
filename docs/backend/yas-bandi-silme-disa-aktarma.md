# Yaş bandı, hesap silme ve veri dışa aktarma (1.5)

## 1. Yaş bandı (doğum tarihi tutulmaz)

- Doğum tarihi **hiçbir yerde** istenmez, saklanmaz, hesaplanmaz.
- Profil oluştururken ebeveyn kapısının ardından tarafsız bir seçim yapılır: **çocuk** (varsayılan) veya **yetişkin**. Seçimde yaş sorulmaz; ekranda "Bu profili kim kullanacak?" sorusu ve iki resimli seçenek bulunur.
- Saklanan: `players/{playerId}.ageBand` yalnızca `child` | `adult`. Tek bit.
- Güvenli varsayılan: belirsizlikte `child`. `adult` profil yalnızca ebeveyn kapısı geçilerek seçilir ve profil hesabın sahibi (yetişkin) için kullanılabilir.
- `adult` profil bile hesap sahibinin ebeveyn hesabı altındadır; herkese açık yüzeyler yalnız `adult` için açılabilir (`docs/33` §3.9 şart 6) ve 1.5'te kapalıdır.
- Band değişikliği: yalnız ebeveyn kapısıyla; `child` -> `adult` değişince yeni onay ve politika gösterilir; `adult` -> `child` anında uygulanır ve herkese açık içerik görünmez olur.
- Moderatör yaş bandını yalnız `child`/`adult` olarak görür.
- Mağaza yaş derecelendirmesi bundan bağımsızdır (`docs/store/`).

## 2. Hesap ve profil silme (30 gün)

| Eylem | Hemen | 30 gün içinde | Sonra |
|---|---|---|---|
| Çevrim içi özellikleri kapat | Çevrim içi yazımlar kapanır | Sunucu verisi geri alınabilir | 30. günde kalıcı silme |
| Çocuk profilini sil | Başkalarına görünmez; arkadaşlıklar kopar; yayın geri çekilir | Ebeveyn "Geri al" diyebilir | Kalıcı silme; yedekler dahil en geç 60 günde |
| Hesabı sil | Tüm profiller aynı biçimde; Auth kaydı devre dışı | Geri alma penceresi | Auth kaydı ve tüm veri silinir |
| Hemen ve kalıcı sil | Ebeveyn 30 gün penceresinden feragat eder; onay e-postası | - | 72 saat içinde kalıcı silme |

Adımlar:
1. Ebeveyn kapısı + yeniden kimlik doğrulama (e-posta bağlantısı).
2. Ekranda ne silineceği (ada, planlar, bulut kayıt, arkadaşlıklar, çıkartmalar) ve **ne silinmeyeceği** (satın almalar mağaza hesabına bağlıdır; doğrulama kaydı yasal süre kalır, kişisel bağı koparılır) yazılır. Öneri: önce dışa aktar.
3. `deleteProfile` / `deleteAccount` Function'ı `accounts/{uid}.deletion{requestedAt, effectiveAt = +30g}` yazar, tüm içeriği görünmez yapar.
4. Zamanlanmış iş (günlük) `effectiveAt` geçenleri `deletionManifest` listesine göre siler. Her Firestore koleksiyonu ve Storage yolu bu listede tanımlıdır; listede olmayan koleksiyon CI kural testini kırar.
5. Silme sonrası: sorguda 0 belge (MOD-C06). Yedeklerden en geç 60 günde düşer. Yerel cihaz verisi ayrıca "Verilerimi sil" ile silinir.
6. Anonimleştirilerek kalanlar: satın alma doğrulama kaydı (`playerId` silinir), moderasyon `decisions` (içerik özeti yok; kimlik kaldırılır, ağır ihlalde yasal süre).
7. Ebeveyne silme tamamlandı e-postası gider; sonra e-posta adresi de silinir.

## 3. Veri dışa aktarma

- Tetik: ebeveyn paneli "Verilerimi indir" (ebeveyn kapısı + yeniden doğrulama).
- `exportData` Function'ı (çağrılabilir, hız sınırı: hesap başına günde 2) şunu üretir: `exports/{uid}/{requestId}.zip`.
- İçerik: kayıt dosyası (`.minik`, yerel olarak da açılabilir) + okunur döküm (`profile.json`, `consents.json`, `friends.json` yalnız takma ad kimlikleri, `plans.json`, `sanctions.json` özetleri).
- Dışarı verilmeyen: başka kullanıcılara ait veri (arkadaşın kimliği yerine takma ad), moderatör notları, şikâyet edenlerin kimliği, güvenlik iç alanları (`trust`).
- Teslim: Storage imzalı bağlantı 7 gün geçerli; indirme sonrası paket silinir. Bağlantı yalnız hesap e-postasına gider.
- Süre: istekten en geç 30 gün (hedef dakikalar).
- Biçim: JSON + `.minik` (yaygın, makinece okunur; GDPR md. 20 taşınabilirlik).
