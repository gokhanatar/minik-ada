# 39 — Kayıt Sistemi

> Kapsam: 1.0 = yerel kayıt (anlık görüntü + komut günlüğü), atomik yazma, açılış kurtarma, migration zinciri, karantina, günlük/adlandırılmış/güvenlik yedekleri, `.minik` dışa/içe aktarma, OS yedeği uyumu. 1.1–1.2 = yedek düzen yuvaları (aynı anlık görüntü biçimi). Çevrim içi (1.5+) = aynı dosya buluta yüklenir; `sync` ve `integrity` alanları kullanılmaya başlar, çatışma ekranı eklenir (docs/40). 2.0 = çok adalı yük; kap biçimi değişmez.

## 1. Amaç ve ilkeler

1. **Oyuncu adasını asla kaybetmez.** Her yazma adımında süreç ölebilir; hangi adımda ölürse ölsün açılışta tutarlı bir durum bulunur.
2. **Kayıt işlemi başarısız olabilir.** Her yazma çağrısının sonucu denetlenir; başarısızlık görünür ve kurtarılabilirdir.
3. **Tek bozuk öğe adayı düşüremez.** Bozuk nesne karantinaya gider, ada yüklenir (plan §7.8).
4. **Asla sessiz üzerine yazma.** Daha yeni sürümün kaydı, başka cihazın kaydı, içe aktarılan dosya: her durumda mevcut durum önce yedeklenir.
5. **Belirleyici yazım.** Aynı durum -> aynı yük baytları (kodla-çöz-kodla bayt-eşit). Test edilebilirlik ve 1.5 senkronu için şart.
6. **WebView depolamasına güvenilmez.** Kayıt yalnızca yerel dosya sistemindedir; IndexedDB yalnızca yeniden üretilebilir önbellek tutar.
7. **Manuel "kaydet" düğmesi yok.** Otomatik kayıt + "Anlık yedek al" (adlandırılmış yedek). Oyuncu "kaydetmezsem kaybolur" diye düşünmez (plan §12).

## 2. Kararlar

| Karar | Etkisi |
|---|---|
| K9 | Günlük = komut günlüğü; undo, kayıt ve 1.5 op-log aynı mekanizma |
| K8 | Yük tamamen tamsayı; bayt-eşit yeniden yazım mümkün |
| K0, K12 | 1.0'da bulut yok: kurtarma ağacında "bulut" dalı boş servis döner, ağaç değişmez |
| K11 | Satın alma yetkileri kayıtta önbellektir; doğruluk kaynağı mağazadır, dışa aktarmaya girmez |
| K15 | Kayıtta zaman damgasına bağlı oyun mantığı yok; saat geri alınması kaydı bozamaz |
| Plan §7.4 | Biçim, son 3 anlık görüntü + 7 günlük yedek, açılış sırası, migration ilkesi bu dosyada ayrıntılanır |
| Plan §4.10 | Son 20 geri al adımı yükün içinde; Geri Dönüşüm Kutusu yükün içinde; toplu işlem öncesi güvenlik anlık görüntüsü |
| Plan §7.5 | `.minik` dosyası, OS yedeği, `integrity` alanı |

## 3. Kurallar ve akışlar

### 3.1 Dosya düzeni

Kök: uygulama veri dizini (iOS `Library/Application Support/minik/`, Android `files/minik/`). Hepsi `Storage` arayüzünden (docs/46 §3.8) erişilir.

```
minik/
  slot0/
    snap-<seq>.mks              anlık görüntü; en yeni 3 tutulur
    journal-<baseSeq>.mkj       komut günlüğü; tutulan en eski anlık görüntüden itibaren
    daily/day-<YYYYMMDD>.mks    günlük yedek; 7 adet
    named/<n>-<seq>.mks         "Anlık yedek al"; en çok 5, oyuncu siler
    safety/<seq>.mks            toplu işlem / içe aktarma / geri yükleme öncesi; en çok 3
    corrupt/<ad>.bad            bozuk bulunan dosyaların kopyası; en çok 3, destek için
    photos/                     Ada Günlüğü fotoğrafları (JPEG), yüke dosya adıyla bağlı
  meta.json                     ipucu dosyası (yetkili değil): son seq, son başarılı yazma, uygulama derlemesi
  device/                       YEDEKLENMEYEN dizin: deviceId, installSalt, yetki önbelleği (docs/41 §3.2, docs/42 §4); cihaz değişimini anlamak için (3.12)
  diag/diag.log                 tanılama halka günlüğü (256 KB x 2 dosya)
  cache/                        küçük resim, pişirme önbelleği, ikon atlası; YEDEKLENMEZ, silinebilir
```

Kurallar: `slot0` tek profil yuvasıdır (1.0); dizin adı ileride çok profil için ayrılmıştır. Dosya adları yalnızca ASCII; `seq` 12 haneli sıfır dolgulu onluk (sıralama = sözlük sırası). `cache/`, `diag/` ve `device/` OS yedeğinden hariç tutulur (tam kapsam listesi docs/41 §3.2).

### 3.2 Anlık görüntü kabı (`.mks`) — bayt düzeyi

Çok baytlı tamsayılar little-endian. Toplam = 96 bayt başlık + yük + 72 bayt kuyruk.

| Ofset | Boyut | Alan | Açıklama |
|---|---|---|---|
| 0 | 4 | `magic` | ASCII `MNKS` (4D 4E 4B 53) |
| 4 | 2 | `containerVer` | kap sürümü, 1.0'da 1. Başlık düzeni değişirse artar |
| 6 | 2 | `flags` | bit0 yük deflate'li; bit1 HMAC var; bit2 dışa aktarım kökenli; bit3 güvenlik yedeği; kalan 0 |
| 8 | 4 | `saveVersion` | yük şema sürümü (migration anahtarı) |
| 12 | 4 | `contentVersion` | `major << 20 \| minor << 10 \| patch` |
| 16 | 4 | `appBuild` | yazan uygulamanın derleme numarası |
| 20 | 8 | `createdAtMs` | profilin oluşturulma anı (Unix ms) |
| 28 | 8 | `writtenAtMs` | bu dosyanın yazılma anı (bilgi; mantıkta kullanılmaz) |
| 36 | 16 | `deviceId` | UUID ham bayt |
| 52 | 8 | `seq` | yükün içerdiği son komut sırası |
| 60 | 4 | `payloadLenStored` | diskteki yük uzunluğu |
| 64 | 4 | `payloadLenRaw` | açılmış yük uzunluğu (deflate bombası koruması) |
| 68 | 4 | `payloadCrc` | CRC-32C, saklanan yük baytları üzerinde |
| 72 | 16 | `playerId` | UUID ham bayt |
| 88 | 4 | `reserved` | 0 |
| 92 | 4 | `headerCrc` | CRC-32C, bayt 0..91 |
| 96 | N | `payload` | MessagePack (`SaveRoot`, docs/47 §4.2.1), bit0 ise raw deflate |
| 96+N | 32 | `sha256` | bayt 0..96+N-1 üzerinde |
| +32 | 32 | `hmac` | HMAC-SHA-256(`sha256`), anahtar 3.2.2; bit1 yoksa sıfır |
| +64 | 4 | `endMagic` | ASCII `SKNM` |
| +68 | 4 | `totalLen` | dosyanın toplam uzunluğu; kesik dosya tespiti |

