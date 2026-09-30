# 34 — Ses

> Kapsam: 1.0 — 7 veri yolu, katmanlı müzik, ambiyans, malzemeye göre yerleştirme sesleri, doğrulayıcı durum sesleri, mırıltı dili, Türkçe sesli yönlendirme, ses bütçeleri. 1.1–1.2 — Ezgi Kutusu (oyuncunun pentatonik sıralayıcısı; aynı müzik çalıcıyı kullanır), yeni mevsim/etkinlik katmanları, ek dil ses paketleri. 1.5+ — ses paketlerinin CDN'den inmesi (aynı biçim). 2.0 — biyom ambiyansları.

## 1. Amaç ve ilkeler

1. **Oyuncak hissi.** Her dokunuş ses verir (tasarım sütunu 3). Nesneler malzemesine göre tıklar, toklar, çınlar; ardışık yerleştirmeler bir melodi gibi tırmanır.
2. **Ses ikinci kanaldır, tek kanal değil.** Oyun sessiz eksiksiz oynanır; her sesin görsel karşılığı vardır (`docs/44` §3.6). Ama okumayan çocuk için ses, yazının yerini tutan ana yardımcıdır (K18).
3. **Yormayan müzik.** Tekrar yorgunluğu önlenir: katmanlar, varyasyon, sessizlik pencereleri. Hiçbir müzik parçası aynı biçimde art arda iki kez çalmaz.
4. **Sakin ve güvenli.** Ani yüksek ses, tiz uyarı, "yanlış" zili yok. Başarısızlık sesi yerine yumuşak "olmadı" tınısı.
5. **Veriyle genişler.** Yeni ses = veri dosyası + ses varlığı; kod değişmez (tasarım sütunu 6). Ses olayları `core` olaylarına abonedir; `core` sesi bilmez.
6. **Mobil bütçe.** Eşzamanlı ses, bellek ve CPU bütçeleri sayısaldır (§3.10).
7. **Koddan üretim.** Ekipte ses tasarımcısı yoktur: efektler ve çalgılar parametrik sentezle üretilir (`tools/sfx-forge`), müzik nota verisidir. Yalnız sesli yönlendirme insan kaydıdır.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| Plan §6 Ses | 7 veri yolu (müzik, ambiyans, UI, inşa, karakter, çevre, etkinlik), ayrı kaydırıcılar; katmanlı müzik: temel + bölge + gün evresi + etkinlik; malzemeye göre yerleştirme sesi; Müzik Stüdyosu katman seçimi |
| K18 Metinsiz oynanabilirlik | isteğe bağlı sesli yönlendirme (kısa, kayıtlı, dil paketinde); her doğrulayıcı durumunun kendine özgü sesi ve titreşim deseni |
| K17 / plan §5.5 | sesli yönlendirme ve karakter sesleri dil paketinde; karakterler "mırıltı dili" konuşur, seslendirme çevirisi gerekmez |
| K15 Zamanlayıcı yok | "hazır oldu", "bitti" bildirim sesi yok; geri sayım sesi yok |
| K16 Gün/gece | gün evresi müzik ve ambiyans katmanını değiştirir ("Vay!" anı 7) |
| K12 Backend yok | tüm ses varlıkları uygulama paketinde |
| K1 Web yığını | Web Audio API; iOS WKWebView ve Android WebView kısıtları (§3.11) |
| K13 ruhu | efekt ve çalgı sesleri koddan üretilir; stok ses paketi kullanılmaz (öneri; §8) |

## 3. Kurallar ve akışlar

### 3.1 Ses mimarisi

```
core olayları (tipli olay yolu)
   -> AudioDirector (render katmanında; olay -> ses olayı eşlemesi veri dosyasından)
        -> SfxPlayer   (tek atımlık sesler; ses havuzu, öncelik, bekleme süresi)
        -> MusicPlayer (nota verisi çalıcı + çalgı bankası; ölçü sınırında katman geçişi)
        -> AmbiencePlayer (döngü yatakları + rastgele tek atımlar)
        -> VoicePlayer (mırıltı dili sentezi + sesli yönlendirme kayıtları)
   -> veri yolları (7 GainNode) -> ana GainNode -> sınırlayıcı (DynamicsCompressor) -> çıkış
```

- `AudioDirector` hiçbir oyun kuralı içermez; yalnız `events` yolunu dinler ve `audio/events/*.json` eşlemesine göre ses olayı üretir. Başsız testte sahte ses arka ucu çalınan olayları kaydeder (§6).
- Tek `AudioContext`, `latencyHint: "interactive"`, örnekleme hızı cihazın varsayılanı. Bağlam ilk kullanıcı dokunuşunda açılır (§3.11).
- Zamanlama her zaman `AudioContext.currentTime` üzerinden; `setTimeout` ile ses zamanlanmaz. Müzik çalıcı 25 ms'de bir uyanıp 120 ms ilerisini planlar.
- Konumlama: gerçek 3B ses yok. Dünya kaynaklı sesler için ekran x konumundan sol-sağ kaydırma (en çok +/- 0.6) ve kamera uzaklığından kazanç (yakın 1.0 -> tüm ada 0.35). Mono ayarında kaydırma kapalı.

### 3.2 Veri yolları

| # | Veri yolu | Kod | İçerik | Varsayılan düzey (0–100) | Eşzamanlı ses sınırı (min cihaz) |
|---|---|---|---|---|---|
| 1 | Müzik | `music` | katmanlı müzik, kutlama ezgileri | 70 | 12 nota |
| 2 | Ambiyans | `ambience` | rüzgar, deniz, yağmur, gece böcekleri yatakları | 60 | 3 yatak + 2 tek atım |
| 3 | Arayüz | `ui` | düğme, alt sayfa, sekme, onay/iptal, rozet | 80 | 3 |
| 4 | İnşa | `build` | al, bırak, snap, döndür, sil, sakla, doğrulayıcı durum sesleri, kutudan çıkma | 90 | 4 |
| 5 | Karakter | `character` | adım, mırıltı, etkinlik sesleri, hayvan sesleri | 80 | 3 |
| 6 | Çevre | `environment` | kaynak toplama, kapı, su, kuş, oyuncunun "Canlandır: ses çıkar" parçaları | 75 | 3 |
| 7 | Etkinlik | `event` | seviye atlama, keşif, görev bitişi, mevsim/etkinlik özel sesleri, sesli yönlendirme | 90 | 2 |

