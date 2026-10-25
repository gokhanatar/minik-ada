# 03 — Tasarım Sütunları

> Kapsam: tüm sürümler. Sütunlar 1.0, 1.1–1.2, çevrim içi (1.5+) ve 2.0 için aynıdır; yalnızca §3.6'daki örnekler sürüme göre değişir.

## 1. Amaç ve ilkeler

Sütunlar, "bu özellik oyuna girer mi, girerse nasıl girer" sorusunu kişisel beğeniden bağımsız yanıtlamak için vardır. Her yeni özellik, içerik türü, ekran ve mağaza ürünü §3.4'teki sınama formundan geçer. Formdan geçemeyen iş başlamaz.

İlkeler:

- Altı sütun vardır; sayı artmaz. Yeni bir değer eklenmek istenirse mevcut bir sütunun sınama sorusuna eklenir.
- Sütunlar birbiriyle çatışabilir. Çatışma §3.3'teki öncelik sırasıyla çözülür.
- **K20 (yaratıcılık önce) sütunların üstündedir:** diğer her karar ve sütun bununla çelişirse K20 kazanır.
- Sütun ihlali "tasarım borcu" sayılmaz; **hata** sayılır ve P1 olarak izlenir.

## 2. Kararlar

| Sütun | Dayandığı kararlar |
|---|---|
| 1. Benim dünyam | K6, K20, plan §3.1 (parsel seçimi), §4 (editör) |
| 2. İlerleme özgürlük açar | K3, K20, plan §3.2, §3.4 |
| 3. Oyuncak hissi | K13, K18, K19, plan §6 |
| 4. Ceza yok | K15, K16, plan §3.5, §3.8 (%100 iade) |
| 5. İlk günden mobil bütçe | K1, K6, K7, K8, plan §7.6, §4.8 |
| 6. Veriyle genişler | K9, K13, K17, plan §7.2, §8 |

Brifin dört "feda etme" cümlesinin sütun karşılığı:

| Brif | Sütun |
|---|---|
| Yaratıcılığı ilerleme için feda etme | 2 + K20 |
| Performansı yaratıcılık için feda etme | 5 |
| Sadeliği derinlik için feda etme | 3 (ve `docs/04` kademeler) |
| Oyuncu özgürlüğünü gelir için feda etme | 1, 4 + K5 |

## 3. Kurallar ve akışlar

### 3.1 Sütun tanımları

#### Sütun 1 — Benim dünyam

**Tanım:** İki oyuncunun adası asla aynı olmaz. Oyuncu adanın şeklini, yerleşimini, nesnelerini ve adlarını kendi belirler.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | Parsel seçimi (sınırdaki herhangi bir komşu), serbest yerleşim, Yaratım Editörü, amblem ve ad, Resim Tahtası, oyuncu etiketli bölgeler, Ada Günlüğü (1.1) |
| Sınama soruları | (a) İki farklı oyuncu bu özelliği kullandıktan sonra adaları birbirinden ayırt edilir mi? (b) Özellik oyuncuya bir yerleşim, şekil veya sıra **dayatıyor** mu? (c) Sonuçta ortaya çıkan şeyde oyuncunun izi var mı? |
| Evet örneği | Bina adaya oyuncunun seçtiği yere ve yöne konur; kapı yönü serbest |
| Hayır örneği | "Kafe yalnızca Meydan'ın yanına kurulabilir" kuralı |
| Ölçüt | G5 (c): aynı İlham kartına iki oyuncunun eseri belirgin biçimde farklı. Ek: 10 beta adasının genel bakış görüntüleri arasında silüet benzerliği eşiğin altında (§8) |

#### Sütun 2 — İlerleme özgürlük açar

