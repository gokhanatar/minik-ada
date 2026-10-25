# 61 — İlk 60 Dakika

> Kapsam: 1.0. Akışın tamamı çevrimdışıdır; hesap, ağ, izin istemi, bildirim, mağaza, ebeveyn kapısı ilk 60 dakikada **hiç görünmez**. Dikey dilim bu akışın ilk 30 dakikasını içerir. 1.5+ sürümünde akışa çevrim içi adım **eklenmez**; hesap istemi en erken ilk yaratımdan sonra ve ebeveyn alanından gelir.

## 0. Ürün sahibi kararı (İP-23): öğretici kısa

> Karar (kesin): "60 dakikalık öğretici uzun." Aşağıdaki §1-§8 akışı **bağlamsal ipuçlarının kaynağı** olarak kalır; zorunlu ray değildir. Yönlendirmeli öğretici **~8-10 dakika** sürer.

- **Çekirdek** (`tier: core`, sıralı, hepsi atlanabilir): şişe/ilk dokunuş, Ben panelinde ilk kıyafet, evi kutudan çıkar, ilk ek bina (Bahçe kutusu), 3 dekor koy + döndür + geri al, odun/taş topla. Geçersiz yerleşim ipucu tepkisel kalır (kendiliğinden belirir).
- **Çekirdek bitince** `hud.all` + `tut.core_done` yazılır: tüm temel HUD açılır (Kur, Ben, AS, Sikke, geri al, kamera, genel bakış (Defter bağlamsal ipucuyla açılır)...), foto düğmesi görünür, sesli yönlendirme köşe düğmesi kalkar.
- **Bağlamsal ipuçları** (`tier: context`): editör, araştırma, Kafe/ziyaretçi, parsel, foto, Pazar, arazi, Atölye/zanaat, Kütüphane, örnek ada. Oyuncu o yere/özelliğe ilk geldiğinde (adım koşulu doğru olunca) **tek seferlik** küçük resimli ipucu çıkar: halka + parmak hayaleti, yazısız. Hedef ekranda ve oyuncu meşgul değilken en çok 12 sn görünür, sonra kendiliğinden kapanır (atlandı sayılır); kapanan ipucundan sonra sıradaki en az 60 sn oynanan süre sonra çıkar. İsteğe bağlı görev olarak yapılırsa ödülü yine ödenir. Sıra dışı oynama bağlamsal adımları atlatmaz. Gezinme ipuçları (halka, kamera, sandık) çekirdekten sonra gelir.
- **Hiçbir girdi 3 sn'den uzun bloklanmaz** (`maxInputBlockMs` <= 3000); tüm adımlar ve "hepsini atla" (1 sn basılı tut) çalışır.
- **Sikke tek kaynak:** başlangıç Sikkesi `qst.tutorial.house_01` `onStart` hediyesidir (200). Sandık artık Sikke vermez (eski `tut.start.coins` 400 kalktı; çift verme yok).
- **Başlangıç adası:** yeni profile, öğretici açılışında bir kez 2 ağaç + 1 kaya konur (`tutorial.seedIsland`, bedelsiz, CP vermez); toplama adımı bunlarla yürür.
- **Sesli yönlendirme:** kayıtlı klip yok. Köşe düğmesi açılınca mırıltı çalar; açıkken her adım başında mırıltı, karakter işaret edince ünlem sesi çalar (`docs/adr/0009-sesli-yonlendirme-kayitsiz.md`).

Yeni adım tablosu (adım kimliğinin son iki hanesi sıradır):

| Katman | Adım | Tetik | Not |
|---|---|---|---|
| Çekirdek | `tut.arrive.bottle_01` | Açılış | Şişe; sis dağılır; CP 50; Ben düğmesi belirir |
| Çekirdek | `tut.self.outfit_05` | Şişeden sonra | Ben panelinde ilk kıyafet |
| Çekirdek | `tut.build.house_box_06` | Kıyafetten sonra | Ev kutusu; Kur, AS, Sikke belirir |
| Çekirdek | `tut.build.garden_07` | Evden sonra | İlk ek bina (Bahçe kutusu) |
| Çekirdek | `tut.place.decor_08` / `rotate_09` / `undo_11` | Bahçeden sonra | 3 dekor, döndür, geri al; `tut.place.invalid_10` tepkisel |
| Çekirdek | `tut.gather.wood_stone_12` | Dekordan sonra | Ağaç ve kayadan odun/taş; bitince `hud.all` |
| Bağlamsal | `tut.arrive.walk_02` / `camera_03` / `chest_04` | Çekirdek bitince | Halka, kamera, sandık (Sikkesiz) |
| Bağlamsal | `tut.upgrade.house_13`, `build.workshop_14`, `craft.bench_15`, `life.sit_16`, `craft.own_hint_17` | Ev var + toplama bitti / AS 3-4 / Atölye var | Yükseltme, Atölye, zanaat, oturma |
| Bağlamsal | `tut.create.*_18..22`, `photo.first_23`, `expand.parcel_24` | Atölye + AS 4 / AS 5 | Editör, foto, parsel |
| Bağlamsal | `tut.build.cafe_25`, `npc.*_26/27`, `quest.suggest_28` | AS 5 / Kafe var | Kafe, ziyaretçi, istek, defter |
| Bağlamsal | `tut.build.library_29`, `life.read_30`, `research.first_31`, `world.sample_island_32`, `next.silhouette_33` | AS 6 / Kütüphane var | Kütüphane, araştırma, örnek ada, sıradaki hedef |

## 1. Amaç ve ilkeler

İlk 60 dakika oyunun bütün fantezisini küçük ölçekte yaşatır: gel, giyin, kur, topla, yükselt, kendi nesneni yap, adını koy, fotoğrafını çek, adayı genişlet, bir sakin ağırla, araştır, başka bir adaya bak. Sonunda oyuncunun elinde AS 7, 6 parsel, 5 bina, en az bir kendi yaratımı ve görünür bir sıradaki hedef vardır.

İlkeler:

