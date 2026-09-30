# 13 — Özelleştirme ("Tam oturma" prosedürel giydirme sistemi)

> Kapsam: 1.0 = 19 slot, 120 parça, tek beden, tam oturma sistemi ve CI oturma kapısı | 1.1–1.2 = yeni parça aileleri, 3 beden ön ayarı, ek kıyafet yuvaları | çevrim içi (1.5+) = ziyaret edilen adada başkasının karakterinin aynı derleyiciyle üretilmesi (yalnızca parça kimlikleri taşınır) | 2.0 = fantastik beden ekleri (kuyruk, kanat kemikleri; `rigVersion` 2)

## 1. Amaç ve ilkeler

Hedef (plan §3.5.1): hangi saç + şapka + gözlük + ceket + çanta kombinasyonu seçilirse seçilsin hiçbir şey içinden geçmez, havada durmaz, kaymaz.

İlkeler:

1. **Parça model değil reçetedir.** Hiçbir kıyafet veya aksesuar elle modellenmez. Her parça, beden ölçü tablosunu girdi alan bir `packages/geo` reçetesidir (`*.geo.ts`) ve parametre dosyasıdır (`*.json`). Beden ölçüsü değişirse tüm parçalar yeniden üretilir ve yine oturur.
2. **Doğruluk yapıdan gelir, sonradan düzeltmeden değil.** Katmanlar yığılarak üretilir; üst katman alttakinin dış yüzeyinden başlar. İç içe geçme kural ihlali değil, üretilemeyen bir durumdur.
3. **Çakışma yasaklanmaz, çözülür.** Oyuncu hiçbir kombinasyonda "bu ikisi birlikte olmaz" mesajı görmez. Çözüm eylemleri: kırp, it, gizle, yığ, varyant, geri çek (§3.6).
4. **Deterministik.** Aynı girdi (parça kimlikleri + parametreler + renkler + `rigVersion` + `bodyTableVer`) bayt düzeyinde aynı mesh'i üretir. Önbellek ve CI bu özelliğe dayanır.
5. **Tek mesh, tek materyal.** Çalışma zamanında seçim tek skinned mesh + tek materyale birleştirilir (çizim çağrısı 1; efekt parçacığı varsa 2).
6. **K20 geçerlidir.** Renk paleti ilk günden tam açıktır; her parçada serbest renk; ilerleme yalnızca parça çeşidi ekler.
7. **Ölçülmeden kabul edilmez.** Her parça CI'da oturma testinden (§6) ve temas sayfası onayından geçmeden içeriğe girmez.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K13 (tamamen prosedürel geometri) | Beden, giysi, saç, aksesuar, LOD ve ikon koddan üretilir. Dış araçtan mesh içe aktarma yolu yoktur. |
| K8 (tamsayı sabit nokta) | Tüm beden ölçüleri, ofsetler, kesim parametreleri tamsayı alt-birimdir (§3.1). Üretilen köşe konumları kayan noktalıdır ama girdilerin tamamı tamsayıdır. |
| K19 (ikon kuralı) | Parça ikonu, parçanın nötr mankene giydirilmiş gerçek render'ıdır (`tools/thumb-baker`). |
| K20 (yaratıcılık önce) | Renk kanalları ve desenler bedelsiz; Resim Tahtası baskısı üst giysiye uygulanır. |
| K6/K9 | Kıyafet değişimi bir `Command`'dır (`character.equip`, `character.setColor`, `character.saveOutfit`); geri alınabilir. |
| K14/K18 | Karakter hiçbir kombinasyonda çıplak görünmez (sabit temel iç giysi, §3.3). Gardırop tamamen resimlidir. |
| Plan §3.5.1 | Bu doküman o bölümün tam teknik açılımıdır. Plandaki sabit ofsetlerin (0/+1/+2/+4/+6) yorumu §3.3'te kesinleştirilmiştir. |
| Plan §7.6 | Karakter mesh bütçesi min cihazda 6 iskeletli karakteri taşıyacak biçimde belirlenmiştir (§3.12). |

## 3. Kurallar ve akışlar

### 3.1 Ölçü birimi ve karakter uzayı

- **Alt-birim (ab):** 1 ab = 1/16 birim = 1/256 hücre (yaklaşık 3,9 mm). K8'deki 16 birimlik hücre ızgarasının 16'ya bölünmüş halidir; karakter, hayvan ve aksesuar ölçülerinin tamamı bu birimdedir. Plandaki "+1/+2/+4/+6 alt-birim" ve "2 alt-birim boşluk" değerleri bu birimle okunur (ceket dış yüzeyi tenden yaklaşık 16 mm dışarıda).
- **Eksenler:** +y yukarı, +z karakterin baktığı yön, +x karakterin solu (S), -x sağı (D). Köken: iki ayağın ortası, zemin düzlemi.
- **Dinlenme pozu:** A-poz; kollar yataydan 45 derece aşağı, bacaklar dik, ayaklar paralel.
- Açılar 1 derecelik tamsayıdır.

### 3.2 Beden vekili ölçü tablosu (`bodyTableVer: 1`)

Tek doğruluk kaynağı: `content/character/body_table_01.json`. Aşağıdaki her sayı bu dosyadadır; hiçbir reçete sabit sayı içeremez, yalnızca tablo anahtarına başvurur (lint kuralı).

**Dikey hatlar (y, ab)**

| Anahtar | Değer | Açıklama |
|---|---|---|
| `y.ground` | 0 | taban |
| `y.ankle` | 12 | ayak bileği eklemi |
| `y.knee` | 44 | diz eklemi |
| `y.hip` | 80 | kalça eklemi |
| `y.waist` | 108 | bel hattı |
| `y.chest` | 140 | göğüs hattı |
| `y.shoulder` | 168 | omuz eklemi |
| `y.neckBase` | 176 | boyun tabanı |
| `y.headBase` | 184 | kafa alt ucu |
| `y.headCenter` | 246 | kafa merkezi |
| `y.top` | 308 | kafa tepesi (toplam boy; yaklaşık 1,20 m) |

Oran denetimi: kafa yüksekliği 124, toplam boy 308 -> 2,48 kafa (plan: 2,5 kafa; tolerans +/-0,05).

**Kafa (süperelipsoid)**

| Anahtar | Değer | Açıklama |
|---|---|---|
| `head.ax` | 60 | yarı genişlik |
| `head.ay` | 62 | yarı yükseklik |
| `head.az` | 56 | yarı derinlik |
| `head.exp` | 2,4 (sabit nokta: 24/10) | süperelipsoid üssü (2 = elipsoid; büyüdükçe kutumsu) |
| `head.eyeY` | 240 | göz merkezi yüksekliği |
| `head.eyeX` | 22 | göz merkezinin orta hatta uzaklığı |
| `head.noseBump` | 3 | burun tümseği yüksekliği (gözlük köprüsü oturma yeri) |
| `head.earY` | 238 | kulak merkezi |
| `head.earZ` | -4 | kulak merkezinin derinliği |
| `head.earR` | 10 | kulak yarıçapı (yarım disk) |
| `head.earT` | 5 | kulak kalınlığı (dışa çıkıntı) |
| `head.hairlineY` | 276 | ön saç çizgisi |
| `head.napeY` | 200 | ense saç çizgisi |
| `head.chinY` | 196 | çene noktası |
| `head.browY` | 252 | kaş hattı |

**Boyun ve gövde (eliptik kesitli profil; yarı genişlik x / yarı derinlik z)**

| Anahtar | Değer | Açıklama |
|---|---|---|
| `neck.r` | 14 | boyun yarıçapı (çevre yaklaşık 88) |
| `torso.hip` | 36 / 28 | `y.hip` kesiti |
| `torso.waist` | 32 / 26 | `y.waist` kesiti |
| `torso.chest` | 36 / 28 | `y.chest` kesiti |
| `torso.shoulder` | 34 / 24 | `y.shoulder` kesiti |
| `torso.profileEase` | Catmull-Rom | kesitler arası profil eğrisi |
| `shoulder.jointX` | 38 | omuz ekleminin orta hatta uzaklığı |
| `shoulder.width` | 98 | dış omuz genişliği = 2 x (38 + 11) |

**Kol (her iki yan simetrik)**

| Anahtar | Değer | Açıklama |
|---|---|---|
| `arm.upperLen` | 34 | omuz -> dirsek |
| `arm.upperR` | 11 -> 11 | üst kol yarıçapı (baş -> uç) |
| `arm.foreLen` | 30 | dirsek -> bilek |
| `arm.foreR` | 11 -> 9 | ön kol yarıçapı |
| `wrist.r` | 9 | bilek yarıçapı (çap 18, çevre yaklaşık 57) |
| `hand.len` | 22 | el uzunluğu (parmaksız "eldiven el", başparmak çıkıntılı) |
| `hand.r` | 12 | el yarı genişliği |
| `hand.t` | 9 | el yarı kalınlığı |

**Bacak ve ayak**

| Anahtar | Değer | Açıklama |
|---|---|---|
| `hip.jointX` | 20 | kalça ekleminin orta hatta uzaklığı |
| `leg.thighLen` | 36 | kalça -> diz |
| `leg.thighR` | 15 -> 14 | uyluk yarıçapı |
| `leg.shinLen` | 32 | diz -> bilek |
| `leg.shinR` | 14 -> 12 | baldır yarıçapı |
| `ankle.r` | 12 | ayak bileği yarıçapı |
| `foot.len` | 40 | ayak uzunluğu (topuk -12, burun +28) |
| `foot.w` | 26 | ayak genişliği |
| `foot.h` | 12 | ayak yüksekliği |
| `leg.innerGap` | 10 | iki uyluk iç yüzeyi arası boşluk = 2 x (20 - 15) |

**Eklem sınırları (poz doğrulayıcı ve ağırlık aktarımı bu sınırları varsayar; docs/36)**