Plan §7.4'teki `{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}` alanlarının hepsi başlıktadır; yükü açmadan sürüm ve bütünlük kararı verilebilir.

#### 3.2.1 Yük kodlama kuralları (bayt-eşitlik için)

| Kural | Değer |
|---|---|
| Biçim | MessagePack; harita anahtarları **şemadaki bildirim sırasıyla** yazılır (alfabetik değil, sabit) |
| Tamsayı | en kısa MessagePack gösterimi; kayan nokta türü yazılırsa kodlayıcı hata fırlatır |
| Dizi sırası | `objects` `uid` artan; kümeler (`recipes`, `done`, `found`) artan sayısal; `idTable` ekleme sırası |
| Bilinmeyen alan | ilgili haritanın sonunda, anahtar adına göre artan |
| İsteğe bağlı boş alan | yazılmaz (`undefined` anahtar yok, `null` yalnızca şemada `null` izinliyse) |
| Metin | UTF-8, NFC normalleştirilmiş |
| Sıkıştırma | raw deflate, sabit düzey (`DEFLATE_LEVEL`), sabit kütüphane sürümü; kütüphane güncellenirse altın dosya testi bayt farkını yakalar |
| Bayt-eşitlik kapsamı | yalnızca **yük**; `writtenAtMs` başlıkta olduğu için yükü etkilemez (`meta.writtenAt` başlıktan doldurulur, yüke yazılmaz) |

#### 3.2.2 Bütünlük katmanları

| Katman | Neyi yakalar | Not |
|---|---|---|
| `headerCrc` | başlık bozulması | ilk okunan 96 bayt yeter |
| `payloadCrc` | disk/aktarım bozulması | hızlı; açmadan önce |
| `totalLen` + `endMagic` | kesik (yarım yazılmış) dosya | |
| `sha256` | kasıtsız her tür değişiklik; 1.5'te sunucuya bildirilen özet | `integrity.prevHash` zincirine girer |
| `hmac` | basit kurcalama | anahtar = HKDF(uygulamaya gömülü sabit, `playerId`). Güvence değil, caydırma (plan §7.5). HMAC tutmuyorsa kayıt **yine yüklenir**, `integrity.tampered = true` işaretlenir; 1.0'da yaptırım yok |
| Zod şema | yapısal geçersizlik | öğe düzeyinde karantina |
| Makullük denetimi | şemaya uyan ama imkânsız durum | 3.6.3 |

### 3.3 Komut günlüğü (`.mkj`) — bayt düzeyi

Dosya başlığı (40 bayt):

| Ofset | Boyut | Alan |
|---|---|---|
| 0 | 4 | `magic` ASCII `MNKJ` |
| 4 | 2 | `containerVer` = 1 |
| 6 | 2 | `flags` = 0 |
| 8 | 4 | `saveVersion` |
| 12 | 8 | `baseSeq` (dayandığı anlık görüntünün `seq` değeri) |
| 20 | 16 | `deviceId` |
| 36 | 4 | `headerCrc` (bayt 0..35) |

Ardından art arda kayıtlar:

| Alan | Boyut | Açıklama |
|---|---|---|
| `len` | 4 | `kind` + `body` uzunluğu |
| `seq` | 8 | bu işlemin sırası; bir öncekinden tam 1 fazla olmalı |
| `kind` | 1 | 1 = komut işlemi, 2 = oturum başlangıcı, 3 = anlık görüntü işareti, 4 = geri al/yinele |
| `body` | len-1 | MessagePack, sıkıştırmasız |
| `crc` | 4 | CRC-32C (`len`..`body` sonu) |

`kind = 1` gövdesi: `[gestureId, gameMs, [[type, payload], ...], check]`. Yalnızca **kök komutlar** yazılır; türetilmiş komutlar (docs/46 §3.3) yeniden oynatmada belirleyici olarak yeniden üretilir. `check = [nesneSayısı, sikke, cp]` yeniden oynatma sonrası karşılaştırılan ucuz özet.
`kind = 2` gövdesi: `[appBuild, contentVersion, wallMs]`.
`kind = 3` gövdesi: `[snapshotSeq]` (o anlık görüntü kalıcı oldu).
`kind = 4` gövdesi: `[dir, gestureId, gameMs, check]` (`dir` 0 geri al, 1 yinele); ters komutlar durumdaki `undo` yığınından alınır.

Kesik kuyruk kuralı: okurken `len` dosya sonunu aşıyorsa veya `crc` tutmuyorsa o kayıt ve sonrası **yok sayılır**; geçerli önek kullanılır. Bu normal bir durumdur (süreç yazarken öldü), hata değil.

### 3.4 Atomik yazma sırası

Anlık görüntü yazımı (tetikleyiciler 3.5):