- **Yazısız öğretim (K18).** Her adım üç kanalla anlatılır: **ikon** (ne), **animasyon** (nasıl), **ses** (oldu mu). Cümle yoktur. İsteğe bağlı sesli yönlendirme kapalıyken de her adım anlaşılır.
- **Zamanlayıcı yok (K15).** Hiçbir adım bekletmez; her onay anında sonuç verir. Aşağıdaki dakikalar **hedef tempodur**, kural değil: adımlar süreyle değil **olayla** tetiklenir.
- **Çevrim içi yok (K0).** Örnek ada gezisi dahil her şey cihazdaki veriden çalışır.
- **Ray değil ipucu.** Öğretici, oyuncuyu kilitli bir koridora sokmaz. Her adım atlanır; atlayan oyuncu ilerlemeye devam eder.
- **3 saniye kuralı.** Hiçbir kutlama veya menü girdiyi 3 saniyeden uzun engellemez.
- **Her 2–5 dakikada bir anlamlı açılım** (`docs/06` §3.7).
- **Başarısızlık yok.** "Yanlış" sesi, başarısızlık ekranı, kaybedilen kaynak yok.

## 2. Kararlar

| Karar | İlk oturuma etkisi |
|---|---|
| K18, plan §5.4 | Öğretici = parmak hayaleti + karakterin hareketi yapması + nesnenin ipucu animasyonu; metinsiz derleme testi |
| K15 | İnşaat, yükseltme, zanaat, araştırma anında |
| K0, K12 | Ağ çağrısı 0; hesap ekranı yok |
| K14 | Yaş sorulmaz; mağaza ve dış bağlantı görünmez |
| K19 | Tüm ipuçları oyunun kendi ikon ve piktogramlarıyla |
| K20 | İlk yaratımda temel parçalar bedelsiz; "malzemem bitti" yaşanmaz |
| plan §3.16 | 6 zaman dilimi tablosu; her adım atlanabilir; hiçbir menü kilidi 3 sn'den uzun değil |
| plan §5.3 | Kademeli açılım: yeni oyuncuda yalnızca Kur ve Ben görünür; Dünya AS 8'de |
| plan §3.2 (G0) | "Aktif" profil, kümülatif süre: 10 dk: AS 3; 30 dk: AS 5, ilk yaratım, ilk fotoğraf, 5. parsel; 1 saat: AS 7, Kafe, ilk ziyaretçi, zanaat, Kütüphane L1, 6 parsel |
| plan §14 | İlk yaratım zorunlu değil ama yönlendirilmiş |

G0'da kapatıldı: plan §3.16 her adımı "parmak hayaleti + karakterin bizzat göstermesi + isteğe bağlı sesli yönlendirme (cümle yok, K18)" olarak tanımlar; bu dokümanda **cümle yoktur** (`docs/01` §5.2 satır 6).

## 3. Kurallar ve akışlar

### 3.1 Öğretim dili

| Kanal | Ne taşır | Örnek |
|---|---|---|
| İkon | Eylemin kimliği | "Döndür" ikonu dokununca kendi döner |
| Nesne ipucu | "Bana dokun" | Hedef nesne hafifçe sallanır, tabanında yumuşak halka atar |
| Parmak hayaleti | Jestin kendisi | Yarı saydam el, dokunma, sürükleme veya çimdik hareketini döngüyle gösterir |
| Karakter | Eylemin sonucu | Karakter hedefe bakar, işaret eder, gerekirse eylemi bizzat yapar |
| Ses | Onay ve yön | Geçerli yerleşimde "ding", mıknatısta "tık", yaklaşınca artan çıngırtı |
| Titreşim | Temas | Mıknatıs yakalama, onay, kutlama |
| Resimli balon | Hedef ve miktar | İstenen nesnenin render'ı + 1–5 nokta + ilerleme halkası |

Yasaklar: yazılı yönerge, ok karakteri, harf içeren ikon, karartılmış ekran üzerinde tek aydınlık düğme (ekran kilidi), zorunlu onay penceresi.

### 3.2 İpucu merdiveni

Her adım aynı merdiveni kullanır. Süreler oyuncunun **boşta kaldığı** süredir (oynanan zaman; oyun kuralı değil, arayüz gecikmesi).

| Basamak | Boşta süre | Ne olur |
|---|---|---|
| 0 | 0 sn | Hedef nesne ipucu animasyonunu oynar; görev balonu hedefin resmini gösterir |
| 1 | 6 sn | Parmak hayaleti jesti döngüyle gösterir |
| 2 | 14 sn | Karakter hedefe döner ve işaret eder; sesli yönlendirme açıksa kısa kayıtlı ses çalar |
| 3 | 25 sn | Kamera hedefi kadraja alacak kadar yumuşakça kayar (oyuncu jesti yoksa); atla ikonu bir kez zıplar |
| 4 | 45 sn | Karakter eylemi **kendisi yapmayı önerir**: hedefin üstünde "benim yerime yap" piktogramı (karakterin eli + nesne); dokunulursa karakter yapar |

Oyuncu herhangi bir komut verdiğinde merdiven sıfırlanır. Oyuncu başka bir şeyle meşgulse (yerleştiriyor, editörde, kamera çeviriyor) merdiven ilerlemez.

### 3.3 Arayüzün kademeli belirmesi

İlk karede HUD **boştur**. Her öğe ilk gerektiği anda, bir kez eylemini canlandırarak belirir.

| Öğe | İkon tanımı | Ne zaman belirir |
|---|---|---|
| Sesli yönlendirme anahtarı | Hoparlör geometrisi (koni + iki yay) | İlk karede köşede; bir kez hafifçe atar; pencere açmaz |
| Yakınlaş, uzaklaş, döndür düğmeleri | Büyüyen ve küçülen daire; dönen yay | Adım A3 |
| Ben | Karakter büstü | Adım A4 (sandıktan ayna çıkınca) |
| Kur | Açık karton kutu | Adım A6 (Ev kutusuna ilk dokunuş) |
| Onay ve iptal | Yeşil yuvarlak "oturan" şekil; gri "geri çekilen" şekil (renk + şekil + hareket) | İlk hayalet yerleşiminde |
| AS çubuğu | Ada silüeti içinde dolan bant | İlk CP kazancı (A1 veya A6) |
| Görev balonu | Hedefin resmi + ilerleme halkası | Adım A6 |
| Geri al, yinele | Geri saran şerit; ileri saran şerit | İlk yerleştirmeden sonra (B2) |
| Sikke göstergesi | Sikke modelinin render'ı | İlk Sikke kazancı (A4) |
| Malzeme şeridi | Malzeme render'ları | İlk toplama (B6) |
| İlham kavanozu | İçinde parıltı dolan kavanoz | İlk etkinlik (C3) |
| Foto düğmesi | Deklanşörlü küçük kamera | Adım D6 |
| Defter | Kapaklı defter | Adım E4 |
| Genel bakış düğmesi | Yukarıdan ada silüeti | İlk parsel açıldıktan sonra (D7) |
| Dünya | Balon ve ufuk | İlk oturumda **belirmez** (AS 8) |
| Mağaza, Ayarlar | Profil menüsü içinde | Ben panelinde küçük dişli; mağaza yalnızca ebeveyn kapısı ardında |

