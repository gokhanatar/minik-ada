# 23 — Kaynaklar
> Kapsam: 1.0 = 10 malzeme, 3 para birimi, etkinlik jetonu, doğal ve bina kaynak noktaları, depo. 1.1-1.2 = Keşif Balonu (Liman) ve Sera kaynakları, L6-L7 verimleri. Çevrim içi (1.5+) = İnci'nin sunucu-otoriter olması. 2.0 = ikinci ada/biyom malzemeleri (yeni `Resource` kayıtları; kod değişmez).

## 1. Amaç ve ilkeler

Bu doküman oyundaki her birimi ve malzemeyi tek tek tanımlar: nereden gelir, neye harcanır, tavanı nedir, adada nasıl görünür ve toplanır. Sayısal denge (formüller, eşikler, EP modeli) docs/24'tedir; burada yalnızca kayıt başına değerler ve toplama akışı vardır.

İlkeler:

1. **Az birim, net amaç.** 3 para birimi + 10 malzeme + geçici etkinlik jetonu. Yeni birim eklemek ADR ister.
2. **Stok değil tarif.** Envanter "binlerce eşya adedi" tutmaz; sahip olunan tarifleri ve 10 malzemenin stoğunu tutar (plan §3.8). Dekorun kopyası yerleştirme anında malzemeden üretilir, kaldırınca malzemesi %100 geri gelir.
3. **Toplamak bir eylemdir, bekleme değil.** Kaynak noktaları saatle dolmaz; oyuncu başka şeyler yaptıkça dolar (docs/24 §3.8).
4. **Yaratıcılık malzeme istemez.** Temel yapı parçaları hiçbir kaynak harcamaz (K20). Malzeme; özel parça aileleri, mobilya, dekor, kıyafet ve binalar içindir.
5. **Okumadan anlaşılır.** Her malzemenin ikonu, dünyadaki modelinin render'ıdır (K19). Miktar 1-5 arası nokta, daha fazlası dolan kavanoz olarak gösterilir.
6. **Kayıp yok.** Depo doluyken toplama başlamaz ve şarj harcamaz; iade tavanı aşabilir.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| K4 | Sikke, İlham, İnci, 10 malzeme, etkinlik jetonu. Başka birim yok. |
| K15 | Hiçbir kaynak zamanla dolmaz; yenilenme Emek Puanı (EP) ile. |
| K19 | İkonlar model render'ı; malzeme için emoji/sembol yok. |
| K20 | Temel parçalar bedelsiz ve sınırsız. |
| Plan §3.8 | Ham 6 (odun, taş, lif, metal, kristal, kil), işlenmiş 4 (tahta, tuğla, kumaş, cam). Kaldırmada %100 iade. |

## 3. Kurallar ve akışlar

### 3.1 Para birimleri (özet; denge docs/24)

| Kimlik | Ad | Amaç | Kaynak | Harcama | Tavan | HUD |
|---|---|---|---|---|---|---|
| `cur.soft.sikke` | Sikke | Büyüme: bina, yükseltme, parsel, katalog | İstek, görev, keşif, Pazar satışı | docs/24 §3.5 | Yok | Üstte her zaman |
| `cur.play.ilham` | İlham | Açılım: araştırma, özel tarif | Etkinlikler (yalnızca oynayarak) | docs/24 §3.6 | 100 -> 300 (Kütüphane) | Üstte her zaman |
| `cur.premium.inci` | İnci | Yalnızca kozmetik katalog | 1.0: başarım, sayfa, etkinlik | docs/25 §3.6 | Yok | Yalnızca mağaza ve Defter ödül ekranında |
| `cur.event.<etkinlik>` | Etkinlik jetonu | Etkinlik dükkanı | Etkinlik görevleri ve noktaları | docs/28 | Yok; bitişte Sikke'ye çevrilir | Yalnızca etkinlik sırasında, görev balonunun altında |

### 3.2 On malzeme

Taban değer `v`, Pazar alım-satım formüllerinin girdisidir (docs/24 §3.10). "Tavan" sütunu Depo L0 -> L5 aralığıdır (tam tablo docs/24 §3.9).