**Tanım:** Seviye sayı vermez; yeni parça, araç veya alan verir. İlerleme hiçbir zaman bir yaratıcı eylemi yasaklamaz.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | AS ile parsel ve bina açılımı, Kütüphane araştırması (araç ve parça ailesi; ağacın tam tanımı `docs/65`), bina yükseltmesinde zorunlu `unlocks`, L4 uzmanlaşma |
| Sınama soruları | (a) Bu açılım oyuncuya dün yapamadığı **somut bir şeyi** yaptırıyor mu? (b) Açılım yalnızca bir çarpan veya kapasite mi? (c) Bu kilit, temel parçalarla yapılabilecek bir yaratımı engelliyor mu? |
| Evet örneği | Atölye L2: kopyala ve aynala araçları, 80 parça bütçesi |
| Hayır örneği | "Bahçe L3: üretim +%20" (yalnızca sayı; içerik doğrulayıcı `unlocks` boşsa hata verir) |
| Ölçüt | Simülatörde her AS için en az 1 "anlamlı açılım" (tanım: `docs/06` §3.7). `unlocks` boş yükseltme sayısı = 0 |

#### Sütun 3 — Oyuncak hissi

**Tanım:** Her dokunuş ses, titreşim ve esneme ile yanıtlanır. Nesneler "kutudan çıkar". Arayüz ve dünya aynı kil ve kâğıt oyuncak dilini konuşur.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | Yerleştirmede "pıt" zıplaması, malzemeye göre ses, kutudan açılma animasyonu, eylemi canlandıran ikonlar, nesne ikonlarının gerçek model render'ı |
| Sınama soruları | (a) Bu etkileşimin sesi, titreşimi ve hareketi tanımlı mı? (b) Yanıt 100 ms içinde başlıyor mu? (c) Yazıyı silince etkileşim hâlâ anlaşılıyor mu? (d) Kullanılan her görsel işaret oyunun kendi geometri dilinden mi? |
| Evet örneği | "Döndür" ikonu dokununca kendisi döner; nesne 0.2–0.35 sn esneyerek oturur |
| Hayır örneği | Sessiz bir onay penceresi; sistem yazı tipiyle çizilmiş ok işareti |
| Ölçüt | Metinsiz derleme testi geçer; her komut türünün `feedback` kaydı (ses + titreşim + animasyon) dolu (doğrulayıcı); ikon kalite kapıları |

#### Sütun 4 — Ceza yok

**Tanım:** Oyuncu oynamadığı, yanlış yaptığı veya vazgeçtiği için hiçbir şey kaybetmez.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | Zamanlayıcı yok, seri yok, açlık ve bozulma yok, kaldırmada %100 iade, geri al (oturumda 100, editörde 200 adım), Geri Dönüşüm Kutusu (7 gün, 200 öğe), Anı Dükkânı, reddedilen isteğin cezası yok, hayvan küsmez |
| Sınama soruları | (a) Oyuncu 30 gün girmezse bu özellik yüzünden bir şey kaybeder mi? (b) Yanlış dokunuşun geri alınamayan bir bedeli var mı? (c) Özellik "yapmazsan kaçar" duygusu üretiyor mu? (d) Bir gösterge zamanla **azalıyor** mu? |
| Evet örneği | Günlük 3 öneri: atlanınca kayıp yok, birikmez, seri sayılmaz |
| Hayır örneği | "7 gün üst üste gir" ödül takvimi; solan bitkiler; süreli indirim sayacı |
| Ölçüt | Oyunda 0 zamanlayıcı ve 0 sayaç (DoD; K15 muafiyeti: İnci harcamasında 3 dk geri al penceresi ve ebeveyn kapısında 3 yanlışta 30 sn bekleme ve çevrim içi hesap silmede 30 gün geri alma penceresi "güvenlik gecikmesi"dir, bu testte sayılmaz); "30 gün yokluk" bot senaryosunda kayıt öncesi ve sonrası envanter, CP, koleksiyon bayt-eşit (etkinlik penceresi dışında) |

#### Sütun 5 — İlk günden mobil bütçe