| Eklem | Sınır (derece) |
|---|---|
| dirsek bükülme | 0..130 |
| diz bükülme | 0..125 |
| omuz kaldırma | -30..170 |
| kalça öne/arkaya | -40..110 |
| bel öne/arkaya | -20..70 |
| bel burkulma | -45..45 |
| boyun + baş toplam eğim | -40..45 |
| baş dönme | -75..75 |

**Bölütler (segment).** Beden 15 bölütten oluşur: `head, neck, torso, upperArm_S/D, foreArm_S/D, hand_S/D, thigh_S/D, shin_S/D, foot_S/D`. Her bölütün yüzeyi iki parametreyle adreslenir: `u` (eksen boyunca 0..1) ve `v` (çevre boyunca 0..1; v=0 arka orta hat, v=0,5 ön orta hat). Kafa için `u` = kutup açısı (0 tepe, 1 taban), `v` = boylam.

**Vekil mesh çözünürlüğü (LOD0 / LOD1)**

| Bölüt | Çevre x halka (LOD0) | LOD1 |
|---|---|---|
| head | 24 x 16 | 12 x 8 |
| neck | 12 x 2 | 8 x 1 |
| torso | 16 x 10 | 10 x 5 |
| upperArm, foreArm | 10 x 4 | 6 x 2 |
| hand | 8 x 4 | 6 x 2 |
| thigh, shin | 10 x 4 | 6 x 2 |
| foot | 10 x 4 | 6 x 2 |

Bölütler eklemlerde yarıçapı 6 ab olan yumuşak geçiş bandıyla birleştirilir (kompozisyon + kırpma; boolean yok).

### 3.3 Katman kabukları ve kalınlıkları

Her bölütün üzerinde bir **ofset alanı** tutulur: `D_k(bölüt, u, v)` = k. katmanın dış yüzeyinin ten yüzeyinden normal yönündeki uzaklığı (ab, tamsayı, 0..63). Ofset alanı ızgarası: kafa 32 x 24, gövde 24 x 16, uzuvlar 12 x 8 örnek; örnekler arası çift doğrusal ara değer.

**Yığma kuralı:** `D_k(p) = D_(k-1)(p) + t_k(p)`. `t_k(p)`, k. katmandaki parça o noktayı kaplıyorsa `kalınlık + bolluk(p)`, kaplamıyorsa 0'dır. Bir katmanda parça yoksa alan değişmeden üst katmana geçer.

| Katman | Ad | Hangi slotlar | Kalınlık | Bolluk aralığı | Tam yığında nominal dış ofset |
|---|---|---|---|---|---|
| L0 | ten | ten | 0 | 0 | 0 |
| L1 | iç giysi | sabit temel iç giysi, çorap, tayt, gömlek astarı, sakal | 1 | 0 | +1 |
| L2 | giysi | üst, alt, ayakkabı | 1 | üst 0..6, alt 0..24, ayakkabı 0..4 | +2 |
| L3 | dış giysi | ceket | 2 | 0..8 | +4 |
| L4 | aksesuar | kolye, bilezik/saat, çanta askısı, sırt askısı, maske | 2 | 0 | +6 |
| LH | saç hacmi | saç | 3..28 (kalınlık alanı) | - | kafa üzerinde ayrı yığın |
| LS | şapka | şapka | 2 | - | saç sıkıştırılmış yüzeyi + 2 |

Yorum kararı: plandaki 0/+1/+2/+4/+6 değerleri, bolluk 0 ve tüm katmanlar doluyken oluşan **nominal** dış ofsetlerdir. Gerçek ofset yığma kuralından çıkar. Örnek: ceketsiz karakterde kolye +2'nin üzerine oturur ve dış yüzeyi +4 olur; havada kalmaz. Örnek: bolluğu 4 olan kazağın üzerindeki ceketin dış yüzeyi +8 olur; içine girmez.

Ek kurallar:

1. **Sabit temel iç giysi:** L1'de her zaman üretilen, slotsuz, nötr renkli şort + atlet. Üst/alt parçaları onu tamamen kaplar; yalnızca beklenmeyen bir boşlukta görünür. Karakterin çıplak görünmesi yapı gereği imkânsızdır.
2. **Bolluk sıkıştırma:** Bir L2 parçasının bolluğu, üzerini L3 parçası kaplıyorsa o bölgede `min(bolluk, 2)` ile sınırlanır (kazak ceketin altında incelir). Sınırlama ofset alanında yapılır; parça yeniden üretilir.
3. **İç bacak sınırı:** Uyluk iç yüzünde (v 0,20..0,30 ve 0,70..0,80) toplam ofset 4 ab'yi geçemez (`leg.innerGap` 10 -> iki bacak arasında en az 2 ab boşluk). Etek ve elbise iki bacağı tek kabuk olarak sarar; bu kural onlara uygulanmaz (§3.4 "birleşik kabuk").
4. **Büküm inceltmesi:** Dirsek ve diz iç büküm bandında (eklemin +/-8 ab çevresi, iç yüz) L2 ve L3 kalınlığı 1'e iner; doğrusal karışımlı deride katmanların ters dönmesini önler.
5. **Ten maskeleme:** `D_1` ve üstü > 0 olan ve parça tarafından "kapalı" bildirilen her ten örneği mesh'ten çıkarılır (üçgen silinir, kenar örtüşmesi 2 ab). Ten üçgeni yoksa içinden geçemez.
6. **Kapalı bölge sürekliliği:** Bir parçanın açık kenarı (yaka, kol ağzı, etek ucu) alt katmana 1 ab içe kıvrılan dudak (`lip`) ile biter; yandan bakışta boşluk görünmez.

### 3.4 Kesim = profil eğrisi

Giysi, beden kabuğu üzerinde `(u, v)` uzayında tanımlı eğrilerle sınırlanan bir bölgedir. Yeni kıyafet = yeni parametre seti.

| Parametre | Tip | Aralık | Geçerli slot |
|---|---|---|---|
| `neckline.shape` | enum | `crew, v, boat, turtle, collar, hood` | üst, ceket |
| `neckline.depth` | ab | 0..30 | üst, ceket |
| `sleeve.len` | enum + ab | `none, cap(8), short(20), elbow(34), long(64)` | üst, ceket |
| `sleeve.ease` | ab | 0..6 | üst, ceket |
| `hem.y` | ab (y hattı) | 60..120 (üst), 20..112 (elbise) | üst, ceket |
| `hem.ease` | ab | 0..24 | üst, alt |
| `hem.shape` | enum | `straight, curved, split, flare` | üst, alt, ceket |
| `front.opening` | enum | `none, zip, button, open` | ceket |
| `waist.y` | ab | 100..116 | alt |
| `leg.len` | enum + ab | `short(24), knee(38), crop(56), full(68)` | alt |
| `leg.ease` | ab | 0..6 (iç bacak 0..2) | alt |
| `skirt` | bool | birleşik kabuk: iki uyluğu tek elips olarak sarar | alt, üst (elbise) |
| `shaft.y` | ab | 8..44 | ayakkabı |
| `sole.t` | ab | 1..4 | ayakkabı |
| `details[]` | liste | cep, düğme sırası, fermuar, kemer, fırfır (kabuğa +1 ab kabartma) | hepsi |

- Eğriler `(u, v)` uzayında kontrol noktalı kapalı/açık çoklu çizgilerdir; köşeler 4 ab yarıçapla yuvarlatılır.
- **Birleşik kabuk (etek/elbise):** `y.hip` altından itibaren iki uyluk yerine tek eliptik kesit (yarı eksenler: 36 + bolluk / 28 + bolluk) üretilir; etek ucu `hem` kemiğine ağırlıklanır (§3.8).
- Ayakkabı tabanı karakteri yükseltir: kök `y` kaydırması = `sole.t`; tüm çerçeveler birlikte yükselir, tabanın alt yüzü her zaman y = 0'dadır.

### 3.5 Bağlantı çerçeveleri ve temas eğrileri

Çerçeve = bir kemiğe bağlı, ölçü tablosundan hesaplanan köken + eksen takımı. Koordinatlar kemik yerel uzayında saklanır; aşağıdaki değerler dinlenme pozunda karakter uzayındaki karşılıklarıdır.

| Çerçeve | Kemik | Köken (x, y, z) | Türetme |
|---|---|---|---|
| `basUstu` | head | (0, 308, 0) | `y.top` |
| `alin` | head | (0, 270, 54) | kafa yüzeyi, y = 270 |
| `burunKoprusu` | head | (0, 240, 59) | kafa yüzeyi, `head.eyeY` + `head.noseBump` |
| `kulak_S/D` | head | (+/-60, 238, -4) | `head.earY`, `head.earZ`, yüzey |
| `cene` | head | (0, 196, 38) | kafa yüzeyi, `head.chinY` |
| `boyun` | neck | (0, 176, 0) | halka, yarıçap `neck.r` |
| `omuz_S/D` | clav_S/D | (+/-38, 179, 0) | omuz eklemi üstü (`y.shoulder` + `arm.upperR`) |
| `gogus` | chest | (0, 140, 28) | `torso.chest` ön yüzey |
| `sirt` | chest | (0, 144, -28) | arka yüzey |
| `bel` | hips | (0, 108, 0) | halka, `torso.waist` |
| `kalcaYan_S/D` | hips | (+/-36, 84, 0) | `torso.hip` yan yüzey |
| `bilek_S/D` | foreArm_S/D | (+/-83, 123, 0) | ön kol ucu, halka yarıçap `wrist.r` |
| `el_S/D` | hand_S/D | (+/-91, 115, 0) | el merkezi; avuç ekseni |
| `ayak_S/D` | foot_S/D | (+/-20, 0, 8) | ayak tabanı merkezi |
| `aura` | root | (0, 154, 0) | beden sınır kutusu merkezi |

Plandaki 16 çerçeveye eklenenler: `cene`, `gogus`, `kalcaYan_S/D`, `aura` (§8).