| # | Kimlik | Ad | Grup | İlk erişim | Kaynak | Kullanım | Tavan (L0 -> L5) | v |
|---|---|---|---|---|---|---|---|---|
| 1 | `res.raw.wood` | Odun | Yaygın ham | AS 1 | Doğal ağaçlar; Koru (AS 8) | Tahta üretimi; çit, hamak, kurabiye; erken bina kurma | 30 -> 400 | 2 |
| 2 | `res.raw.stone` | Taş | Yaygın ham | AS 1 | Doğal kayalar; Taş Ocağı (AS 8) | Yol karosu, tuğla ve cam üretimi, bina temelleri | 30 -> 400 | 2 |
| 3 | `res.raw.fiber` | Lif | Yaygın ham | AS 2 | Bahçe yatakları; kıyı sazları | Kumaş üretimi; saksı, kuş evi; Kafe tarifleri; şapka | 30 -> 400 | 2 |
| 4 | `res.raw.clay` | Kil | Yaygın ham | AS 5 | Kıyı kil yatakları; İskele (AS 9) | Tuğla üretimi; saksı, çömlek dekorları | 30 -> 400 | 3 |
| 5 | `res.raw.metal` | Metal | Nadir ham | AS 8 | Taş Ocağı metal damarı | Fener, kapı, tekerlek, posta kutusu; bina L3+ | 10 -> 160 | 6 |
| 6 | `res.raw.crystal` | Kristal | Nadir ham | AS 12 | Gece keşifleri (Gözlemevi); antik taş işaretli parseller; Taş Ocağı L3 kristal damarı (AS 13) | Cam üretimi; ışıklı dekor; bina L4+ | 10 -> 160 | 15 |
| 7 | `res.refined.plank` | Tahta | İşlenmiş | AS 4 | Atölye L1: 2 odun -> 1 tahta | Mobilya, özel parçalar, bina kurma/yükseltme | 15 -> 200 | 5 |
| 8 | `res.refined.brick` | Tuğla | İşlenmiş | AS 6 | Atölye L2: 2 kil + 1 taş -> 1 tuğla | Kuyu, kemer, duvar aileleri; bina L2+ | 15 -> 200 | 8 |
| 9 | `res.refined.cloth` | Kumaş | İşlenmiş | AS 6 | Atölye L2 (1.1: Terzi L1): 3 lif -> 1 kumaş | Kıyafet, hamak, örtü, bayrak; bina süslemeleri | 15 -> 200 | 7 |
| 10 | `res.refined.glass` | Cam | İşlenmiş | AS 14 | Laboratuvar L1: 3 taş + 1 kristal -> 2 cam | Pencere, lamba, cam pano; bina L3+ | 15 -> 200 | 20 |

Notlar:
- Laboratuvar 1.0'da cam (10. malzeme) ve yüzey efektleri üretir. Boya ve alaşım **malzeme değildir** (G0 kararı): 1.1'de Laboratuvar L4+ yüzey efektidir (stok tutmaz). K4'ün "10 malzeme" sınırı korunur.
- Balık, deniz kabuğu, tohum, plak, böcek gibi şeyler **koleksiyon girdisidir** (docs/26); stok sayısı tutulmaz, hiçbir tarife girmez.

### 3.3 Kaynak noktaları

Kaynak noktası = dokununca malzeme veren nesne. Alanları: `resource`, `maxCharges`, `yield`, `owner` (doğal | bina). Yenilenme havuz modeliyle (docs/24 §3.8): EP biriktikçe o türün en boş noktasına 1 şarj eklenir. Şarj bedeli `T`: odun 6, taş 6, lif 6, kil 8, metal 10, kristal 16 EP.

**Doğal noktalar** (ada nesnesidir; taşınabilir, saklanabilir, silinemez)

| Kimlik | Ad | Malzeme | Azami şarj | Verim | Nerede |
|---|---|---|---|---|---|
| `node.nature.tree_01` | Ağaç | Odun | 4 | 1 | Başlangıçta 3; yeni parsellerde tohuma göre 0-2 |
| `node.nature.rock_01` | Kaya | Taş | 4 | 1 | Başlangıçta 2; yeni parsellerde 0-2 |
| `node.nature.reed_01` | Saz öbeği | Lif | 3 | 1 | Kıyıya değen parsellerde 0-1 |
| `node.nature.claybank_01` | Kil yatağı | Kil | 3 | 1 | İlk satın alınan parselde garantili 1; kıyı parsellerinde 0-1 |

Parsel başına doğal nokta üretimi deterministiktir: `seed = hash(playerId, parselKoordinatı)`. Kural: satın alınan ilk 8 parselin toplamında en az 4 ağaç, 3 kaya, 2 kil yatağı bulunur (üreteç garanti eder; docs/09).

