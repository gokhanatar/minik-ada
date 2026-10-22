# ADR 0006 - İP-11 kesintileri

Durum: kabul. Kapsam: Serbest/Usta kademeleri ve yaratıcılık katmanları (docs/66 İP-11, docs/14).

Teslim edilenler: Serbest araçlar (konum, döndürme, ölçek, çoğalt, aynala, grupla), renk + kendi paletim (`palette.*`, yeni küçük sistem) + damlalık, şekil tutamaçları (`creation.setHandle`), Canlandır (dön, sallan, zıpla; en çok 8), Usta (simetri, hassas itme, kat kesiti, modüller), plan rafı, aç-ve-değiştir (kendi yaratımların), Resim Tahtası (+ editörde baskı levhası).

Kesilenler ve gerekçe:

1. **Desen (çizgi, puan, kareli, dalga):** parça kaydında ve `PartExtra`da desen alanı ve çekirdek komutu yok; kayıt şemasını büyütmek bu paketin dışında. Sonraki iş.
2. **Ada tarafında baskı görünümü:** `partExtra.drawingId` ve `island.setPrint` verisi doğru yazılır; pişirme atlası (docs/14 §3.8, 256x256) ve ada render'ı yok. Baskı yalnızca editörde levha olarak görünür.
3. **Katalog nesnesinden aç-ve-değiştir (`sourcePlan`):** içerik şemasında ve hiçbir tanımda `sourcePlan` yok. "Aç ve değiştir" bitmiş kendi yaratımlarını `creation.reopen` ile açar.
4. **Canlandır içerik tanımları:** `beh.*` içerik tanımı yok (çekirdek yoksa kabul eder); kimlikler oyun özelliğinde (`MOTION_ID`). Parametreler (hız, genlik) yok; ön izleme sabit hız. Ada render'ı hareketi çizmez.
5. **Tutamaç/ölçek/halka sürükleme (gizmo):** yerine adım düğmeleri (docs/14 §3.4 "dokunma alternatifi"). Yatır (tilt), özel kılavuz, dizi/dairesel/yol çoğaltma, hizala/dağıt, kilitle/gizle, şablon, kement kesildi.
6. **Araştırma kapısı (AR/A2/A3/A5 silüetleri):** araçlar yalnızca kademeyle açılır.
7. **Simetri:** yalnızca kutu merkez düzlemi (X veya Z); araç eylemleri ikizle tek geri al adımıdır, editörden eklenen parçanın ikizi ayrı adımdır (kare başında eklenir). Taşıma sürüklemesi ikize yansımaz. Dairesel simetri yok. Asimetrik parçalar (kama, merdiven) için ikiz yalnızca konum/yaw aynasıdır.
8. **İlham kartları:** İP-10'daki kart (renk x parça x konu) korunur; 12 "üstünlük" kartı eklenmedi.
9. **Plan raf işlemleri** ada yığınındadır (docs/14 §3.20); editör geri al düğmesi bunları geri almaz.
10. **Parça rafı:** Serbest/Usta rafı açılmış tüm parçalardır (bedelsiz + tarifi öğrenilmiş); aile şeridi yok.