| Adım | İş | Bu adımda süreç ölürse |
|---|---|---|
| 1 | Ana iş parçacığı: durum referansını al (`S = seq`). Durum değişmez olduğundan kilit gerekmez. Yeni günlük `journal-S.mkj` başlığıyla oluşturulur, fsync edilir; sonraki komutlar buraya yazılır | Eski anlık görüntü + eski günlük eksiksiz; boş yeni günlük zararsız |
| 2 | Disk alanı denetimi: boş alan >= `2 x sonDosyaBoyutu + DISK_MARGIN` değilse 3.9'a git | Hiçbir şey yazılmadı |
| 3 | Worker: `SaveRoot` -> MessagePack -> deflate -> CRC/SHA/HMAC -> tek bayt dizisi | Bellekte; diskte değişiklik yok |
| 4 | `snap-S.mks.tmp` dosyasına tam yaz | `.tmp` artığı; açılışta silinir |
| 5 | Dosyayı fsync et | `.tmp` eksik olabilir; açılışta silinir |
| 6 | Geri oku: başlık + `totalLen` + `payloadCrc` doğrula (min cihazda yalnızca başlık ve kuyruk) | `.tmp` artığı |
| 7 | `rename(snap-S.mks.tmp -> snap-S.mks)` (aynı dizin, atomik) | Ya eski ad ya yeni ad; ikisi de tutarlı |
| 8 | Dizini fsync et | Yeniden adlandırma kaybolabilir; o zaman adım 4–5 durumu |
| 9 | Eski günlüğe `kind=3` işaret kaydı ekle (bilgi) | Zararsız |
| 10 | Budama: en yeni 3 dışındaki `snap-*`; `baseSeq` < tutulan en eski anlık görüntü `seq` olan günlükler silinir | Fazla dosya kalır; bir sonraki budamada gider |
| 11 | `meta.json` güncelle (tmp + rename) | İpucu eski kalır; açılış dizini tarar, ipucuna güvenmez |

Temel değişmez: **herhangi bir anda diskte en az bir tam doğrulanabilir anlık görüntü ve ondan ileriye kesintisiz günlük zinciri vardır.** Silme her zaman en son adımdır.

Günlük ekleme:

| Kural | Değer |
|---|---|
| Ne zaman | her kök komut işlemi uygulandıktan hemen sonra, aynı kare içinde kuyruğa |
| Yazma | kayıtlar bellekte biriktirilir, `JOURNAL_FLUSH_MS` aralıkla veya `JOURNAL_FLUSH_RECORDS` kayıtta tek `append` çağrısıyla yazılır ve fsync edilir |
| Hemen fsync | "önemli" komutlar: yaratım bitirme/adlandırma, parsel açma, bina kurma/yükseltme, araştırma, satın alma teslimi, plan kaydetme/silme, içe aktarma |
| Arka plana geçiş | bekleyen kayıtlar yazılır + anlık görüntü başlatılır |
| En kötü kayıp | son `JOURNAL_FLUSH_MS` içindeki önemsiz komutlar (taşıma, boyama) |
| Hata | `append` başarısızsa 3 kez dene (100/300/900 ms); yine başarısızsa 5. bölüm "Günlük yazılamıyor" |

Yerel katman gereksinimi: stok Capacitor Filesystem eklentisi fsync, atomik yeniden adlandırma garantisi ve boş alan sorgusu vermez. Bu yüzden `Storage` arayüzünün yerel uygulaması ince bir özel eklentidir: `writeAtomic(path, bytes)`, `append(path, bytes, sync)`, `read(path, offset?, len?)`, `rename`, `remove`, `list`, `stat`, `freeSpace()`. Köprüden ikili veri base64 geçer; 1 MB'lık anlık görüntü için maliyet kabul edilebilir, günlük kayıtları küçüktür. Ölçüm Faz 2'de yapılır.

### 3.5 Anlık görüntü + günlük politikası

| Tetikleyici | Koşul |
|---|---|
| Periyodik | son anlık görüntüden beri >= `SNAPSHOT_INTERVAL_S` ve en az 1 komut |
| Arka plana geçiş | `Lifecycle.pause` olayı; işletim sisteminin verdiği süre içinde (hedef <= 1,5 sn) |
| Önemli olay | 3.4'teki önemli komut listesi; art arda gelirse `SNAPSHOT_MIN_GAP_S` ile seyreltilir |
| Günlük büyümesi | günlük >= `JOURNAL_ROTATE_BYTES` veya >= `JOURNAL_ROTATE_RECORDS` |
| Mod çıkışı | Yaratım Editörü'nden çıkış, foto modundan çıkış |
| Oyuncu | "Anlık yedek al" (named/ altına ayrıca kopya) |

Aynı anda tek yazma: yazma sürerken yeni tetikleyici gelirse "kirli" bayrağı kalır, biten yazmanın ardından tek bir yeni yazma başlar (kuyruk büyümez).

Yedek türleri:

| Tür | Ne zaman | Adet | Silme |
|---|---|---|---|
| Döner anlık görüntü | 3.5 tetikleyicileri | 3 | otomatik, en eski |
| Günlük yedek | cihaz takvim gününün ilk başarılı anlık görüntüsü `daily/` altına kopyalanır | 7 | otomatik; cihaz tarihi geri alınmışsa yeni gün oluşturulmaz, mevcutlar silinmez |
| Adlandırılmış | oyuncu isteği (ebeveyn alanı gerekmez) | 5 | yalnızca oyuncu; doluysa en eskiyi değiştirme onayı |
| Güvenlik | "Bölgeyi temizle" gibi toplu işlem, içe aktarma, yedekten geri yükleme, migration öncesi | 3 | otomatik, en eski |
| Haftalık öneri | 7 oyun oturumunda bir, nazik "yedek al" önerisi (dışa aktarma); `settings.backupNudge` | — | — |

Geri yükleme (Ayarlar, ebeveyn kapısı arkasında; plan §5.4; onay resimli ve iki adımlı): seçilen yedek kartı (küçük resim, AS, nesne sayısı, tarih) -> mevcut durum `safety/` altına -> seçilen yedek yeni `seq` ile anlık görüntü olarak yazılır -> yeniden yükle. Geri yükleme de geri alınabilir (güvenlik yedeğinden).

### 3.6 Açılış kurtarma karar ağacı

