# 12 — Karakter Sistemi

> Kapsam: 1.0 = tek iskelet (`rigVersion` 1, 24 kemik), yaşam sistemi, İlham, 10 Eğilim (seviye 1–10), kişilik, kıyafet yuvaları | 1.1–1.2 = ev iç mekânı etkinlikleri, 3 beden ön ayarı, Sahne modu pozları | çevrim içi (1.5+) = karakter kartının ziyaretçiye gösterimi (salt-okunur) | 2.0 = ikinci ada için taşınan karakter, `rigVersion` 2 (ek kemikler)

## 1. Amaç ve ilkeler

Karakter, oyuncunun adadaki bedenidir: dolaşır, etkinlik yapar, İlham kazanır, zamanla kişilik edinir. Görünüşü docs/13, hareketi docs/36 tanımlar; bu doküman iskeleti, yaşam sistemini, İlham'ı, Eğilimleri ve kişiliği tanımlar.

İlkeler:

1. **Tek iskelet.** Oyuncu, NPC ve tüm kıyafetler aynı iskeleti kullanır. Her animasyon her kıyafetle çalışır.
2. **Ceza yok.** Azalan gösterge, açlık, yorgunluk, küsme, seri yok. İlham yalnız artar ya da oyuncu harcar.
3. **Zaman değil emek.** İlham zamanla dolmaz; yalnız oyuncunun başlattığı etkinlikle kazanılır (K15).
4. **Kilit yok.** Eğilimler sınıf değildir; hepsi birlikte yükselir, hiçbiri diğerini kapatmaz, sıfırlama yoktur (K3).
5. **Eğilim güç vermez.** Eğilim seviyesi yalnız ifade açar: animasyon, poz, mırıltı, kozmetik, görev. Araç ve parça ailesi açan tek yol araştırmadır (plan §3.2).
6. **Yazısız.** Karakterin tüm durumları animasyon, piktogram ve sesle anlaşılır (K18).
7. **Karakter kendi başına da yaşar.** Oyuncu dokunmadığında karakter yakın etkileşim noktalarına gider; ada canlı görünür. Otonom etkinlik ödül vermez (§3.4).

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K3 | "Oyuncu seviyesi" yok. İlerleme ekseni AS; karakterin ekseni 10 Eğilim. |
| K4 | İlham tek yaşam kaynağıdır; tavanlıdır; harcaması araştırma ve özel tariflerdir (docs/24). |
| K15 | Etkinlik süresi yalnız animasyon süresidir (2–6 sn, atlanabilir). Bekleme, dolma, soğuma süresi yok. Tempo "tazelik" ile kurulur ve saate değil eylem sayacına bağlıdır (§3.5). |
| K16 | Uyku etkinliği gün evresini bir sonraki evreye alır (docs/11 Ev L1); gerçek saatle ilişkisi yoktur. |
| K9 | Karakterle ilgili her değişiklik komuttur: `character.moveTo`, `character.startActivity`, `character.equip`, `affinity.addXp` (yalnız sistem üretir). |
| K13 | İskelet ve beden vekili koddan üretilir (docs/13). |
| K14/K18 | Karakterin adı isteğe bağlıdır; ad yerine amblem kullanılabilir. |
| Plan §3.5 | Brifteki 7 gösterge yerine tek kaynak İlham + Eğilim XP. |
| Plan §7.6 | İskeletli karakter bütçesi: min 6, orta 10, amiral 12 (dağılım docs/36 §3.10). |

## 3. Kurallar ve akışlar

### 3.1 İskelet (`rigVersion: 1`)

24 kemik. Eklem konumları docs/13 beden ölçü tablosundan türetilir (ab = alt-birim; tanımı docs/13 §3.1). Dinlenme pozu: A-poz, kollar yataydan 45 derece aşağı.

| No | Kemik | Ebeveyn | Baş konumu (x, y, z) ab | Deri | Görev |
|---|---|---|---|---|---|
| 0 | `root` | - | (0, 0, 0) | hayır | dünya konumu, yön, squash ölçeği |
| 1 | `hips` | root | (0, 80, 0) | evet | kalça, gövde alt |
| 2 | `spine` | hips | (0, 108, 0) | evet | bel |
| 3 | `chest` | spine | (0, 140, 0) | evet | göğüs, sırt |
| 4 | `neck` | chest | (0, 176, 0) | evet | boyun |
| 5 | `head` | neck | (0, 184, 0) | evet | kafa, yüz, rijit baş aksesuarları |
| 6 | `clav_S` | chest | (14, 170, 0) | evet | omuz kuşağı |
| 7 | `upperArm_S` | clav_S | (38, 168, 0) | evet | üst kol |
| 8 | `foreArm_S` | upperArm_S | (62, 144, 0) | evet | ön kol, bilek aksesuarı |
| 9 | `hand_S` | foreArm_S | (83, 123, 0) | evet | el, tutulan nesne |
| 10 | `clav_D` | chest | (-14, 170, 0) | evet | |
| 11 | `upperArm_D` | clav_D | (-38, 168, 0) | evet | |
| 12 | `foreArm_D` | upperArm_D | (-62, 144, 0) | evet | |
| 13 | `hand_D` | foreArm_D | (-83, 123, 0) | evet | |
| 14 | `thigh_S` | hips | (20, 80, 0) | evet | uyluk |
| 15 | `shin_S` | thigh_S | (20, 44, 0) | evet | baldır |
| 16 | `foot_S` | shin_S | (20, 12, 0) | evet | ayak, ayakkabı |
| 17 | `thigh_D` | hips | (-20, 80, 0) | evet | |
| 18 | `shin_D` | thigh_D | (-20, 44, 0) | evet | |
| 19 | `foot_D` | shin_D | (-20, 12, 0) | evet | |
| 20 | `hair_a` | head | (0, 262, -40) | evet | saç/tutam ikincil hareket (1. halka) |
| 21 | `hair_b` | hair_a | (0, 222, -46) | evet | uzun saç ucu (2. halka) |
| 22 | `hem` | hips | (0, 80, 0) | evet | etek/ceket eteği salınımı |
| 23 | `dangle` | chest | (0, 140, 28) | evet | sarkan aksesuar (çanta gövdesi, kolye ucu) |