Kural: aynı anda en fazla 1 yeni HUD öğesi belirir; iki belirme arasında en az 20 sn oynanan süre.

### 3.4 Dakika dakika akış

Sütunlar: **Oyuncu** (ne yapar), **İkon**, **Animasyon** (öğretim), **Ses ve titreşim**, **Sonuç**.

#### 3.4.1 Blok A — 0.–5. dakika: geliş, karakter, ilk bina

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 0:00 | `tut.arrive.bottle_01` | Şişeye dokunur (ilk dokunuş) | Yok; dünya nesnesi | Sisli, soluk renkli ada; kıyıda şişe dalgayla sallanır, camı parlar; basamak 1'de parmak hayaleti dokunur | Dalga ambiyansı; şişe çıngırtısı; dokununca mantar "pop". Titreşim: tek kısa | "Vay!" 1: mektup (yazısız çizim), sis dağılır, renkler açılır. Keşif CP 50 |
| 0:30 | `tut.arrive.walk_02` | Kıyıdaki halkaya dokunur; karakter yürür (dokun-git) | Zeminde iç içe atan halka | Karakter kayıktan iner, bakınır; halka kumda atar; parmak hayaleti halkaya dokunur; karakter ayak izi bırakarak yürür | Kum adımı "pıf"; hedefe varınca "bling". Titreşim: varışta hafif | Dokun-git öğrenildi |
| 1:00 | `tut.arrive.camera_03` | Çimdikle veya düğmeyle yakınlaşır | Büyüyen daire (yakınlaş), küçülen daire (uzaklaş) | Uzakta parlayan sandık; iki parmak hayaleti çimdik açar; aynı anda yakınlaş düğmesi zıplar | Yakınlaşırken yumuşak "vuup"; sandık yaklaştıkça çıngırtı artar | Kamera öğrenildi. Koşul: yakınlık %20 değişti **veya** sandığa varıldı |
| 1:30 | `tut.self.chest_04` | Sandığa dokunur | Sandık (dünya nesnesi) | Kapak esneyerek açılır; içinden el aynası, kıyafetler ve Sikke kesesi fırlar; Ben düğmesi aynadan HUD'a uçar | Menteşe gıcırtısı, "pof", Sikke şıkırtısı. Titreşim: orta | Ben düğmesi; başlangıç Sikkesi (§8) |
| 1:45 | `tut.self.outfit_05` | Saç, saç rengi ve üst seçer; onaylar | Büst (Ben); raflarda gerçek parça render'ları; renk daireleri | Gardırop alttan açılır; karakter öne gelir; her seçimde parça karaktere "atlar", karakter döner; parmak hayaleti ilk rafı gösterir; 1 seçimden sonra onay şekli zıplar | Seçimde kumaş "fış"; renkte "plop"; onayda "ding" | "Vay!" 2: aynaya bakma. İlk kıyafet seti |
| 3:00 | `tut.build.house_box_06` | Kıyıya vuran karton kutuya dokunur; hayalet Ev'i yerleştirir; onaylar | Açık kutu (Kur); onay ve iptal şekilleri | Kutu dalgayla kıyıya vurur ve sallanır; dokununca Ev'in yarı saydam hayaleti parmağın 48 px üstünde belirir; taban geçerli yerde yeşil ışır; parmak hayaleti sürükler; onay şekli zıplar | Kutu "tok"; hayalet hareketinde yumuşak tık; geçerli yerde "ding"; onayda kutudan çıkma sesi dizisi. Titreşim: parça parça | "Vay!" 3: kutudan çıkma. Ev L1; 5 dekor tarifi kutudan fırlar; CP 150 -> AS 2; AS çubuğu belirir |

#### 3.4.2 Blok B — 5.–10. dakika: bahçe, dekor, toplama

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 5:00 | `tut.build.garden_07` | İkinci kutuyu (Bahçe) kendi yerleştirir | Kur; kutu | Yeni kutu kıyıya vurur; bu kez yalnızca basamak 0 ipucu (kutu sallanır) | Aynı kutu sesi, bir ton yüksek | Bahçe L1; CP 150 |
| 6:00 | `tut.place.decor_08` | Kur rafından 3 dekor seçip yerleştirir | Raf: gerçek model render'ları; "yeni" parıltısı | Alt sayfa yarım yükseklikte açılır; 5 dekor rafta zıplar; dokununca hayalet; yerleşince "pıt" zıplaması | Malzemeye göre: tahta "tık", taş "tok", saksı "tınk". Titreşim: hafif | 3 benzersiz dekor; CP 3 x 15; geri al düğmesi belirir |
| 6:45 | `tut.place.rotate_09` | Seçili nesneyi döndürür | Dönen yay | Bağlamsal halka açılır; döndür ikonu kendi döner; parmak hayaleti dokunur; nesne 90 derece esneyerek döner | Dönüşte "vırt"; oturunca tık | Döndürme öğrenildi |
| — | `tut.place.invalid_10` | (Yalnızca kendiliğinden olursa) geçersiz yere sürükler | Durum piktogramı (çarpışıp seken iki blok; dolu hücre taraması) | Taban kırmızı; çakışan hacim taralı; "en yakın geçerli yere kaydır" düğmesi (kayan blok) zıplar | Yumuşak "olmadı" tınısı; düzeltmede "ding". Titreşim: çift yumuşak | Geçerli ve geçersiz ayrımı; tek dokunuş düzeltme |
| 7:30 | `tut.place.undo_11` | Geri al'a dokunur (isteğe bağlı) | Geri saran şerit | Düğme belirirken bir kez kendi eylemini oynatır; dokununca son nesne geri sarılıp rafa döner | Geri sarma "fıırt" | Güven: her şey geri alınır |
| 8:00 | `tut.gather.wood_stone_12` | Ağaca ve kayaya dokunup odun ve taş toplar | Nesnenin üstünde malzeme render'ı | Ağaç ve kaya sallanır; dokununca karakter gider, 3 vuruşta toplar; malzemeler yay çizerek HUD şeridine uçar; boşalan nokta soluklaşır ve "dolan kavanoz" piktogramı gösterir | Balta "tak", kazma "tok"; toplamada "plop". Titreşim: her vuruşta hafif | Odun ve taş (§8); AS 3 |