**Tanım:** Her sistemin sayısal bütçesi vardır ve bütçe tasarımın girdisidir, sonradan yapılan optimizasyon değildir.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | Parça bütçesi (40 -> 80 -> 150), Detay Puanı, en fazla 8 animasyonlu NPC, 3 aktif hayvan, yaratım başına 8 hareketli parça, pişirme, performans bütçe tablosu |
| Sınama soruları | (a) Bu özelliğin çizim çağrısı, üçgen, bellek ve kare başına JS bütçesi yazılı mı? (b) Oyuncu bu özelliği 100 kez kullanırsa ne olur? (c) Bütçe dolunca oyuncu ne görür? (d) Min cihazda sentetik testte ölçüldü mü? |
| Evet örneği | Yaratım "Bitir"de tek mesh'e pişer; kopyalar instanced |
| Hayır örneği | Sınırsız ışık kaynağı; parça başına ayrı materyal |
| Ölçüt | CI performans bütçesi testi yeşil; 5.000 nesneli sentetik ada min cihazda 30 fps |

#### Sütun 6 — Veriyle genişler

**Tanım:** Yeni içerik = veri + varlık; kod değil. Metin koda gömülmez; içerik kimliği kodda geçmez.

| Başlık | İçerik |
|---|---|
| Kanıtlayan sistemler | İçerik şemaları, `pnpm content:build`, etkinlik veri paketi, dil paketi klasörü, koşul dili, remap tablosu |
| Sınama soruları | (a) Bu türden ikinci bir içerik eklemek için kod değişikliği gerekir mi? (b) Tanım dosyası şemayla doğrulanıyor mu? (c) İçerik kaldırılırsa eski kayıt ve plan ne olur? |
| Evet örneği | Yeni bank = 1 tanım dosyası + 1 geometri reçetesi |
| Hayır örneği | Koda yazılmış "kış etkinliği" dalı |
| Ölçüt | İçerik doğrulayıcı 0 hata; lint: kodda içerik kimliği dizgisi 0 (test ve öğretici hariç); deneme dil paketi eklenince kod değişmeden açılır |

### 3.2 Bilinçli olarak olmayanlar (karşı sütunlar)

Aşağıdakiler hiçbir sürümde eklenmez. Eklenmesi önerilirse ADR ve en az bir kilitli kararın değişmesi gerekir.

| Yasak | İhlal ettiği | Yerine |
|---|---|---|
| Zamanlayıcı, hızlandırıcı, inşaat yuvası | Sütun 4, K15 | Anında sonuç + emek ve eşik temposu |
| Giriş serisi, günlük ödül takvimi | Sütun 4 | "3 öneri, istersen" |
| Loot box, rastgele ödül satışı | K5 | Doğrudan fiyatlı, içeriği listelenmiş paket |
| Süreli teklif, sayaçlı indirim | Sütun 4, K5 | Kalıcı ürün, Anı Dükkânı |
| Güç veya ilerleme satışı, İnci -> Sikke | K5 | Yalnızca çeşit satışı |
| Yaratıma puan, yıldız, sıralama | Sütun 1, plan §4.11 | Sağlık göstergesi (yalnızca bilgi) |
| Serbest sohbet | K10, K14 | Hazır çıkartmalar (1.5+) |
| Bölge bonusu | Sütun 1 | Bölge yalnızca müzik, ambiyans, ziyaretçi davranışı değiştirir |
| Azalan gösterge (açlık, enerji) | Sütun 4 | Tek kaynak: İlham (yalnızca artar, harcanır) |
| Prestij, sıfırlama | Sütun 1 | Usta İşleri (2.0; `docs/63`) |
| Yazıya bağımlı ekran (ebeveyn alanı hariç) | K18 | İkon + animasyon + ses |
| Emoji, Unicode sembol, stok ikon | K19 | Prosedürel ikon |
| Suçluluk bildirimi | Sütun 4 | 1.0'da bildirim yok |

### 3.3 Çatışma çözüm sırası

Bir özellik iki sütunu birden karşılayamıyorsa aşağıdaki sıra uygulanır. Üstteki kazanır; alttaki için en yakın uzlaşma aranır.

```
1. Çocuk güvenliği ve veri koruma (K12, K14)      - pazarlık konusu değil
2. K20 yaratıcılık önce
3. Sütun 4 ceza yok
4. Sütun 5 mobil bütçe                             - teknik sınır gerçektir
5. Sütun 1 benim dünyam
6. Sütun 2 ilerleme özgürlük açar
7. Sütun 3 oyuncak hissi
8. Sütun 6 veriyle genişler
```