**Bina noktaları** (binanın etkileşim noktalarıdır; ayrı taşınmaz, bina saklanırsa şarj korunur ama toplanamaz)

Bahçe (lif):

| Seviye | Yatak sayısı | Azami şarj / yatak | Verim |
|---|---|---|---|
| L1 | 3 | 4 | 1 |
| L2 | 4 | 4 | 1 |
| L3 | 5 | 4 | 2 |
| L4 | 6 | 5 | 2 |
| L5 | 6 | 5 | 3 |

Koru ve Taş Ocağı:

| Seviye | Ağaç (şarj 5) | Taş yüzü (şarj 5) | Metal damarı (şarj 3) | Kristal damarı (şarj 2) | Verim odun/taş | Verim metal | Verim kristal |
|---|---|---|---|---|---|---|---|
| L1 | 3 | 2 | 1 | 0 | 1 | 1 | - |
| L2 | 4 | 3 | 2 | 0 | 2 | 1 | - |
| L3 | 4 | 3 | 2 | 1 | 2 | 1 | 1 |
| L4 | 5 | 4 | 3 | 1 | 2 | 2 | 1 |
| L5 | 6 | 4 | 3 | 2 | 3 | 2 | 1 |

İskele (kil): L1 2 kıyı kil yatağı (şarj 3, verim 1); L3'te verim 2; L5'te 3 yatak.

**Keşif kaynaklı malzeme** (nokta değil, tek seferlik): gece keşfi 2 kristal; antik taş işareti 3 kristal; enkaz işareti 6 tahta; kayalık işareti 8 taş + 2 metal. Bunlar depo tavanını aşabilir.

**Verimin anlamı.** Nokta sayısı yalnızca tampon büyüklüğünü (kaç dokunuş birikebilir) belirler; akış hızını `verim / T` belirler. Beklenen akış (simülatör girdisi, 12 EP/dk aktif oynanışta):

| Malzeme | Şarj/dk | Verim aralığı | Birim/dk |
|---|---|---|---|
| Odun, taş, lif | 2,0 | 1-3 | 2-6 |
| Kil | 1,5 | 1-2 | 1,5-3 |
| Metal | 1,2 | 1-2 | 1,2-2,4 |
| Kristal | 0,75 | 1 | 0,75 |

### 3.4 Toplama akışı

1. Oyuncu şarjı olan noktaya dokunur. Şarjlı nokta hafifçe parlar ve salınır (ağaçta meyve gibi sarkan odun demetleri, kayada parlak çatlak); şarjsız nokta sakin durur. Sayaç, saat, "x dakika sonra" yazısı **yoktur**.
2. Ön denetimler: (a) şarj > 0, (b) ilgili malzemede depo tavanı dolmamış. Tavan doluysa toplama başlamaz: dolu kavanoz piktogramı + yumuşak "olmadı" tınısı; dokununca kamera Depo'ya (yoksa Depo'nun Kur kataloğundaki silüetine) gider.
3. Karakter noktaya yürür (yakınsa anında), 0,6-0,9 sn'lik toplama animasyonu oynar, malzeme ikonu yay çizerek HUD'a uçar. Bu bir bekleme değil, eylem geri bildirimidir; azaltılmış hareket ayarında 0,2 sn'ye iner.
4. `HarvestCommand{nodeUid}`: şarj -1, stok +verim (tavana kırpılır; taşan kısım verilmez, bu yüzden 2. adımda tavan dolmadan önce "sığan kadar" denetimi yapılır: sığmayan toplama başlatılmaz), EP +1.
5. **Seri toplama:** aynı türden noktalara art arda dokunuşlar 5'e kadar kuyruğa alınır; karakter sırayla dolaşır. Bir noktaya basılı tutmak, o noktanın bütün şarjlarını sırayla toplar (her şarj ayrı komut, ayrı EP).
6. Şarj 0 olunca nokta "boş" görünüme geçer (dallar çıplak, kaya mat). Dokunulursa ipucu animasyonu: başka bir etkinlik yapan minik figür -> noktanın yeniden dolması (yazısız anlatım: "başka şeyler yap, dolsun").
7. Toplama geri alınabilir (komut tersine çevrilir: stok -verim, şarj +1, EP -1) yalnızca son 100 adım içinde ve stok yeterliyse.

### 3.5 Harcama, iade, eksik malzeme

