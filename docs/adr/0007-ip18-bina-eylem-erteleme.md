# ADR 0007 - İP-18 bina eylem şeridi: 1.1'e ertelenen eylemler

Durum: kabul. Kapsam: docs/66 İP-18, `packages/content/src/building-actions.ts`.

Bina panelindeki eylem kutuları gerçek düğme oldu. Her eylem anahtarı üç yoldan birine bağlıdır: panel/alt ekran açmak, karakteri etkileşim noktasına yürütüp `life.doActivity` çalıştırmak ya da ertelemek. İçerik doğrulayıcı (V-B05) tabloda olmayan anahtarı hata sayar. Ertelenen anahtarlar tabloda `defer` olarak kalır ve bina panelinde çizilmez ("çalışmayan düğme yok").

Ertelenenler ve gerekçe:

1. (İP-19 ile ertelemeden çıktı) `music_layers`, `zone_music`, `island_song` Müzik Stüdyosu panelinde (plak ve katman seçimi), `recording_room.record_sound` davul/ızgara serbest çalmada, `fishing`, `shell_collect`, `dive_pier.dive` balık/kabuk mini oyununda, `rhythm_game` ritim mini oyununda çalışır (docs/66 İP-19).
2. `exhibit_creation`: sergi nesnesi ve sergi yerleştirme komutu yok.
3. `night_windows`: pencere ışığı görünüm anahtarı için ev render desteği yok.
4. `bulk_move`, `layout_slots`: çoklu seçim taşıma ve yerleşim yuvaları için yerleştirme sisteminde komut yok.
5. `surface_effects`, `mirror_chrome`: yüzey efekti / krom ayna malzemesi render desteği yok.

Diğer eylemler karakter etkinliğine (`act:`), mevcut panellere (`panel:`) ya da bina alt ekranlarına (`view:`) bağlanır; tek tek tablo `building-actions.ts` içindedir.
