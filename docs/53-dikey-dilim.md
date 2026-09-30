# 53 — Dikey Dilim

> Kapsam: 1.0 öncesi — Faz 8'in çıktısı, G8 kapısının konusu. Dilim mağazada yayınlanmaz; 1.0'ın çekirdeğinin kanıtıdır.

## 1. Amaç ve ilkeler

- Dikey dilim tek soruya cevap verir: **"Bu oyunun çekirdeği eğlenceli mi ve 4 yaşındaki çocukla yetişkin aynı editörle bir şey yaratabiliyor mu?"** Cevap "hayır" ise içerik büyütülmez, çekirdek yeniden tasarlanır (plan §11.1, G8).
- Dilim **dar ama tam derinliktedir**: az içerik, ama her katman (girdi, doğrulama, kayıt, render, ses, ikon, metinsiz akış) üretim kalitesinde. Yer tutucu sanat, yer tutucu ikon, "sonra düzeltiriz" kaydı yoktur.
- Dilimde sınanmayan hiçbir çekirdek varsayım Faz 9'a taşınmaz. Çekirdek varsayımlar: tam oturma sistemi, prosedürel sanatın sıcaklığı, ikonların çocukça anlaşılması, Kolay Yapı ile ilk yaratım, zamanlayıcısız tempo, WebView performansı.
- Ölçütler oynatma testinden **önce** yazılıdır ve test sonrası değiştirilmez.
- Oynatma testleri çocuk güvenliği kurallarına uyar: ebeveyn eşliği, yazılı onay, kişisel veri toplamama (K12, K14 ruhu testlerde de geçerli).

## 2. Kararlar

| Karar | Dilime etkisi |
|---|---|
| K1 | Dilim gerçek hedef yığında ve gerçek cihazda koşar (tarayıcı önizlemesi kabul ölçütü değildir). |
| K13 | 30 karakter parçası, 40 dekor, 25 parça türü, 5 bina: tamamı geometri kitinden. |
| K15 | Dilimde de sıfır zamanlayıcı. |
| K18, K19 | Dilim `empty` dil paketiyle (metinsiz derleme) oynanabilir; ilk 40 ikon kalite kapılarından geçmiştir. |
| K20 | Dilimde temel parçalar bedelsiz, palet tam, Kolay Yapı varsayılan. |
| K0 | Dilimde ağ yok, mağaza yok. |

## 3. Kurallar ve akışlar

### 3.1 Dilim içeriği

Plan §10.1'in açılımı. "Dilimde yok" sütunu, 1.0'da olup dilime bilinçli alınmayanları gösterir.