**Etkin yüzey:** Bir çerçevedeki temas noktası ten üzerinde değil, o noktadaki en dış dolu katmanın yüzeyindedir: `E(p) = ten(p) + D_enDış(p) x normal(p)`. Aksesuar her zaman etkin yüzeye üretilir; bu yüzden altındaki giysi değişince aksesuar yeniden üretilir.

**Slot başına çerçeve ve temas eğrisi**

| Slot | Çerçeve(ler) | Temas eğrisi / oturma tanımı | Bağlanma |
|---|---|---|---|
| saç | kafa süperelipsoidi | Saç çizgisi kapalı eğrisi: alın (`hairlineY`) -> şakak -> kulak arkası -> ense (`napeY`). Hacim = kafa üzerinde kalınlık alanı `H(u, v)` + tutamlar (eğri boyunca süpürme) | head; tutamlar `hair_a`, `hair_b` |
| kaş, göz, yüz detayı | yüz dokusu bölgesi | Kafa ön yüzünde doku çıkartması (geometri yok); göz merkezleri `head.eyeX/eyeY` | head |
| sakal/bıyık | `cene`, `burunKoprusu` | Çene çizgisi eğrisi (kulak altı -> çene -> kulak altı); bıyık: burun altı yayı. L1 kabuğu, kalınlık 2..10 | head |
| ten | - | Tüm vekil; ton rengi | tümü |
| üst | `boyun`, `omuz`, `bel` | Yaka eğrisi boyun tabanı halkasında; kol ağzı ve etek ucu profil eğrileri | ağırlık aktarımı |
| ceket | `boyun`, `omuz` | Üst ile aynı; ön açıklık v = 0,5 hattında; kapüşon kafa arkasını saran kabuk | ağırlık aktarımı |
| alt | `bel`, `kalcaYan` | Bel hattı halkası (`waist.y`), paça eğrileri | ağırlık aktarımı |
| ayakkabı | `ayak_S/D` | Ayak vekilinin ofset kabuğu + taban; konç üst kenarı `shaft.y` halkası | foot; konç shin |
| şapka | `basUstu`, `alin` | Oturma hattı: kafanın etkin yüzeyi ile oturma düzleminin kesiti. Düzlem: `basUstu`'ndan `seatDepth` (20..90 ab) aşağıda, `tilt` -10..+15 derece. İç profil = etkin kafa yüzeyi | head (rijit) |
| gözlük | `burunKoprusu`, `kulak_S/D` | Üç nokta: köprü + iki kulak üst noktası. Saplar köprüden kulağa, şakaktaki etkin yüzeyin 1 ab dışından geçen eğri olarak üretilir; cam merkezleri göz merkezlerine hizalı, cam düzlemi yüzeyden 6 ab önde | head (rijit) |
| küpe | `kulak_S/D` | Kulak memesi noktası (kulak kökeninin 8 ab altı); sarkan kısım serbest | head; sarkaç `hair_a` fazından bağımsız yaylı |
| kolye | `boyun`, `gogus` | Boyun tabanı halkası + göğüste sarkma eğrisi (`drop` 10..40 ab); eğri etkin yüzeye izdüşürülür, kalınlığı 2 | ağırlık aktarımı; uç süsü `dangle` |
| bilezik/saat | `bilek_S/D` | Bilek halkası; iç yarıçap = bilekteki etkin yarıçap; `side` S, D veya ikisi | foreArm (rijit) |
| çanta | `omuz`, `kalcaYan`, `el` | Çapraz/omuz askısı: omuz üst noktasından karşı/aynı kalça yanına etkin yüzey üzerinde en kısa yol (jeodezik) eğrisi, genişlik 5..8 ab. Gövde: `kalcaYan` çerçevesinde. El çantası: `el` çerçevesinde avuç eksenine asılı | askı: aktarım; gövde: `dangle` veya hand |
| maske | `burunKoprusu`, `cene`, `kulak` | Kapladığı yüz bölgesinin sınır eğrisi (köprü -> yanak -> çene); lastik kulak arkası halkası | head (rijit) |
| sırt | `sirt`, `omuz_S/D` | Sırtta temas yaması (en fazla 40 x 48 ab) etkin yüzeye yapışık + iki omuz askısı (jeodezik, ön koltuk altından dönen) | chest (rijit gövde), askı: aktarım |
| efekt | `aura`, `basUstu`, `ayak` | Beden sınır kutusunun dışında; temas yok | root veya head |

Jeodezik eğri hesabı: etkin yüzey, ofset alanından üretilen üçgen ağ üzerinde Dijkstra + düzleştirme (ağ küçük: gövde 24 x 16); sonuç 12..20 kontrol noktalı eğri; askı bu eğri boyunca süpürülen şerittir.

### 3.6 Kapsama bit maskesi ve çakışma çözümü

**Bölge bitleri (uint32; 24 bit kullanılır)**

| Bit | Ad | Bölütteki karşılığı |
|---|---|---|
| 0 | `SCALP_TOP` | kafa, u 0..0,30 |
| 1 | `SCALP_BACK` | kafa, u 0,30..0,75, arka yarı |
| 2 | `SCALP_SIDE` | kafa, u 0,30..0,55, yanlar (şakak) |
| 3 | `FOREHEAD` | kafa ön, `browY`..`hairlineY` |
| 4 | `EYES` | kafa ön, göz bandı (y 228..252) |
| 5 | `NOSE_MOUTH` | kafa ön, y 204..228 |
| 6 | `CHIN` | kafa ön/alt, y 184..204 ve yanak altı |
| 7 | `EAR` | kulak çerçeveleri çevresi, yarıçap 14 |
| 8 | `NECK` | boyun bölütü |
| 9 | `SHOULDER` | gövde u 0,88..1 + üst kol u 0..0,15 |
| 10 | `CHEST` | gövde ön, `y.chest`-16..`y.shoulder` |
| 11 | `BACK_UPPER` | gövde arka, aynı yükseklik |
| 12 | `BELLY` | gövde ön, `y.hip`+8..`y.chest`-16 |
| 13 | `BACK_LOWER` | gövde arka, aynı yükseklik |
| 14 | `HIP` | gövde u 0..0,10 + uyluk u 0..0,25 |
| 15 | `ARM_UPPER` | üst kol u 0,15..1 |
| 16 | `ARM_LOWER` | ön kol u 0..0,80 |
| 17 | `WRIST` | ön kol u 0,80..1 |
| 18 | `HAND` | el bölütü |
| 19 | `LEG_UPPER` | uyluk u 0,25..1 |
| 20 | `LEG_LOWER` | baldır u 0..0,70 |
| 21 | `ANKLE` | baldır u 0,70..1 |
| 22 | `FOOT` | ayak bölütü |
| 23 | `AURA` | beden dışı hacim |

Her parça üç maske bildirir:

- `kaplar` (`covers`): opak olarak örttüğü bölgeler.
- `ister` (`needs`): görünür kalması gereken bölgeler.
- `işgal` (`occupies`): hacim olarak doldurduğu, yumuşak hacimlerin (saç, sakal) itileceği bölgeler.

**Slot varsayılanları (parça kendi maskesiyle daraltır/genişletir)**

| Kod | Slot | Katman | Zorunlu | Öncelik | Varsayılan `kaplar` | Varsayılan `ister` | `işgal` |
|---|---|---|---|---|---|---|---|
| TE | ten | L0 | evet | - | - | - | - |
| GO | göz | doku | evet | - | - | EYES | - |
| KA | kaş | doku | hayır | - | - | EYES | - |
| YD | yüz detayı | doku | hayır | - | - | - | - |
| SK | sakal/bıyık | L1 | hayır | 2 | CHIN (+NOSE_MOUTH) | - | - |
| SA | saç | LH | hayır | 1 | SCALP_TOP, SCALP_BACK, SCALP_SIDE (+EAR, NECK, BACK_UPPER) | - | - |
| US | üst | L2 | evet | 4 | SHOULDER, CHEST, BACK_UPPER, BELLY, BACK_LOWER (+ARM_*, NECK, HIP, LEG_UPPER) | - | - |
| AL | alt | L2 | evet (üst LEG_UPPER kaplıyorsa gizlenir) | 4 | HIP, LEG_UPPER (+LEG_LOWER, ANKLE) | - | - |
| CE | ceket | L3 | hayır | 5 | SHOULDER, CHEST, BACK_*, ARM_UPPER, ARM_LOWER (+HIP; kapüşon yukarıda: SCALP_*, EAR) | - | - |
| AY | ayakkabı | L2 | hayır (yoksa yalın ayak + çorapsız) | 4 | FOOT (+ANKLE, LEG_LOWER) | - | - |
| SP | şapka | LS | hayır | 7 | SCALP_TOP (+SCALP_SIDE, SCALP_BACK, FOREHEAD, EAR) | - | SCALP_* |
| GZ | gözlük | L4 | hayır | 8 | - | EYES | SCALP_SIDE (sap koridoru) |
| MA | maske | L4 | hayır | 6 | NOSE_MOUTH (+CHIN, EYES) | - | - |
| KU | küpe | L4 | hayır | 3 | - | EAR | - |
| KO | kolye | L4 | hayır | 3 | - | CHEST | - |
| BI | bilezik/saat | L4 | hayır | 3 | - | WRIST | - |
| CA | çanta | L4 | hayır | 3 | - | - | SHOULDER (askı koridoru), HIP |
| SI | sırt | L4 | hayır | 3 | - | - | BACK_UPPER, BACK_LOWER |
| EF | efekt | - | hayır | 0 | AURA | - | - |

Öncelik: çakışmada **düşük öncelikli parça uyum sağlar**. Biçimli/rijit parçalar (gözlük 8, şapka 7, maske 6) yerinde kalır; yumuşak hacimler (saç 1, sakal 2) uyar.

**Çözüm eylemleri**