#### 3.4.3 Blok C — 10.–20. dakika: yükseltme, Atölye, zanaat

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 10:00 | `tut.upgrade.house_13` | Ev'e dokunur; yükseltme önizlemesini görür; onaylar | Büyüyüp kat atan şekil (yükselt) | Ev'in üstünde yükselt piktogramı atar; dokununca yeni silüet hayalet olarak binanın üstünde belirir; gereken malzemeler resim olarak dizilir (dolu ve parlak); onay şekli zıplar | Önizlemede yükselen iki nota; onayda yay gerilmesi + "pof" + arpej | "Vay!" 4: silüet değişimi. Ev L2 (anında); yeni eylem açılır; CP 110 |
| 12:00 | `tut.build.workshop_14` | Kur kataloğunda dolan kutu silüetinden Atölye'yi kurar | Kutu silüeti -> dolu kutu | AS 3 kutlamasında Atölye kutusu resmi belirir; katalogda silüet dolar ve zıplar; eksik malzeme varsa soluk kontur, dokununca kamera kaynağa gider | Kutu sesi; eksik kaleme dokunuşta "buradayım" çıngırtısı kaynakta çalar | Atölye L1; CP 150 -> AS 4 |
| 15:00 | `tut.craft.bench_15` | Atölye'ye dokunur; bank tarifini seçer; onaylar; bankı yerleştirir | Tezgâh (zanaat); tarif rafında bank render'ı | Zanaat paneli binadan açılır; tarifte girdiler resimli; onayda malzemeler tezgâha uçar, bank esneyerek "çıkar" ve hayalet olarak ele gelir | Testere, çekiç, "ding" (toplam <= 2 sn). Titreşim: orta | Bank (anında); CP 15 |
| 17:00 | `tut.life.sit_16` | Banka dokunur; karakter oturur | Nesnenin üstünde etkileşim noktası piktogramı (oturan figür) | Karakter yürür, oturur, esner; İlham kavanozu belirir ve parıltı dolar | Memnun mırıltı; kavanozda "şıng" | İlk İlham; etkinlik kavramı |
| 18:30 | `tut.craft.own_hint_17` | (İpucu) Atölye tezgâhındaki parlayan parçaları fark eder | Bloklardan kurulan küçük şekil (editör kapısı) | Tezgâhın üstünde üç temel parça kendiliğinden birleşip ayrılır; AS 4'te kilit silüeti dolar | Yumuşak mıknatıs "tık tık" | Editör kapısı açık |

#### 3.4.4 Blok D — 20.–30. dakika: ilk yaratım, ad, fotoğraf, parsel

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 20:00 | `tut.create.enter_18` | Atölye'den Yaratım Editörü'ne girer; bir İlham kartı seçer veya boş başlar | Editör kapısı; resimli İlham kartları (tabela, çardak) | Kamera tezgâha iner; izole sahne açılır (Kolay Yapı); iki kart ve bir boş zemin rafta | Sahne geçişinde kâğıt katlanma sesi | Editör: 6 düğme; bedelsiz temel parçalar |
| 20:30 | `tut.create.snap_19` | İlk iki parçayı birbirine takar | Parça rafı; mıknatıs | Rafta ilk parça zıplar; sürüklenince zemin soketi parlar; ikinci parçada uyumlu soketler karşılıklı atar; mıknatıs yakalayınca parça yerine "çekilir" | Yakalamada "tık"; oturmada malzeme sesi. Titreşim: yakalamada keskin kısa | Soket ve mıknatıs öğrenildi |
| 22:00 | `tut.create.build_20` | 6–10 parça ekler; renk değiştirir | Renk daireleri; bütçe göstergesi (dolan kutu) | Kart seçildiyse hedef silüet soluk kılavuz olarak durur (uymak zorunlu değil); 6. parçada bitir şekli belirir | Her parçada yükselen pentatonik nota | Yaratım gövdesi; bütçe göstergesi tanındı |
| 25:00 | `tut.create.name_21` | Bitir'e dokunur; 3 piktogramla amblem seçer (isteğe bağlı yazı) | Bayraklı onay (bitir); amblem rafı; küçük klavye ikonu (isteğe bağlı) | Piktogramlar üç yuvaya zıplayarak oturur; en az 1 piktogramla onay canlanır | Damga "pat"; onayda çekiç vuruşları | "Vay!" 6: plaka çakılır. Yaratım pişirilir; CP 80 (AS 4'te) |
| 26:00 | `tut.create.place_22` | Yaratımı adaya yerleştirir | Yaratımın küçük resmi (gerçek render) | Editörden çıkışta yaratım hayalet olarak elde; yerleşince karakter alkışlar; Atölye rafında yaratımın küçük resmi parlar (plan rafı ipucu) | Yerleşim sesi + kısa alkış | CP 20; plan kavramının ilk izi |
| 27:00 | `tut.photo.first_23` | Foto düğmesine dokunur; deklanşöre basar | Deklanşörlü kamera; büyük deklanşör | Foto düğmesi belirir ve bir kez "çekim" yapar; foto modunda kadraj yaratım + karakter olarak hazır; arayüz gizlenir; deklanşör atar | Deklanşör; kâğıt kayması. Titreşim: keskin tek | "Vay!" 14: kart oyun içi albüme. Foto görevi CP 40. Dışa paylaşım **sunulmaz** |
| 28:30 | `tut.expand.parcel_24` | Sınırdaki sisli parsellerden birini seçer; onaylar | Parsel silüeti; keşif işareti piktogramı (enkaz, kayalık, antik taş) | AS 5 kutlamasında ada kenarları parlar; seçilebilir parseller sis üstünde kontur olarak atar; keşif işareti olan parsel işaretini gösterir; maliyet resimli | Rüzgâr, karo dalgası, açık akor. Titreşim: dalga | "Vay!" 5: sis kalkar. 5. parsel; keşif işareti -> tarif + CP 50; genel bakış düğmesi belirir |