Not: K20 ile Sütun 5 çatışırsa (ör. "sınırsız parça"), sonuç **teknik bütçe sınırı + bütçenin oyuncuya açık ve resimli gösterilmesi**dir. K20 malzeme ve para kilidini yasaklar; teknik sınırı yasaklamaz (plan §3.8: "sınır yalnızca teknik bütçedir").

Çözülmüş örnek çatışmalar:

| Çatışma | Taraflar | Çözüm |
|---|---|---|
| Sınırsız temel parça ile performans | K20 x Sütun 5 | Malzeme harcanmaz; yaratım başına parça bütçesi ve ada Detay Puanı geçerli; gösterge her zaman görünür |
| Desteksiz parça serbest olsun | Sütun 1 x Sütun 5 (kayıt tutarlılığı) | Konsol ve çıkma serbest; zemine bağlı olmayan parça UNSUPPORTED; sihirli destek parçaları (balon, bulut) ile "havada duran" fikir yapılır |
| İlerleme hızı ile tek oturumda tüketme | Sütun 2 x Sütun 4 | Zamanlayıcı yerine emek ve eşik; "öğütme duvarı" ve "tek oturumda bitirme" simülatörde birlikte denetlenir |
| Optimizasyoncu için bölge bonusu | Sütun 2 x Sütun 1 | Bonus yok; optimizasyoncuya CP döküm ekranı ve benzersizlik takibi (`docs/05`) |
| Mevsim etkinliği penceresi ile ceza yok | Sütun 4 x canlı içerik | Kaçırılan içerik sonraki yıl ve Anı Dükkânı'nda geri gelir |
| 4 yaş ile yetişkin aynı editörde | Sütun 3 (sadelik) x derinlik | Üç kademe, tek editör; yaşa göre kilit yok |
| Paylaşım teşviki ile çocuk güvenliği | Meta döngü x K14 | Dışa paylaşım ebeveyn kapısı arkasında ve **ödülsüz** (`docs/07`) |

### 3.4 Özellik sınama formu

Her özellik önerisi için doldurulur ve ilgili dokümanın ADR'sine eklenir.

| Alan | Doldurma kuralı |
|---|---|
| Özellik | Tek cümle; oyuncu ne yapar |
| Hizmet ettiği sütun | En az 1 sütun "güçlü evet" olmalı |
| Sütun 1–6 yanıtı | Her biri için: `evet`, `nötr`, `hayır` + tek satır gerekçe |
| K20 denetimi | "Bu özellik temel parçalarla yapılan bir yaratımı para, malzeme veya öğütmeye bağlıyor mu?" Yanıt `evet` ise ret |
| Karşı sütun denetimi | §3.2 listesindeki herhangi bir yasağa giriyor mu? `evet` ise ret |
| Metinsiz anlatım | Hangi ikon, hangi animasyon, hangi ses (K18) |
| Bütçe | Çizim çağrısı, üçgen, bellek, kare başına JS, kayıt baytı |
| Veri tanımı | Hangi şema; kod değişikliği gerekir mi |
| Oyuncu tipi | `docs/05` tiplerinden hangilerine hizmet eder; hangisini **zorlar** (zorlama varsa ret) |
| Sürüm | 1.0, 1.1–1.2, 1.5+, 2.0 |
| Çıkarılan | Kapsam eklemesi için çıkarılan iş (ekle-çıkar kuralı) |

Karar kuralı:

1. Herhangi bir sütunda `hayır` varsa özellik bu haliyle girmez; yeniden tasarlanır.
2. K20 veya karşı sütun denetimi `evet` ise ret; yeniden tasarım yolu yoktur, fikir değişmelidir.
3. Tümü `evet` veya `nötr` ve en az bir `evet` varsa öncelik matrisi puanına geçilir (`docs/59`).

### 3.5 İnceleme akışı

```
Öneri -> form doldurulur -> sütun denetimi
   -> hayır var     : yeniden tasarım (en fazla 2 tur) -> hâlâ hayır: reddedildi (kayıt tutulur)
   -> karşı sütun   : reddedildi
   -> geçti         : öncelik puanı -> kapsam kararı (ekle-çıkar) -> doküman güncellemesi -> iş birimi
```