Kurallar:

- Parmak, ayak parmağı, yüz kemiği yok. El parmaksız "eldiven el"dir; yüz ifadesi dokudur (docs/36 §3.7).
- 20–23 numaralı kemikler anahtarlanmaz; render tarafındaki yaylı çözücü sürer (docs/36 §3.6). Belirlenimci çekirdeğin parçası değildir.
- Köşe başına en çok 2 kemik etkisi.
- Eklem sınırları docs/13 §3.2 tablosundadır; poz doğrulayıcı (docs/36) bu sınırları zorlar.
- Bağlantı çerçeveleri (baş üstü, burun köprüsü, bilek ...) kemik değildir; kemiklere bağlı hesaplanmış çerçevelerdir (docs/13 §3.5).
- Tutulan nesneler (kitap, çekiç, olta) `el_S/D` çerçevesine rijit bağlanır; iki elle tutulanlarda ikinci el poz anahtarıyla hizalanır.
- `rigVersion` değişirse: tüm parçalar ve klipler yeniden üretilir/doğrulanır; kayıtta yalnız parça kimliği durduğundan kayıt geçişi gerekmez.

### 3.2 Karakterin bileşenleri

| Bileşen | Sahibi | Not |
|---|---|---|
| Görünüm (19 slot, renkler, desen, baskı) | docs/13 | |
| Kıyafet yuvaları | bu doküman §3.3 | kayıtlı görünüm takımları |
| Konum ve durum makinesi | bu doküman §3.4 | |
| İlham | bu doküman §3.6 | `Wallet.currencies` içindedir (plan §7.3); 1.5'te sunucu-otoriter değildir |
| Eğilimler | bu doküman §3.7 | |
| Kişilik | bu doküman §3.8 | türetilmiş; kayıtta yalnız girdileri durur |
| Karakter kartı | bu doküman §3.9 | |
| Animasyon setleri | docs/36 | |

### 3.3 Kıyafet yuvaları

- Kıyafet yuvası = `{parts, colors, amblem}` anlık görüntüsü. Yuvadan giymek tek komuttur ve geri alınabilir.
- Yuva sayısı Ev seviyesine bağlıdır (kesin tablo docs/11 Ev): Ev L1 2 · L2 4 · L3 6 · L4 8 · L5 10. Ada Kulübü (1.6) +3.
- Yuva adı yerine 3 piktogramlı amblem (plan §5.4); yazı isteğe bağlı.
- Yuvadaki bir parça artık sahip olunmuyorsa (iade, §5) yuva korunur, parça silüet olarak görünür ve giyildiğinde varsayılanla değiştirilir.
- Hızlı değiştir: "Ben" sekmesinde yuva şeridi; karakter aynaya bakma animasyonu oynar (Vay anı 2, yalnız ilk değişimde uzun sürüm).

### 3.4 Yaşam sistemi (durum makinesi)

Karakter her an tek bir durumdadır.

| Durum | Giriş | Davranış | Çıkış |
|---|---|---|---|
| `Idle` | varsayılan; etkinlik/yürüme bitti | Boşta animasyonu (kişiliğe göre varyant) | oyuncu dokunuşu; `otonomBekleme` dolunca -> `Wander` veya `AutoActivity` |
| `MoveTo` | oyuncu zemine dokundu | A* ile hedef hücreye yürür (docs/20 §3.4 ile aynı yol bulucu); hedefte zıplayan ayak izi piktogramı | varış -> `Idle`; yeni dokunuş -> yeni `MoveTo`; ulaşılamaz -> en yakın erişilebilir hücre |
| `GoToActivity` | oyuncu etkileşim noktalı nesneye dokundu | Noktaya yürür, noktayı ayırır (rezervasyon) | varış -> `Activity`; nokta doluysa aynı nesnede boş nokta, yoksa yanında bekleme pozu |
| `Activity` | noktaya varış | Etkinlik klibi: giriş + döngü + çıkış (2–6 sn). Dokunuşla döngü atlanır, ödül yine verilir | bitiş -> ödül (§3.5) -> `Celebrate` (yalnız seviye atlama/ilk kez) veya `Idle` |
| `Wander` | otonom | 4–10 hücre yarıçapta rastgele erişilebilir hücreye yürür | varış -> `Idle` |
| `AutoActivity` | otonom | Kişiliğe göre seçilen yakın noktada etkinlik klibi oynar; **ödül yok** | bitiş veya oyuncu dokunuşu -> `Idle` |
| `Celebrate` | seviye atlama, bina kurma, yaratım bitirme, parsel açma | Kutlama klibi (1–2 sn) | bitiş -> önceki durum |
| `Carry` | toplama sonrası kısa an | Malzemeyi başının üstünde gösterir (0,6 sn) | bitiş -> `Idle` |
| `Follow` | foto modu "yanıma gel" veya öğretici | Kamera odağına yürür | varış -> `Idle` |
| `Frozen` | foto modu poz seçimi, Atölye editörü açık | Seçili pozda durur / sahnede yok | mod çıkışı -> `Idle` |