| Alan | Dilimde var | Dilimde yok (1.0'a kalır) |
|---|---|---|
| Karakter | 1 karakter; 30 parça (dağılım §3.2); tam oturma sistemi bu 30 parçada kanıtlı; gardırop; yürüyüş, boşta, 6 etkinlik klibi, 4 poz | Kalan 90 parça; Eğilim rozetleri; kayıtlı kıyafet yuvaları |
| Ada | 16x16 hücre (4 parsel) + 2 açılabilir parsel; tek tema; düz arazi; sabit gün ışığı + gün batımı geçişi (tek seferlik, öğreticide) | 22 parsel tavanı (ada alanı 36 parsel baştan hazır); arazi boyama ve yükseklik; gün/gece döngüsü; Gök Kadranı; ikinci tema |
| Bina | 5 bina: Ev, Bahçe, Atölye, Kafe, Depo. Ev ve Atölye L1–3; diğerleri L1 | Kalan 11 bina; L4–5; uzmanlaşma |
| Kaynak | 4 ham (odun, taş, lif, kil) + 2 işlenmiş (tahta, kumaş); Sikke; İlham | Metal, kristal, tuğla, cam; İnci; etkinlik jetonu |
| Zanaat | 8 tarif | 32 tarif |
| Dekor | 40 dekor | 140 dekor |
| Yerleştirme | Doğrulayıcının 10 durumu; hayalet; snap; bağlamsal halka; geri al/yinele; Geri Dönüşüm Kutusu | Çizgi-sürükle; çoklu seçim; Detay Puanı göstergesi |
| Yaratım Editörü | 25 parça türü; soket snap; destek grafı; Kolay Yapı + Serbest Yapı; bedelsiz temel parçalar; şekil tutamaçları (uzat, eğ, incelt); renk + desen; Canlandır (3 davranış: dön, sallan, ses çıkar); Resim Tahtası; pişirme; adlandırma + amblem; bütçe 40 -> 80 parça | Usta Yapı; Serbest Atölye; modüller; aç ve değiştir; İlham kartları; plan ve plan kodu; 150 parça |
| Kamera ve girdi | Tam kamera; jest durum makinesi (5 kural); tek parmak karşılıkları | Sinematik kamera yolları |
| Kayıt | Atomik yazma, 3 anlık görüntü, komut günlüğü, geçiş iskeleti (en az 1 gerçek geçiş adımı) | Dışa/içe aktarma; OS yedeği doğrulaması |
| Sunum | Foto modu; 1 paylaşım kartı şablonu; ses (UI, inşa, karakter veri yolları + 1 müzik döngüsü + gün evresi katmanı); temel VFX | Katmanlı müziğin tamamı; filtre ve çerçeve çeşitleri |
| Canlılar | 1 ziyaretçi NPC, 1 resimli istek | Diğer NPC tipleri; hayvanlar |
| Akış | İlk 30 dakika (plan §3.16'nın ilk 4 satırı) | 30–60. dakika; görev sistemi (dilimde yalnızca öğretici adımları) |
| İkon | İlk 40 ikon (§3.3) | Geri kalan ikon sözlüğü |
| Araç | Hata ayıklama menüsü; sentetik ada üretici; oturma testi aracı; oynatma testi kaydedicisi (§4) | - |
| Mağaza, ebeveyn kapısı | Yok (Çocuk Modu koruması varsayılan durum olarak dilimde de geçerlidir; dilimde dış bağlantı ve satın alma yüzeyi bulunmaz; paylaşım kartı yalnızca cihaza kaydedilir) | Faz 10 |

### 3.2 30 karakter parçasının dağılımı

Amaç: oturma sisteminin her zor durumunu en az bir kez içermek.

| Yuva | Adet | Zor durum |
|---|---|---|
| Saç | 5 (kısa, orta, uzun, topuz, kıvırcık) | Şapka altında kırpma; uzun saç + sırt çantası |
| Kaş, göz, yüz detayı | 3 | Gözlükle çakışma |
| Sakal/bıyık | 1 | Maske yok (dilimde), kolyeyle mesafe |
| Üst | 4 (tişört, gömlek, kazak, kapüşonlu) | Kapüşon + küpe gizleme; ceket altı |
| Ceket | 2 | Katman +4; kolye üstü |
| Alt | 3 (pantolon, şort, etek) | Etek + oturma pozu |
| Ayakkabı | 2 | Ayak çerçevesi |
| Şapka | 3 (bere, geniş kenarlı, kasket) | Kafa elipsoidine oturma; saç kırpma |
| Gözlük | 2 | Burun köprüsü + iki kulak noktası |
| Küpe | 1 | Kapüşon kapsama kuralı |
| Kolye | 1 | Boyun + göğüs kabuğu eğrisi |
| Bilezik/saat | 1 | Bilek çapı |
| Çanta | 1 (omuz askılı) | Omuzdan bele jeodezik eğri |
| Sırt | 1 (sırt çantası) | Saç hacminin itilmesi |
| Toplam | 30 | İkili kombinasyon kapsaması x 20 poz |

### 3.3 İlk 40 ikon

| Aile | Adet | İçerik |
|---|---|---|
| Eylem ikonları | 18 | onayla, iptal, geri al, yinele, döndür, çoğalt, sil, sakla, yükselt, renk, mıknatıs, yükseklik, ölçek, kamera, pusula, genel bakış, topla, zanaat |
| Gezinme | 4 | Kur, Ben, Defter, profil menüsü |
| Durum piktogramları (animasyonlu) | 10 | doğrulayıcının 8 onaysız/uyarı durumu + kilitli + yeni |
| Düzeltme düğmeleri | 4 | yere indir, destek ekle, en yakın geçerli yere kaydır, geri al (banner) |
| Miktar ve ilerleme | 4 | nokta dizisi, kavanoz, ilerleme halkası, eksik (soluk kontur) |

Nesne ikonları (dekor, malzeme, bina, kıyafet) bu sayıya dahil değildir; gerçek modelin render'ıdır.

### 3.4 Başarı ölçütleri (G8)

Hepsi sağlanmadan G8 geçilmez. Ölçütler plan §10.1 ve §4.11'den alınmıştır; ölçüm yöntemi bu dosyada tanımlanır.

| # | Ölçüt | Ölçüm | Eşik |
|---|---|---|---|
| S1 | Yönlendirmesiz ikinci yaratım | Genel oynatma testi (§3.6): öğreticideki ilk yaratımdan sonra, hiçbir ipucu verilmeden, oyuncu kendi isteğiyle editöre dönüp ikinci bir yaratımı bitirir | 8 oturumun >= 6'sı |
| S2 | 4–6 yaş yardımsız temel akış | Çocuk oynatma testi (§3.5), **metinsiz derleme**: ilk bina, kıyafet değişimi, ilk Kolay Yapı yaratımı | 5 çocuğun >= 4'ü üçünü de yardımsız tamamlar |
| S3 | Çocuk yaratıcılığı (plan §4.11 a) | 4–6 yaş çocuk 10 dakikada yardımsız, tanınabilir bir şey kurup ad ya da amblem verir | 5 çocuğun >= 4'ü |
| S4 | Yetişkin yaratıcılığı (plan §4.11 b) | Yetişkin 30 dakikada hazır katalogda olmayan bir eser çıkarır | 4 yetişkinin >= 3'ü |
| S5 | Farklılık (plan §4.11 c) | Aynı İlham kartına iki oyuncunun yaptığı eserler belirgin biçimde farklı | §3.8 farklılık ölçüsü; tüm çiftlerin >= %75'i |
| S6 | Oturma testi | İkili kombinasyon x 20 poz, 30 parça | 0 iç içe geçme, 0 havada durma |
| S7 | Performans | Min cihazda dilim adası + 10 pişmiş yaratım + 1 NPC | 30 fps sabit; bellek <= 450 MB; 20 dk'da bellek artışı yok |
| S8 | Veri kaybı | Tüm oynatma oturumları + süreç öldürme testleri | 0 |
| S9 | Metinsiz derleme | `empty` paketle ilk 30 dk botu | Tamamlanır |
| S10 | İkon tanıma | §3.5 ikon tanıma adımı, 40 ikonun eylem ailesi | Her ikon için 5 çocuğun >= 4'ü doğru gösterir; geçemeyen ikon yeniden tasarlanır |
| S11 | Stil onayı | Ürün sahibi gerçek cihazda dilimi oynar | "Bu güzel" onayı (G2'deki stil onayının dilim ölçeğinde yinelenmesi) |
| S12 | Jest güvenliği | Tüm oturumlarda kazara nesne taşıma sayısı | 0 (kamera jesti sırasında nesnenin yer değiştirmesi) |

**İkincil gözlemler (kapı değil, karar girdisi):** ilk yaratıma kadar geçen süre; oturum sonunda "bir daha oynamak ister misin" cevabı; en çok takılınan 5 nokta; hiç kullanılmayan araçlar; ilk 10 dakikada "benim" hissini gösteren davranışlar (ad verme, fotoğraf çekme, başkasına gösterme).

### 3.5 Çocuk oynatma testi protokolü (4–6 yaş ve 7–10 yaş)

**Katılımcılar**

| Grup | Sayı | Koşul |
|---|---|---|
| 4–6 yaş | 5 çocuk (yedek 2) | Okuma bilmiyor ya da yeni öğreniyor; en az 2'si 4 yaşında; oyunu daha önce görmemiş |
| 7–10 yaş | 5 çocuk | Ayrı oturumlar; ölçütü S1'e katkı (`docs/50` §3.5.1 B grubu) |

Her çocuk yalnızca bir kez katılır (öğrenme etkisi sonucu bozar). Geliştiricinin kendi çocuğu katılabilir ama 5 kişilik çekirdek grubun en fazla 1'i olabilir.

**Onay ve güvenlik**

1. Ebeveynden yazılı onay (amaç, süre, ne kaydedildiği, istediği an bırakma hakkı).
2. Ebeveyn oturum boyunca odada, çocuğun arkasında oturur; yardım etmemesi rica edilir.
3. Kayıt: yalnızca **ekran kaydı + el hareketini gösteren üstten çekim**. Yüz, ad, ses kaydı tutulmaz. Notlarda çocuk `C1`...`C5` koduyla geçer.
4. Oturum en fazla 25 dakika (4–6 yaş), 30 dakika (7–10 yaş). Çocuk sıkılırsa ya da huzursuzlanırsa oturum biter; bu bir sonuçtur, başarısızlık değil.
5. Çocuğa "test" denmez: "Yeni bir oyun yapıyoruz, oynayıp bize göstermeni istiyoruz. Yanlış yok."
6. Cihaz uçak modunda; derleme hiçbir veri göndermez.

**Ortam:** sessiz oda, masa, çocuğun boyuna uygun sandalye, min cihaz sınıfında bir telefon + bir tablet (çocuk hangisini seçerse), ses açık.

**Akış (4–6 yaş, metinsiz derleme)**

| Adım | Süre | Gözlemci ne yapar | Ölçülen |
|---|---|---|---|
| 0 Isınma | 2 dk | Cihazı verir, tek cümle söyler; oyunla ilgili hiçbir şey anlatmaz | - |
| 1 Açılış | 3 dk | İzler | Şişeye dokunma süresi; dokun-git'i kendiliğinden bulma |
| 2 Kıyafet | 3 dk | İzler | Saç + renk + üst seçimi yardımsız mı |
| 3 İlk bina | 3 dk | İzler | Ev'i yerleştirip onaylama; geçersiz durumda piktogramı anlama |
| 4 Serbest yerleştirme | 3 dk | İzler | 3 dekoru yerleştirme/döndürme; geri al kullanımı |
| 5 Kolay Yapı | 8 dk | "Bir şey yapmak ister misin?" diye sorar, ne yapacağını söylemez | Yardımsız tanınabilir yaratım; ad ya da amblem verme |
| 6 İkon tanıma | 3 dk | Sırayla ikon gösterir: "Buna basınca ne olur?" Çocuk söyler ya da gösterir | Her ikon için doğru/yanlış |
| 7 Kapanış | 1 dk | "En çok neyi sevdin? Neyi sevmedin?" | Serbest cevap |

**Yardım basamakları (yardımın derecesi kayda geçer):**

| Düzey | Tanım | S2/S3 için sayılır mı |
|---|---|---|
| 0 | Yardım yok | Evet |
| 1 | Teşvik ("istediğini dene") — içerik bilgisi vermez | Evet |
| 2 | Yönlendirme ("şuraya bakmayı dene") | Hayır |
| 3 | Gösterme (gözlemci ya da ebeveyn ekrana dokunur) | Hayır |

Bir adımda 60 saniye ilerleme yoksa düzey 1; 120 saniyede düzey 2; 180 saniyede düzey 3 verilir ve adım "yardımlı" işaretlenir. Çocuk ağlamaklı ya da sıkılmışsa süre beklenmez.

**"Tanınabilir yaratım" ölçütü:** çocuk ne yaptığını söyler ya da gösterir ("ev", "kule", "araba") ve oturumu izlemeyen bir yetişkin, yaratımın ekran görüntüsüne bakıp 4 seçenek arasından doğru olanı işaretler. En az 3 parça kullanılmış olmalı.

**7–10 yaş farkları:** normal (Türkçe metinli) derleme; Serbest Yapı kademesine geçip geçmediği; adım 5 süresi 15 dk; ikon tanıma adımı yok; ek soru: "Bunu arkadaşına nasıl anlatırdın?"

### 3.6 Genel (yetişkin ve genç) oynatma testi protokolü

**Katılımcılar:** 8 oturum. 4 yetişkin (en az 2'si "cozy/dekor" oyunu oynuyor, en az 1'i mobil oyun oynamıyor) + 4 kişi 7–14 yaş. Geliştirmeye katılmış kimse sayılmaz.

**Kural:** gözlemci konuşmaz, soruya "sence?" diye cevap verir. Sesli düşünme istenir (yetişkinlerde). Kayıt: ekran + ses (yetişkin, onayla); yüz kaydı yok.

| Adım | Süre | Görev | Ölçülen |
|---|---|---|---|
| 1 Serbest ilk oturum | 30 dk | Görev verilmez: "İstediğin gibi oyna" | İlk 30 dk akışının tamamlanma noktası; takılma noktaları; ilk yaratım süresi |
| 2 Ara | 5 dk | Oyundan uzak kısa sohbet | - |
| 3 Geri dönüş | 15 dk | "İstersen devam et" | **S1:** kendi isteğiyle editöre dönüp ikinci yaratımı bitiriyor mu |
| 4 Yönlendirilmiş yaratım | 30 dk (yalnız yetişkin) | Bir İlham kartı verilir (ör. "bir köprü"); başka yönlendirme yok | **S4:** katalogda olmayan eser; **S5:** farklılık |
| 5 Görüşme | 10 dk | §3.7 soruları | Nitel |

**S1 için "yönlendirmesiz" tanımı:** adım 3'te ekranda editöre yönlendiren görev balonu, parmak hayaleti ya da ipucu bulunmaz (derlemede öğretici bu noktada susar); gözlemci editörü anmaz. Oyuncu Atölye'ye kendisi gider ve "Bitir"e basar.

**S4 için "katalogda olmayan eser" tanımı:** en az 12 parça; hiçbir hazır dekorun tek başına yerine geçemeyeceği bir nesne (oturumu izlemeyen iki kişi katalog küçük resimlerine bakıp "bunun hazır hali yok" der).

### 3.7 Görüşme soruları (yetişkin)

1. Oyunu bir arkadaşına tek cümleyle nasıl anlatırdın?
2. En çok hangi an hoşuna gitti?
3. Nerede "ne yapacağımı bilmiyorum" dedin?
4. Yaptığın şeyi sahiplendin mi; birine göstermek ister miydin?
5. Bir şeyin "olmadığı" anda neden olmadığını anladın mı?
6. Bir şey beklemen gerektiğini ya da bir şeyin seni sıkıştırdığını hissettin mi?
7. Yarın tekrar açsan ilk ne yapardın?
8. Bu oyun kimin için yapılmış sence?

Soru 8'in cevabı "küçük çocuklar için" ağırlıklıysa bu bir risktir (plan §2: "çocuksu değil; sade ve zarif"); `docs/56` TS-07 kaydına işlenir.

### 3.8 Farklılık ölçüsü (S5)

İki yaratım, aşağıdaki dört özelliğin en az ikisinde eşiği aşarsa "belirgin biçimde farklı" sayılır. Hesap, yaratımın parça listesinden otomatik yapılır (araç: `tools/synth-island` içindeki karşılaştırma betiği).

| Özellik | Hesap | Eşik |
|---|---|---|
| Parça türü kümesi | Jaccard uzaklığı (kullanılan parça türleri) | >= 0.4 |
| Sınır kutusu oranı | En/boy/yükseklik oranlarının farkı | en az bir eksende >= %30 |
| Renk dağılımı | Palet histogramları arası uzaklık | >= 0.3 |
| Parça sayısı | Oran | >= 1.5 kat |

Ayrıca oturumu izlemeyen bir kişi iki ekran görüntüsünü yan yana görür ve "aynı kişi mi yapmış" sorusuna cevap verir; otomatik ölçüyle çelişirse insan kararı geçerlidir.

### 3.9 Sonuçların değerlendirilmesi ve karar

| Sonuç | Karar |
|---|---|
| S1–S12 hepsi tutuyor | G8 geçildi; Faz 9 başlar |
| Yalnızca S10 (ikon) ya da S12 (jest) tutmuyor | İlgili ikon/jest kuralı düzeltilir; aynı yaş grubundan **yeni** 3 çocukla yalnızca o adım yinelenir; Faz 9'un içerik işi paralel başlayabilir |
| S6, S7, S8 (teknik) tutmuyor | Faz 9 başlamaz; teknik düzeltme + otomatik testin yeşile dönmesi yeter (insan testi yinelenmez) |
| S2 ya da S3 (çocuk) tutmuyor | Kolay Yapı ve öğretici yeniden tasarlanır; yeni 5 çocukla tam yineleme; en fazla 2 yineleme turu |
| S1 ya da S4 (çekirdek eğlence) tutmuyor | **Çekirdek yeniden tasarım.** İçerik büyütülmez. Editörün ilk 5 dakikası, ödül ritmi ve "neden yaratayım" sorusu ele alınır; §5'teki kurtarma yolları |
| S11 (stil) tutmuyor | Stil doğrulayıcı kuralları (pah, asimetri, palet) güncellenir; mevcut reçeteler yeniden üretilir (elle düzeltme yok) |
| 2 yineleme turu sonunda S1/S2/S3/S4 hâlâ tutmuyor | Ürün kararı: kapsamı "dekorasyon + karakter" oyununa daraltıp editörü ikincil yapmak ya da projeyi durdurmak. Karar ADR ile yazılır |

## 4. Veri

Oynatma testi kaydedicisi, dilim derlemesinde yerel `Analytics` halka tamponuna (plan §7.9) yazılan olayları oturum sonunda tek dosyaya döker. Dosya cihazdan **elle** (kabloyla ya da paylaşım sayfasıyla) alınır; ağ gönderimi yoktur.

```json
{
  "sessionCode": "C3",
  "group": "age_4_6",
  "build": "slice-0.8.2",
  "locale": "empty",
  "device": "min-android",
  "durationSec": 1420,
  "steps": [
    { "id": "first_building", "startSec": 310, "endSec": 395, "assistLevel": 0, "invalidAttempts": 2 },
    { "id": "first_creation", "startSec": 760, "endSec": 1240, "assistLevel": 1, "parts": 7, "named": "emblem" }
  ],
  "iconRecognition": [
    { "icon": "action.rotate", "correct": true },
    { "icon": "action.duplicate", "correct": false, "said": "iki tane" }
  ],
  "accidentalMoves": 0,
  "stuckPoints": [
    { "atSec": 512, "screen": "build.catalog", "note": "kategori şeridini kaydırmadı" }
  ]
}
```

- `sessionCode` dışında kimlik alanı yoktur. Yaş tam değil gruptur.
- `assistLevel` gözlemci tarafından oturum içinde hata ayıklama menüsündeki gizli düğmeyle işaretlenir.
- Olay adları plan §7.9 kuralına uyar (`tutorial_step_complete`, `creation_finish`); dosya bunların oturum özeti türevidir. Şema ayrıntısı `docs/43`, veri modelleri `docs/47`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Çocuk Kolay Yapı'da parçayı takamıyor | Mıknatıs yarıçapı dar; parça parmağın altında kalıyor | Geniş mıknatıs; 48 px ofsetli sürükleme; "dokun-al, dokun-bırak" seçeneği varsayılan | Adım 5'te geçersiz deneme sayısı yüksek | Yarıçap ve ofset sabitleri artırılır; yeni 3 çocukla yineleme |
| Çocuk "olmadı" durumunu anlamıyor | Piktogram soyut | Durum piktogramı + ses + düzeltme düğmesi üçlüsü | Aynı geçersiz denemenin 3 kez yinelenmesi | Piktogram yeniden tasarlanır; düzeltme düğmesi otomatik önerilir |
| Yetişkin editöre dönmüyor (S1) | Yaratımın adada bir karşılığı yok; ödül hissi zayıf | İlk yaratımın plakası, NPC'nin yaratıma tepkisi, İlham panosu | Adım 3'te editör açılış sayısı 0 | (a) yaratım tamamlama CP'si ve kutlaması güçlendirilir; (b) ziyaretçi isteği yaratımla karşılanabilir hale getirilir; (c) editör girişi Kur modunda öne alınır |
| Eserler birbirine benziyor (S5) | Parça seti dar ya da öğretici tek bir sonucu dayatıyor | 25 parça türü; öğreticide iki farklı örnek gösterimi | §3.8 ölçüsü | Parça çeşidi ve tutamaç sayısı artırılır; öğretici örneği kaldırılır |
| Oturma testinde iç içe geçme | Kabuk kalınlığı ya da kapsama kuralı eksik | Parça beden ölçüsünden üretilir | CI oturma testi | Reçete/kural düzeltilir; tüm parçalar yeniden üretilir |
| Min cihazda 30 fps tutmuyor | Pişirme sonrası çizim çağrısı ya da GC | Bütçe testleri her fazda | Dilim performans koşusu | Kalite profili düşürülür; tutmazsa G1 kararına (Godot yedeği) dönülür |
| Prosedürel modeller "soğuk" bulundu | Aşırı simetri, keskin kenar | Stil doğrulayıcı | S11; görüşme soru 2 ve 8 | Pah, asimetri, tombulluk kuralları güncellenir |
| Oturumda veri kaybı | Kayıt hatası | Atomik yazma | Oturum sonu kayıt doğrulayıcısı | P0; G8 engeli |
| Yeterli çocuk bulunamadı | Erişim yok (plan §15 soru 6) | Katılımcı listesi Faz 5'te hazırlanır | Faz 7 sonunda onaylı katılımcı < 5 | Anaokulu/tanıdık ağı; bulunamazsa G8 ertelenir, ölçüt gevşetilmez |
| Ebeveyn yardım etti | Refleks | Başta rica; ebeveyn çocuğun arkasında | Üstten çekim | O adım "yardımlı" sayılır |
| Gözlemci yanlılığı | Geliştirici kendi oyununu test ediyor | Yardım basamakları ve süre eşikleri önceden yazılı; tanınabilirlik kararını oturumu izlemeyen kişi verir | - | Şüpheli oturum yedek katılımcıyla yinelenir |

## 6. Test ve kabul ölçütleri

- §3.4'teki S1–S12 ölçütlerinin tamamı G8'in kabul ölçütüdür.
- Oynatma testinden önce otomatik ön koşullar yeşil olmalıdır: özellik tabanlı testler, kayıt öldürme testleri, oturma testi, `empty` derleme botu, min cihaz performans koşusu. Ön koşullar kırmızıyken insan testi yapılmaz (katılımcı harcanmaz).
- Her oturum için: oturum dosyası (§4), ekran kaydı, gözlem formu, en az 1 yaratım ekran görüntüsü arşivlenir.
- G8 raporu: ölçüt tablosu (tuttu/tutmadı + kanıt), takılma noktaları listesi (öncelikli), ikon tanıma matrisi, karar (§3.9).
- 1.0 DoD'sindeki D22 ve D23 (`docs/52` §6.1) aynı protokolün 1.0 derlemesi ve **yeni** katılımcılarla yinelenmesidir.

## 7. Bağımlılıklar

- `docs/00` §4.11, §10.1, §11.1 (ölçütler ve kapı).
- `docs/14`, `docs/15` (editör ve bağlantı), `docs/12`, `docs/13` (karakter, oturma), `docs/18`, `docs/19` (kamera, girdi), `docs/39` (kayıt), `docs/31` (foto modu).
- `docs/61` (ilk 60 dakika akışı; dilim ilk 30 dakikasını kullanır).
- `docs/49`, `docs/50` (otomatik ön koşullar), `docs/51` (oynatma testi kaydedicisi).
- `docs/52` (D22, D23), `docs/56` (dilimden çıkan riskler).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Dilim karakter parçası dağılımı | §3.2 tablosu (30 parça, 14 yuva grubu) | Kesin liste `docs/13` |
| Dilim ikon dağılımı | 18 eylem + 4 gezinme + 10 durum + 4 düzeltme + 4 miktar = 40 | `docs/35` §3.14 ikon sözlüğü |
| Çocuk oturumu süresi | 4–6 yaş <= 25 dk; 7–10 yaş <= 30 dk | `docs/50` §3.5.1 ile aynı |
| Genel oturum süresi | 90 dk (yetişkin), 50 dk (genç; adım 4 yok) | - |
| Yardım süre eşikleri | 60 / 120 / 180 sn | Düzey 1 / 2 / 3 |
| Yardımsız sayılan düzey | 0 ve 1 | - |
| Tanınabilir yaratım | >= 3 parça + 4 seçenekli kör eşleştirme | - |
| Katalogda olmayan eser | >= 12 parça + iki kişilik kör onay | - |
| Farklılık eşikleri | Jaccard >= 0.4; oran farkı >= %30; renk uzaklığı >= 0.3; parça sayısı >= 1.5 kat; 4 özelliğin >= 2'si | Dilim verisiyle ayarlanır |
| S5 eşiği | çiftlerin >= %75'i farklı | - |
| Yineleme turu sınırı | en fazla 2 | Sonrası ürün kararı |
| Kısmi yineleme katılımcı sayısı | 3 yeni çocuk | Yalnızca S10/S12 için |
| Dilim yaratım bütçesi | 40 -> 80 parça (Atölye L1–L2); L3 plan rafı dilimde kapalı | Plan §3.4 ile uyumlu |