#### 3.4.5 Blok E — 30.–45. dakika: Kafe, ziyaretçi, öneriler

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 31:00 | `tut.build.cafe_25` | Kafe'yi kurar | Kur; kutu | Katalogda Kafe kutusu dolar; yalnızca basamak 0 ipucu | Kutu sesi | Kafe L1; CP 150 |
| ~32:00 | (senaryo) | İlk gün batımını ve gece ışıklarını izler | — | Bkz. §3.8 | Akşam müzik katmanı | "Vay!" 7 ve 8 (engellemez) |
| 34:00 | `tut.npc.visitor_26` | Tekneyle gelen ziyaretçiye dokunur | Ziyaretçinin başının üstünde resimli balon | Ufukta yelkenli; kıyıya yanaşır; ziyaretçi el sallar; balonda istenen nesnenin render'ı + 1 nokta + ödül resmi | Tekne çanı; mırıltı selamı | "Vay!" 9. İlk sakin ve istek |
| 36:00 | `tut.npc.request_27` | İstenen nesneyi yerleştirir veya zanaatla yapar | Balondaki nesne; ilerleme halkası | Görev balonu isteği gösterir; nesne yerleşince halka dolar; ziyaretçi sevinçle zıplar; Sikke ve tarif kartı ziyaretçiden oyuncuya uçar | Sevinç mırıltısı; Sikke şıkırtısı; tarifte kâğıt "fırt" | Sikke; yeni tarif; CP 40. Reddetmek mümkün: balona basılı tut -> "şimdi değil" |
| 39:00 | `tut.quest.suggest_28` | Defter'i açar; 3 öneriye bakar; istediğini iğneler veya kapatır | Kapaklı defter; iğne | Defter düğmesi belirir; içinde 3 resimli kart rafta **sakin** durur (yanıp sönmez); birine dokununca iğne batar; kapatınca hiçbir şey olmaz | Sayfa çevirme; iğnede "tık" | Öneri kavramı: istersen. İlk koleksiyon sayfası görünür |
| 40:00–45:00 | (serbest) | İkinci istek, birkaç dekor, ikinci yaratım | — | Yönlendirme yok; yalnızca tek görev balonu | — | AS 6 |

#### 3.4.6 Blok F — 45.–60. dakika: Kütüphane, araştırma, örnek ada, sıradaki hedef

| Dk | Adım | Oyuncu | İkon | Animasyon | Ses ve titreşim | Sonuç |
|---|---|---|---|---|---|---|
| 45:00 | `tut.build.library_29` | Kütüphane'yi kurar | Kur; kutu | AS 6 kutlamasında Kütüphane kutusu belirir | Kutu sesi | Kütüphane L1; CP 150 |
| 48:00 | `tut.life.read_30` | Kitaplığa dokunur; karakter okur | Açık kitap (etkileşim noktası) | Karakter kitabı alır, sayfa çevirir; kavanoza parıltı akar | Sayfa hışırtısı; "şıng" | İlham; okuma etkinliği |
| 50:00 | `tut.research.first_31` | Araştırma ağacından bir dal seçer; onaylar | Dallanan ağaç; her dalın ucunda açacağı aracın **canlanan** ikonu | Ağaç Kütüphane'den açılır; kademe I düğümleri atar (`docs/65`); her ikon kendi eylemini oynatır (kavisli parça ailesi: çubuk eğilir; canlandırma: parça sallanıp zıplar; desen çeşidi: yüzeye puanlar serpilir); İlham maliyeti kavanoz resmiyle | Seçimde çan; onayda "açılma" arpeji | İlk araştırma (anında); yeni araç veya parça ailesi |
| 53:00 | `tut.world.sample_island_32` | İskeleye gelen davet şişesine dokunur; örnek adayı gezer; ev ikonuyla döner (atlanır) | Davet şişesi (dünya nesnesi); ev (dön) | Küçük bir şişe kıyıya vurur, içinde minik ada resmi; dokununca kamera yükselir, bulut geçişiyle örnek ada açılır; arayüzde yalnızca kamera, foto ve ev düğmesi | Bulut geçişinde rüzgâr; örnek adanın kendi müzik katmanı | İlk "başka ada" hissi; salt-okunur ziyaret modu; isteğe bağlı İlham iğnesi (`docs/07` §3.6) |
| 57:00 | `tut.next.silhouette_33` | Sıradaki parselin silüetini ve eksiklerini görür | Parsel silüeti + eksik kalem resimleri; iğne | Dönüşte ada kenarında bir sonraki parsel konturu atar; görev balonu eksikleri gösterir; karakter ufka bakar | Tek uzun nota | Oturum durağı: sıradaki hedef belli. AS 7 |

### 3.5 Blok özeti

| Dakika | Öğrenir | Açılır / ödül | Devam nedeni |
|---|---|---|---|
| 0–5 | Dokunma, dokun-git, kamera, yerleştir-onayla | Ev L1, 5 dekor tarifi, ilk kıyafet seti, AS 2 | Ada boş; doldurma isteği |
| 5–10 | Hayalet, geçerli ve geçersiz durum (renk + piktogram), döndürme, geri al, toplama | Bahçe L1, AS 3, Sikke, odun, taş | İlk yükseltme görünür |
| 10–20 | Yükseltme önizlemesi, resimli maliyet, tarif, zanaat, etkinlik ve İlham | Ev L2, Atölye L1, bank, AS 4 | "Kendi nesnen" ipucu |
| 20–30 | Editör temeli, soket ve mıknatıs, bütçe, amblem, plan izi, foto, parsel seçimi | İlk yaratım, ilk fotoğraf, 5. parsel, AS 5, foto modu | Yeni alan boş |
| 30–45 | Sakin, resimli istek, reddetme, öneriler, Defter | Kafe L1, ilk ziyaretçi, tarif, Sikke akışı, AS 6 | İsteğin ödülü tarif |
| 45–60 | Araştırma, İlham harcama, başka adalar, sıradaki hedef | Kütüphane L1, ilk araştırma, 6. parsel (oyuncu açarsa), AS 7 | Yarım proje ve görünür silüet |

### 3.6 CP ve kaynak bütçesi

Değerler `docs/06` §8 önerileridir; ekonomi simülatörüyle doğrulanır. AS eşikleri `50 * n^1.8` (n <= 20 bölgesi; n > 20 için `docs/24` §3.3): AS 2 = 174, AS 3 = 361, AS 4 = 606, AS 5 = 906, AS 6 = 1.182, AS 7 = 1.494 (AS 6 ve 7 için ilk saat çarpanı x0,94 / x0,90).