Kurallar:

1. **Oyuncu girdisi her zaman kazanır.** Otonom davranış tek dokunuşla kesilir; kesilen otonom etkinliğin bedeli yoktur.
2. **Otonom bekleme:** oyuncu karaktere `otonomBekleme` (6 sn) süresince komut vermezse otonom davranış başlar. Bu süre yalnız animasyon akışını yönetir; hiçbir ödülü veya ilerlemeyi etkilemez (K15 ile çelişmez).
3. **Otonom seçim:** 12 hücre yarıçaptaki boş etkileşim noktaları arasından ağırlıklı rastgele; ağırlık = kişilik skoru (§3.8) x (1 / (1 + uzaklık)). Aday yoksa `Wander`.
4. **Otonom etkinlik İlham, XP, malzeme vermez.** Gerekçe: aksi halde oyunu açık bırakmak kazanç üretir (zamanla dolma yasağının dolanılması).
5. **Kur modunda:** karakter otonom devam eder; yerleştirilen hayaletin ayak izine girerse 1 hücre yana çekilir. Karakterin durduğu hücre yerleşimi engellemez.
6. **Rezervasyon:** her etkileşim noktası tek kullanıcılıdır; oyuncu karakteri önceliklidir (NPC noktadaysa NPC kalkar ve başka hedefe yönelir).
7. **Ulaşılamaz hedef:** karakter en yakın erişilebilir hücreye yürür ve "ulaşamıyorum" piktogramı (kesik yol) gösterir; kamera engeli vurgular. Karakter tamamen kapatılmışsa (dört yanı dolu) toz bulutuyla en yakın boş hücreye alınır.
8. **Hız:** yürüyüş 24 birim/sn (1,5 hücre/sn); hedef 8 hücreden uzaksa koşu 48 birim/sn (docs/36 §3.3).
9. **Kamera dışı:** oyuncu karakteri her zaman simüle edilir (tek karakter; maliyet ihmal edilir).
10. **Uyku:** Ev'deki yatak noktası. Etkinlik bitince gün evresi bir sonraki evreye alınır (docs/11 Ev L1); oyuncu Gök Kadranı'nı açtıysa yalnız animasyon oynar, evre değişmez seçeneği sunulur.

### 3.5 Etkinlikler, ödül ve tazelik

Etkinlik = etkileşim noktası tipi + klip + ödül tanımı. Etkileşim noktaları nesne tanımında (`interactionPoints[]`, plan §4.2) veya yaratıma atanmış noktalarda (docs/14 "yaşayan eser", 1.1) durur.

**Etkinlik tablosu (ödül değerleri öneridir, simülatörle doğrulanır; 1.1–1.2 binalarına bağlı satırlar (`swim`, `tailor`, `exhibit`, `paint`, `balloon`) o binayla gelir, docs/10 §3.1)**