Ayarlar: ana ses + 7 ayrı kaydırıcı (ebeveyn alanında); profil menüsünde kapısız hızlı erişim: ana ses aç/kapa, müzik aç/kapa (`docs/44` §3.2). Kaydırıcı eğrisi algısal: `kazanç = (değer/100)^2`.

**Kısma (ducking) kuralları:**

| Tetikleyen | Kısılan | Miktar | Saldırı / bırakma |
|---|---|---|---|
| Sesli yönlendirme cümlesi | müzik, ambiyans | -9 dB | 80 ms / 400 ms |
| Mırıltı (NPC konuşuyor) | müzik | -4 dB | 80 ms / 300 ms |
| Etkinlik kutlaması (seviye, keşif) | müzik temel katmanı | -6 dB (kutlama ezgisi üstte çalar) | 50 ms / 600 ms |
| Yaratım Editörü açık | müzik | -5 dB ve yalnız temel katman | 500 ms geçiş |
| Foto modu | arayüz | yalnız deklanşör sesi; diğer UI sesleri kapalı | — |
| Uygulama arka planda | hepsi | durur (`suspend`) | 100 ms |

Sesli yönlendirme `event` yolundadır ama kendi alt kazancı vardır (ayar: açık/kapalı).

### 3.3 Katmanlı müzik sistemi

**Üretim biçimi (öneri):** müzik önceden kaydedilmiş uzun dosyalar değil, **nota verisi + örnek tabanlı çalgı bankasıdır** (izleyici/sıralayıcı modeli). Gerekçe: (a) bellek: çalgı bankası toplamı 3 MB'ın altında kalır, oysa dört katmanın kayıtlı halleri çözülmüş bellekte 16–35 MB tutar (§3.10); (b) sonsuz varyasyon ve ölçü sınırında kusursuz katman geçişi; (c) ekipte besteci/ses kaydı yok, nota verisi metinle üretilir ve gözden geçirilir; (d) 1.1'deki Ezgi Kutusu ve Müzik Stüdyosu katman seçimi aynı çalıcıyı kullanır. Risk ve yedek: §5 ve §8.