| Blok | CP kalemleri | Blok toplamı | Kümülatif | AS |
|---|---|---|---|---|
| 0–5 | Şişe keşfi 50 + Ev 150 | 200 | 200 | 2 |
| 5–10 | Bahçe 150 + 3 dekor 45 | 195 | 395 | 3 |
| 10–20 | Ev L2 110 + Atölye 150 + bank 15 | 275 | 670 | 4 |
| 20–30 | Yaratım 80 + yerleşim 20 + foto 40 + parsel keşfi 50 + 5 dekor 75 | 265 | 935 | 5 |
| 30–45 | Kafe 150 + 2 istek 80 + 4 dekor 60 + 2. yaratım 90 + yerleşim 20 | 400 | 1.335 | 6 |
| 45–60 | Kütüphane 150 + istek 40 + 6. parsel keşfi 50 + Bahçe L2 110 + 3 dekor 45 | 395 | 1.730 | 7 |

Pay: AS 5'te 29 CP, AS 7'de 236 CP (AS 7 eşiği 1.494). AS 5'te pay dardır; simülatörde "yavaş oyuncu" profili (dekorların yarısını yerleştiren) AS 7'ye en geç 75. dakikada ulaşmalıdır (§8).

Kaynak garantileri:

| Kural | Açıklama |
|---|---|
| Bedelsiz kutular | Ev ve Bahçe kutuları bedelsizdir (kıyıya vurur) |
| Başlangıç Sikkesi | Sandıktan çıkar; Atölye ve ilk parselin Sikke maliyetini karşılayacak düzeyde (§8) |
| Öğretici karşılanabilirliği | İlk oturumdaki her maliyet (Ev L2, Atölye, bank, 5. parsel, Kafe, Kütüphane), o ana kadar akışta kazanılan kaynakların en fazla %70'ini ister (§8; simülatör) |
| Tıkanma imkânsız | Kaynak noktaları emek sayacıyla dolar; yoksulluk tabanı (`docs/06` §3.8) |
| İlk araştırma | İlham maliyeti, bank + okuma + 1 yaratımdan gelen İlham'ın altında (§8) |
| İlk yaratım | Yalnızca bedelsiz temel parçalarla tamamlanabilir |

### 3.7 Atlama ve ilerleme kuralları

| Kural | Açıklama |
|---|---|
| Adım atlama | Görev balonuna basılı tut veya atla ikonuna (öne sıçrayan figür) dokun: o adımın ipuçları susar, adım `skipped` olur |
| Atlanan hedef | Hedef kaybolmaz; Defter'de öneri olarak kalır; ödülü sonradan yapınca aynen verilir |
| Hepsini atla | Atla ikonuna 1 sn basılı tut: tüm öğretici ipuçları susar; HUD'un tamamı (o AS'de açık olanlar) hemen belirir. Ayarlar'dan yeniden açılır |
| Bağımlılık | Adımlar birbirine değil **duruma** bağlıdır: Atölye adımı "AS >= 3 ve Atölye yok" koşuluyla başlar; "Ev L2 adımı bitti" koşuluyla değil |
| Sıra dışı oynama | Oyuncu bir şeyi ipucundan önce kendi yaparsa adım sessizce `done` olur; ipucu hiç oynamaz |
| Yaratımı atlama | İlk yaratımı atlayan oyuncu AS 5'e dekor ve binalarla ulaşır; editör kapısı Atölye'de açık kalır |
| Fotoğrafı atlama | Foto düğmesi yine belirir; görev öneri olarak kalır |
| Örnek adayı atlama | Davet şişesi iskelede kalır; Dünya sekmesi AS 8'de yine açılır |
| Engelleme | Hiçbir adım başka bir menüyü, düğmeyi veya eylemi kilitlemez |

### 3.8 Gün evresi senaryosu (ilk oturum)

Standart döngü 40 dakikadır ve gerçek saate bağlı değildir (K16). İlk oturumda "Vay!" 7 ve 8'in kaçmaması için tek seferlik bir senaryo uygulanır:

| Kural | Değer |
|---|---|
| Başlangıç | Sabah; gün evresi saati **gündüzde tutulur** |
| Serbest bırakma | "İlk parsel açıldı" olayı **veya** oynanan 35. dakika (hangisi önce gelirse) |
| Gün batımı | Serbest bırakmadan 2 dk sonra başlar; yalnızca ada görünümündeyken (editördeyse çıkışa kadar bekler) |
| Sonrası | Standart evre süreleriyle sürer (§8) |
| Okunabilirlik | Gece renk eğrisi etkileşimli nesneleri karartmaz; seçili nesne ve hayalet her evrede aynı parlaklıktadır (`docs/35`) |

Bu senaryo bir zamanlayıcı değildir: oyuncuyu bekletmez, hiçbir eylemi geciktirmez; yalnızca görsel evrenin ne zaman değişeceğini belirler.

### 3.9 İlk oturumda bilinçli olarak olmayanlar

| Yok | Neden |
|---|---|
| Ad veya yaş sorma ekranı | K14; ada adı ve amblemi sonra, isteyince |
| Hesap, giriş, ağ | K0 |
| İzin istemleri (bildirim, takip, fotoğraf galerisi) | Bildirim yok; galeriye kayıt ebeveyn kapısı ardında ve ilk oturumda sunulmaz |
| Mağaza, fiyat, Kurucu Paketi teklifi | K14; çocuğun gördüğü HUD'da mağaza yok |
| Ebeveyn kapısı | Hiçbir adım gerektirmez |
| Dışa paylaşım önerisi | `docs/07`: paylaşım ödülsüz ve kapı ardında |
| İnci | Yalnızca mağazada görünür; ilk oturumda kazanım sunumu yok |
| Serbest ve Usta Yapı araçları | Araştırmayla gelir |
| Arazi düzenleme, hayvan, Pazar, plan rafı arayüzü | `docs/62` |
| Yükleme ekranı, logo duvarı | Ada kendisi belirir; oyun logosu denizin üstünde 1.5 sn, engellemez |
| Sayaç, saat, "yakında hazır" | K15 |

### 3.10 Yaş katmanına göre tempo

Akış aynıdır; yalnızca hız ve ipucu kullanımı değişir (`docs/04`).

| Katman | Beklenen süre (Blok A–D) | Beklenen süre (tamamı) | Tipik fark |
|---|---|---|---|
| 4–7 | 35–50 dk (birden çok oturuma yayılır) | 80–120 dk | Basamak 1–2 ipuçlarını sık kullanır; düğmeyle kamera; amblemle adlandırma; ilk yaratımda çok vakit geçirir |
| 8–14 | 25–35 dk | 55–70 dk | İpuçlarının çoğunu görmeden yapar; ikinci yaratımı erken dener |
| 15+ | 20–30 dk | 45–60 dk | Adım atlar; etiketleri okur; editörde derinlik arar |