Uygulama sonrası: özellik dikey dilimde veya betada oynatıldığında form **yeniden** doldurulur; tasarım aşamasında `evet` denen sütun oynatmada `hayır` çıkarsa hata açılır.

### 3.6 Sürüme göre sütun örnekleri

| Sütun | 1.0 | 1.1–1.2 | 1.5+ | 2.0 |
|---|---|---|---|---|
| 1 | Parsel seçimi, editör, amblem | Ev iç mekânı, Sahne modu | Salt-okunur ziyaret: adan görülür ama değiştirilemez | İkinci ada, Usta İşleri |
| 2 | AS 1–25 açılımları | AS 26–32, L6–7, 300 parça (1.3–1.4: AS 33–40) | — | 96x96, biyomlar |
| 3 | Kutudan çıkma, canlı ikonlar | Ezgi Kutusu | Çıkartma tepkileri | Dünya haritası balon yolculuğu |
| 4 | Sıfır zamanlayıcı | Süresi dolmayan Festival Bileti | Çatışmada sessiz üzerine yazma yok | — |
| 5 | 150 parça, 5.000 nesne hedefi | 300 parça | Anlık görüntü boyutu sınırı | 10.000+ nesne, chunk akışı |
| 6 | Gömülü etkinlik paketi | Dil paketleri | Aynı paket CDN'den | Yeni biyom = veri paketi |

## 4. Veri

Sütun incelemeleri depoda metin dosyası olarak tutulur (`docs/adr/`); çalışma zamanı verisi değildir. Önerilen kayıt biçimi:

```json
{
  "reviewId": "review.pillar.gok_kadrani_01",
  "feature": "Gök Kadranı ile gün evresi seçimi",
  "date": "2026-09-30",
  "pillars": {
    "p1_benim_dunyam": { "answer": "evet", "note": "Oyuncu adasının ışığını seçer" },
    "p2_ilerleme": { "answer": "evet", "note": "Gözlemevi ile açılan yeni araç" },
    "p3_oyuncak": { "answer": "evet", "note": "Kadran çevrilir, gök anında döner" },
    "p4_ceza_yok": { "answer": "evet", "note": "Gece keşifleri gerçek saate bağlı değil" },
    "p5_butce": { "answer": "notr", "note": "LUT geçişi; ek çizim çağrısı yok" },
    "p6_veri": { "answer": "evet", "note": "Ön ayarlar veri tanımlı" }
  },
  "k20Blocks": false,
  "antiPillarHit": [],
  "textlessTeaching": { "icon": "ui.action.sky_dial_01", "animation": "kadran döner", "sound": "sfx.ui.dial_tick_01" },
  "playerTypesServed": ["kasif", "dekorator", "koleksiyoncu"],
  "playerTypesForced": [],
  "version": "1.0",
  "removedForScope": null,
  "decision": "kabul"
}
```

İçerik doğrulayıcının sütunları otomatik zorladığı alanlar (şema: `docs/47`, hat: `docs/48`):