**Ortak müzik kuralları (tüm katmanlar birlikte çalabilsin diye):**
- Tempo: 84 vuruş/dk (gece 72). Ölçü 4/4. Kalıp uzunluğu 8 ölçü (84'te 22.9 sn).
- Ton: Do majör pentatonik ailesi (Do, Re, Mi, Sol, La) ve ilgili La minör pentatonik; katmanlar yalnız bu beş sesi kullanır. Sonuç: hangi katmanlar üst üste gelirse gelsin uyumsuzluk olmaz (Ezgi Kutusu'nun "ne basılsa hoş" kuralıyla aynı).
- Çalgı bankası (hepsi `sfx-forge` ile sentezlenir, tek atımlık kısa örnekler): kalimba, marimba, çan oyuncağı (glockenspiel), keçe piyano, pizzicato yaylı, ukulele, yumuşak bas, ahşap vurmalı seti, el çıngırağı, rüzgar çanı. Çalgı başına 3–5 perde örneği, aradaki notalar hız değişimiyle (en çok +/- 4 yarım ton).

**Dört katman (plan §6):**

| Katman | Seçen şey | İçerik | Çalgılar | Kalıp sayısı (1.0) |
|---|---|---|---|---|
| Temel | her zaman | sakin armoni + seyrek ezgi | keçe piyano, yumuşak bas | 6 kalıp |
| Bölge | kamera hedefinin bulunduğu etiketli bölge (plan §3.1); etiket yoksa "ada" | bölgeye özgü renk | aşağıdaki tablo | bölge türü başına 3 |
| Gün evresi | gün evresi (`docs/35` §3.4) | doku ve tını | gün doğumu: rüzgar çanı; gündüz: marimba; gün batımı: pizzicato; gece: çan oyuncağı (yavaş) | evre başına 3 |
| Etkinlik | etkin etkinlik paketi veya oyuncunun yaptığı etkinlik (spor, okuma, zanaat) | kısa ritmik veya ezgisel süs | etkinlik paketinin verisi; 1.0 çekirdek: 5 etkinlik türü | tür başına 2 |

Bölge türleri ve tınıları (bölge etiketi oyuncunun seçtiği **tür ikonuna** bağlıdır; ad serbesttir):

| Bölge türü | Tını |
|---|---|
| Yuva | ukulele, yumuşak |
| Doğa | kalimba, kuş benzeri süsler |
| Bilgi | çan oyuncağı, seyrek |
| Sanat | pizzicato, oyunbaz |
| Hareket | ahşap vurmalı, el çıngırağı, canlı |
| Topluluk | marimba + ukulele, sıcak |
| Su kıyısı | rüzgar çanı, uzun yankı |

**Çalma kuralları:**
1. Katman değişimi yalnız **ölçü sınırında** olur; çıkan katman 2 ölçüde söner, giren 2 ölçüde açılır.
2. Bölge katmanı, kamera hedefi bölgede en az 4 sn kaldıktan sonra değişir (hızlı kaydırmada müzik zıplamaz).
3. Kalıp seçimi tohumlu rastgele; aynı kalıp art arda gelmez; her kalıbın 2 süsleme varyantı vardır (nota atlama, oktav değişimi).
4. **Nefes:** 3–5 kalıp (yaklaşık 70–115 sn) müzikten sonra 20–40 sn yalnız ambiyans. Nefes süresi ve kalıp sayısı tohumlu rastgele.
5. Eşzamanlı katman sınırı: temel + en çok 2 katman. Öncelik: etkinlik > gün evresi geçişi (ilk 60 sn) > bölge > gün evresi.
6. Gün batımı ve gece başlangıcı "işaret ezgisi" çalar (4 ölçü, bir kez): müzik katmanı değişimi oyuncuya evrenin değiştiğini duyurur.
7. Editörde yalnız temel katman, -5 dB; oyuncu 10 dk'dan uzun editördeyse nefes aralıkları uzar (40–80 sn).
8. Müzik kapalıyken çalıcı planlama yapmaz (CPU 0).
9. Kutlama ezgileri (seviye atlama, ilk yaratım, parsel açma, uzmanlaşma) 2–4 sn'lik kısa cümlelerdir; aynı tonda oldukları için müziğin üstüne biner, müziği kesmez.

**Müzik Stüdyosu (bina):** oyuncu açtığı "plak"ları (katman kalıp setleri) koleksiyon olarak görür ve adası için katman seçer: temel set (1'den N'ye), bölge tınısı geçersiz kılma, gün evresi katmanı aç/kapa. Seçim `Island.audio` alanında saklanır (§4). Plaklar koleksiyon öğesidir (`docs/26`); yeni plak = yeni kalıp verisi, yeni ses dosyası değil.

### 3.4 Ambiyans

- **Yataklar** (kesintisiz döngü, 12–20 sn, çapraz bindirmeli): tema ve gün evresine göre bir temel yatak (tropik gündüz: hafif dalga + esinti; gece: cırcır böceği + uzak dalga; kış teması: rüzgar), hava yatağı (yağmur, kar sessizliği), yakınlık yatağı (kamera su kenarındaysa dalga, koruluktaysa yaprak hışırtısı).
- **Tek atımlar** (rastgele aralıkla, 6–18 sn): kuş cıvıltısı (gündüz), baykuş (gece), martı (kıyı), balık sıçraması, uzak çan. Aynı tek atım art arda gelmez; eşzamanlı en çok 2.
- **Yakınlaşma etkisi:** kamera uzaktayken (tüm ada) yalnız geniş yatak; yakınlaştıkça yakınlık yatağı ve canlı sesleri (NPC adımı, hayvan) açılır. Geçiş zoom düzeyine bağlı sürekli karışım.
- Döngü dikişi: yatak dosyaları baş-son çapraz bindirmeyle üretilir; çalıcı iki örneği 1 sn bindirerek döndürür (sıkıştırma gecikmesinden bağımsız dikişsiz).
- Ambiyans gün evresi geçişinde 45 sn'de karışır (`docs/35` §3.4 ile aynı süre).

### 3.5 Malzemeye göre yerleştirme sesleri

Her varlık tanımında `soundMaterial` alanı zorunludur (yoksa içerik doğrulayıcı hata verir). Yaratımlarda ses, parça sayısına göre baskın malzemeden seçilir; eşitlikte tabana değen parçanın malzemesi.

| Malzeme (`soundMaterial`) | Al (kaldır) | Bırak (oturt) | Soket yakalaması | Sürükle (kayma) | Karakter |
|---|---|---|---|---|---|
| `wood` tahta | kısa içi boş "tık" | sıcak "tık-tok" | kuru çıt | hafif hışırtı | ahşap blok |
| `stone` taş | tok, kısa | ağır "tok" | sert klik | kumlu sürtünme | çakıl |
| `metal` metal | ince çın | kısa "tın" (sönümlü) | metal klik | yok | sönümlü çan |
| `glass` cam | ince tiz "ting" | yumuşak "tink" | cam klik | yok | bardak |
| `fabric` kumaş | yumuşak "puf" | "paf" | yok (sessiz snap, yalnız titreşim) | hışırtı | yastık |
| `clay` kil / seramik | tok yuvarlak | "tok" + kısa yankı | kısa tık | yok | saksı |
| `plant` bitki | yaprak hışırtısı | hışırtı + toprak "pıt" | yok | hışırtı | yaprak |
| `paper` kağıt / karton | hafif "fıs" | "pat" | kağıt çıt | hışırtı | karton |
| `toy` plastik / oyuncak | yuvarlak "pop" | "pıt" | belirgin "klik" (lego benzeri) | yok | oyuncak blok (ilkel parçaların varsayılanı) |
| `crystal` kristal | parlak "şing" | "ting" + parıltı kuyruğu | cam klik | yok | kristal |
| `sand` kum / toprak | yok | "pof" | yok | kum sürtünmesi | zemin kaplamaları |
| `water` su | "şıp" | "şlop" | yok | su şıpırtısı | su parçaları, gölet |

**Çeşitleme kuralları:**
- Her (malzeme, eylem) çifti için 4 varyant; sırayla-dönüşümlü + art arda aynı varyant yok.
- Rastgele perde: +/- 1 yarım ton; rastgele kazanç: +/- 1.5 dB.
- Boyut -> perde: nesnenin sınır kutusu hacmine göre küçük (< 0.1 m3) +3 yarım ton, orta 0, büyük (> 2 m3) -3, bina -5. Ölçeklenen parçada hacim ölçekle yeniden hesaplanır.
- Yükseklik -> ton: üst katlara konan parça hafif parlak (yüksek geçiren açılır); zemine konan tam gövdeli.
- **Tırmanan dizi:** 1.5 sn içinde art arda yapılan geçerli yerleştirmelerde "bırak" sesinin üstüne pentatonik dizide bir sonraki nota biner (Do, Re, Mi, Sol, La, Do...). 8 basamakta tavana ulaşır ve orada kalır; 1.5 sn ara verilince sıfırlanır. Notalar müziğin tonundadır.
- Toplu işlem (20 nesne taşıma, plan kurma): tek tek ses çalınmaz; en çok 6 ses, 40 ms arayla "sağanak" + bir kapanış sesi.
- Çizgi-sürükle (çit/yol): her yeni parça için kısa klik, en çok 12/sn.

**Diğer inşa sesleri:**

| Olay | Ses |
|---|---|
| Döndür | malzemeden bağımsız kısa "vıt"; 90°'de oturma kliği |
| Ölçekle | adım başına perde değişen kısa nota (büyürken alçalır) |
| Çoğalt | "pop" + yarım ton üst yankı (iki ses) |
| Aynala | kısa ters-düz çift ses |
| Sakla | kutuya düşme "tup" + kapak |
| Sil | yumuşak "puf" (toz); patlama sesi değil |
| Geri al / yinele | geriye sarılan kısa ıslık / ileri sarılan |
| Renk değiştir | fırça "şıp" |
| Bitir (pişir) | parçaların kaynaşma sesi + kısa kutlama cümlesi |
| Kutudan çıkma (bina kur/yükselt) | karton açılma + yay sesi + malzeme sesleri sağanağı + kutlama cümlesi (2–4 sn, atlanabilir) |
| Parsel açma | sis çekilme (hava sesi) + uzun yumuşak akor |

### 3.6 Arayüz sesleri

- Tek bir "arayüz çalgısı" (yumuşak ahşap + keçe) kullanılır; tüm UI sesleri bu tınıdadır ve müziğin tonundadır.
- Düğme basma: 30–60 ms, çok hafif. Onay: yükselen iki nota. İptal: alçalan tek nota. Alt sayfa aç/kapa: kısa hava sesi. Sekme değişimi: tek nota, sekme sırasına göre perde (1–4).
- Basılı tutma önizlemesi (`docs/35` §3.11 `hold`): sesli yönlendirme açıksa kavramın adı söylenir (`voiceKey`); kapalıysa ikonun eylem sesi bir kez çalar.
- "Uyuyan" (kullanılamaz) düğmeye dokunma: yumuşak "olmadı" tınısı (alçak, tek, kısa) + neden piktogramı.
- Ödül kazanımı: kaynak ikonu HUD'a uçarken kısa yükselen dizi; miktar büyüdükçe nota sayısı artar (en çok 5).
- Kural: aynı UI sesi 60 ms içinde yeniden tetiklenmez; hızlı kaydırmada liste öğeleri ses çıkarmaz.

### 3.7 Doğrulayıcı durum sesleri ve titreşim desenleri

Plan §4.3: her durumun kendine özgü sesi ve titreşim deseni vardır. Ses, hayalet durumu **değiştiğinde** bir kez çalar (sürüklerken sürekli değil); aynı durumda kalındıkça 1.2 sn'den sık yinelenmez. Onay denemesinde (geçersizken onaya dokunma) durum sesi yeniden çalar. Titreşim desenlerinin platform karşılığı `docs/19` titreşim dilindedir.

| Durum | Ses tarifi | Titreşim deseni |
|---|---|---|
| VALID (onaylandı) | malzeme "bırak" sesi + tırmanan dizi notası | tek kısa (10 ms, orta) |
| VALID (hayalet geçerli konuma girdi) | çok hafif yükselen "tık" | yok |
| WARNING | iki yumuşak nota (aynı perde), soru tonu | tek kısa, hafif |
| OVERLAPPING | yumuşak "şlup" (iç içe geçme) | tek kısa, hafif |
| INTERSECTING | tok çift "tak-tak" (çarpıp sekme) | iki kısa (10–40–10 ms) |
| OCCUPIED | tek tok "tuk" (dolu yere vurma) | tek orta (20 ms) |
| RESERVED | tahta çit tıkırtısı (üç hızlı tık) | üç çok kısa |
| BLOCKED | kapı tıklatma (iki tık) + kısa soru mırıltısı | iki kısa, aralıklı (10–80–10 ms) |
| OUTSIDE_ISLAND | hava/sis "fuuu" + küçük su şıpırtısı | uzun hafif (60 ms, sönen) |
| FLOATING | yükselen kısa ıslık (havada asılı) | hafif nabız (2 kez, 120 ms arayla) |
| UNSUPPORTED | gevşek yay "boing" (kısa, alçak) | hafif nabız (3 kez) |
| Düzeltme düğmesi uygulandı | süzülme sesi + malzeme "bırak" | tek kısa |

Kural: kırmızı durumlar alçak ve tok, mor durumlar havadar ve yükselen, sarı durumlar yumuşak ve kısa tınıdadır; üç grup gözü kapalı ayırt edilir (test: §6). Hiçbiri "yanlış cevap" zili değildir.

### 3.8 Mırıltı dili

Karakterler, NPC'ler ve sakinler sözcük söylemez; hece dizileriyle "konuşur" (plan §5.5). Çeviri gerekmez, her dilde aynıdır.

| Bileşen | Kural |
|---|---|
| Hece bankası | yaklaşık 40 hece (ünsüz + ünlü: ba, bo, da, di, ma, mi, na, no, la, li, pa, pi, ta, tu, va, ya ...), `sfx-forge` ile sentezlenir (biçimlendirici süzgeçli kısa ses; insan kaydı değil). Hece süresi 90–140 ms |
| Ses kimliği | her karakterin `voiceSeed`'inden türetilir: taban perde (çocuk NPC yüksek, usta alçak), biçimlendirici kayması, hız (x0.9–1.2), nefeslilik. Aynı karakter her zaman aynı sesle konuşur |
| Tümce ezgisi | duyguya göre perde eğrisi: selam (yükselip inen), soru (sonu yükselen), sevinç (sıçrayan), teşekkür (yumuşak inen), şaşkınlık (tek yüksek hece), düşünme (uzun düz), vedalaşma (iki inen hece) |
| Uzunluk | konuşma balonunun içeriğine göre 3–9 hece (0.5–1.6 sn); balon resimlidir, ses yalnız canlılık katar |
| Gerçek sözcük önleme | hece dizileri tohumlu rastgele üretilir ama yasaklı dizi listesinden geçer (yayınlanan dillerde anlamlı veya uygunsuz olabilecek 2–3 heceli diziler). Liste dil paketinde değil ortak veridedir ve her yeni dil eklenince genişletilir |
| Oyuncu karakteri | etkinliklerde kısa ünlemler (tek-iki hece), boştayken ara sıra mırıldanma (müzikal eğilim yüksekse ezgiyle uyumlu) |
| Hayvanlar | mırıltı dili değil, türe özgü sentez sesler (miyav, hav, cik, ...); 3–4 varyant, duyguya göre perde |
| Sınır | eşzamanlı en çok 2 konuşan; ekrandaki 8 NPC'den yalnız kameraya en yakın ikisi sesli, diğerleri yalnız balon |

### 3.9 Sesli yönlendirme

Kısa, kayıtlı, insan sesi (1.0'da Türkçe). Dil paketinin parçasıdır: `locales/tr/voice/` (`docs/45` §3.1). Kapalıyken de her şey anlaşılır (K18); açıkken okumayan çocuğa yazının yerini tutar.

| Kural | Değer |
|---|---|
| Ses karakteri | sıcak, sakin, yetişkin; bebekçe değil; emir kipinde değil davet tonunda ("Hadi evi kuralım") |
| Cümle uzunluğu | en çok 6 sözcük, en çok 2.5 sn |
| Tetikleyiciler | (1) öğretici adımı başladığında bir kez; (2) adımda 8 sn hareketsizlikten sonra bir kez daha (toplam en çok 2); (3) bir düğmeye basılı tutunca düğmenin adı (`voiceKey`); (4) ilk kez karşılaşılan durum piktogramında kısa açıklama (durum başına ömür boyu en çok 3 kez); (5) kilometre taşı kutlamaları (kısa övgü; karşılaştırma ve puan içermez) |
| Asla | oyunu durdurmaz, girdi beklemez, üst üste binmez (yeni cümle gelirse eski 150 ms'de sönüp kesilir), aynı cümleyi 20 sn içinde yinelemez, satın almaya veya devam etmeye teşvik etmez |
| Sıra | aynı anda tek cümle; kuyruk en çok 1 (eskisi düşer) |
| Kısma | müzik ve ambiyans -9 dB (§3.2) |
| Görsel eş | her cümleyle aynı anda parmak hayaleti/hedef ışıması; etiketler açıksa cümlenin metni 1 satır (`docs/44` §3.6) |
| Varsayılan | açık (öneri; ilk ekranda ve profil menüsünde kapısız aç/kapa ikonu `icon.set.voice_guide`) |
| Dil paketinde ses yoksa | `voice.available: false`; yönlendirme sessiz geçilir, ikon gizlenir |
| Kapsam (1.0) | yaklaşık 180 cümle: öğretici (40), ikon adları (çekirdek ve kolay kademe, 90), durum açıklamaları (15), kutlamalar (20), ebeveyn kapısı yönlendirmesi (5; "bir büyüğünü çağır"), genel (10) |

Kayıt: tek seslendirici, tek oturum tınısı; 48 kHz kayıt, -18 LUFS'a eşitlenmiş, baş-son sessizlik 30 ms. Kimin kaydedeceği açık sorudur (§8, plan §15 soru 2).

### 3.10 Ses düzeyi, biçimler ve bütçeler

**Düzey kuralları:**
- Hedef gürlük: müzik -20 LUFS, ambiyans -26 LUFS, sesli yönlendirme -18 LUFS; tek atımlık efekt tepe değeri -6 dBFS'i aşmaz.
- Ana çıkışta sınırlayıcı: eşik -3 dBFS, oran 12:1, saldırı 3 ms, bırakma 150 ms. Hiçbir koşulda kırpılma yok.
- Tiz içerik sınırı: efektlerde 9 kHz üstü enerji kısılır (çocuk kulağı ve küçük hoparlör için sert tizler yok).
- Ani ses yok: her efekt en az 3 ms yumuşak girişle başlar.

**Dosya biçimleri:**

| Tür | Biçim | Gerekçe |
|---|---|---|
| Tek atımlık efekt, çalgı örneği, hece | FLAC, tek kanal, 32 kHz, 16 bit | kayıpsız, başta/sonda dolgu yok (döngü ve hassas zamanlama), iOS ve Android WebView çözer |
| Ambiyans yatağı | AAC (m4a), çift kanal, 96 kb/sn | uzun dosya; dikiş çapraz bindirmeyle çözülür |
| Sesli yönlendirme | AAC (m4a), tek kanal, 64 kb/sn | konuşma; dil paketi boyutu |
| Müzik | nota verisi (JSON, derlemede MessagePack) | §3.3 |

Çözme: kısa sesler `decodeAudioData` ile belleğe (ihtiyaç anında, gruplar halinde); ambiyans yatakları da belleğe çözülür ama yalnız etkin tema/evre yatakları; sesli yönlendirme cümleleri tembel çözülür ve 60 sn kullanılmayınca bırakılır.

**Bütçeler:**

| Kalem | Min cihaz | Orta | Amiral |
|---|---|---|---|
| Eşzamanlı ses (toplam) | 16 | 24 | 32 |
| Çözülmüş ses belleği (toplam) | <= 20 MB | <= 28 MB | <= 36 MB |
| — efekt + hece bankası | <= 8 MB | | |
| — çalgı bankası | <= 3 MB | | |
| — ambiyans yatakları (etkin) | <= 7 MB | | |
| — sesli yönlendirme (etkin) | <= 2 MB | | |
| Ses CPU'su (ses iş parçacığı) | ortalama <= %5, tepe <= %10 (tek çekirdek) | | |
| Ana iş parçacığında ses işi | kare başına <= 0.3 ms | | |
| Dokunuş -> ses gecikmesi | <= 80 ms | <= 60 ms | <= 50 ms |
| Uygulama paketinde ses toplamı (tr dahil) | <= 25 MB disk | | |
| Tek efekt süresi | <= 1.2 sn (kutlama <= 4 sn) | | |

Bellek baskısında ses tepkisi (`docs/38` §3.7): düzey 1 -> sesli yönlendirme ve etkin olmayan ambiyans yatakları bırakılır; düzey 2 -> çalgı bankası yarıya iner (çalgı başına tek örnek), müzik tek katman; düzey 3 -> müzik ve ambiyans durur, yalnız inşa ve arayüz sesleri kalır.

**Ses önceliği (sınır aşılınca kim susar):** sesli yönlendirme > doğrulayıcı durum sesi > inşa > arayüz > kutlama > karakter > çevre > ambiyans tek atımı. Aynı öncelikte en eski ve en sessiz olan 30 ms'de söndürülerek kesilir. Olay başına `maxInstances` ve `cooldownMs` veri alanlarıdır.

### 3.11 Platform kuralları (WebView)

| Konu | Kural |
|---|---|
| Ses kilidi | `AudioContext` ilk kullanıcı dokunuşunda `resume()` edilir. Oyunun ilk eylemi şişeye dokunmaktır (plan §3.16): kilit bu dokunuşla açılır; öncesinde ses beklenmez. Her açılışta ilk dokunuşta yeniden denenir |
| Arka plan / ön plan | arka plana geçişte `suspend()`, müzik çalıcı planlamayı durdurur; ön plana dönüşte `resume()` ve müzik bir sonraki ölçü sınırından devam eder |
| Kesinti (telefon araması, sesli asistan, alarm) | bağlam durumu `interrupted`/`suspended` olursa dinlenir; kesinti bitince ilk dokunuşta veya yaşam döngüsü olayında sürdürülür; oyun durmaz, sessiz devam eder |
| Sessiz anahtar (iOS) | yerel eklenti ses oturumunu `ambient` kategorisine alır: sessiz anahtara uyar, başka uygulamanın müziğiyle karışır (kullanıcının kendi müziği kesilmez). Başka uygulama müzik çalıyorsa oyun müziği kendiliğinden kapalı başlar, efektler açık kalır |
| Ses odağı (Android) | kısa süreli odak kaybında kısılır, kalıcı kayıpta durur; geri gelince sürer |
| Kulaklık çıkarma | müzik ve ambiyans 0'a iner, efektler sürer; bir sonraki dokunuşta yumuşak geri gelir (hoparlörden aniden ses çıkmasın) |
| Örnekleme hızı | cihaz 44.1 veya 48 kHz olabilir; varlıklar 32 kHz, çalma sırasında yeniden örneklenir; bağlam hızı zorlanmaz |
| Çözme desteği | açılışta yetenek denetimi: FLAC ve AAC çözme denemesi (küçük test dosyası). FLAC çözülemezse derlemedeki yedek AAC efekt paketi kullanılır (gecikme dolgusu kırpma tablosuyla) |
| Bluetooth gecikmesi | telafi edilmez; ritim mini oyununda vuruşlar görsel olarak da gelir ve değerlendirme penceresi geniştir (+/- 150 ms) |
| Titreşim | `Haptics` platform arayüzü; ses ile aynı olaydan tetiklenir, ses kapalıyken de çalışır |

### 3.12 Üretim hattı

`tools/sfx-forge` (deterministik, başsız): ses reçetesi (osilatörler, gürültü, zarf, süzgeç, biçimlendirici, kısa yankı) -> dalga biçimi -> FLAC. Reçete aileleri: malzeme vuruşları (parametreler: sertlik, içi boşluk, sönüm, boyut), arayüz çalgısı, çalgı bankası, heceler, hayvan sesleri. Aynı reçete + tohum = aynı dosya (derleme tekrarlanabilir).

`pnpm audio:build` adımları: (1) reçetelerden üret; (2) gürlük ve tepe normalizasyonu; (3) doğrula (§6 kuralları); (4) grupla ve paketle (efekt grupları: çekirdek, inşa, karakter, etkinlik); (5) manifest (hash'li). Müzik kalıpları JSON'dan derlenir ve kural denetiminden geçer (yalnız pentatonik sesler, 8 ölçü, nota yoğunluğu sınırı).

Dinleme aracı (Geo Studio içinde ses sekmesi): olayı tetikle, varyantları dinle, katman kombinasyonlarını çal, gürlük ölçerini gör. Kalite kapısı: G8'de ürün sahibi dinleme onayı (müzik ve yerleştirme sesleri).

## 4. Veri

Şemalar `docs/47`. Kimlik biçimi `alan.kategori.isim_nn`.

**Ses olayı (`audio/events/*.json`)**
```json
{
  "id": "sfx.build.place_wood_01",
  "trigger": { "event": "placement.confirmed", "where": { "soundMaterial": "wood" } },
  "bus": "build",
  "variants": ["build/place_wood_a.flac", "build/place_wood_b.flac", "build/place_wood_c.flac", "build/place_wood_d.flac"],
  "gainDb": -8,
  "pitchRandSemitones": 1,
  "gainRandDb": 1.5,
  "sizePitch": true,
  "ladder": true,
  "maxInstances": 3,
  "cooldownMs": 40,
  "priority": 6,
  "spatial": "screen",
  "haptic": "tap_short",
  "visualCue": "placement.squash_ring"
}
```
Alanlar: `trigger` (core olayı + koşul) · `bus` (7 veri yolundan biri) · `variants[]` · `gainDb` · `pitchRandSemitones` · `sizePitch` · `ladder` (tırmanan dizi) · `maxInstances` · `cooldownMs` · `priority` (1–9) · `spatial` (`none` | `screen`) · `haptic` (`docs/19` desen kimliği) · `visualCue` (**zorunlu**; sesin görsel karşılığı, `docs/44`).

**Varlık meta verisine eklenen alan:** `soundMaterial` (enum, 12 değer; zorunlu). İsteğe bağlı `soundOverride` (özel nesne sesi: çan, müzik kutusu).

**Müzik kalıbı (`audio/music/*.json`)**
```json
{
  "id": "music.base.calm_03",
  "layer": "base",
  "bars": 8,
  "bpm": 84,
  "scale": "c_major_pentatonic",
  "tracks": [
    { "instrument": "inst.felt_piano_01", "notes": [[0, "C4", 2, 0.6], [2, "E4", 1, 0.5], [3, "G4", 1, 0.5]] },
    { "instrument": "inst.soft_bass_01", "notes": [[0, "C2", 4, 0.5], [4, "A1", 4, 0.5]] }
  ],
  "variants": ["skip_even", "octave_up_last"],
  "tags": ["day", "calm"]
}
```
Nota biçimi: `[başlangıç vuruşu, perde, süre (vuruş), hız 0–1]`.

**Katman eşlemesi (`audio/music/layers.json`):** bölge türü -> kalıp listesi; gün evresi -> kalıp listesi; etkinlik türü -> kalıp listesi; nefes aralıkları; geçiş süreleri.

**Oyuncu durumu:**
```json
{ "Island": { "audio": { "baseSet": "music.set.default_01", "zoneOverride": {}, "phaseLayer": true } },
  "Player": { "settings": { "audio": { "master": 100, "music": 70, "ambience": 60, "ui": 80, "build": 90, "character": 80, "environment": 75, "event": 90, "voiceGuide": true, "mono": false } } },
  "Character": { "voiceSeed": 184467 } }
```

**Sesli yönlendirme (`locales/tr/voice/manifest.json`)**
```json
{ "voice.tutorial.place_home": { "file": "tut_place_home.m4a", "durMs": 1850, "textKey": "ui.voice.tutorial.place_home" },
  "voice.icon.edit.duplicate": { "file": "icon_duplicate.m4a", "durMs": 620, "textKey": "ui.icon.edit.duplicate" } }
```

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Ses bağlamı açılamadı | kullanıcı dokunuşu olmadan başlatma, WebView politikası | ilk dokunuşta `resume()` | bağlam durumu `suspended` | her dokunuşta yeniden dene; oyun sessiz eksiksiz çalışır |
| Kesinti sonrası ses gelmiyor | arama/asistan sonrası bağlam sürdürülmedi | yaşam döngüsü ve durum dinleyicileri | durum izleme | ön plana dönüş + ilk dokunuşta `resume()` |
| Ses dosyası eksik/bozuk | paket hatası | manifest hash, derleme doğrulaması | çözme hatası | olay sessiz geçilir (çökmez), tanılama kaydı; görsel karşılık zaten var |
| Biçim çözülemiyor | WebView FLAC desteği yok | açılışta yetenek denetimi | test çözmesi | yedek AAC efekt paketi |
| Ses yığılması (çok eşzamanlı) | toplu işlem, hızlı dokunuş | `maxInstances`, `cooldownMs`, sağanak kuralı | eşzamanlı ses sayacı | öncelik sırasına göre kesme |
| Kırpılma / ani yüksek ses | çok ses üst üste | olay kazançları, sınırlayıcı | derlemede tepe denetimi; çalışma zamanında sınırlayıcı azaltım ölçümü | sınırlayıcı |
| Müzik katmanları uyumsuz | kalıp ton dışı nota içeriyor | pentatonik kural denetimi | `audio:build` doğrulaması | derleme kırılır |
| Müzik zamanlaması kayıyor | ana iş parçacığı takıldı, planlama gecikti | 120 ms ileri planlama, ölçü sınırında yeniden eşitleme | planlayıcı gecikme sayacı | bir sonraki ölçüde yeniden eşitle; 500 ms'den uzun takılmada müzik ölçü sınırına kadar susar |
| Prosedürel müzik/efekt kalitesi yetersiz | sentez "ucuz" duyuluyor | G8 dinleme onayı, reçete ailesi revizyonu | ürün sahibi + oynatma testi | yedek plan: yalnız çalgı örnekleri veya müzik için dış kaynak (açık lisanslı/ısmarlama); çalıcı ve veri biçimi değişmez (§8) |
| Mırıltı gerçek sözcüğe benziyor | rastgele hece dizisi | yasaklı dizi listesi | dil eklerken gözden geçirme | listeye ekle; dizi yeniden üretilir |
| Sesli yönlendirme bıktırıyor | sık yineleme | tetikleyici sınırları, 20 sn kuralı | oynatma testi | sınırlar veriden ayarlanır; kapısız kapatma ikonu |
| Sesli yönlendirme kaydı yok | dil paketinde eksik | L14 doğrulaması (`docs/45`) | manifest | sessiz geçilir |
| Bellek baskısı | düşük bellek | grup grup çözme, LRU | `docs/38` düzeyleri | §3.10 tepki merdiveni |
| Başka uygulamanın müziği kesildi | yanlış ses oturumu | `ambient` kategorisi | cihaz testi | — |
| `visualCue` boş | yeni ses olayı görsel karşılıksız | şemada zorunlu alan | içerik doğrulayıcı | derleme kırılır |
| Oyuncunun "ses çıkar" parçaları gürültü yapıyor | çok sayıda sesli parça | yaratım başına 8 hareketli parça sınırı (plan §4.11); `environment` yolu sınırı 3; aynı parça 2 sn'den sık çalmaz | eşzamanlı sayaç | öncelik kesmesi |

## 6. Test ve kabul ölçütleri

**Otomatik:**
- Ses olay günlüğü testi (başsız, sahte ses arka ucu): senaryo botunda beklenen olaylar doğru veri yolunda tetikleniyor (ör. tahta nesne yerleştirme -> `sfx.build.place_wood_*`; INTERSECTING -> ilgili durum sesi; art arda 5 yerleştirme -> tırmanan dizi basamakları 1–5).
- `audio:build` doğrulaması: her varlıkta `soundMaterial`; her ses olayında `visualCue`; her olayın en az 2 varyantı (arayüz hariç); tepe <= -6 dBFS; gürlük hedefleri +/- 1 LU; süre sınırları; müzik kalıplarında ton dışı nota 0; manifestte eksik dosya 0.
- Bütçe testi: sentetik yoğun sahnede (toplu yerleştirme + 8 NPC + yağmur + müzik) eşzamanlı ses <= sınır; çözülmüş ses belleği <= bütçe; kare başına ana iş parçacığı ses işi <= 0.3 ms.
- Sızıntı: 30 dk döngüde `AudioBufferSourceNode` ve `GainNode` sayısı sabit (her tek atım bitince bağlantısı kesilir).
- Yaşam döngüsü: arka plan/ön plan 50 kez -> ses geri geliyor, çift çalma yok.
- Müzik planlayıcı: yapay 300 ms ana iş parçacığı takılması -> nota atlanmıyor; 600 ms takılma -> ölçü sınırında temiz dönüş.
- Tekrar denetimi: 30 dk simülasyonda aynı müzik kalıbı art arda 0 kez; nefes aralıkları 20–40 sn içinde.

**İnsan:**
- Gözü kapalı ayırt etme: 10 doğrulayıcı durumundan kırmızı/mor/sarı grupları 5 yetişkinden 5'i doğru gruplayabiliyor.
- Çocuk oynatma testi: sesli yönlendirme açıkken ve kapalıyken ilk 10 dakika; yönlendirme cümlelerine tepki (anlıyor mu, bıkıyor mu) kayda geçer.
- 30 dakikalık dinleme: müzik yormuyor (ürün sahibi + 3 oyuncu; "kapatmak istedim" yanıtı <= 1).
- Cihaz testi: sessiz anahtar, arama kesintisi, kulaklık tak/çıkar, başka uygulama müziği, Bluetooth hoparlör.
- Gecikme ölçümü: min cihazda dokunuş -> ses <= 80 ms (yüksek hızlı kamera veya ses döngü testi).
- G8 dinleme onayı.

## 7. Bağımlılıklar

- `docs/46` (olay yolu, render katmanında `AudioDirector`, platform arayüzleri: `Haptics`, `Lifecycle`, ses oturumu eklentisi).
- `docs/15` (doğrulayıcı durumları), `docs/14` (editör eylemleri, Canlandır: ses çıkar), `docs/19` (titreşim dili).
- `docs/35` (gün evreleri, ikon `voiceKey`, piktogramlar), `docs/36` (kutudan çıkma animasyonu ile ses eşzamanı).
- `docs/44` (görsel karşılık kuralı, ayarlar, mono), `docs/45` (dil paketi `voice/`, L14).
- `docs/08` (bölge etiketleri), `docs/10` (Müzik Stüdyosu), `docs/26` (plak koleksiyonu), `docs/28` (etkinlik katmanı verisi), `docs/20`, `docs/21` (NPC ve hayvan sesleri).
- `docs/37`, `docs/38` (CPU ve bellek bütçeleri, bellek baskısı düzeyleri), `docs/47` (şemalar), `docs/48` (içerik hattına `audio:build`).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Müzik üretim biçimi | nota verisi + sentezlenmiş çalgı bankası | planın belirtmediği karar; G8 dinleme onayına bağlı. Yedek: aynı çalıcıyla dış kaynaklı çalgı örnekleri veya kayıtlı katmanlar (bellek +16 MB) |
| Efekt üretimi | `tools/sfx-forge` parametrik sentez | plan araç listesinde yok; `tools/` altına eklenmesi önerilir |
| Tempo / ölçü / kalıp | 84 vuruş/dk (gece 72), 4/4, 8 ölçü | |
| Ton | Do majör / La minör pentatonik | Ezgi Kutusu ile ortak |
| Kalıp sayıları (1.0) | temel 6, bölge türü başına 3 (7 tür), evre başına 3, etkinlik türü başına 2 | toplam yaklaşık 49 kalıp |
| Nefes | 3–5 kalıp sonra 20–40 sn ambiyans | editörde 40–80 sn |
| Bölge değişim gecikmesi | 4 sn | |
| Katman geçişi | 2 ölçü sönme + 2 ölçü açılma | |
| Varsayılan veri yolu düzeyleri | 70 / 60 / 80 / 90 / 80 / 75 / 90 | |
| Kısma miktarları | -9 dB (yönlendirme), -4 dB (mırıltı), -6 dB (kutlama), -5 dB (editör) | |
| `soundMaterial` listesi | 12 malzeme | yeni zorunlu varlık alanı (`docs/47`) |
| Varyant sayısı | (malzeme, eylem) başına 4 | |
| Perde/kazanç rastgeleliği | +/- 1 yarım ton, +/- 1.5 dB | |
| Boyut -> perde | +3 / 0 / -3 / -5 yarım ton (eşikler 0.1 m3 ve 2 m3) | |
| Tırmanan dizi | pencere 1.5 sn, 8 basamak | |
| Toplu işlem sağanağı | en çok 6 ses, 40 ms arayla | |
| Durum sesi yineleme aralığı | 1.2 sn | |
| Titreşim desenleri | §3.7 tablo | `docs/19` ile eşlenir |
| Mırıltı | 40 hece, 90–140 ms, tümce 3–9 hece | |
| Eşzamanlı konuşan | 2 | |
| Sesli yönlendirme | <= 6 sözcük, <= 2.5 sn; hareketsizlik 8 sn; yineleme 20 sn; durum açıklaması en çok 3 kez; yaklaşık 180 cümle; varsayılan açık | seslendiren kişi açık soru (plan §15 soru 2) |
| Gürlük hedefleri | müzik -20, ambiyans -26, yönlendirme -18 LUFS; efekt tepe -6 dBFS | |
| Sınırlayıcı | eşik -3 dBFS, 12:1, 3 ms / 150 ms | |
| Biçimler | FLAC 32 kHz tek kanal (efekt), AAC 96 kb/sn (ambiyans), AAC 64 kb/sn (konuşma) | spike'ta iki platformda çözme doğrulanır |
| Eşzamanlı ses | 16 / 24 / 32 | |
| Çözülmüş ses belleği | 20 / 28 / 36 MB | `docs/38` dağılımıyla aynı |
| Ses disk bütçesi | <= 25 MB | |
| Dokunuş -> ses gecikmesi | 80 / 60 / 50 ms | |
| Müzik planlayıcı | 25 ms uyanma, 120 ms ileri planlama | |
| Ritim oyunu değerlendirme penceresi | +/- 150 ms | |
| iOS ses oturumu | `ambient` | sessiz anahtara uyar |