```
A0  slot0 dizinini tara; *.tmp dosyalarını sil; snap-* listesini seq azalan sırala
A1  Aday yok mu?
      osbackup/ (Android OS yedeğinden dönüş), daily/, named/, safety/ içinde en yeni geçerli dosyayı ara -> varsa A2'ye o dosyayla
      yoksa: SyncService.fetchLatest() (1.0: NullSync -> yok)
      yoksa: device/ var mı?
         yok  -> ilk kurulum: yeni profil oluştur (playerId, deviceId), öğretici başlar
         var  -> daha önce oynanmış ama kayıt yok -> KURTARMA EKRANI (3.6.4)
A2  Aday dosya için sırayla:
      a) boyut >= 168 ve endMagic/totalLen tutuyor mu      hayır -> BOZUK
      b) headerCrc                                          hayır -> BOZUK
      c) containerVer <= desteklenen                        hayır -> YENİ_SÜRÜM
      d) saveVersion <= uygulamanın bildiği                 hayır -> YENİ_SÜRÜM
      e) payloadCrc, payloadLenRaw <= RAW_MAX, deflate aç   hata  -> BOZUK
      f) MessagePack çöz                                    hata  -> BOZUK
      g) saveVersion < güncel ise migration zinciri (3.7)   hata  -> BOZUK (dosyaya dokunulmaz)
      h) üst düzey şema (kök zarf)                          hata  -> BOZUK
      i) öğe düzeyi şema: geçersiz öğeler karantinaya (3.8)
      j) makullük denetimi (3.6.3): düzeltilebilirler düzeltilir, kalanı karantinaya
      k) objects sayısı > OBJECTS_HARD_MAX                  -> REDDET (BOZUK sayılır, çökme yok)
A3  BOZUK -> dosyayı corrupt/ altına kopyala, tanılamaya yaz, bir sonraki adaya geç (A2)
    YENİ_SÜRÜM -> 3.6.2
A4  Geçerli anlık görüntü X bulundu: ileri sarma
      baseSeq >= X.seq olan günlükleri baseSeq artan sırala; seq zinciri X.seq+1'den kesintisiz mi?
      her kayıt: crc -> çöz -> komutu doğrula -> uygula -> check karşılaştır
      crc/len bozuk        -> orada dur (kesik kuyruk, normal)
      doğrulama reddetti   -> orada dur, kalan kayıtlar atlanır, tanılamaya "replay_stop"
      check tutmadı        -> orada dur, bir önceki işleme kadar olan durum geçerli
      seq zincirinde boşluk-> boşluktan önce dur
A5  En yeni aday bozuktu ve daha eski X'e düşüldüyse: günlük zinciri X'ten itibaren diskte duruyor
    (3.4 adım 10 kuralı) -> çoğu durumda en güncel duruma yine ulaşılır
A6  Yükleme sonrası: hemen yeni anlık görüntü yaz (yeni seq), yeni günlük aç.
    Karantina doluysa veya eski adaya düşüldüyse oyuncuya tek resimli bilgi kartı (3.8)
```

#### 3.6.1 Süre bütçesi

| İş | Min cihaz hedefi |
|---|---|
| Dizin tarama + başlık okuma | <= 30 ms |
| 1 MB anlık görüntü oku + CRC + aç + çöz | <= 250 ms |
| Şema + makullük (5.000 nesne) | <= 150 ms |
| Günlük ileri sarma (2.000 kayıt) | <= 300 ms |
| Toplam (soğuk açılış bütçesinin parçası, plan §7.6) | <= 800 ms |

#### 3.6.2 Daha yeni sürümün kaydı (eski uygulama)

| Adım | Davranış |
|---|---|
| Tespit | `containerVer` veya `saveVersion` uygulamanın bildiğinden büyük |
| Yazma | **yasak**; dosyaya ve günlüğüne dokunulmaz, budama yapılmaz |
| Ekran | resimli "güncelle" kartı + mağaza bağlantısı (ebeveyn kapısı arkasında) |
| Oynanabilirlik | daha eski, okunabilir bir anlık görüntü olsa bile onunla **devam edilmez** (ilerleme çatallanır); yalnızca salt-okunur gezme sunulmaz, çünkü yük çözülemez |
| Neden oluşur | OS yedeğinden eski uygulama sürümüne geri dönüş, beta -> mağaza sürümü geçişi |

#### 3.6.3 Makullük denetimi (yüklemede, saf fonksiyon)

| Kod | Denetim | Düzeltme |
|---|---|---|
| P01 | `uid` benzersiz, `nextUid > max(uid)` | yeniden numarala, atıfları güncelle |
| P02 | her nesne açık bir parselin içinde | "Sakla" (malzeme iadesi) |
| P03 | ölçek/dönüş tanımın sınıfına uygun | en yakın izinli değere kıstır |
| P04 | malzeme `[0, tavan]`, para birimi `>= 0`, İlham `<= tavan` | kıstır, `integrity` notu |
| P05 | `ref` çözülüyor (içerik ya da yaratım) | remap -> miras mesh -> yer tutucu; yaratım yoksa karantina |
| P06 | `Creation` modül derinliği <= 3, döngü yok | döngüyü kuran parça karantinaya |
| P07 | `finished` yaratımda desteksiz parça yok | `state = draft`, adadaki kopyalar yerinde kalır (pişmiş mesh korunur) |
| P08 | bina tekil, `BuildingState` ile bina nesnesi eşleşiyor | yetim durum silinir; durumu olmayan binaya L1 |
| P09 | `level` ile `cp` tutarlı (AS eşiği formülü) | `level` `cp`'den yeniden hesaplanır |
| P10 | Detay Puanı `used` = hesaplanan | yeniden hesapla; tavan aşıldıysa nesneler kalır, yeni yerleştirme kapanır (ceza yok) |
| P11 | katı çakışma yok (INTERSECTING/OCCUPIED) | dokunulmaz, tanılamaya yaz (eski hatanın izi; oyuncunun işini bozma) |
| P12 | arazi seviyesi -1..3, komşu farkı kuralları | geçersiz hücre 0'a, boyası korunur |
| P13 | koleksiyon/görev atıfları var | yetim girdi atlanır (silinmez, `passthrough`) |
| P14 | `trash` <= 200, `undo` <= 20, `ledger` <= 200 | en eskiler atılır |
| P15 | toplam nesne <= `OBJECTS_HARD_MAX` | yükleme reddi (A2.k) |

İlke: oyuncunun gördüğü şeyi değiştiren düzeltme (P02, P07) resimli bilgi kartıyla bildirilir; sessiz silme yoktur.

#### 3.6.4 Kurtarma ekranı

Hiçbir geçerli kayıt bulunamadığında (A1 son dal): (1) sakin resimli açıklama; (2) **destek kodu** (8 karakter: uygulama derlemesi + hata sınıfı + kısa özet); (3) "Ham dosyaları dışa aktar" (ebeveyn kapısı; `slot0` + `corrupt/` + `diag/` tek zip, sistem paylaşım sayfası); (4) "`.minik` dosyasından geri yükle"; (5) "Yeni ada başlat" (iki adımlı onay; eski dosyalar `corrupt/` altında kalır, silinmez). Çökme ya da boş ekran kabul edilmez.