| Sütun | Otomatik denetim |
|---|---|
| 2 | `BuildingLevel.unlocks` boş olamaz |
| 3 | Her komut türü için `feedback{sound, haptic, anim}` tanımlı; her kullanıcıya görünen öğe için ikon kimliği var |
| 4 | İçerik tanımlarında `duration`, `cooldown`, `expiresAt` alanları yasak (etkinlik penceresi hariç) |
| 5 | Üçgen bütçesi, `cost` (Detay Puanı) zorunlu |
| 6 | Şema doğrulaması, benzersiz kimlik, yerelleştirme anahtarı, remap döngüsü |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Sütun kayması: sayı yükseltmesi sızar | Denge ayarı sırasında "kolay çözüm" | `unlocks` doğrulayıcısı | İçerik derlemesi hata verir | Seviyeye gerçek bir eylem eklenir veya seviye birleştirilir |
| Gizli zamanlayıcı | "Kaynak noktası 5 dakikada dolar" gibi bir dengeleme önerisi | Yasak alan adları doğrulayıcısı | Şema hatası; "30 gün yokluk" botu | Yenilenme etkinlik sayacına bağlanır (`docs/23`) |
| Ceza sızıntısı | Etkinlik eşyası yalnızca pencere içinde alınabilir | Etkinlik şemasında `returnsIn` (Anı Dükkânı) zorunlu | Doğrulayıcı | Eşya Anı Dükkânı'na eklenir |
| Yazıya bağımlı ekran | Yeni özellik hızlı eklenir | Metinsiz derleme CI'da | İlk 60 dk botu `empty` dilde takılır | Ekran ikon ve animasyonla yeniden tasarlanır |
| Bütçesiz özellik | Form doldurulmadan iş başlar | İş birimi şablonunda bütçe alanı zorunlu | Performans CI kırılır | Özellik bayrağı kapatılır |
| Koda gömülü içerik | Öğretici veya etkinlik için özel durum | Lint: kodda içerik kimliği dizgisi | CI | Koşul diline taşınır |
| Dayatılan yerleşim | Görev "Kafe'yi Meydan'ın yanına koy" der | Görev koşul dili konum dayatan koşul içermez (yalnızca `tag`, `count`, bölge etiketi) | Görev doğrulayıcı | Görev "bir bank yerleştir" biçimine çevrilir |
| Sütunların kendisi tartışmaya açılır | Takvim baskısı | Değişiklik yalnızca ADR ile | — | ADR + ürün sahibi onayı |

## 6. Test ve kabul ölçütleri

- Dikey dilimdeki her özellik için §3.4 formu doldurulmuş ve depoda; `hayır` içeren kabul edilmiş form sayısı 0.
- İçerik doğrulayıcı §4'teki beş otomatik denetimi çalıştırır; ihlal CI'ı kırar.
- "30 gün yokluk" senaryosu (Sütun 4): bot 1 saat oynar, saat 30 gün ileri alınır, kayıt yüklenir; envanter, CP, koleksiyon, dostluk değerleri değişmemiş.
- Metinsiz derleme testi (Sütun 3, K18): ilk 60 dk botu `empty` dil paketiyle tamamlar.
- Bütçe testi (Sütun 5): sentetik adalar tüm cihaz katmanlarında bütçe içinde.
- "İkinci içerik" testi (Sütun 6): her içerik türünden ikinci bir öğe yalnızca tanım dosyası eklenerek oyunda görünür.
- Farklılık ölçümü (Sütun 1): beta adalarının genel bakış silüetleri ikili karşılaştırılır; benzerlik ortalaması §8 eşiğinin altında.
- Oynatma testi sonrası form yeniden doldurulur; tasarım ve oynatma yanıtları arasındaki her fark hata olarak açılır.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/00-ana-plan.md` §2, K0–K20 | Sütun tanımları |
| `docs/02` | Sütunların hizmet ettiği fantezi |
| `docs/04`, `docs/05` | Formdaki "oyuncu tipi" ve kademe alanları |
| `docs/47`, `docs/48` | Otomatik denetimler |
| `docs/59` | Öncelik matrisi |
| `docs/49` | Bot senaryoları |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| `pillar.review.max_redesign_rounds` | 2 | Bir öneri en fazla iki kez yeniden tasarlanır |
| `pillar.p1.silhouette_similarity_max` | 0.6 (0–1) | Beta adalarının genel bakış silüetlerinde ortalama ikili benzerlik üst sınırı; ölçüm yöntemi `docs/49`'da kesinleşir |
| `pillar.p3.feedback_start_ms` | 100 | Dokunuştan ilk geri bildirimin (ses veya hareket) başlamasına kadar azami süre |
| `pillar.p4.absence_test_days` | 30 | "Yokluk" bot senaryosundaki saat atlaması |
| `pillar.conflict_order` | §3.3 sırası | Çatışma çözüm önceliği |
| Yasak içerik alanları | `duration`, `cooldown`, `expiresAt` | Etkinlik penceresi dışında şemada reddedilir |