| Kod | Eylem | Tanım |
|---|---|---|
| `.` | yok | Maskeler ayrık ya da doğal örtme (üstteki geometri alttaki dokuyu örter); işlem yapılmaz |
| M | maskele | Alttaki ten üçgenleri çıkarılır |
| K | kırp | Düşük öncelikli parça, yüksek öncelikli parçanın iç yüzeyiyle kırpılır; kalan kısım sıkıştırılmış varyanta geçer |
| I | it | Yumuşak hacim, işgal hacminin dışına normal yönünde itilir (hacim korunumu yaklaşık) |
| G | gizle | Düşük öncelikli parça çizilmez (seçim kayıtlı kalır; engel kalkınca geri gelir) |
| Y | yığ | Parça, diğerinin dış yüzeyine (etkin yüzeye) üretilir |
| V | varyant | Parça, reçetesindeki alternatif profile geçer |
| R | geri çek | Giysi kenarı çerçevenin gerisine çekilir (kol boyu kısalır) |

**Slot x slot çakışma çözüm matrisi** (satır = ilk slot, sütun = ikinci slot; yalnız üst üçgen; hücre = maskeler kesişirse uygulanacak eylem)

| | GO | KA | YD | SK | SA | US | AL | CE | AY | SP | GZ | MA | KU | KO | BI | CA | SI | EF |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **TE** | . | . | . | M | M | M | M | M | M | M | . | M | . | . | . | . | . | . |
| **GO** | | . | . | . | . | . | . | . | . | . | Y | G | . | . | . | . | . | . |
| **KA** | | | . | . | . | . | . | . | . | . | . | G | . | . | . | . | . | . |
| **YD** | | | | . | . | . | . | . | . | . | . | G | . | . | . | . | . | . |
| **SK** | | | | | V | I | . | I | . | . | . | K | . | . | . | . | . | . |
| **SA** | | | | | | I | . | K/I | . | K | I | I | I | . | . | I | I | . |
| **US** | | | | | | | Y/K | Y | . | . | . | . | . | Y | R | Y | Y | . |
| **AL** | | | | | | | | Y | V | . | . | . | . | . | . | Y | . | . |
| **CE** | | | | | | | | | . | V | . | . | G | Y | R | Y | Y | . |
| **AY** | | | | | | | | | | . | . | . | . | . | . | . | . | . |
| **SP** | | | | | | | | | | | Y | . | G | . | . | . | . | Y |
| **GZ** | | | | | | | | | | | | Y | . | . | . | . | . | . |
| **MA** | | | | | | | | | | | | | . | . | . | . | . | . |
| **KU** | | | | | | | | | | | | | | . | . | . | . | . |
| **KO** | | | | | | | | | | | | | | | . | Y | Y | . |
| **BI** | | | | | | | | | | | | | | | | . | . | . |
| **CA** | | | | | | | | | | | | | | | | | Y | . |
| **SI** | | | | | | | | | | | | | | | | | | . |

**Dolu hücrelerin kural metni**

