# Mağaza metin taslakları (Türkçe)

> Kapsam: 1.0. `docs/64` A-20, A-22, G-20, G-22; sınırlar `docs/45` §3.16 (ad 30, alt başlık 30, kısa açıklama 80, uzun açıklama 4.000, anahtar sözcükler 100). Kesinleşen metin `locales/tr/store/listing.json` dosyasına taşınır (`docs/45` §3.16); mağaza metinleri dil paketi kaynaklıdır. Ad kesinleşmeden (O-01) "Minik Ada" çalışma adıdır.
> Konum cümleleri (`docs/64` §1): cihazdan dışarı veri çıkmaz; reklam yok; satın alma, dış bağlantı ve paylaşım ebeveyn kapısı arkasında. Yanıltıcı ya da baskı kuran ifade yok (F-16, F-19): "sınırlı süre", "hemen al", "ücretsiz" vurgusu, rakip karşılaştırması kullanılmaz.

## Ad (<= 30)

| Öneri | Uzunluk |
|---|---|
| Minik Ada | 9 |
| Minik Ada: Kur ve Süsle | 23 |

## App Store alt başlık (<= 30)

| Öneri | Uzunluk |
|---|---|
| Kendi adanı kur, süsle | 22 |
| Sakin ada kurma oyunu | 21 |

## App Store tanıtım metni (<= 170)

> Zamanlayıcı yok, bekleme yok, reklam yok. Minik Ada'da kendi adanı kur, evler ve süsler yerleştir, hayal ettiğin her şeyi parça parça yap.

## Google Play kısa açıklama (<= 80)

| Öneri | Uzunluk |
|---|---|
| Kendi adanı kur ve süsle. Bekleme yok, reklam yok, internet gerekmez. | 69 |

## Uzun açıklama (<= 4.000; iki mağaza)

```
Minik Ada, kendi adanı kurup süslediğin sakin ve yaratıcı bir oyun.

Zamanlayıcı yok, bekleme yok, kaybetmek yok. Ne zaman istersen aç, istediğin kadar oyna.

KENDİ ADANI KUR
Evler, ağaçlar, çitler, yollar ve yüzlerce süs. Bir dokunuşla yerleştir, çevir, taşı; beğenmezsen geri al.

HAYAL ET, YAP
Atölyede temel parçaları birleştirip kendi yapılarını tasarla. Temel yapı parçaları her zaman ücretsiz; yaratıcılığın sınırı yok.

ADAN BÜYÜSÜN
Yeni parseller aç, binalarını geliştir, adanın canlandığını izle. Ada sakinleri seni ziyarete gelir.

YAZI OKUMADAN OYNANIR
Düğmeler ikonla anlaşılır; okuma bilmeyen küçük oyuncular da rahatça oynar. Yazı boyutu, renk karşıtlığı ve hareket ayarları erişilebilirlik için düzenlenebilir.

AİLELER İÇİN GÜVENLİ
- Reklam yok.
- Hesap, giriş ya da kişisel bilgi yok; hiçbir veri cihazdan çıkmaz.
- Sohbet ya da yabancılarla iletişim yok.
- Satın alma, dış bağlantılar ve paylaşım ebeveyn kapısının arkasında.
- Ebeveyn alanında aylık harcama sınırı.
- Tamamen çevrimdışı; internet gerekmez.

İSTEĞE BAĞLI PAKETLER
Oyunun tamamı ücretsiz oynanabilir. İstersen tek seferlik tema ve dekor paketleriyle adana yeni görünümler katabilirsin. Abonelik ve sürpriz kutu yok; her paketin içeriği önceden görünür.

4 yaş ve üzeri için tasarlandı; büyükler de en az küçükler kadar sever.

Gizlilik politikası: [URL]
Destek: [DESTEK E-POSTASI]
```

Uzunluk denetimi: yaklaşık 1.450 karakter (sınır 4.000). Kesin sayım `listing.json` doğrulayıcısında yapılır.

## App Store anahtar sözcükler (<= 100, virgülle, boşluksuz)

```
ada,kurma,dekorasyon,çocuk,aile,yaratıcı,inşa,sakin,çevrimdışı,reklamsız,ev,süsleme,simülasyon
```

Uzunluk: 95.

## Sürüm notu (1.0.0)

```
Minik Ada'ya hoş geldin! İlk sürüm: kendi adanı kur, süsle ve atölyede kendi yapılarını tasarla.
```

## Kategori

| Mağaza | Birincil | İkincil / alt tür |
|---|---|---|
| App Store | Oyunlar | Simülasyon, Aile (öneri) |
| Google Play | Oyun | Simülasyon (öneri) |

## Ekran görüntüleri (O-12)

Otomasyon: `apps/game/e2e/helpers/screenshot.ts` (`snap(page, ad)`); telefon dikey, tablet dikey + yatay (K2). Senaryo listesi (öneri, sırasıyla):

| # | Sahne | Üstteki kısa metin (dil paketinden) |
|---|---|---|
| 1 | Kalabalık, süslü ada genel görünüm | Kendi adanı kur |
| 2 | Kur sayfası açık, dekor hayaleti | Bir dokunuşla yerleştir |
| 3 | Atölye editörü | Hayal et, yap |
| 4 | Gece / mevsim görünümü | Adan seninle büyür |
| 5 | Ebeveyn alanı (kapı sonrası) | Reklam yok, veri çıkmaz |

Görseller yalnız gerçek oyun görüntüsüdür; stok görsel, emoji ya da oyunda olmayan sahne kullanılmaz (K18, K19, F-19).