| Etkinlik (`activity.*`) | Nokta tipi | Tipik yer | Ana Eğilim | Yan Eğilim | İlham |
|---|---|---|---|---|---|
| `read` | read | Kütüphane, bank + kitap | meraklı | bilimci | 6 |
| `inspect` (keşif işareti, yeni nesne) | inspect | parsel keşif işaretleri | meraklı | kâşif | 5 |
| `sketch` (Resim Tahtası bitirme) | paint | Resim Tahtası | yaratıcı | sanatçı | 6 |
| `create` (yaratım bitirme) | - | Atölye editörü | yaratıcı | inşaatçı | 8 |
| `idea_card` (İlham kartı tamamlama) | - | Atölye | yaratıcı | meraklı | 6 |
| `exercise` | exercise | Spor Sahası | sportif | - | 5 |
| `ball` (top oyunu) | play | Spor Sahası, Oyun Parkı | sportif | - | 5 |
| `swim` | swim | Plaj & Havuz (1.2) | sportif | kâşif | 5 |
| `play_music` | music | Müzik Stüdyosu, çalgı | müzikal | sanatçı | 6 |
| `rhythm` (mini oyun) | music | Müzik Stüdyosu | müzikal | - | 8 |
| `dance` | dance | Meydan, hoparlör | müzikal | sportif | 4 |
| `balloon` (Keşif Balonu gezisi) | - | Liman (1.1) | kâşif | meraklı | 8 |
| `stargaze` | observe | Gözlemevi | kâşif | bilimci | 6 |
| `discover` (gece/hava keşfi bulma) | - | ada geneli | kâşif | koleksiyoncu | 6 |
| `fish` (mini oyun) | fish | İskele | koleksiyoncu | gurme | 6 |
| `exhibit` (Müze'ye parça koyma) | use | Müze (1.1) | koleksiyoncu | meraklı | 5 |
| `page` (Defter sayfası tamamlama) | - | Ada Defteri | koleksiyoncu | - | 8 |
| `build` (bina kurma/yükseltme) | - | ada | inşaatçı | - | 6 |
| `craft` | craft | Atölye | inşaatçı | yaratıcı | 4 |
| `gather` (odun, taş, lif toplama) | gather | Koru & Taş Ocağı, Bahçe | inşaatçı | kâşif | 2 |
| `cook` | cook | Kafe, mutfak nesnesi | gurme | - | 5 |
| `eat` / `picnic` | eat | Kafe, piknik örtüsü | gurme | - | 4 |
| `garden` | garden | Bahçe, Sera | gurme | bilimci | 4 |
| `experiment` | experiment | Laboratuvar | bilimci | meraklı | 6 |
| `research` (araştırma tamamlama) | - | Kütüphane | bilimci | - | 0 (harcama anı) |
| `paint` | paint | Sanat Stüdyosu (1.1) | sanatçı | yaratıcı | 6 |
| `photo` (foto görevi/fotoğraf çekme) | - | foto modu | sanatçı | - | 4 |
| `tailor` (kıyafet zanaatı/renklendirme) | craft | Atölye (1.1: Terzi) | sanatçı | - | 4 |
| `sit` / `rest` | sit | bank, sandalye, şezlong | - | - | 2 |
| `sleep` | sleep | Ev | - | - | 3 |
| `pet_play` | pet | hayvan | - | - | 3 |

**XP:** ana Eğilim 10 XP, yan Eğilim 4 XP (tazelik çarpanından sonra aşağı yuvarlanır).

**Tazelik (zamanlayıcısız tempo):**

1. Her etkileşim noktasının `tazelik` değeri vardır: 0..3 yük. Yeni yerleştirilen nokta 3 yükle başlar.
2. Ödüllü etkinlik 1 yük harcar. Yük 0 iken etkinlik yine yapılabilir, animasyon oynar, ama İlham ve XP 0'dır. Oyuncu engellenmez.
3. **Eylem sayacı:** oyuncunun her ödüllü eylemi (ödüllü etkinlik, toplama, yerleştirme, zanaat, istek tamamlama) genel sayacı 1 artırır.
4. Bir nokta, son kullanıldığı andan beri sayaç her 4 arttığında 1 yük geri kazanır (kendi kullanımı sayılmaz; docs/06 §3.8 emek sayacıyla aynı değer). Saatle ilgisi yoktur; oyun kapalıyken hiçbir şey dolmaz.
5. Görsel: yüklü nokta üzerinde 1–3 küçük parıltı; yüksüz noktada parıltı yok. Sayı, çubuk, sayaç gösterilmez.
6. **İlk kez bonusu:** bir etkinlik türü ilk kez yapıldığında İlham x2 ve Ada Defteri keşif kaydı (tek seferlik).
7. **Çeşit bonusu:** art arda üç farklı etkinlik türü yapılırsa üçüncüsü +2 İlham verir; aynı türü tekrarlamak cezalandırılmaz, yalnız bonus almaz.
8. Noktasız etkinlikler (`create`, `build`, `page`, `balloon` ...) tazelik kullanmaz; kendi sistemlerinin doğal sınırıyla (malzeme, AS, bütçe) sınırlıdır. `create` için kopya koruması: aynı yaratımın (aynı `bakedHash`) yeniden bitirilmesi ödül vermez; 6 parçadan küçük yaratım ödül vermez.

**Ödül akışı:** etkinlik bitişi -> `activity.complete` komutu -> İlham ekle (tavana kadar) -> XP ekle -> eylem sayacı +1 -> olay yolu (`görev`, `koleksiyon`, `analitik`). Ödül, karakterin başından çıkan İlham damlasının HUD'daki kavanoza uçmasıyla gösterilir.

### 3.6 İlham

| Özellik | Kural |
|---|---|
| Kaynak | yalnız oyuncunun başlattığı ödüllü etkinlikler (§3.5) |
| Harcama | Kütüphane araştırması (ağaç `docs/65`), özel tarifler (docs/24) |
| Tavan | 100 (Kütüphane yok) -> 300 (Kütüphane L5); ara değerler §8 |
| Zamanla dolma | yok |
| Azalma | yok (yalnız harcama) |
| Satın alma | yok (İnci -> İlham dönüşümü yok) |
| Gösterim | HUD'da kavanoz; doluluk oranı görsel, rakam ikincil |

Tavan davranışı:

1. İlham tavandayken etkinlik XP vermeye devam eder; İlham artmaz.
2. Kavanoz dolu olduğunda kavanoz hafifçe taşar gibi parlar ve tek seferlik yönlendirme yapar: Kütüphane'ye dokun piktogramı (Kütüphane yoksa: Kütüphane silüeti + açan şart).
3. Taşan İlham kaybolur; ancak "kayıp" hiçbir yerde sayı olarak gösterilmez. Tavanın amacı stoklamayı değil harcamayı özendirmektir (plan §3.8 zamanlayıcısız tempo, madde 3 ile aynı mantık).
4. Simülatör alarmı: bir profil toplam oyun süresinin %10'undan fazlasını tavanda geçiriyorsa araştırma maliyetleri veya tavan yeniden ayarlanır.

### 3.7 Eğilimler (10)

**Kimlikler:** `affinity.curious` (meraklı), `affinity.creative` (yaratıcı), `affinity.sporty` (sportif), `affinity.musical` (müzikal), `affinity.explorer` (kâşif), `affinity.collector` (koleksiyoncu), `affinity.builder` (inşaatçı), `affinity.foodie` (gurme), `affinity.scientist` (bilimci), `affinity.artist` (sanatçı).

**Seviye eşikleri (toplam XP; her Eğilim için aynı).** Formül: `E(n) = 20 x (n - 1)^1,7`, 5'e yuvarlanır. Başlangıç seviye 1.

| Seviye | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Toplam XP | 0 | 20 | 65 | 130 | 210 | 310 | 420 | 545 | 685 | 840 |
| Yaklaşık ana etkinlik sayısı | 0 | 2 | 7 | 13 | 21 | 31 | 42 | 55 | 69 | 84 |

- Seviye 10'dan sonra XP birikmeye devam eder (kişilik hesabı için) ama yeni seviye yoktur.
- XP hiçbir zaman azalmaz.
- Simülatör hedefi: gündelik profil (2 x 10 dk) ilk Eğilimini 10. seviyeye yaklaşık 3–4 haftada, tüm Eğilimleri yaklaşık 12–18 ayda tamamlar. Eğilim eşikleri ömürlük AS eğrisine (AS 40 gündelikte 4–5 yıl, `docs/24` §3.4) **yayılmaz**: Eğilim ödülleri kişilik ve kozmetiktir, uzun vadeli saygınlık ekseni AS'dir; 10. seviyeden sonra XP yalnızca kişilik hesabına birikir.

**Seviye ödül kalıbı (her Eğilimde aynı tür, farklı içerik)**

| Seviye | Açılan şey | Tür |
|---|---|---|
| 1 | Eğilim Defter'de görünür (ilk etkinlikle) | bilgi |
| 2 | Boşta animasyonu varyantı | animasyon |
| 3 | Emote | animasyon |
| 4 | Mırıltı seti + sakinlerin bu Eğilime özel tepkisi | ses/diyalog |
| 5 | Kozmetik parça 1 + Eğilim görev zinciri 1 (3 adım) | kozmetik, görev |
| 6 | Etkinlik klibinin "usta" varyantı | animasyon |
| 7 | Foto pozu | poz |
| 8 | Kozmetik parça 2 + Eğilim görev zinciri 2 (3 adım) | kozmetik, görev |
| 9 | Yürüyüş stili varyantı | animasyon |
| 10 | Ustalık rozeti (kart çerçevesi) + özel kutlama + Defter sayfa süsü | rozet |

**Eğilim başına açılanlar**

| Eğilim | L2 boşta | L3 emote | L4 mırıltı/tepki | L5 kozmetik + görev | L6 usta klip | L7 poz | L8 kozmetik + görev | L9 yürüyüş | L10 |
|---|---|---|---|---|---|---|---|---|---|
| meraklı | etrafa bakınma, çene kaşıma | "buldum" parmak kaldırma | soru tınılı mırıltı; sakinler bir şey gösterir | büyüteç kolye; "üç gizli şeyi incele" | yürürken kitap okuma | büyüteçle bakış | yuvarlak okuma gözlüğü; "her binanın içine bak" | başı sağa sola çevirerek yürüme | Merak Ustası |
| yaratıcı | havada şekil çizme | "fikir" sıçraması | hızlı neşeli mırıltı; sakinler yaratımını alkışlar | boya lekeli önlük; "üç renkli bir eser yap" | çizerken dilini çıkarma | çerçeve tutan eller | kulak arkası kalem; "bir modülü iki eserde kullan" | sekerek yürüme | Hayal Ustası |
| sportif | esneme | kas gösterme | enerjik mırıltı; sakinler tezahürat yapar | ter bandı; "üç farklı spor yap" | topla numara | start pozu | spor ayakkabı; "adayı koşarak dolaş" | hafif koşu adımı | Hareket Ustası |
| müzikal | ayakla ritim tutma | hayali çalgı çalma | ezgili mırıltı; sakinler ritme katılır | kulaklık; "üç çalgı dene" | çalarken sallanma | mikrofon pozu | ritim desenli ceket; "dört katmanlı ada müziği kur" | ritimli adım | Ezgi Ustası |
| kâşif | ufka bakma (el siper) | ileriyi gösterme | cesur mırıltı; sakinler harita gösterir | kâşif şapkası; "üç keşif işaretini aç" | dürbünle bakma | bayrak dikme pozu | sırt çantası; "gece ve yağmur keşfi bul" | uzun adım | Yol Ustası |
| koleksiyoncu | cebinden bir şey çıkarıp bakma | "bak ne buldum" gösterme | memnun mırıltı; sakinler hediye parça gösterir | rozetli çapraz çanta; "bir Defter sayfası bitir" | bulduğunu parlatma | hazine gösterme pozu | monokl; "Müze'de beş parça sergile" | yere bakarak yürüme | Derleme Ustası |
| inşaatçı | yapıya bakıp ölçme (başparmak) | çekiç vurma | kararlı mırıltı; sakinler alet uzatır | baret; "üç bina yükselt" | hızlı çift çekiç | kollar kavuşuk gurur pozu | alet kemeri; "bir kilometre taşı projesi bitir" | sağlam adım | Yapı Ustası |
| gurme | koklama | "mmm" karın ovma | tatlı mırıltı; sakinler ikram sunar | aşçı şapkası; "üç tarif pişir" | tavada havaya atma | tabak sunma pozu | aşçı önlüğü; "piknik kur ve sakin ağırla" | kokuya doğru süzülme | Lezzet Ustası |
| bilimci | not alma | "evreka" | düşünceli mırıltı; sakinler deney gösterir | laboratuvar gözlüğü; "üç deney yap" | tüp karıştırma gösterisi | tüp kaldırma pozu | laboratuvar önlüğü; "bir araştırma dalını bitir" | elleri arkada yürüme | Bilgi Ustası |
| sanatçı | parmaklarla çerçeveleme | reverans | yumuşak mırıltı; sakinler poz verir | bere; "üç fotoğraf çek" | fırçayı döndürme | ressam pozu (palet) | fular; "üç desenli kıyafet tasarla" | zarif adım | Renk Ustası |

Notlar:

- Kozmetik parçalar docs/13 §3.14'teki 120 parçanın "Eğilim ödülleri" kalemidir (10 x 2 = 20).
- Eğilim görev zincirleri isteğe bağlıdır, süresizdir; ödülleri Sikke + CP (docs/27).
- Açılan animasyon varyantları kullanılmak zorunda değildir: "Ben" sekmesinde boşta/yürüyüş/emote seçimi yapılır; "kişiliğe bırak" varsayılandır.
- Seviye atlama anı: karakter `Celebrate`, Eğilim rozeti büyür, açılan şeyin resmi gösterilir. Yazı yok.

### 3.8 Kişilik

Kişilik, Eğilimlerden türetilen ve zamanla kayan bir ağırlık vektörüdür; oyuncu seçmez, oynayışı belirler.

**Hesap**

```
xpPay(e)    = xp(e) / toplam xp                      (toplam 0 ise 0,1 eşit)
yakınPay(e) = son 50 ödüllü etkinlik içinde e'nin ana Eğilim olduğu etkinlik oranı
kişilik(e)  = 0,5 x xpPay(e) + 0,5 x yakınPay(e)
```

- **Baskın üçlü:** `kişilik` değeri en yüksek 3 Eğilim. Sıra değişimi için histerezis: yeni aday, yerini alacağı Eğilimi en az 0,03 geçmelidir (titreme önlenir).
- **Kart rozetleri** (plan §3.2 "en yüksek 3"): toplam XP'ye göre en yüksek 3 Eğilim; eşitlikte en son XP kazanan öndedir. Rozet kalıcı birikimi, kişilik güncel eğilimi gösterir; ikisi farklı olabilir.
- Oyuncu uzun süre başka tür etkinlik yaparsa `yakınPay` kayar -> boşta davranış değişir ("zamanla kayar").

**Kişiliğin etkilediği şeyler**

| Alan | Etki |
|---|---|
| Boşta animasyonu | Açılmış boşta varyantları arasından `kişilik` ağırlığıyla seçilir (temel boşta her zaman %40 ağırlık alır) |
| Otonom etkinlik seçimi | §3.4 kural 3 ağırlığı |
| Mırıltı tonu | Baskın Eğilimin mırıltı seti (perde, tempo, tını); docs/34 |
| Konuşma balonu piktogramları | Sakinlerle karşılaşmada baskın Eğilime uygun piktogram seti (docs/20) |
| Sakin tepkileri | Sakin, karakterin baskın Eğilimine uygun selam/tepki klibi oynar |
| Foto modu varsayılan pozu | Baskın Eğilimin pozu (açılmışsa) |
| Yürüyüş stili | Açılmışsa ve "kişiliğe bırak" seçiliyse baskın Eğilimin stili |

Kişilik hiçbir ödülü, maliyeti veya açılımı etkilemez.

### 3.9 Karakter kartı

"Ben" sekmesinin başı ve paylaşım kartı şablonu (docs/30):

- Karakterin render'ı (seçili poz), amblem ve isteğe bağlı ad.
- En yüksek 3 Eğilim rozeti (seviye noktalarıyla; 10. seviyede ustalık çerçevesi).
- On Eğilimin halka göstergesi (dokununca o Eğilimin seviye yolu ve açılanların resimleri).
- AS ve ada amblemi.

### 3.10 İlk kurulum akışı (0–5. dakika; plan §3.16)

1. Şişeden çıkan karakter varsayılan görünümdedir (nötr ten, kısa saç, düz tişört + şort).
2. Karaya yürüyünce ayna belirir: üç adımlı seçim, her adımda 6 resimli seçenek: saç + saç rengi -> ten tonu -> üst + renk.
3. Her adım atlanabilir; "rastgele" zarı yerine üç hazır görünüm kartı sunulur (rastgele sonuç çocuğu şaşırtmasın).
4. Seçim sonunda karakter aynaya bakar (Vay anı 2) ve başlangıç gardırobundaki 24 parça sahip olunan olarak eklenir (docs/13 §3.14).
5. Tam gardırop Ev kurulduktan sonra "Ben" sekmesinde açılır.

## 4. Veri

Şemalar docs/47. Bu dokümanın sahip olduğu alanlar:

**Oyuncu durumu**

```json
{
  "character": {
    "rigVersion": 1,
    "name": null,
    "emblem": [4, 22, 31],
    "appearance": { "parts": {}, "colors": {} },
    "outfits": [],
    "animPrefs": { "idle": "auto", "walk": "auto", "photoPose": "auto" },
    "pos": [212, 0, 140],
    "yaw": 90,
    "state": { "type": "Idle" },
    "affinities": {
      "affinity.curious":   { "xp": 130, "lastGainSeq": 412 },
      "affinity.creative":  { "xp": 310, "lastGainSeq": 431 },
      "affinity.builder":   { "xp": 210, "lastGainSeq": 428 }
    },
    "recentActivities": ["affinity.creative", "affinity.builder", "affinity.creative"],
    "dominant": ["affinity.creative", "affinity.builder", "affinity.curious"],
    "firstTimeDone": ["activity.read", "activity.craft"],
    "claimedAffinityRewards": { "affinity.creative": 6 }
  },
  "actionCounter": 433,
  "freshness": { "obj_0193#0": { "charges": 1, "lastUseCounter": 430 } }
}
```

- `pos` birim cinsindendir (K8); `yaw` derece.
- `recentActivities` en çok 50 öğelik halka tampon.
- `dominant` türetilmiştir; histerezis için saklanır.
- `freshness` yalnız 3 yükten az olan noktaları tutar (seyrek).
- İlham `wallet.currencies` içindedir (docs/47 §4.2.5).

**İçerik: etkinlik tanımı**

```json
{
  "id": "activity.read",
  "pointType": "read",
  "affinity": { "main": "affinity.curious", "side": "affinity.scientist" },
  "reward": { "inspiration": 6, "xpMain": 10, "xpSide": 4 },
  "usesFreshness": true,
  "animSet": "anim.activity.read",
  "prop": { "frame": "el_S", "item": "prop.char.book_01" },
  "durationMs": [2400, 4800],
  "skippable": true,
  "nameKey": "activity.read.name"
}
```

**İçerik: Eğilim tanımı**

```json
{
  "id": "affinity.curious",
  "iconId": "icon.affinity.curious",
  "thresholds": [0, 20, 65, 130, 210, 310, 420, 545, 685, 840],
  "rewards": [
    { "level": 2, "type": "anim", "id": "anim.idle.curious_01" },
    { "level": 3, "type": "emote", "id": "anim.emote.found_it_01" },
    { "level": 4, "type": "voice", "id": "voice.murmur.curious_01" },
    { "level": 5, "type": "part", "id": "char.necklace.magnifier_01" },
    { "level": 5, "type": "quest", "id": "quest.affinity.curious_01" },
    { "level": 6, "type": "anim", "id": "anim.activity.read_master_01" },
    { "level": 7, "type": "pose", "id": "anim.pose.magnifier_01" },
    { "level": 8, "type": "part", "id": "char.glasses.reading_01" },
    { "level": 8, "type": "quest", "id": "quest.affinity.curious_02" },
    { "level": 9, "type": "anim", "id": "anim.walk.curious_01" },
    { "level": 10, "type": "badge", "id": "badge.affinity.curious_master" }
  ],
  "nameKey": "affinity.curious.name"
}
```

İçerik doğrulayıcı kuralları: her Eğilimde 2–10 arası her seviyenin en az bir ödülü olmalı; ödül türü §3.7 kalıbına uymalı; `part` ödülleri docs/13 kataloğunda bulunmalı; hiçbir ödül araç, parça ailesi, malzeme veya para birimi olamaz.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Karakter geçersiz hücrede (dolu, su, ada dışı) | yükleme sonrası yerleşim değişmiş, bozuk kayıt | kayıtta konum doğrulaması | yükleme ve her yerleşim komutu sonrası denetim | en yakın erişilebilir hücreye taşı; hiçbiri yoksa Ev kapısı; o da yoksa başlangıç parseli merkezi |
| Etkinlik ortasında uygulama kapandı | yaşam döngüsü | ödül yalnız `activity.complete` komutunda yazılır | açılışta `state.type == Activity` | durum `Idle`'a alınır; ödül verilmemiştir, yük harcanmamıştır |
| Etkinlik ortasında nesne kaldırıldı | oyuncu Kur modunda nesneyi sakladı | - | nesne olayına abone | klip kesilir, `Idle`; ödül yok, ceza yok |
| Etkileşim noktası çift rezervasyon | yarış durumu (NPC + oyuncu) | rezervasyon tek yazma yolu (komut) | değişmez denetimi | oyuncu öncelikli; NPC yeniden hedef seçer |
| İlham tavanı aşıldı | içerik hatası, eski kayıt | ekleme fonksiyonu kırpar | yükleme makullük denetimi | tavana kırp |
| XP negatif / aralık dışı | bozuk kayıt | şema | yükleme | 0..99.999 aralığına kırp; seviye yeniden hesaplanır |
| Eğilim ödülü içerikte yok | içerik geri alma | kimlikler silinmez | referans denetimi | ödül atlanır, diğerleri verilir; Defter'de yer tutucu |
| Alınmış ödül yeniden verilmesi | geçiş hatası | `claimedAffinityRewards` seviye sayacı | birim testi | sahiplik ikilidir; çift verme etkisizdir |
| Animasyon klibi eksik | içerik hatası | içerik doğrulayıcı | yükleme | ilgili temel klibe düş (`idle_base`, `walk_base`, `activity_generic`) |
| Yol bulunamadı | hedef kapalı alan | BLOCKED doğrulaması (plan §4.3) | A* sonucu boş | §3.4 kural 7 |
| Kişilik vektörü NaN | toplam 0'a bölme | toplam 0 özel durumu | birim testi | eşit dağılım |
| `actionCounter` taşması | çok uzun oynanış | 32 bit; tazelik farkla hesaplanır | - | sarma güvenli fark aritmetiği |
| Kıyafet yuvasında sahip olunmayan parça | iade, içe aktarma | - | yükleme | §3.3 kuralı |
| Otonom davranış oyuncuyu rahatsız ediyor | karakter sürekli uzaklaşıyor | 12 hücre yarıçap sınırı; kamera karakteri zorla takip etmez | oynatma testi | Ayarlar: "karakter kendi başına dolaşsın" aç/kapa |

## 6. Test ve kabul ölçütleri

**Birim**

- Eşik tablosu formülle tutarlı; `levelOf(xp)` her sınır değerinde doğru.
- Tazelik: yük harcama, sayaçla geri kazanım, 0 yükte ödül 0, kendi kullanımının sayılmaması.
- İlham ekleme tavanda kırpılıyor; tavan Kütüphane seviyesiyle değişince mevcut değer korunuyor.
- Kişilik hesabı: boş geçmiş, tek Eğilim, eşitlik, histerezis.
- Ödül dağıtımı: seviye 1 -> 10 tek seferde atlanırsa tüm ara ödüller verilir.

**Özellik tabanlı**

- Rastgele etkinlik dizileri: XP monoton artar; İlham 0..tavan aralığında; `claimedAffinityRewards` seviyeyi geçmez; otonom etkinlik hiçbir sayacı değiştirmez.
- Rastgele yerleşim + karakter komutları: karakter hiçbir zaman dolu hücrede, su içinde veya ada dışında kalmaz.

**Bütünleşik (başsız)**

- İlk 60 dakika botu: 10. dakikada en az 3 farklı etkinlik yapılmış, 60. dakikada en az 3 Eğilim seviye 3+.
- Uygulama öldürme: `Activity` durumunda kapanış -> açılışta tutarlı durum, çift ödül yok.
- Oyun 30 dakika boşta bırakılır: İlham, XP, malzeme değişmez (0 zamanla kazanç).

**Simülatör (tools/econ-sim)**

- Beş profilde Eğilim ve İlham eğrileri; alarm: tavanda geçen süre > %10; alarm: herhangi bir Eğilim 90 günde seviye 5'e ulaşmıyor (gündelik profil).

**Oynatma**

- 4–6 yaş: çocuk yardımsız bir nesneye dokunup etkinlik yaptırıyor ve İlham damlasının kavanoza gittiğini fark ediyor (5 çocuktan 4'ü).
- Metinsiz derlemede Eğilim seviye atlama ekranı anlaşılıyor (açılan şeyin resmi).

**Kabul ölçütleri**

1. 24 kemikli tek iskelet oyuncu + NPC'lerde ortak; tüm klipler tüm kıyafetlerle oturma testinden geçiyor (docs/13 §6).
2. Oyunda azalan hiçbir karakter göstergesi yok; saatle dolan hiçbir değer yok.
3. 10 Eğilimin 9'ar seviye ödülü içerikte tanımlı ve doğrulayıcıdan geçiyor.
4. Otonom davranış tek dokunuşla kesiliyor; kesme gecikmesi <= 100 ms.
5. Karakter hiçbir yerleşim dizisinde sıkışmıyor (bot testi 10.000 rastgele yerleşim).

## 7. Bağımlılıklar

| Doküman / sistem | İlişki |
|---|---|
| docs/13 | beden ölçü tablosu, slotlar, bağlantı çerçeveleri, kozmetik katalog |
| docs/36 | klipler, karışım, ikincil hareket, yüz ifadeleri, iskeletli karakter bütçesi |
| docs/20 | ortak yol bulucu, rezervasyon tablosu, sakin tepkileri |
| docs/21 | `pet_play` etkinliği |
| docs/08, docs/10–11 | etkileşim noktası barındıran binalar, Ev seviyesi -> kıyafet yuvası, Kütüphane seviyesi -> İlham tavanı, zaman sistemi |
| docs/14 | yaratımlara atanan etkileşim noktaları, `create` ödül koşulu |
| docs/24 | İlham harcamaları, simülatör |
| docs/26, docs/27 | Defter kayıtları, Eğilim görev zincirleri |
| docs/31, docs/30 | foto pozları, karakter kartı |
| docs/34 | mırıltı setleri |
| docs/47 | `Character`, `Activity`, `Affinity` şemaları |

## 8. Yeni sabitler (öneri)

Ödül ve eşik sayıları ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| Kemik sayısı | 24 (20 anahtarlanan + 4 ikincil) | `rigVersion` 1 |
| Köşe başına kemik etkisi | 2 | |
| Otonom bekleme | 6 sn | yalnız animasyon akışı |
| Otonom arama yarıçapı | 12 hücre | |
| Gezinme yarıçapı | 4–10 hücre | |
| Yürüyüş / koşu hızı | 24 / 48 birim/sn | koşu eşiği 8 hücre |
| Etkinlik klip süresi | 2–6 sn, atlanabilir | |
| Tazelik yükü | 3 | nokta başına |
| Tazelik geri kazanımı | 4 eylemde 1 yük | eylem sayacı; docs/06 §3.8 ile aynı |
| İlk kez bonusu | İlham x2 | tür başına tek sefer |
| Çeşit bonusu | +2 İlham | üç farklı tür art arda |
| Etkinlik İlham değerleri | 2–8 (§3.5 tablosu) | |
| XP ana / yan | 10 / 4 | |
| Eğilim eşik formülü | `20 x (n-1)^1,7`, 5'e yuvarlı | L10 = 840 XP |
| İlham tavanı basamakları | Kütüphane yok 100 · L1 120 · L2 160 · L3 200 · L4 250 · L5 300 | G0: docs/24 §3.6 ile aynı |
| `create` ödülü alt sınırı | 6 parça, benzersiz `bakedHash` | |
| Kişilik karışımı | 0,5 kalıcı + 0,5 son 50 etkinlik | |
| Kişilik histerezisi | 0,03 | |
| Temel boşta ağırlığı | %40 | |
| Kıyafet yuvası (Ev L1–L5) | 2 / 4 / 6 / 8 / 10 | kesin tablo docs/11 |
| İlk kurulum seçenek sayısı | adım başına 6; 3 hazır görünüm | |
| Tavanda geçen süre alarmı | > %10 | simülatör |