| Çift | Eylem | Kural |
|---|---|---|
| TE x (SK, SA, US, AL, CE, AY, SP, MA) | M | Parçanın "kapalı" bildirdiği ten örnekleri çıkarılır. Şapka yalnızca saç yokken teni maskeler |
| GO x GZ | Y | Gözlük göz dokusunun önünde; cam yarı saydam, göz görünür kalır |
| GO/KA/YD x MA | G | Maske ilgili yüz bölgesini kaplıyorsa doku çizilmez (maske delikliyse parça `kaplar`dan EYES'i çıkarır) |
| SK x SA | V | Sakalın üst kenarı saçın favori yüksekliği parametresini okur ve ona kaynaşır; saç yoksa sakal kulak altında yuvarlatılır |
| SK x US, SK x CE | I | Boğazlı yaka/kapüşon varsa sakalın alt ucu yakanın dış yüzeyine itilir; sakal uzunluğu `y.neckBase` altına inemez (reçete sınırı) |
| SK x MA | K | Sakal, maskenin iç yüzeyiyle kırpılır; maske sınırının dışında kalan kısım aynen kalır |
| SA x US | I | Boğazlı yaka (NECK kaplayan üst) varsa ense saçı yakanın dışına itilir |
| SA x CE | K / I | Kapüşon yukarıda: şapka gibi kırpılır (oturma sınıfı F, §3.7). Yaka/kapüşon aşağıda: saç, yaka/kapüşon yığınının dışına itilir |
| SA x SP | K | Saç-şapka kırpma algoritması (§3.7) |
| SA x GZ | I | Şakaktaki saç hacmi sap koridorundan (genişlik 6 ab, kalınlık 3 ab) itilir; sap saçın içinden geçmez, saç sapın üstünden kabarır |
| SA x MA | I | Maske lastiği koridoru (genişlik 3 ab) saç hacminden açılır |
| SA x KU | I | Saç hacmi, küpe çevresinde yarıçapı 8 ab olan kulak oyuğu bırakır; uzun saç küpeyi önden örtebilir (doğal örtme), içinden geçemez |
| SA x CA | I | Omuz üstü askı koridoru (askı genişliği + 2 ab) saç hacminden itilir |
| SA x SI | I | Saç hacmi, sırt parçasının itme kutusundan (temas yaması + 2 ab pay, derinlik parça derinliği) dışarı itilir; saç çantanın üstünden sarkar, içine girmez |
| US x AL | Y / K | Varsayılan: üst etek ucu, altın bel bölgesinin dış yüzeyine yığılır. `tuck: true` ise üst, bel hattında kırpılır ve alt'ın içine girmiş görünür |
| US x CE | Y | Ceket üstün dışına yığılır; üst bolluğu ceket altında sıkıştırılır (§3.3 kural 2). Üst kolu ceket kolundan uzunsa manşet 4 ab görünür |
| US x KO, CE x KO | Y | Kolye her zaman en dış etkin yüzeye serilir; hiçbir zaman gizlenmez |
| US x BI, CE x BI | R | Uzun kol bitiş hattı bilek çerçevesinin 6 ab gerisine çekilir; bilezik/saat tene oturur |
| US x CA, CE x CA, AL x CA | Y | Askı ve gövde etkin yüzeye yığılır |
| US x SI, CE x SI | Y | Temas yaması ve askılar etkin yüzeye yığılır |
| AL x CE | Y | Uzun ceket eteği, altın dış yüzeyine yığılır |
| AL x AY | V | Konç LEG_LOWER kaplıyorsa: dar paça (`leg.ease` <= 2) koncun içinde kırpılır; bol paça koncun dışına yığılır. Kısa konçta paça ayakkabının üstüne düşer ve `y.ankle`+2'de biter |
| CE x SP | V | Şapka takılıysa kapüşon "aşağıda" varyantına geçer |
| CE x KU | G | Kapüşon yukarıdaysa küpe gizlenir |
| SP x GZ | Y | Şapka bandı alt sınırı kulak üst noktasının en az 4 ab üstündedir; kulakları kaplayan şapkada (sınıf E) iç yüzey sap kalınlığı kadar dışarı üretilir |
| SP x KU | G | Şapka EAR kaplıyorsa küpe gizlenir |
| SP x EF | Y | Baş üstü efekti, şapka tepe yüksekliği + 6 ab'ye yükselir |
| GZ x MA | Y | Maske burun köprüsünü kaplıyorsa köprü çerçevesi maske kalınlığı kadar dışarı taşınır; gözlük maskenin üstüne oturur |
| KO x CA, KO x SI | Y | Sıra: önce kolye, sonra askı; askı kolyenin üstünden geçer |
| CA x SI | Y | Sırt askıları önce, çanta askısı sonra yığılır |

**Çözüm algoritması**

```
resolve(seçim):
  1. hidesSlots uygula (kostüm üst -> alt, ceket gizli vb.)
  2. zorunlu slotları denetle (boşsa varsayılan parça)
  3. her (a, b) çifti için, slot sırası matristeki sıra:
       kesişim = kaplar(a) & (kaplar(b) | ister(b) | işgal(b))
               | kaplar(b) & (kaplar(a) | ister(a) | işgal(a))
               | işgal(a) & işgal(b)
       kesişim == 0            -> atla
       eylem = matris[a.slot][b.slot]
       eylem == '.'            -> içerik hatası (derlemede yakalanır);
                                  çalışma zamanında düşük öncelikli parça G
       değilse eylemi, kesişim maskesiyle birlikte eylem listesine ekle
  4. eylem listesini sabit sırada uygula: V -> R -> M -> yığma (Y) -> K -> I -> G
```

Derleme zamanı denetimi: içerik doğrulayıcı tüm parça çiftlerinde 3. adımı koşar; matriste tanımsız bir kesişim derlemeyi kırar. Böylece çalışma zamanında tanımsız çakışma kalmaz.

### 3.7 Saç-şapka kırpma algoritması

**Saç temsili:** `H(u, v)` = kafa yüzeyi üzerindeki saç kalınlık alanı (32 x 24 örnek, ab, 0..28) + `tutamlar[]` (kök noktası, eğri, kesit) + `tepeÖğeleri[]` (topuz, at kuyruğu kökü, ibik; `relocatable` bayrağı).

**Şapka oturma tanımı:** `seat = {depth, tilt, class, brim?}`. İç yüzey, oturma hattının üstündeki her yön için kafa merkezinden uzaklık `I(d)` olarak üretilir.

**Oturma sınıfları** (kırpılmış saç varyantı sınıf başına bir kez üretilir ve önbelleklenir)

| Sınıf | Örnek | `seatDepth` (ab) | Kapladığı |
|---|---|---|---|
| A | taç, saç bandı, ter bandı, kulaklık bandı | halka (genişlik 8) | yalnız halka bandı |
| B | kep, tepelik, baret | 28..40 | SCALP_TOP |
| C | bere, derin şapka | 50..70 | SCALP_TOP, SCALP_SIDE, SCALP_BACK |
| D | geniş kenarlı şapka | 36..46 + kenar | SCALP_TOP + kenar gölgesi |
| E | kulaklıklı bere, kask | 80..90 | + EAR |
| F | kapüşon (ceketten) | arkadan saran, yüz açıklığı | SCALP_*, EAR, NECK |

**Sabitler:** sıkıştırılmış saç kalınlığı `c = 3` ab; geçiş bandı `g = 10` ab; kabarma oranı `k = 0,25`, kabarma tavanı 5 ab.

```
clipHair(saç, şapka):
  seat  = şapka.seat
  saçVar = saç != boş
  # 1) şapka iç yüzeyi, etkin kafa yüzeyine üretilir
  iç_ofset = saçVar ? c : 0
  her yön d, oturma hattının üstünde:
      I(d) = R_kafa(d) + iç_ofset            # şapka reçetesine girdi

  # 2) şapka altındaki saç sıkıştırılır
  her örnek (u, v), oturma hattının üstünde:
      çıkarılan(u, v) = max(0, H(u, v) - c)
      H'(u, v) = H(u, v) > 0 ? c : 0

  # 3) oturma hattının altında geçiş bandı ve kabarma
  her örnek, hattın altında, s = hatta jeodezik uzaklık:
      w = smoothstep(0, g, s)
      kabarma = min(5, k x komşuÇıkarılan(v)) x (1 - w)
      H'(u, v) = lerp(c, H(u, v), w) + kabarma

  # 4) kenar (siper) boşluğu
  şapka.brim varsa, kenar altında kalan her örnek:
      H'(u, v) = min(H'(u, v), kenarAltYüzeyi(d) - R_kafa(d))

  # 5) tutamlar
  her tutam, kökü hattın üstünde:
      kök -> kafa yüzeyinde en kısa yoldan oturma hattına taşınır
      tutamın hattın üstünde kalan kısmı atılır; kalan kısım hattan başlar
      sınıf E/F ve tutam tamamen kapalı bölgedeyse tutam atılır

  # 6) tepe öğeleri
  her tepeÖğesi:
      relocatable -> enseye taşınır ("alçak" varyant, y = napeY + 12)
      değilse     -> atılır (sıkıştırılmış kabuk kalır)
      sınıf A (bant) -> dokunulmaz

  # 7) doğrulama (üretim anında)
  her örnek: R_kafa + H' <= I  (hattın üstünde eşitlik: temas)
  değilse H' = I - R_kafa

  döndür: kırpılmışSaç, önbellek anahtarı = (saçId, saçParametreleri, seat.class, seat.depth/4, seat.tilt/5)
```

Sonuçlar:

- Saç varken şapka iç yüzeyi sıkıştırılmış saçın üstüne, saç yokken doğrudan tene üretilir. İki durumda da temas aralığı 0'dır; "kel kafada havada şapka" oluşmaz.
- Sınıf A'da yalnız halka bandının altındaki saç `c`'ye sıkıştırılır; üstündeki ve altındaki saç kabarır.
- Önbellek anahtarı nicemlenmiştir (derinlik 4 ab, eğim 5 derece adımı); 10 şapka tipik olarak 6..8 farklı kırpma varyantı üretir.
- Aynı algoritma sakal x maske ve saç x kapüşon için farklı "iç yüzey" girdisiyle kullanılır (`clipBy(surface)` genel operatörü).

**İtme operatörü (`pushOut`)**: işgal hacmi (kutu, kapsül veya koridor şeridi) içinde kalan her saç örneği, hacmin en yakın dış yüzeyine taşınır; kalınlık alanı 2 örnek yarıçapla yumuşatılır; tutam eğrilerinin hacme giren kontrol noktaları hacim yüzeyine yansıtılır.

### 3.8 Ağırlık aktarımı ve deformasyon

**Vekil ağırlıkları analitiktir** (elle boyama yok): her bölüt kendi kemiğine 1,0 ağırlıklıdır; eklem çevresinde yarı genişliği 10 ab olan bantta komşu kemikle `smoothstep` karışımı yapılır. Omuzda `clav` -> `upperArm` karışım bandı 14 ab; kalçada `hips` -> `thigh` 12 ab. Köşe başına en çok 2 etki.

**Aktarım adımları (giysi ve yumuşak aksesuar için):**

1. Her giysi köşesi zaten bir `(bölüt, u, v, ofset)` adresiyle üretilir; en yakın yüzey araması gerekmez, adres doğrudan vekile gider.
2. Köşenin ağırlığı = vekilin aynı `(bölüt, u, v)` noktasındaki ağırlığı.
3. Ofset > 6 ab olan köşelerde (bol etek, geniş paça, uzun ceket eteği) ağırlığın `min(0,6; (ofset - 6) / 24)` kadarı `hem` kemiğine aktarılır -> eteğin ikincil salınımı.
4. Birleşik kabukta (etek) köşe ağırlığı, iki uyluk kemiği arasında `v` konumuna göre paylaştırılır; ön ve arka orta hat `hips`'e 0,5 ağırlık alır (adımda eteğin gerilmesini önler).
5. Büküm inceltmesi (§3.3 kural 4) ağırlık değil kalınlık düzeltmesidir; aktarım sonrası uygulanmaz, üretimde uygulanır.

**Rijit bağlanma:** gözlük, şapka, maske, küpe gövdesi -> `head`; bilezik/saat -> `foreArm`; ayakkabı gövdesi -> `foot`; sırt gövdesi -> `chest`; el çantası -> `hand`. Tek kemik, ağırlık 1.

**Yarı rijit:** çanta ve sırt askıları aktarımla (yüzeyi izler); çapraz çanta gövdesi `dangle` kemiğine (yaylı salınım, docs/36). Kolye zinciri aktarımla, uç süsü `dangle`.

**İkincil hareket kemikleri:** `hair_a`, `hair_b` (tutam ve uzun saç ucu), `hem` (etek ucu), `dangle` (sarkan aksesuar). Yaylı çözüm render tarafındadır; oturma testinde bu kemikler dinlenme ve +/-15 derece uç konumlarında da ölçülür.

**Katmanlar birlikte bükülür:** tüm katmanlar aynı adresin ağırlığını aldığından, doğrusal karışımlı deride aynı dönüşümü görür; katman sırası dinlenme normali boyunca korunur. Risk yalnız derin iç bükümdedir; bunu eklem sınırları (§3.2), büküm inceltmesi ve oturma testi (§6) kapatır.

### 3.9 Renk kanalları ve desen

**Materyal:** karakter tek materyal kullanır (`mat.character`). Girdi dokuları: palet atlası (docs/35; 256 x 256), yüz atlası (göz/kaş/ağız/yüz detayı çıkartmaları; 512 x 256, tek kanal + palet dizini), baskı atlası (Resim Tahtası çıktıları; 256 x 256, 16 adet 64 x 64 yuva).

**Köşe öznitelikleri:** `channel` (0 = sabit palet rengi, 1 = A, 2 = B, 3 = C, 4 = ten, 5 = saç), `shade` (4 değer satırından hangisi; pah ve gölge kıvrımı için), `patternUV` (giysi uzayı, ab cinsinden), `decalUV` (baskı bölgesi, varsa).

**Örnek başına (karakter başına) veriler:** `channelColors[slot][A, B, C]` palet dizini, `skinTone`, `hairColor`, `pattern[slot]`, `printSlot`.

| Kanal | Anlam | Kural |
|---|---|---|
| A | ana renk | her parçada zorunlu |
| B | ikincil (yaka, manşet, şerit, desen ikinci rengi) | isteğe bağlı |
| C | detay (düğme, fermuar, toka, bağcık) | isteğe bağlı |
| ten | ten tonu | tüm ten bölgeleri ve kulak; 12 ton |
| saç | saç rengi | saç; kaş ve sakal varsayılan olarak saç rengini izler ("bağlı renk"), oyuncu bağı çözebilir |
| sabit | kanalsız | reçetenin verdiği palet dizini (ör. cam, metal) |

- Parça `colorChannels` 1..3 bildirir (plan §3.5). Her kanal tam paletten (12 ton x 4 değer = 48) seçilir; kilit yok (K20).
- Palet dışı renk üretilemez: renk bir RGB değeri değil, palet dizinidir (şema: 0..63).
- Oyuncu paleti kaydetme ve damlalık docs/14 ile ortak bileşendir.

**Desen (parametrik, shader'da üretilir; doku yok)**

| Desen | Parametreler |
|---|---|
| `solid` | - |
| `stripe` | periyot {4, 8, 12, 16} ab, açı {0, 45, 90}, doluluk {0,25; 0,5} |
| `dot` | periyot {8, 12, 16}, yarıçap {2, 3, 4}, dizilim {kare, şaşırtmalı} |
| `check` | periyot {8, 12, 16}, açı {0, 45} |
| `wave` | periyot {12, 16}, genlik {2, 4} |

- Desen A ve B kanalları arasında karışım maskesidir; B kanalı olmayan parçada B = A'nın bir koyu değeri.
- `patternUV` giysi uzayındadır: `(u x bölüt uzunluğu, v x çevre)` ab. Desen periyodu, dikişte süreklilik için çevreyi tam bölen en yakın değere oturtulur (dikiş arka orta hatta ve iç kolda).
- Desen ölçeği bolluktan etkilenmez (periyot ab cinsinden sabit) -> bol ve dar kıyafette aynı yoğunluk.
- **Baskı:** üst slotundaki parçalar `printArea` bildirebilir (göğüs ön, 32 x 32 ab). Resim Tahtası çizimi (64 x 64 palet dizinli) baskı atlasına yazılır, `decalUV` ile örneklenir. Çizim verisi kayıtta durur (docs/14).

### 3.10 Giydirme derleyicisi (çalışma zamanı akışı)

```
compileOutfit(seçim, renkler):
  1. çöz          : resolve() -> eylem listesi (§3.6)
  2. ofset alanı  : katmanları sırayla yığ (§3.3), sıkıştırma ve sınırları uygula
  3. üret         : her parça reçetesini (ofset alanı, eylemler, bodyTable) ile çalıştır
                    - önbellek anahtarı: (partId, partVer, altındaki ofset alanının özeti, eylem imzası)
  4. ten maskele  : kapalı ten üçgenlerini çıkar
  5. aksesuar     : etkin yüzeyi hesapla, çerçeveleri çöz, aksesuarları üret
  6. ağırlık      : aktarım (§3.8)
  7. birleştir    : tek köşe/dizin tamponu; kanal öznitelikleri; LOD0 + LOD1
  8. doğrula      : üçgen/köşe bütçesi, NaN, sınır kutusu, katman sırası örnek denetimi
  9. değiştir     : hazır olunca eski mesh ile tek karede yer değiştir
```

- Adım 2..8 Web Worker'da çalışır. Gardıropta tek slot değişiminde yalnız etkilenen parçalar yeniden üretilir.
- Üretim sürerken eski görünüm ekranda kalır; 250 ms'yi aşarsa gardırop mankeninde hafif "kutudan çıkma" animasyonu oynar (bekleme hissi değil, geçiş).
- Önbellek: bellekte son 24 parça üretimi + son 6 tam kıyafet (LRU); diskte kayıtlı kıyafet yuvalarının mesh'i (`compileHash` ile).
- NPC ve ziyaretçiler aynı derleyiciyi kullanır (docs/20); tohumlu seçim -> aynı tohum aynı mesh.
- LOD1: aynı reçetelerin `detay: 1` çıktısı; doku çıkartmaları (göz) korunur, küpe/bilezik/kolye atlanır.

### 3.11 Gardırop akışı (özet; ekran yerleşimi docs/12 ve UI dokümanlarında)

1. "Ben" sekmesi -> manken ortada, altta slot şeridi (resimli), üstte kıyafet yuvaları.
2. Slot seç -> o slotun sahip olunan parçaları ızgara halinde (her biri mankende giyilmiş render) + "boş" karosu (zorunlu slotlarda yok).
3. Parçaya dokun -> anında giydirilir (komut), manken yarım tur döner.
4. Renk düğmesi -> kanal noktaları (1..3) + palet + desen şeridi.
5. Kilitli parça silüet olarak görünür; dokununca açan şeyin resmi (docs/12 Eğilim, kıyafet tarifi (1.0 Atölye; 1.1 Terzi), koleksiyon sayfası).
6. Gizlenen parça (G eylemi) slot şeridinde soluk ve üstünde "örtülü" piktogramıyla görünür; dokununca örten parça parlar.
7. Kıyafet yuvasına kaydet / yuvadan giy: tek dokunuş.

### 3.12 Bütçeler

| Kalem | LOD0 | LOD1 |
|---|---|---|
| Birleşik karakter üçgen tavanı | 6.000 | 2.000 |
| Tipik birleşik karakter | 3.200..4.200 | 1.200..1.600 |
| Birleşik köşe tavanı | 4.500 | 1.500 |
| Köşe başına kemik etkisi | 2 | 1 |
| Çizim çağrısı | 1 (+1 efekt) | 1 |
| Tam derleme süresi (min cihaz, worker) | <= 150 ms | dahil |
| Tek slot değişimi | <= 40 ms | dahil |
| Karakter başına mesh belleği | <= 220 KB | dahil |

Slot başına üçgen tavanı (LOD0): ten (görünür) 1.200 · saç 700 · sakal 200 · üst 600 · alt 500 · ceket 700 · ayakkabı (çift) 300 · şapka 350 · gözlük 200 · küpe (çift) 80 · kolye 120 · bilezik/saat 80 · çanta 300 · maske 150 · sırt 400 · efekt 100. Toplam tavanı aşan kombinasyonda derleyici sırayla sakal, saç, ceket detaylarını `detay` bir kademe düşürerek üretir (görünüm korunur, üçgen azalır).

### 3.13 Yeni bir kıyafet/aksesuar eklemenin adımları

1. **Aile seç.** Mevcut reçete ailelerinden birine uyuyor mu (tişört, gömlek, kazak, ceket, pantolon, etek, elbise, bot, kep, bere, gözlük, kolye ...)? Uyuyorsa yalnız parametre dosyası yazılır (adım 3'e geç). Uymuyorsa yeni reçete gerekir (adım 2).
2. **Reçete yaz** (`assets/src/char.<slot>.<aile>.geo.ts`): girdiler `bodyTable`, `offsetField`, `frames`, `params`, `actions`; çıktı `{mesh(LOD0, LOD1), channelMap, patternUV, contactSamples[]}`. Sabit sayı yasak; yalnız tablo anahtarı ve parametre.
3. **Tanım dosyası** (`content/character/char.<slot>.<isim>_nn.json`): `slot`, `recipe`, `params`, `covers/needs/occupies`, `hidesSlots`, `colorChannels`, varsayılan renkler, `seat` (şapka), `fitClass`, `unlock`, `nameKey`, `rigVersion`, `ver`.
4. **Matris denetimi.** Parça yeni bir bölge kaplıyorsa içerik doğrulayıcı tanımsız kesişim bildirir; gerekirse matrise kural eklenir (bu doküman + `content/character/conflict_matrix.json` birlikte güncellenir).
5. **Geo Studio'da önizle:** parametre kaydırıcıları, 4 poz, tüm oturma sınıflarıyla hızlı deneme.
6. **`pnpm content:build`**: şema, bütçe, palet, kimlik, yerelleştirme anahtarı.
7. **`pnpm fit:test --part <id>`**: yeni parça x mevcut tüm parçalar ikili kombinasyon x 20 poz (§6). 0 hata şart.
8. **Temas sayfası** otomatik üretilir (8 açı x 4 poz = 32 kare, `docs/contact-sheets/<id>.png`); ürün sahibi gözle onaylar, onay `approvedBy/approvedAt` olarak tanıma yazılır. Onaysız parça pakete girmez.
9. **İkon:** küçük resim hattı mankende render alır (256 px); elle ikon çizilmez.
10. **Açılma kaynağı:** `unlock` alanı (başlangıç, kıyafet tarifi (1.0 Atölye; 1.1 Terzi), Eğilim ödülü, koleksiyon, etkinlik, İnci kataloğu, paket) doldurulur; ekonomi simülatörü girdisine eklenir.

Kod değişikliği yalnız adım 2'de (yeni aile) gerekir. Parametre ailesinden türeyen parça için ortalama iş: 1 JSON + onay.

### 3.14 1.0 için 120 parçanın slot dağılımı

| Slot | Parça | Reçete ailesi | Dikey dilim (30) | Aile / örnekler |
|---|---|---|---|---|
| saç | 14 | 5 | 4 | kısa (4), küt/orta (3), uzun (3), toplu: at kuyruğu/topuz/örgü (3), kıvırcık (1) |
| sakal/bıyık | 5 | 2 | 1 | sakal (3: kirli, kısa, uzun), bıyık (2) |
| kaş | 5 | 1 | 2 | ince, kalın, kavisli, düz, çatık olmayan kısa |
| göz | 7 | 1 | 2 | nokta, oval, badem, kirpikli, uykulu, büyük, yarım ay |
| yüz detayı | 5 | 1 | 1 | çil, allık, ben, yara bandı, yanak boyası |
| ten | 0 (12 ton) | - | - | parça sayımına girmez; renk kanalıdır |
| üst | 16 | 5 | 5 | tişört (5), gömlek (3), kazak (3), atlet (2), elbise/tulum (3) |
| ceket | 8 | 3 | 2 | ceket/hırka (4), kapüşonlu (2), önlük (2) |
| alt | 12 | 3 | 4 | pantolon (5), şort (3), etek (4) |
| ayakkabı | 8 | 3 | 2 | spor (3), bot/çizme (3), sandalet/terlik (2) |
| şapka | 10 | 6 | 3 | sınıf A bant/kulaklık (2), B kep/baret (3), C bere (2), D geniş kenarlı (2), E kulaklıklı (1) |
| gözlük | 6 | 1 | 2 | yuvarlak, kare, güneş, laboratuvar, monokl, kalp biçimli |
| küpe | 4 | 2 | 0 | halka, top, sarkan, kulak arkası kalem |
| kolye | 4 | 2 | 1 | zincir + süs (2), fular/atkı (2) |
| bilezik/saat | 4 | 1 | 0 | bilezik (2), saat (2) |
| çanta | 3 | 2 | 1 | çapraz çanta, alet kemeri, el çantası |
| maske | 3 | 1 | 0 | hayvan burnu maskesi, göz maskesi, kostüm maskesi |
| sırt | 3 | 2 | 0 | sırt çantası, pelerin, kanat (rijit) |
| efekt | 3 | 1 | 0 | parıltı, ayak izi tozu, baş üstü hale |
| **Toplam** | **120** | **42** | **30** | |

Açılma kaynağına göre öneri (ekonomi simülatörüyle doğrulanır; kesin dağılım docs/24, docs/26):

| Kaynak | Parça |
|---|---|
| Başlangıç gardırobu (ilk 5 dakika seçimi) | 24 |
| Kıyafet zanaatı (tarif + malzeme; 1.0'da Atölye, Terzi 1.1) | 40 |
| Eğilim ödülleri (10 Eğilim x 2; docs/12) | 20 |
| Koleksiyon sayfası, sakin öyküsü, keşif ödülleri | 16 |
| Gömülü mevsim etkinliği | 8 |
| İnci kataloğu (İnci 1.0'da yalnız kazanılır) | 12 |

Ücretli kıyafet setleri (docs/25) bu 120'nin dışındadır ve aynı hattan geçer.

## 4. Veri

Şemaların tam hali docs/47. Bu dokümanın sahip olduğu alanlar:

**Parça tanımı (şapka örneği)**

```json
{
  "id": "char.hat.straw_01",
  "ver": 1,
  "rigVersion": 1,
  "bodyTableVer": 1,
  "slot": "hat",
  "recipe": "char.hat.brimmed",
  "params": { "crownH": 34, "crownTaper": 4, "brimW": 26, "brimDroop": 3, "band": true },
  "seat": { "class": "D", "depth": 40, "tilt": 4 },
  "covers": ["SCALP_TOP"],
  "needs": [],
  "occupies": ["SCALP_TOP", "SCALP_SIDE"],
  "hidesSlots": [],
  "colorChannels": 2,
  "defaultColors": { "A": 9, "B": 33 },
  "patternAllowed": ["solid", "stripe"],
  "attach": { "mode": "rigid", "bone": "head" },
  "fitClass": "hat.D",
  "tags": ["yaz", "plaj"],
  "unlock": { "type": "recipe", "recipeId": "recipe.tailor.straw_hat_01" },
  "nameKey": "item.char.hat.straw_01.name",
  "approved": { "by": "owner", "at": "contact-sheet-v1" }
}
```

**Parça tanımı (üst örneği)**

```json
{
  "id": "char.top.tee_01",
  "ver": 1,
  "rigVersion": 1,
  "bodyTableVer": 1,
  "slot": "top",
  "recipe": "char.top.shell",
  "params": {
    "neckline": { "shape": "crew", "depth": 6 },
    "sleeve": { "len": "short", "ease": 2 },
    "hem": { "y": 92, "ease": 2, "shape": "straight" },
    "tuck": false,
    "details": []
  },
  "covers": ["SHOULDER", "CHEST", "BACK_UPPER", "BELLY", "BACK_LOWER", "ARM_UPPER"],
  "needs": [],
  "occupies": [],
  "colorChannels": 2,
  "defaultColors": { "A": 17, "B": 2 },
  "patternAllowed": ["solid", "stripe", "dot", "check", "wave"],
  "printArea": { "frame": "gogus", "w": 32, "h": 32 },
  "attach": { "mode": "transfer" },
  "fitClass": "top.short",
  "unlock": { "type": "starter" },
  "nameKey": "item.char.top.tee_01.name"
}
```

**Oyuncu durumu (Character içinde)**

```json
{
  "parts": {
    "skin": "tone_05", "eye": "char.eye.dot_01", "brow": "char.brow.thin_01",
    "hair": "char.hair.bob_01", "top": "char.top.tee_01", "bottom": "char.bottom.shorts_01",
    "shoes": "char.shoes.sneaker_01", "hat": "char.hat.straw_01", "glasses": null
  },
  "colors": {
    "hair": { "A": 41 },
    "top": { "A": 17, "B": 2, "pattern": { "type": "stripe", "period": 8, "angle": 0, "fill": 0.5 }, "print": "drawing_03" },
    "hat": { "A": 9, "B": 33 }
  },
  "linked": { "browFollowsHair": true, "beardFollowsHair": true },
  "outfits": [ { "slotIndex": 0, "emblem": [12, 40, 7], "parts": {}, "colors": {}, "compileHash": "b3a1" } ],
  "ownedParts": ["char.top.tee_01", "char.hat.straw_01"]
}
```

**Diğer veri dosyaları**

| Dosya | İçerik |
|---|---|
| `content/character/body_table_01.json` | §3.2 tablosu |
| `content/character/frames_01.json` | §3.5 çerçeveleri (kemik, yerel köken, eksenler) |
| `content/character/layers_01.json` | §3.3 katman tablosu ve sınırlar |
| `content/character/regions_01.json` | §3.6 bölge bitleri -> bölüt dikdörtgenleri |
| `content/character/conflict_matrix.json` | §3.6 matrisi ve kural parametreleri |
| `content/character/fit_poses_01.json` | §6.3 20 anahtar poz (docs/36 poz anahtarı biçiminde) |
| `assets/src/char.*.geo.ts` | reçeteler |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kayıttaki parça kimliği içerikte yok | içerik sürümü geri alınmış, bozuk kayıt | kimlikler silinmez (`deprecated` + `remapTo`) | yüklemede referans denetimi | `remapTo` varsa uygula; yoksa slotun varsayılan parçası + Defter'de "miras parça" notu; seçim karantinaya yazılır |
| `rigVersion` / `bodyTableVer` uyuşmazlığı | eski parça yeni beden | derlemede tüm parçalar güncel tabloyla yeniden üretilir | içerik doğrulayıcı | parça gizlenir, varsayılan giydirilir; telemetri (yerel tanılama günlüğü) |
| Tanımsız çakışma (matriste `.`, maskeler kesişiyor) | yeni parça, eksik kural | derleme zamanı çift taraması | `content:build` hatası | çalışma zamanında düşük öncelikli parça gizlenir; oyun sürer |
| Ofset alanı taşması (> 63 ab) | aşırı bolluk yığını | parametre aralıkları şemada sınırlı | derleyici adım 8 | bolluk en üst katmandan başlayarak kırpılır |
| Üretim NaN / dejenere üçgen | reçete hatası, sıfır uzunluklu eğri | reçete birim testleri, tamsayı girdiler | adım 8 doğrulaması | o parça atlanır (slot boş/varsayılan), karakter üretilir; hata günlüğe |
| Üçgen bütçesi aşımı | çok parçalı kombinasyon | slot tavanları | adım 8 | `detay` kademeli düşürme (§3.12) |
| Derleme süresi aşımı / worker çökmesi | düşük cihaz, bellek baskısı | önbellek, artımlı derleme | zaman aşımı 1.500 ms | eski mesh kalır; 1 kez yeniden dene; yine olmazsa LOD1 reçeteleriyle üret |
| Önbellek bozuk (`compileHash` tutmuyor) | disk hatası, sürüm değişimi | hash içinde `partVer` + `bodyTableVer` | yükleme denetimi | önbellek atılır, yeniden derlenir |
| Zorunlu slot boş | bozuk kayıt, el ile düzenleme | şema | yükleme | varsayılan parça atanır |
| Baskı çizimi eksik | çizim silinmiş | silmede kullanım denetimi | yükleme | baskı alanı düz renge döner |
| Palet dizini aralık dışı | bozuk kayıt | şema 0..63 | yükleme | parçanın `defaultColors` değeri |
| Bellek baskısı | çok karakter, büyük önbellek | LRU sınırları | platform olayı | tam kıyafet önbelleği boşaltılır; yalnız etkin karakter mesh'leri kalır |
| Gizlenen parça oyuncuyu şaşırtır | G eylemi | gardıropta "örtülü" göstergesi | oynatma testi | örten parçaya dokununca vurgulama (§3.11) |

Hiçbir durumda karakter görünmez, çıplak veya bozuk geometriyle kalmaz; en kötü durumda varsayılan başlangıç kıyafetiyle üretilir.

## 6. Test ve kabul ölçütleri

### 6.1 Otomatik oturma testi (`tools/fit-tester`, CI kapısı)

**Kombinasyon kapsaması**

1. **İkili kombinasyon kapsaması (pairwise):** 18 geometri slotu (ten hariç), her slotun değer kümesi = parçaları + "boş" (isteğe bağlı slotlarda). IPOG benzeri açgözlü üreteç, her slot çiftinin her parça çiftini en az bir kombinasyonda içeren küme üretir. 120 parça için beklenen küme: 260..340 kombinasyon (alt sınır: üst 16 x saç 15 = 240).
2. **Kafa grubu üçlü tam kapsama:** saç (14 + boş) x şapka (10 + boş) x gözlük (6 + boş) = 1.155 kombinasyon; yalnız kafa bölütü ve 6 kafa pozu (1, 11, 12, 13, 14, 20).
3. **Gövde grubu üçlü tam kapsama:** üst (16) x ceket (8 + boş) x {sırt 3, çanta 3, boş} = 1.008 kombinasyon; 8 gövde pozu (1, 5, 7, 8, 9, 15, 16, 17).
4. **Yeni parça kipi:** `--part <id>`: yeni parça x diğer her slotun her parçası (en büyük slot kadar kombinasyon, yaklaşık 16) x 20 poz + ilgili grup üçlüsü.
5. **Renk/desen:** geometriyi etkilemez; ayrı görsel regresyon (her desen x 3 parça).

**Ölçümler ve eşikler**

| Kod | Ölçüm | Yöntem | Hata eşiği |
|---|---|---|---|
| M1 | Katmanlar arası iç içe geçme | Aynı `(bölüt, u, v)` örneğinde, derilenmiş konumda k ve k+1 katman yüzeyleri arası işaretli uzaklık | < -0,1 ab (negatif = iç içe; 0,1 sayısal pay) |
| M2 | Havada durma | Parçanın bildirdiği `contactSamples` noktalarında etkin yüzeye uzaklık | > 2 ab |
| M3 | Ten sızması | Kimlik renkli render, 8 açı; kapalı bölgede görünen ten pikseli | > 0 piksel (256 px karede) |
| M4 | Çapraz bölüt bastırma | Farklı bölütlerin kabukları arası (kol-gövde, bacak-bacak, el-gövde) geçme derinliği | > 3 ab hata; > 2 ab uyarı |
| M5 | Rijit aksesuar çarpışması | Gözlük/şapka/çanta gövdesi/sırt gövdesi ile başka bölüt arası geçme | > 2 ab hata; > 0 uyarı |
| M6 | Saç-şapka | Oturma hattı üstünde `R_kafa + H'` ile `I` farkı | mutlak > 0,5 ab |
| M7 | İkincil kemik uçları | `hair_*`, `hem`, `dangle` +/-15 derece uçlarında M1 ve M5 | aynı eşikler |
| M8 | Bütçe | üçgen, köşe, etki sayısı, derleme süresi | §3.12 tavanları |
| M9 | Belirlenimcilik | Aynı girdi iki kez derlenir | mesh özeti farklı |
| M10 | Gizleme tutarlılığı | G eylemi sonrası `ister` maskesi çözülmüş mü | çözülmemiş `ister` |

Hedef koşu süresi: tam küme <= 8 dakika (CI, başsız, geometri ölçümleri GPU'suz; M3 başsız render). Yeni parça kipi <= 45 saniye.

**Rapor:** başarısız her ölçüm için `{kombinasyon, poz, ölçüm, değer, bölüt, (u, v)}` + otomatik ekran görüntüsü (hatalı bölge kırmızı). CI, ana dala birleşmeyi engeller.

### 6.2 Temas sayfası

Her parça için 8 açı (45 derece adım, göz hizası) x 4 poz (1 dinlenme, 5 oturma, 7 el sallama, 9 öne eğilme) = 32 kare, 256 px, nötr manken + parçanın varsayılan renkleri. Şapka ve gözlükte ek satır: saçsız, kısa saç, uzun saç. Onay insan gözüyledir (§3.13 adım 8).

### 6.3 20 anahtar poz (`fit_poses_01`)

| No | Kimlik | Tanım | Sınadığı risk |
|---|---|---|---|
| 1 | `pose.fit.rest` | A-poz dinlenme | temel oturma |
| 2 | `pose.fit.walk_l` | yürüme, sol adım ucu | bacak arası, etek |
| 3 | `pose.fit.walk_r` | yürüme, sağ adım ucu | simetri |
| 4 | `pose.fit.run` | koşu ucu (kollar bükülü, geniş adım) | dirsek bükümü, ceket eteği |
| 5 | `pose.fit.sit_chair` | sandalyede oturma (kalça 90, diz 90) | kalça/diz bükümü, uzun etek, sırt çantası |
| 6 | `pose.fit.sit_ground` | yerde bağdaş | kalça dışa dönüş, paça-konç |
| 7 | `pose.fit.wave` | sağ kol yukarıda el sallama | omuz kaldırma, kol ağzı, askı |
| 8 | `pose.fit.cheer` | iki kol yukarı | omuz, üst etek ucu, şapka kenarı-kol |
| 9 | `pose.fit.bend` | öne eğilme (bel 60) | bel bölgesi yığını, kolye sarkması, uzun saç |
| 10 | `pose.fit.squat` | çömelme (diz 120) | diz iç bükümü, paça |
| 11 | `pose.fit.sleep_side` | yan yatış | şapka/saç-omuz, sırt parçası |
| 12 | `pose.fit.read` | iki el önde, baş 25 öne | sakal/çene-yaka, gözlük-kol |
| 13 | `pose.fit.look_up` | baş 35 geri | ense saçı-yaka/kapüşon/sırt |
| 14 | `pose.fit.look_side` | baş 60 yana | saç-omuz askısı, küpe-omuz |
| 15 | `pose.fit.reach` | iki kol önde uzanmış | sırt gerilmesi, kol-göğüs |
| 16 | `pose.fit.arms_crossed` | kollar göğüste kavuşuk | kol-gövde bastırma, kolye, bilezik |
| 17 | `pose.fit.twist` | bel 40 burkulma, kollar açık | bel yığını, çapraz askı |
| 18 | `pose.fit.jump` | zıplama tepe (dizler bükülü, kollar açık) | etek, `hem`/`dangle` uçları |
| 19 | `pose.fit.hands_hips` | eller belde | el-kalça, çanta gövdesi, alet kemeri |
| 20 | `pose.fit.hands_face` | eller yanak hizasında (foto pozu) | el-küpe/gözlük/şapka kenarı |

Poz verisi docs/36 poz anahtarı biçimindedir; yeni etkinlik animasyonu eklendiğinde en uç anahtarı bu listeyle kıyaslanır, listede karşılığı yoksa poz listesi sürümü artırılır.

### 6.4 Diğer testler

- **Birim:** ofset alanı yığma, sıkıştırma, kırpma/itme operatörleri, maske çözümü, jeodezik eğri, ağırlık fonksiyonu sürekliliği.
- **Özellik tabanlı:** rastgele geçerli seçim -> `resolve` her zaman sonlanır, eylem listesi belirlenimcidir, zorunlu slotlar doludur, çözülmemiş `ister` yoktur.
- **Matris tamlığı:** tüm parça çiftleri derleme zamanında taranır; tanımsız kesişim 0.
- **Performans:** 100 rastgele kombinasyon min cihaz profilinde derlenir; p95 <= 150 ms.
- **Görsel regresyon:** 24 altın kombinasyon x 4 açı; piksel farkı eşiği.
- **Kayıt:** kıyafet yuvası kaydet -> yükle -> `compileHash` aynı.

### 6.5 Kabul ölçütleri

1. Dikey dilim: 30 parçada oturma testi 0 hata (plan §10.1).
2. 1.0: 120 parçada oturma testi 0 hata; tüm temas sayfaları onaylı (G6).
3. Tanımsız çakışma 0; hiçbir kombinasyon oyuncuya yasak olarak gösterilmiyor.
4. Min cihazda 6 karakter birlikte bütçe içinde (docs/37).
5. Yeni parametre-ailesi parçası kod değişikliği olmadan eklenebiliyor (deneme: 1 JSON ile yeni tişört).
6. 4–6 yaş oynatma testinde çocuk gardıropta yardımsız kıyafet ve renk değiştiriyor.

## 7. Bağımlılıklar

| Doküman / sistem | İlişki |
|---|---|
| docs/12 | iskelet ve kemik listesi, kıyafet yuvası sayısı, Eğilim kozmetik ödülleri |
| docs/36 | poz anahtarı biçimi, eklem sınırları, ikincil hareket, yüz ifadeleri |
| docs/35 | palet atlası, pah ve stil kuralları, ten ve saç tonları |
| docs/14 | Resim Tahtası çizim verisi, palet kaydetme, damlalık |
| docs/20, docs/21 | NPC görünümü aynı derleyiciyle; hayvan vekilleri ve hayvan aksesuarları aynı sistemle |
| docs/22, docs/24, docs/26 | kıyafet tarifleri (1.0 Atölye; 1.1 Terzi), açılma kaynakları, koleksiyon sayfaları |
| docs/37, docs/38 | iskeletli karakter ve bellek bütçeleri |
| docs/47 | `CharacterPart`, `Character` şemaları |
| docs/48 | `content:build`, küçük resim hattı, stil doğrulayıcı |
| docs/49 | oturma testlerinin CI'daki yeri |
| `packages/geo` | ofset kabuk, süpürme, torna, kırpma ilkelleri |
| `tools/fit-tester`, `tools/geo-studio`, `tools/thumb-baker` | test, önizleme, ikon |

## 8. Yeni sabitler (öneri)

Hepsi dikey dilimde (G6) ölçümle doğrulanır; açılma dağılımı ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| Alt-birim (ab) tanımı | 1/16 birim = 1/256 hücre | planda tanımsızdı |
| Toplam boy / kafa yüksekliği | 308 / 124 ab | 2,48 kafa |
| Beden ölçü tablosunun tamamı | §3.2 | `bodyTableVer: 1` |
| Dinlenme pozu kol açısı | 45 derece | A-poz |
| Eklem sınırları | §3.2 | docs/36 ile ortak |
| Katman kalınlıkları | L1 1, L2 1, L3 2, L4 2 ab | yığma kuralıyla |
| Bolluk aralıkları | üst 0..6, alt 0..24, ceket 0..8, ayakkabı 0..4 | |
| Ceket altı bolluk sıkıştırması | 2 ab | |
| İç bacak ofset sınırı | 4 ab | |
| Dudak (lip) derinliği | 1 ab | |
| Ten maskesi kenar örtüşmesi | 2 ab | |
| Ofset alanı ızgaraları | kafa 32 x 24, gövde 24 x 16, uzuv 12 x 8 | 0..63 ab |
| Ek çerçeveler | `cene`, `gogus`, `kalcaYan_S/D`, `aura` | plana ek |
| Bölge bit sayısı | 24 | |
| Slot öncelikleri | §3.6 tablosu | |
| Saç sıkıştırma kalınlığı `c` | 3 ab | |
| Geçiş bandı `g` | 10 ab | |
| Kabarma oranı / tavanı | 0,25 / 5 ab | |
| Şapka oturma sınıfları | A..F (6) | |
| Şapka `seatDepth` / `tilt` | 20..90 ab / -10..+15 derece | |
| Gözlük cam mesafesi | 6 ab | |
| Sap koridoru | 6 x 3 ab | |
| Kulak oyuğu yarıçapı | 8 ab | |
| Kol geri çekme | 6 ab | bilezik/saat |
| Vekil eklem karışım bandı | 10 ab (omuz 14, kalça 12) | |
| `hem` ağırlık kuralı | ofset > 6 ab; en çok 0,6 | |
| Köşe başına etki | 2 | |
| Palet dizin aralığı | 0..63 | 48 ana + ten/saç/nötr |
| Ten tonu sayısı | 12 | |
| Desen parametre kümeleri | §3.9 | |
| Baskı alanı | 32 x 32 ab, 64 x 64 piksel | |
| Baskı atlası | 256 x 256, 16 yuva | |
| Karakter üçgen tavanı | LOD0 6.000, LOD1 2.000 | |
| Slot üçgen tavanları | §3.12 | |
| Derleme süresi | tam <= 150 ms, tek slot <= 40 ms | min cihaz |
| Önbellek | 24 parça, 6 kıyafet (bellek) | |
| Oturma testi eşikleri | M1 -0,1 ab; M2 2 ab; M4 3 ab; M5 2 ab; M6 0,5 ab | M2 plandan |
| İkili kombinasyon küme boyu | 260..340 | |
| Üçlü tam kapsama grupları | kafa 1.155, gövde 1.008 | |
| Temas sayfası | 8 açı x 4 poz, 256 px | plandan |
| 120 parçanın slot dağılımı | §3.14 | |
| Reçete ailesi sayısı | 42 | |
| Açılma kaynağı dağılımı | 24 / 40 / 20 / 16 / 8 / 12 | simülatörle doğrulanır |