### 3.7 Migration zinciri ve altın dosyalar

| Kural | Açıklama |
|---|---|
| Birim | `migrations[n]`: `(raw: unknown) -> unknown`; `saveVersion n -> n+1`. Saf, zaman/rastgelelik kullanmaz, içerik paketine bakmaz |
| Girdi | çözülmüş düz nesne (Zod'dan **önce**); migration eski şemayı kendi küçük koruyucularıyla okur |
| Çıktı | bir sonraki sürümün şemasına uygun düz nesne; zincir sonunda güncel Zod şeması uygulanır |
| Zincir | `saveVersion`'dan güncel sürüme kadar sırayla; atlama yok |
| Değişmez | yayınlanmış bir migration **asla değiştirilmez**; hata varsa yeni sürüm + yeni migration |
| Ne zaman sürüm artar | alan kaldırma/yeniden adlandırma, anlam değişimi, dizi -> harita dönüşümü, kodlama sırası değişimi. Yalnızca isteğe bağlı alan eklemek sürüm artırmaz |
| Diskteki dosya | migration bellekte yapılır; özgün dosya `safety/` altına kopyalanır, sonra yeni sürüm yeni `seq` ile yazılır |
| Günlük | eski `saveVersion` başlıklı günlük, migration'dan **önce** eski kod yoluyla oynatılamaz. Kural: uygulama güncellemesinden sonraki ilk açılışta eski sürümlü günlük varsa, kayıtlar komut düzeyi uyum tablosundan (`commandCompat[n]`) geçirilerek oynatılır; tablo yoksa günlük atlanır ve tanılamaya yazılır. Arka plana geçişte her zaman anlık görüntü alındığı için bu yol yalnızca "çökme + hemen ardından güncelleme" durumunda çalışır |
| İçerik uyumu | `contentVersion` farkı migration değildir: `remapTo` tablosu yüklemede uygulanır (docs/48 §3.10) |
| Geri dönüş | migration başarısızsa dosyaya dokunulmaz, bir sonraki adaya geçilir; hiçbiri geçmezse kurtarma ekranı |
| Destek ufku | tüm eski sürümler; zincir kırpılmaz ("3 yıl sonra da yüklenir") |

Altın dosyalar (`packages/testkit/golden/`):

| Tür | İçerik | Test |
|---|---|---|
| Sürüm arşivi | her yayınlanan `saveVersion` için en az 6 kayıt: yeni oyuncu, 1 saatlik, 30 günlük gündelik, tavan ada (5.000 nesne), karantinalı, 1.5 alanları dolu | her derlemede yükle -> migrate -> şema -> makullük; beklenen özet (AS, nesne sayısı, malzeme toplamı, yaratım sayısı) ile karşılaştır |
| Adım çifti | `vN.mks` ve beklenen `vN+1.json` | migration çıktısı alan alan eşit |
| Bayt altını | güncel sürüm kaydı + beklenen bayt özeti | kodla-çöz-kodla bayt-eşit; kodlayıcı/kütüphane değişimini yakalar |
| Bozuk kümesi | kesik dosya, tek bit hatası (başlık/yük/kuyruk), yanlış magic, deflate bombası, 1 milyon nesne, boş dosya, yalnızca başlık | beklenen sınıflandırma (BOZUK / YENİ_SÜRÜM / REDDET) ve çökmeme |
| Plan arşivi | her `Blueprint.formatVer` ve her içerik sürümünden planlar | içe aktarma + remap sonucu beklenen parça listesi |
| Dışa aktarım | her sürümden `.minik` | içe aktarma, iOS ve Android üretimi dosyalar çapraz |

Kural: bir sürüm yayınlanırken o sürümün altın dosyaları arşive eklenmeden yayın kontrol listesi kapanmaz (docs/64). Arşiv dosyaları silinmez.

### 3.8 Karantina

| Konu | Kural |
|---|---|
| Birim | tek öğe: `IslandObject`, `Creation`, `Blueprint`, `Drawing`, `IslandZone`, `QuestState.active[]` girdisi |
| Ne zaman | öğe şeması geçmedi; makullük düzeltilemedi; pişirme o yaratımda iki kez üst üste hata verdi (çalışma zamanı) |
| Nereye | `SaveRoot.quarantine[]` (`QuarantineEntry`, docs/47 §4.2.15): ham veri aynen saklanır |
| Bağımlılar | karantinaya giren yaratımı kullanan ada nesneleri silinmez: gri yer tutucu + "miras" etiketiyle yerinde kalır, ayak izini korur |
| Oyuncuya | tek resimli kart: "N şey onarılamadı, güvende saklanıyor" + Defter'de "Saklananlar" rafı. Çocuk Modunda da görünür, korkutucu dil/renk yok |
| Geri alma | her açılışta ve her uygulama güncellemesinden sonra karantinadaki öğeler yeniden doğrulanır; geçerse geri yerleştirilir (`flags.bit4`), yeri doluysa envantere/taslaklara |
| Atma | yalnızca oyuncu isterse; iade mümkünse malzeme iadesi hesaplanır |
| Tavan | `QUARANTINE_MAX` öğe; aşılırsa en eski çözümlenmemişler `corrupt/` altına dosya olarak taşınır (yük şişmesin) |
| Çok sayıda öğe | tek yüklemede `QUARANTINE_BULK_THRESHOLD` üzeri öğe karantinaya giriyorsa dosya BOZUK sayılır ve bir önceki anlık görüntü denenir (sistematik bozulma işareti) |

### 3.9 Düşük disk

| Seviye | Koşul | Davranış |
|---|---|---|
| Normal | boş alan >= `DISK_WARN_MB` | — |
| Uyarı | boş alan < `DISK_WARN_MB` | `cache/` LRU boşalt (küçük resim, pişirme); `corrupt/` ve en eski `safety/` sil; günlük yedek kopyası atlanır |
| Kritik | yazma öncesi denetim başarısız (3.4 adım 2) | anlık görüntü yazılmaz; günlük eklemeye devam edilir (küçük); HUD'da **kalıcı** "kayıt bekliyor" ikonu; dokununca resimli açıklama + "yer aç" rehberi |
| Günlük de yazılamıyor | `append` 3 denemede başarısız | durum bellekte sürer; ikon kırmızı varyanta geçer; her `SAVE_RETRY_S` saniyede yeniden denenir; pahalı/geri dönüşsüz komutlar (parsel açma, yükseltme, satın alma teslimi) **kapanır** ve resimli neden gösterilir; yaratıcı eylemler açık kalır |
| Düzelme | yazma başarılı | ikon kalkar, hemen tam anlık görüntü |

Yer açarken hiçbir koşulda silinmeyenler: en yeni 3 anlık görüntü, günlük zinciri, `named/`, `photos/`.

### 3.10 Dışa aktarma dosyası (`.minik`)

Amaç: cihaz değişimi/kayıp koruması (plan §7.5) ve ziyaret yükü (plan §7.10). Tek dosya, iki bölüm.

Kap biçimi (bayt düzeyi: `MNKA` magic, sıkıştırılmamış başlık, bölüm tablosu, kuyruk MAC'i), `kind` değerleri (`island_full` / `island_snapshot`) ve bölüm şemaları **docs/41 §4.1–4.2**'de tanımlıdır; bu dosya biçimi yinelemez. Bölümlerin `SaveRoot` ile eşlemesi:

| `tag` | İçerik | Zorunlu |
|---|---|---|
| `SNAP` | `IslandSnapshot` (docs/47 §4.2.14): ada, kullanılan yaratımlar, çizimler, karakter görünümü. **Ziyaret yükü tam olarak budur** | evet |
| `PRIV` | `SaveRoot`'un kalanı: envanter, İnci (yerel kazanılmış), görev, koleksiyon, araştırma, planlar, hayvanlar, ayarlar, Geri Dönüşüm Kutusu, `sync`, `integrity` | tam yedekte (`island_full`) evet; ziyaret/örnek adada (`island_snapshot`) yok |
| başlık `thumb` | küçük resim (WebP, <= 24 KB) — dosya seçicide ve içe aktarma kartında | evet |
| `JRNL` | Ada Günlüğü fotoğrafları (isteğe bağlı; boyutu büyütür) | hayır |

Dosyaya **girmeyenler:** satın alma yetkileri ve `PurchaseRecord` (mağazadan geri yüklenir), `deviceId`, `installSalt`, tanılama günlüğü, önbellek, `undo` yığını (tam liste docs/41 §3.4).

İmza: HMAC anahtarı cihaza değil uygulamaya bağlıdır (`K_kap`, docs/42 §3.6); iOS'ta üretilen dosya Android'de doğrulanabilir. Bu bir bütünlük işaretidir, gizlilik ya da kimlik kanıtı değildir.

Dışa aktarma akışı (ebeveyn kapısı arkasında; docs/41 §3.4): anlık görüntü al -> bölümleri kur -> `tmp/minik-ada-<tarih>.minik` yaz -> geri oku ve doğrula -> sistem paylaşım sayfası -> paylaşım bitince geçici dosyayı sil.

İçe aktarma akışı (ebeveyn kapısı arkasında):

| Adım | Denetim | Başarısızsa |
|---|---|---|
| 1 | boyut <= `EXPORT_MAX_MB`, magic, bölüm tablosu sınır içinde | "dosya okunamadı" kartı |
| 2 | bölüm özetleri (SHA-256) | aynı |
| 3 | `saveVersion`/`containerVer` <= bilinen | "önce uygulamayı güncelle" kartı |
| 4 | migration zinciri + şema + makullük (3.6 ile aynı kod) | karantinalı öğelerle devam; toplu bozulmada ret |
| 5 | bütçe: nesne sayısı, Detay Puanı, parça bütçeleri | tavan aşımı varsa ret (kısmi içe aktarma yok; ada bütündür) |
| 6 | HMAC | tutmuyorsa **yine kabul**, `integrity.tampered = true` |
| 7 | önizleme kartı: küçük resim, AS, nesne sayısı, oynama süresi; yanında mevcut adanın kartı | oyuncu vazgeçebilir |
| 8 | seçenekler: "Bu adayı **gez**" (salt-okunur ziyaret, `Visit` yazılır) veya "Adamı bununla **değiştir**" (yalnızca `PROF` varsa) | — |
| 9 | değiştir: mevcut durum `safety/` altına + `named/` altına otomatik yedek -> yeni durum yeni `deviceId`'siz, mevcut cihazın `deviceId`'si ve `seq + 1` ile yazılır; `playerId` dosyadakiyle değişir, eski `playerId` `deviceHistory` benzeri `playerHistory` alanına yazılır | yazma hatasında eski durum yerinde |

### 3.11 Geri al yığını ve oturumlar arası kalıcılık

Yükte son `UNDO_PERSIST` (20) adım saklanır (`SaveRoot.undo`). Açılışta yığın yüklenir; her girdinin ters komutu uygulanmadan önce doğrulanır, geçmeyen girdi atlanır (yığın kırılmaz). Yinele yığını oturumlar arası saklanmaz.

### 3.12 OS yedeği ve cihaz değişimi

| Konu | Kural |
|---|---|
| Yedeğe giren | iOS: `slot0/` tamamı + `meta.json`. Android (25 MB sınırı): yalnızca son anlık görüntü + profil + yetki önbelleği (`osbackup/`, docs/41 §3.8); planlar ve yedek geçmişi dışa aktarma dosyasıyla taşınır (G0 kararı) |
| Yedeğe girmeyen | `cache/`, `diag/`, `corrupt/`, `safety/`, `device/` |
| iOS | dosyalar `Application Support` altında; hariç tutulanlar `isExcludedFromBackup` |
| Android | Otomatik Yedekleme kuralları (`dataExtractionRules`): yalnızca `osbackup/` + `meta.json` dahil (25 MB sınırı) |
| Yeni cihaz tespiti | `slot0` var ama `device/` yok (yedekten dönülmüş) -> yeni `deviceId` üret, eskisini `meta.deviceHistory`'ye ekle, `playerId` aynı kalır, `seq` sürer, `sync.vector` yeni girdi alır |
| Aynı kayıt iki cihazda (1.0) | birbirinden habersiz ayrışır; 1.5'te hesap bağlanınca çatışma ekranı (docs/40). 1.0'da bilgi satırı: "Adan bu cihazda saklanır" |
| Uygulama silinirse | OS yedeği yoksa ada kaybolur; bu yüzden haftalık nazik yedek önerisi |

## 4. Veri

Yük şeması: `SaveRoot` ve alt modelleri docs/47 §4.2. Bu dosyanın kendi küçük yapıları:

```json
{
  "meta.json": {
    "hintVer": 1, "lastSeq": 8841, "lastSnapshot": "snap-000000008800.mks",
    "lastWriteOkAt": 1790000000000, "appBuild": 142, "saveVersion": 3,
    "pendingFailures": 0, "lowDisk": false
  }
}
```

```json
{
  "integrity": {
    "prevHash": "9c1d0b7e2a44f1836be07a5c92d4e0f1a6c3b8d97e5f20413a8b6c7d9e0f1a2b",
    "commandCount": 8841, "tampered": false,
    "earned": { "cur.soft.sikke": 4210, "cur.play.ilham": 1890, "cur.premium.inci": 35 },
    "spent":  { "cur.soft.sikke": 3870, "cur.play.ilham": 1828, "cur.premium.inci": 0 }
  }
}
```

Tanılama günlüğü satırı (yerel, serbest metin ve kişisel veri içermez):

```json
{ "t": 1790000000000, "sys": "save", "ev": "save_write_fail", "step": 5, "err": "ENOSPC", "seq": 8841, "free_mb": 12 }
```

Olay adları (docs/43 kuralıyla): `save_write_start`, `save_write_ok`, `save_write_fail`, `save_load_ok`, `save_load_fallback`, `save_load_corrupt`, `save_newer_version`, `save_migrate_ok`, `save_migrate_fail`, `save_quarantine_add`, `save_quarantine_restore`, `journal_append_fail`, `journal_replay_stop`, `export_write_ok`, `import_reject`, `import_ok`, `backup_restore_ok`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yazma sırasında süreç ölümü | çökme, OS sonlandırması, pil | tmp + fsync + rename; silme en son | açılışta `.tmp` artığı | artık silinir; önceki anlık görüntü + günlük |
| Cihaz kapanması (yarım sektör) | güç kesintisi | fsync + kuyruk `totalLen` | `endMagic`/CRC | bir önceki anlık görüntü |
| Bozuk bayt | depolama hatası | CRC + SHA | A2 | sonraki aday; hiçbiri yoksa günlük/adlandırılmış yedek |
| Kesik günlük kuyruğu | yazarken ölüm | kayıt başına CRC | okuma | geçerli önek kullanılır |
| Günlük sıra boşluğu | dosya silinmiş/karışmış | `seq` zinciri | A4 | boşluktan önce dur |
| Yeniden oynatma ayrışması | uygulama güncellemesi arası çökme, belirleyicilik hatası | arka planda her zaman anlık görüntü; `check` özeti | `check` farkı | o noktada dur; tanılamaya `journal_replay_stop` |
| Daha yeni sürümün kaydı | sürüm düşürme, yedekten dönüş | — | başlık | yazma yok, güncelle kartı |
| Migration hatası | hatalı migration, beklenmeyen eski veri | altın dosya arşivi | istisna/şema | dosyaya dokunma, sonraki aday, destek kodu |
| Düşük disk | depolama dolu | yazma öncesi denetim | `freeSpace`, `ENOSPC` | 3.9 kademeleri |
| Yazma izni/IO hatası | OS kısıtı, dosya kilidi | tek yazıcı, tek süreç | hata kodu | 3 deneme + kalıcı ikon |
| Deflate bombası / dev dosya | kurcalama, bozuk içe aktarma | `payloadLenRaw` ve `RAW_MAX` | başlık | ret, çökme yok |
| 1 milyon nesneli kayıt | kurcalama | `OBJECTS_HARD_MAX`; akışlı çözücü nesne sayısını erken görür | A2.k | ret |
| Saat geri alma | kullanıcı/otomatik saat | mantık `seq` ve oyun süresine dayanır | `writtenAtMs` < önceki | yalnızca günlük yedek adlandırması etkilenir |
| Arka planda süre yetmedi | OS süreyi kesti | günlük zaten yazılmış; anlık görüntü isteğe bağlı | sonraki açılışta günlük uzun | ileri sarma |
| İçe aktarmada mevcut adanın kaybı | kullanıcı hatası | zorunlu otomatik yedek + iki adımlı onay | — | `named/` ve `safety/` altından geri yükle |
| Bellek baskısında serileştirme | büyük ada + düşük bellek | worker'da, akışlı; tepe bellek <= `3 x ham yük` | bellek uyarısı olayı | önbellekleri boşalt, yazmayı bir kez yeniden dene |
| İki yazıcı yarışı | çift tetikleyici | tek yazma kuyruğu, "kirli" bayrağı | — | — |
| Fotoğraf dosyası kayıp | kullanıcı/OS temizliği | yükte yalnızca atıf | yüklemede `stat` | Günlük sayfasında boş çerçeve, sayfa silinmez |
| HMAC tutmuyor | kurcalama, anahtar değişimi | — | kuyruk | yükle, `tampered` işaretle |

## 6. Test ve kabul ölçütleri

| # | Test | Ölçüt |
|---|---|---|
| 1 | Öldürme enjeksiyonu: 3.4'teki 11 adımın her birinin öncesinde/sonrasında ve günlük eklemenin ortasında süreç sonlandırma (sahte `Storage` ile birim düzeyi + gerçek cihazda betikli) | her noktada açılış tutarlı durum verir; kayıp <= son `JOURNAL_FLUSH_MS` |
| 2 | Bozma: rastgele bit çevirme (başlık, yük, kuyruk, günlük) 10.000 tekrar | hiç çökme yok; sınıflandırma doğru; bir önceki geçerli duruma düşülür |
| 3 | Bayt-eşitlik (özellik tabanlı) | rastgele komut dizisi sonrası kodla-çöz-kodla yük bayt-eşit |
| 4 | Yeniden oynatma eşdeğerliği | anlık görüntü X + günlük oynatımı = doğrudan durumun yükü (bayt-eşit) |
| 5 | Altın dosyalar | tüm arşiv her derlemede yeşil; 2 sürüm geriden geçiş DoD maddesi |
| 6 | Dolu disk: `freeSpace` 0 ve `ENOSPC` enjeksiyonu her adımda | veri kaybı yok; ikon çıkar; yer açılınca kendiliğinden düzelir |
| 7 | Daha yeni sürüm kaydı | tek bayt yazılmaz (dosya özetleri değişmez) |
| 8 | 1 milyon nesne, deflate bombası, boş dosya | <= 1 sn içinde ret, bellek tepe <= 150 MB |
| 9 | Dışa aktar -> başka platformda içe aktar (iOS <-> Android) | ada bayt-eşit `ISLD`; görsel karşılaştırma eşik içinde |
| 10 | OS yedeğinden dönüş (iki platform) | ada gelir; yeni `deviceId`; `playerId` aynı |
| 11 | Karantina: sentetik kayıtta 1, 10, 500 bozuk nesne | 1 ve 10: ada açılır, kart gösterilir; 500: önceki anlık görüntüye düşer |
| 12 | Süre: 5.000 nesneli ada, min cihaz | yükleme <= 800 ms; anlık görüntü yazımı ana iş parçacığını <= 4 ms bloklar |
| 13 | Arka plana geçiş | 100 tekrarın 100'ünde günlük yazılmış; >= 95'inde anlık görüntü tamamlanmış |
| 14 | 30 günlük bot oynanışı | dosya boyutu büyümesi izlenir; `slot0` toplamı <= `SLOT_BUDGET_MB` |
| 15 | Geri al kalıcılığı | kapat-aç sonrası son 20 adım geri alınabilir |

Kabul: 1–8 CI'da her derlemede; 9–10, 13 her sürüm adayında cihazda (docs/50); "0 veri kaybı" dikey dilim ve 1.0 DoD ölçütü.

## 7. Bağımlılıklar

docs/46 (komut, olay, `Storage`/`Lifecycle` arayüzleri, DI), docs/47 (yük şeması), docs/48 (remap tablosu, içerik sürümü), docs/40 (bulut senkron: `sync`, çatışma), docs/41 (çevrimdışı), docs/42 (HMAC, makullük, güvenlik), docs/38 (bellek bütçesi, önbellek LRU), docs/30 (plan kodu; aynı kodlayıcı), docs/49–51 (öldürme/bozma testleri, kayıt doğrulayıcı aracı), docs/64 (altın dosya arşivleme maddesi).

Planla çelişki/boşluklar (G0 durumu):

| # | Konu | Çözüm |
|---|---|---|
| 1 | Açılış sırası | G0'da kapatıldı: anlık görüntü -> günlük -> önceki anlık görüntü -> günlük yedek -> (1.5+ bulut) -> kurtarma ekranı. Bulut dalı `SyncService` üzerinden; 1.0'da `NullSync` "yok" döner. `named/`, `safety/` yedekleri günlük yedekle aynı basamakta denenir |
| 2 | Capacitor Filesystem fsync/atomik yeniden adlandırma/boş alan sağlamaz | G0'da kapatıldı: bu üçünü sağlayan ince yerel `Storage` eklentisi Faz 2 kapsamındadır |
| 3 | Geri al sınırı | G0'da kapatıldı: oturumda 100, editörde 200 adım, kapanınca son 20 ("sınırsız" değil) |
| 4 | `.minik` hem tam yedek hem ziyaret yükü | tek kap, `SNAP` + isteğe bağlı `PRIV` bölümü (docs/41 §4.1) |
| 5 | Geri Dönüşüm Kutusu "7 gün" gerçek takvim gerektirir | gerçek saatle ölçülür ama saat geri alınırsa süre **uzamaz/kısalmaz**: girdi hem `at` hem `atPlayMs` taşır; silme yalnızca ikisi de eşiği geçince |
| 6 | Tek cihazda birden çok çocuk (kardeş) için profil planda yok | dizin `slot0` adıyla ayrıldı; özellik kapsam dışı, docs/57'ye öneri |
| 7 | İçe aktarmada `playerId` kimin | dosyadaki `playerId` korunur (aynı oyuncunun cihaz değişimi varsayımı); ziyaret amaçlı gezmede mevcut kimlik değişmez |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| `HEADER_BYTES` / `TRAILER_BYTES` | 96 / 72 | `.mks` kap sabitleri |
| `JOURNAL_HEADER_BYTES` | 40 | `.mkj` başlığı |
| `DEFLATE_LEVEL` | 6 | sabit; bayt-eşitlik için |
| `SNAPSHOT_KEEP` | 3 | plan §7.4 |
| `DAILY_KEEP` | 7 | plan §7.4 |
| `NAMED_KEEP` | 5 | adlandırılmış yedek |
| `SAFETY_KEEP` | 3 | güvenlik yedeği |
| `CORRUPT_KEEP` | 3 | saklanan bozuk dosya |
| `SNAPSHOT_INTERVAL_S` | 60 | plan §7.4 |
| `SNAPSHOT_MIN_GAP_S` | 5 | önemli olay seyreltme |
| `JOURNAL_FLUSH_MS` | 1000 | günlük toplu yazma aralığı |
| `JOURNAL_FLUSH_RECORDS` | 20 | kayıt eşiği |
| `JOURNAL_ROTATE_BYTES` | 262144 (256 KB) | günlük döndürme |
| `JOURNAL_ROTATE_RECORDS` | 2000 | günlük döndürme |
| `SAVE_RETRY_S` | 10 | başarısız yazma yeniden deneme |
| `OBJECTS_HARD_MAX` | 20000 | yükleyici ret sınırı (1.0 tavanı 5.000'in 4 katı) |
| `RAW_MAX` | 64 MB | açılmış yük tavanı |
| `FILE_MAX` | 16 MB | saklanan dosya tavanı |
| `EXPORT_MAX_MB` | 24 | `.minik` tavanı (fotoğraflar dahil); docs/41 §3.6 ile aynı |
| `DISK_MARGIN` | 1 MB | yazma öncesi ek pay |
| `DISK_WARN_MB` | 50 | uyarı seviyesi |
| `SLOT_BUDGET_MB` | 40 | `slot0` toplam hedefi (fotoğraf hariç) |
| `PHOTOS_BACKUP_MAX_MB` | 15 | iOS yedek bütçesi için; Android'de fotoğraflar yedeğe girmez (G0) |
| `QUARANTINE_MAX` | 200 | yükteki karantina tavanı |
| `QUARANTINE_BULK_THRESHOLD` | 100 veya nesnelerin %10'u (küçük olan) | sistematik bozulma eşiği |
| `UNDO_PERSIST` | 20 | plan §4.10 |
| `DIAG_LOG_BYTES` | 2 x 256 KB | tanılama halkası |
| `SAVE_LOAD_BUDGET_MS` | 800 | min cihaz yükleme bütçesi |
| Destek kodu uzunluğu | 8 karakter | kurtarma ekranı |