1. **Maliyet ekranı:** gereken malzemeler resim olarak dizilir; eldekiler dolu ve parlak, eksikler soluk kontur (plan §5.4). Rakam ikincil bilgidir.
2. **Eksiğe dokun:** kamera o malzemenin en yakın şarjlı noktasına gider. Şarjlı nokta yoksa en yakın boş noktaya gider ve 3.4-6'daki ipucunu oynatır. Malzeme işlenmişse ilgili istasyonu (Atölye, Laboratuvar) gösterir. Malzeme henüz açılmamışsa açan binanın silüetini ve AS rozetini gösterir.
3. **İade:** nesne "sil" ile kaldırılınca malzemesinin %100'ü stoğa döner (işlenmiş malzeme işlenmiş olarak). "Sakla" iade etmez; nesne envanterde hazır kopya olarak bekler. Bina kaldırılamaz, yalnızca taşınır/saklanır.
4. **İade ve tavan:** iade tavanı aşabilir (docs/24 §3.9-2).
5. **Sikke iadesi yoktur:** tarif satın alma, parsel, bina kurma/yükseltme Sikke'si geri gelmez. Geri al penceresi yalnızca geri alınabilir komutlar içindir; bina kurma/yükseltme geri alınmaz (docs/46 §3.3), Sikke iadesi de yoktur.
6. **Geri Dönüşüm Kutusu:** silinen nesne 7 gün/200 öğe kutuda durur (plan §4.10). Kutudan geri yükleme, iade edilen malzemeyi yeniden harcar; yetmiyorsa nesne "hazır kopya" olarak bedelsiz geri gelir (oyuncu kazayla sildiği şeyi her zaman geri alabilmelidir) ve daha önce iade edilen malzeme stoktan düşülür (0'ın altına inmez).

### 3.6 Envanter modeli

| Bölüm | İçerik | Sayı |
|---|---|---|
| Tarifler | Sahip olunan katalog ve zanaat tarifleri | Kimlik kümesi |
| Malzemeler | 10 malzemenin stoğu | Tamsayı |
| Hazır kopyalar | Saklanmış nesneler, hediye kopyalar (görev/paket), kutudan dönenler | `assetId -> adet` (küçük) |
| Planlar | 200 yerel plan yuvası | docs/14 |
| Kozmetikler | Sahip olunan karakter/hayvan parçaları | Kimlik kümesi |

Hazır kopya, yerleştirilirken malzeme harcamaz; "sil" ile kaldırılırsa malzeme iade etmez (hediye kopya iade sömürüsü kapalı); yalnızca "sakla" ile geri alınır. Bu ayrım `IslandObject.state.paid: bool` alanıyla tutulur (malzemeyle mi üretildi).

## 4. Veri

Şemalar docs/47 (`Resource`, `Currency`, `ResourceNode`). Örnekler:

```json
{
  "id": "res.refined.glass",
  "ver": 1,
  "group": "refined",
  "nameKey": "item.res.refined.glass.name",
  "tags": ["material", "refined"],
  "baseValue": 20,
  "storageGroup": "refined",
  "unlock": { "type": "build", "building": "bld.knowledge.lab", "level": 1 },
  "whereToFind": [{ "type": "station", "building": "bld.knowledge.lab" }],
  "iconAsset": "res.refined.glass"
}
```

```json
{
  "id": "node.nature.tree_01",
  "ver": 1,
  "resource": "res.raw.wood",
  "maxCharges": 4,
  "yield": 1,
  "owner": "nature",
  "placementRule": "ground",
  "footprint": [[1]],
  "canStore": true,
  "canDelete": false,
  "states": { "charged": "anim.node.tree.ripe", "empty": "anim.node.tree.bare" }
}
```

Ada durumunda nokta: `IslandObject{uid, assetId: "node.nature.tree_01", pos, rot, state: {charges: 3}}`. Bina noktaları `BuildingState.nodes[{slot, charges}]` içindedir.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Şarj azami değerin üstünde | Seviye düşüşü (olmaz), bozuk kayıt, içerik güncellemesi | Yüklemede kıstırma | Şema + makullük | `min(charges, maxCharges)` |
| Tüm noktalar saklanmış, malzeme bulunamıyor | Oyuncu ağaçları envantere aldı | Eksik malzeme ipucu envanterdeki noktayı da gösterir | - | "Eksiğe dokun" Kur kataloğunun saklananlar rafını açar |
| Bilinmeyen malzeme kimliği kayıtta | Eski/yeni sürüm | Kimlikler silinmez, `remapTo` | Yükleme | Remap; yoksa stok karantinaya, oyun açılır |
| Toplama sırasında uygulama kapandı | Yaşam döngüsü | Komut atomik; animasyon yalnızca görsel | Komut günlüğü | Komut yazıldıysa stok verilmiş sayılır; yazılmadıysa şarj durur |
| İade sonrası negatif stok | Kutudan geri yükleme hesabı | 0'a kıstırma kuralı (3.5-6) | Değişmez testi | Günlüğe yaz |
| Doğal nokta üretimi parselde yer bulamadı | Arazi/su | Üreteç yalnızca düz, boş hücre seçer; garanti sayımı | İçerik QA botu: 1.000 tohumda garanti tutuyor mu | Nokta oyuncunun hazır kopyalarına verilir |
| Depo dolu ve oyuncu fark etmiyor | Çocuk kullanıcı | Dolu kavanoz piktogramı her denemede | Yerel analitik: `harvest_blocked_full` | İpucu Depo yükseltmesini veya harcama önerisini gösterir |

## 6. Test ve kabul ölçütleri

1. Her malzeme için: kaynak -> stok -> harcama -> iade turu bayt-eşit (özellik tabanlı).
2. Tavan: toplama tavanı aşamaz; iade ve ödül aşabilir; aşım sonrası toplama kapalı.
3. Yenilenme: docs/24 §3.8 değişmezleri; uygulama kapalıyken şarj değişmez; saat ileri/geri alınınca şarj değişmez.
4. Üreteç: 1.000 rastgele `playerId` için ilk 8 parsel garantisi tutuyor.
5. "Eksiğe dokun" her malzeme ve her durum (şarjlı, boş, saklı, kilitli, işlenmiş) için doğru hedefe gidiyor (Playwright).
6. Metinsiz derleme: 4-6 yaş oynatma testinde 5 çocuktan en az 4'ü boş ağacın "başka şey yapınca dolacağını" ipucundan anlayıp başka bir eyleme geçiyor.
7. Simülatör A6 (darboğaz) ve A7 (depo israfı) yeşil.
8. İçerik doğrulayıcı: her `Recipe`/bina maliyetindeki malzeme kimliği bu dosyadaki 10 kayıttan biri; `whereToFind` boş değil.

## 7. Bağımlılıklar

docs/24 (formüller, tavanlar, EP), docs/22 (işleme tarifleri), docs/10-11 (bina noktaları ve seviyeleri), docs/09 (parsel üreteci, keşif işaretleri), docs/16 (kaldırma/saklama), docs/19 (dokunma akışı), docs/26 (koleksiyon girdileri), docs/28 (etkinlik jetonu), docs/47 (şemalar).

## 8. Yeni sabitler (öneri)

Hepsi ekonomi simülatörüyle doğrulanacaktır.

| Sabit | Değer |
|---|---|
| Malzeme taban değerleri `v` | odun 2, taş 2, lif 2, kil 3, metal 6, kristal 15, tahta 5, tuğla 8, kumaş 7, cam 20 |
| İlk erişim AS'leri | odun/taş 1, lif 2, tahta 4, kil 5, tuğla/kumaş 6, metal 8, kristal 11, cam 13 |
| İşleme oranları | 2 odun -> 1 tahta; 2 kil + 1 taş -> 1 tuğla; 3 lif -> 1 kumaş; 3 taş + 1 kristal -> 2 cam |
| Doğal nokta şarjı | ağaç 4, kaya 4, saz 3, kil yatağı 3; verim 1 |
| Başlangıç noktaları | 3 ağaç, 2 kaya |
| Parsel garantisi | ilk 8 satın alınan parselde en az 4 ağaç, 3 kaya, 2 kil yatağı |
| Bahçe / Koru ve Taş Ocağı / İskele nokta tabloları | §3.3 |
| Keşif malzemeleri | gece 2 kristal; antik taş 3 kristal; enkaz 6 tahta; kayalık 8 taş + 2 metal |
| Seri toplama kuyruğu | 5 |
| Toplama animasyonu | 0,6-0,9 sn (azaltılmış harekette 0,2 sn) |

Plan boşlukları: (1) G0'da kapatıldı: boya/alaşım malzeme değildir; 1.1'de Laboratuvar L4+ yüzey efektidir. (2) G0'da kapatıldı: Liman (Keşif Balonu ile) 1.1 binasıdır; 1.0'da Keşif Balonu kaynağı yoktur. (3) Kristalin AS 12-13 arasında yalnızca keşiften gelmesi cam üretimini kısıtlar; simülatör A6 ile izlenecek.