Oturum yarıda kesilirse (4–7 yaş için olağan) akış kaldığı **durumdan** sürer; "kaldığın yer" balonu sıradaki hedefi gösterir (`docs/07` §3.7).

## 4. Veri

Öğretici adımı tanımı (içerik; şema `docs/47`'ye `TutorialStep` olarak eklenir). Adım kimlikleri öğretici verisinde geçer; kodda içerik kimliği yasağı öğretici verisi için geçerli değildir.

```json
{
  "id": "tut.build.house_box_06",
  "ver": 1,
  "targetMinute": 3,
  "startWhen": { "all": [ { "type": "flag", "key": "tut.self.outfit_05", "in": ["done", "skipped"] }, { "type": "building_count", "asset": "bld.home.house_01", "eq": 0 } ] },
  "doneWhen": { "type": "building_count", "asset": "bld.home.house_01", "gte": 1 },
  "spawn": { "kind": "gift_box", "asset": "bld.home.house_01", "at": "shore_anchor_1" },
  "reveals": ["hud.build", "hud.confirm_cancel", "hud.quest_balloon"],
  "hints": [
    { "afterIdleSec": 0, "kind": "object_wiggle", "target": "gift_box" },
    { "afterIdleSec": 6, "kind": "ghost_finger", "gesture": "tap_then_drag", "target": "gift_box" },
    { "afterIdleSec": 14, "kind": "character_point", "voice": "voice.tut.place_box_01" },
    { "afterIdleSec": 25, "kind": "camera_nudge" },
    { "afterIdleSec": 45, "kind": "offer_do_it_for_me" }
  ],
  "balloon": { "image": "bld.home.house_01", "progress": { "of": 1 } },
  "celebration": "wow.first.unbox_03",
  "skippable": true,
  "maxInputBlockMs": 3000,
  "network": false
}
```

Oyuncu durumu:

```json
{
  "tutorial": {
    "steps": {
      "tut.arrive.bottle_01": "done",
      "tut.arrive.walk_02": "done",
      "tut.arrive.camera_03": "skipped",
      "tut.build.house_box_06": "active"
    },
    "allHintsMuted": false,
    "revealedHud": ["hud.self", "hud.build", "hud.confirm_cancel"],
    "firstSessionDayHold": true
  }
}
```

Adım durumları: `locked` (koşul sağlanmadı) -> `active` -> `done` | `skipped`. `skipped` adım, `doneWhen` koşulu sonradan sağlanınca `done` olur.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Öğretici ortasında uygulama kapanır | Arka plan, çökme | Adım durumu komut günlüğünde; adımlar duruma bağlı | Yüklemede `active` adım | Aynı adım basamak 0'dan sürer; verilmiş ödül yeniden verilmez |
| Kutu yerleştirilemeyecek yerde | Oyuncu başlangıç parsellerini doldurdu | Kutu envanterde bekler; geçerli hücre yoksa "sakla" önerisi | Geçerli hücre sayısı 0 | Görev balonu bir dekoru saklamayı gösterir |
| Oyuncu başlangıç Sikkesini dekora harcar, Atölye'ye yetmez | Serbest harcama | Karşılanabilirlik kuralı; istek ve keşif Sikke verir | `TIKALI_KAYNAK` (`docs/06`) | Balon Sikke kaynağını (istek, keşif) gösterir |
| Oyuncu Ev'i siler | Kazara | Bina silme onay ister; Geri Dönüşüm Kutusu | — | Geri al veya kutudan geri yükle |
| Hayalet parmağın altında kalır | Küçük ekran | Hayalet 48 px yukarıda; kenar otomatik kaydırma | — | — |
| Çocuk çimdik yapamaz | Motor beceri | Düğmeler; A3 koşulu "sandığa varıldı" ile de geçer | A3 basamak 3'e ulaşma | Adım kendiliğinden tamamlanır |
| Oyuncu editörde kaybolur | Çok düğme | Kolay Yapı, 6 düğme; "Kolay Yapı'ya dön" ipucu | 30 sn yalnızca geçersiz deneme | Basamak 4: karakter bir parçayı takar |
| Desteksiz parçayla "Bitir" | UNSUPPORTED | Kolay Yapı'da otomatik destek | — | Taslak kaydedilir; mor hayalet + tek dokunuş düzeltme |
| Amblem seçmeden çıkış | Vazgeçme | Yaratım taslak olarak saklanır | Yarım proje adayı | Dönüş balonu |
| İlk fotoğraf galeri izni ister | Yanlış uygulama | İlk fotoğraf yalnızca oyun içi albüme | Test: izin istemi sayısı 0 | — |
| Örnek ada verisi eksik veya bozuk | Paket hatası | İçerik derlemesinde doğrulama | Yükleme hatası | Adım `skipped`; davet şişesi görünmez; oturum sürer |
| Gün batımı editördeyken başlar | Senaryo | Geçiş ada görünümüne bekletilir | — | — |
| Gece karanlığında çocuk nesneleri seçemez | Renk eğrisi | Etkileşimli nesne parlaklık tabanı | T-A gözlemi | Gece eğrisi açılır (`docs/35`) |
| İpucu oyuncunun eylemini keser | Merdiven zamanlaması | Merdiven komutla sıfırlanır; meşgulken ilerlemez | Oynatma testi | — |
| Oyuncu "hepsini atla"dan sonra kaybolur | Yetişkin hızı | Kilitli silüetler ve tek görev balonu kalır | İlk 15 dk'da bina < 2 | Ayarlar'da ipuçlarını açma satırı bir kez işaretlenir |
| İki HUD öğesi aynı anda belirir | AS artışı + adım | Belirme kuyruğu, 20 sn aralık | UI testi | — |
| Ziyaretçi isteği oyuncuda olmayan tarifi ister | İstek havuzu | İlk istek havuzu yalnızca sahip olunan tariflerden | Doğrulayıcı | — |
| Min cihazda kutudan çıkma takılır | Parçacık + kamera | Bütçe | Kare süresi | Azaltılmış profil |

## 6. Test ve kabul ölçütleri

- **İlk 60 dk botu (başsız):** §3.4'teki 33 adımı sırayla tamamlar; her blok sonunda AS hedefi tutar (§3.6); toplam ağ çağrısı 0; izin istemi 0.
- **Metinsiz derleme:** aynı bot ve T-A insan testi `empty` dil paketiyle tamamlanır; yazıya bağımlı kalan her ekran hata sayılır.
- **Sıfır zamanlayıcı:** akış boyunca oyuncuya gösterilen sayaç, saat veya bekleme göstergesi 0; bina, yükseltme, zanaat, araştırma komutlarının sonucu aynı karede durumdadır.
- **3 saniye kuralı:** otomatik ölçüm; hiçbir adımda girdi engelleme > 3.000 ms.
- **Atlama:** her adımın tek tek atlandığı 33 senaryo + "hepsini atla" senaryosu; tümünde bot AS 7'ye ulaşır.
- **Sıra dışı bot:** adımları karışık sırayla (önce toplama, sonra Ev) yapan bot takılmaz; ipuçları yanlış hedef göstermez.
- **Yavaş oyuncu profili:** dekorların yarısını yerleştiren bot AS 7'ye en geç 75. dakikada ulaşır.
- **Kesinti:** her adımda süreç öldürme; yeniden açılışta adım durumu tutarlı, ödül çift verilmez.
- **Çocuk oynatma testi (T-A):** 5 çocuktan >= 4'ü ilk binayı, kıyafet değişimini ve ilk Kolay Yapı yaratımını yardımsız tamamlar (kapı koşulu).
- **Genel oynatma testi:** 8 oyuncudan >= 6'sı yönlendirmesiz ikinci yaratımını yapar (kapı koşulu).
- **"Vay!" kapsaması:** bot 1, 2, 3, 4, 5, 6, 9, 14 numaralı anları tetikler; senaryo nedeniyle 7 ve 8 de oynar.
- **Açılım aralığı:** ilk 60 dakikada anlamlı açılımlar arası süre <= 8 dk (bot izinden).
- **HUD:** aynı anda beliren yeni öğe sayısı <= 1; ilk karede HUD öğesi sayısı 1 (sesli yönlendirme anahtarı).
- **Performans:** akış boyunca min cihazda 30 fps; soğuk açılıştan şişeye dokunulabilir ana <= 5 sn.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/02` | "Vay!" anları |
| `docs/04` | Yaş katmanları, T-A protokolü |
| `docs/06` | Çekirdek döngü, CP değerleri, tıkanma kuralları |
| `docs/07` | Dönüş balonu, İlham iğnesi, örnek adalar |
| `docs/10`, `docs/11` | Bina AS şartları ve maliyetleri |
| `docs/09` | Parsel açma maliyeti ve keşif işaretleri |
| `docs/14`, `docs/15` | Editör, Kolay Yapı, soket, destek |
| `docs/18`, `docs/19` | Kamera düğmeleri, jest alternatifleri, hayalet ofseti |
| `docs/20` | İlk ziyaretçi ve istek havuzu |
| `docs/22`, `docs/23`, `docs/24` | Zanaat, kaynak noktaları, ekonomi |
| `docs/27` | Görev balonu, öneriler, koşul dili |
| `docs/31` | Foto modu, oyun içi albüm |
| `docs/34`, `docs/35`, `docs/36` | Ses, sanat, animasyon |
| `docs/49` | İlk 60 dk botu |
| `docs/62` | Sonraki oturumlar |

## 8. Yeni sabitler (öneri)

Ekonomi değerleri simülatörle doğrulanacaktır; bina AS şartlarının sahibi `docs/10`'dur.

| Ad | Değer | Açıklama |
|---|---|---|
| Adım sayısı | 33 (`tut.*`) | §3.4 |
| `tut.hint.idle_sec` | 0, 6, 14, 25, 45 | İpucu merdiveni basamakları (boşta süre; arayüz gecikmesi) |
| `tut.hud.reveal_min_gap_sec` | 20 | İki HUD öğesinin belirmesi arasındaki oynanan süre |
| `tut.skip_all.hold_ms` | 1000 | "Hepsini atla" basılı tutma süresi |
| `tut.camera.pass_zoom_delta` | %20 | A3 adımının geçme koşulu |
| `tut.start.coins` | (kalktı) | İP-23: Sikke tek kaynaktan, `qst.tutorial.house_01` `onStart` 200; sandık Sikke vermez |
| `tut.start.decor_recipes` | 5 | Ev kutusundan çıkan tarifler (plan: "5 dekor") |
| `tut.gather.first_yield` | odun 6, taş 6 | İlk toplama hedefi |
| `tut.affordability_max_share` | 0.7 | İlk oturum maliyetlerinin kazanılan kaynağa oranı üst sınırı |
| `tut.first_research.cost` | 30 İlham | Bank 10 + okuma 15 + yaratım 10 = 35 İlham varsayımıyla |
| `tut.slow_player.as7_max_min` | 75 | Yavaş oyuncu profilinin AS 7'ye ulaşma üst sınırı |
| Bedelsiz kutular | Ev, Bahçe | Kıyıya vuran hediye kutuları |
| İlk oturum bina AS şartları | Ev 1, Bahçe 1, Atölye 3, Kafe 5, Kütüphane 6 | G0'da kapatıldı: `docs/10` §3.2 ile aynı |
| Editör kapısı | AS 4 | Yaratım Editörü'nün açıldığı seviye |
| Foto modu | AS 4–5 (ilk yaratım sonrası) | Plan: 20–30. dakikada |
| İlk parsel | AS 5 | Plan: "ilk parsel (5.)" 30. dakikada |
| Gün evresi süreleri | Gün doğumu 5, gündüz 18, gün batımı 5, gece 12 dk | Toplam 40 dk (K16); G0'da kapatıldı: sahibi `docs/08` §3.12 |
| `day.first_session.hold_until` | İlk parsel olayı veya oynanan 35. dk | İlk oturum senaryosu |
| `day.first_session.sunset_delay_min` | 2 | Serbest bırakmadan gün batımına |
| Davet şişesi | İlk örnek ada gezisi için tek seferlik dünya nesnesi | Dünya sekmesi AS 8'de açıldığı için (bkz. `docs/01` §5.2 satır 8) |
| "Benim yerime yap" | Basamak 4 piktogramı | Karakterin adımı oyuncu adına yapması |
| Yaş katmanı süre beklentileri | 4–7: 80–120 dk; 8–14: 55–70 dk; 15+: 45–60 dk | Oynatma testleriyle ayarlanır |
| Logo gösterimi | 1.5 sn, engellemez | Açılışta denizin üstünde |
