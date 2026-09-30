# 43 — Analitik ve Tanılama

> Kapsam: **1.0** = olay sözlüğü ve şeması sabit; `Analytics` arayüzü; olaylar yalnızca **cihaz içi halka tampona** yazılır; tanılama günlüğü ve `diagnostics()`; destek kodu; ebeveyn alanından elle dışa aktarılan tanılama dosyası; karar verisi mağaza panolarından. **Çevrim içi (1.5)** = olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla (birinci taraf); çocuk profillerinden hiçbir gönderim yok (G0); üçüncü taraf analitik/çökme SDK'si yok.

---

## 1. Amaç ve ilkeler

1. **Karar vermeye yetecek kadar, fazlası değil.** Her olayın bir sorusu vardır (hangi huni, hangi denge sorusu, hangi hata). Sorusu olmayan olay sözlüğe girmez.
2. **1.0'da cihazdan dışarı hiçbir veri çıkmaz** (plan §7.9). Olaylar yazılır, çünkü (a) beta ve oynatma testlerinde elle toplanan dosyalar karar verisidir, (b) 1.5'te şema değişmeden gönderim başlayabilsin.
3. **Kişisel veri yok, serbest metin yok, kalıcı kimlik yok.** Olay alanları kapalı kümelerdir: sayımlı değerler, içerik kimlikleri, kovalanmış sayılar.
4. **Olay komut değildir, ama komuttan türer.** K9 gereği oyun durumu değişiklikleri zaten komuttur; olayların çoğu komut gözlemcisinden üretilir, sistemler `track` çağırmaz. Böylece analitik oyun kodunu kirletmez.
5. **Analitik oyunu asla yavaşlatmaz ve bozmaz.** `track` eşzamanlı, O(1), asla fırlatmaz; yazma toplu ve arka plandadır; hata olursa olay düşer, oyun sürer.
6. **Tanılama ayrı bir şeydir.** Hata ve durum kodları tanılama günlüğüne; ürün kullanımı analitiğe. İkisi farklı saklanır, farklı süre tutulur, aynı veri kurallarına uyar.
7. **Sözlük tek kaynaktır.** Bu dosyadaki tablo, `content/analytics/events.json` kataloğundan üretilir veya onunla CI'da karşılaştırılır; ikisi ayrışamaz.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0, K12 | 1.0'da ağ gönderimi yok; Sentry/PostHog vb. yok. Çökme verisi: App Store Connect ve Play Console. |
| K9 | Olayların çoğu komut gözlemcisinden türetilir. |
| K14 | Herkes çocuk gibi korunur: 1.0'da olay alanlarında cihaz/kişi kimliği yok. |
| K15 | Zaman damgası yerine oturum içi göreli süre ve "kurulumdan bu yana gün" kovası; saat değişimi analitiği bozmaz. |
| Plan §7.9 | Olay adı `alan_nesne_eylem` (snake_case, geçmiş zaman yok). Ortak alanlar: oturum, sürüm, AS, cihaz katmanı. Anonim kimlik; olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla, çocuk profillerinden asla (G0). Her sistem `diagnostics()` verir. 1.0'da yerel halka tampon; ağ gönderimi çevrim içi dönemde, çocuk politikalarına uygun bir uygulamayla ve ebeveyn onayıyla. |
| Plan §7.10 | `Analytics` arayüzü + `Local*/Null*` uygulamaları; 1.5'te uygulama takılır. |
| Plan §14 | 1.0'da ürün analitiği yok -> karar verisi mağaza metrikleri + çökme panoları + beta/çocuk oynatma testleri. |

---

## 3. Kurallar ve akışlar

### 3.1 Kapsam çizgisi

| Öğe | 1.0 | 1.5 |
|---|---|---|
| Olay sözlüğü ve şemaları | tam, sabit | aynı (eklemeler sürümle) |
| `track` çağrıları | var | var |
| Yerel halka tampon | var | var (gönderim kuyruğu olarak da) |
| Tanılama günlüğü + `diagnostics()` | var | var |
| Destek kodu | var | var |
| Tanılama dosyası dışa aktarma | ebeveyn kapısı arkasında, elle | aynı |
| Ağ gönderimi | **yok** | ebeveyn onayıyla, birinci taraf uç nokta |
| Toplulaştırılmış sayaçlar (cihazda) | hesaplanır, yalnızca yerel | çocuk profillerinde gönderilen tek biçim |
| Olay akışı gönderimi | yok | yalnızca `adult` doğrulanmış profil + onay |
| Üçüncü taraf analitik / çökme SDK'si | yok | **yok** (ADR ile değişebilir; bkz. §3.9) |
| Panolar | yok (mağaza panoları + dosya analizi) | birinci taraf panolar |

### 3.2 Veri kuralları

**İzinli alan türleri**

| Tür | Örnek | Kural |
|---|---|---|
| Sayımlı değer | `outcome: "purchased"` | kataloğun tanımladığı küme dışı değer olay düşürür |
| İçerik kimliği | `assetId: "deco.garden.bench_01"` | yalnızca içerik kataloğundaki kimlikler; oyuncu yaratım kimliği **değil** |
| Kovalanmış sayı | `parts: "16_31"` | kova kümeleri §3.4 |
| Küçük tamsayı | `level: 3` | kataloğun verdiği aralıkta |
| Mantıksal | `firstTime: true` | — |

**Yasak içerik** (lint + çalışma zamanı doğrulaması): serbest metin (ad, başlık, arama sorgusu, hata mesajı metni), `playerId`, `deviceId`, `installSalt`, mağaza işlem kimliği/kanıtı, dosya yolu, cihaz modeli dizgisi (yalnızca cihaz **katmanı**), duvar saati zaman damgası, konum, IP, dil dışında yerel ayar ayrıntısı, oyuncu yaratımının içeriği veya kimliği, içe aktarılan dosyanın adı.

**Kimlik politikası**

| Kimlik | 1.0 | 1.5 |
|---|---|---|
| Oturum kimliği (`sid`) | her oturum başında 64 bit rastgele; yalnızca tamponda | aynı |
| Analitik kurulum kimliği (`iid`) | **yok** | yalnızca yetişkin profil + onay; `playerId`'den bağımsız rastgele; ebeveyn alanından sıfırlanabilir |
| `playerId` / `deviceId` | olaylarda hiçbir zaman | hiçbir zaman |

### 3.3 Adlandırma kuralı

- Biçim: `alan_nesne_eylem`, küçük harf ASCII, alt çizgi; eylem şimdiki zaman kökü (`place`, `finish`, `fail`, `open`, `show`, `result`).
- `alan` kümesi (kapalı): `app`, `tutorial`, `build`, `building`, `creation`, `plan`, `progress`, `economy`, `craft`, `quest`, `collection`, `achievement`, `discovery`, `npc`, `pet`, `photo`, `share`, `world`, `visit`, `ugc`, `guardian`, `iap`, `save`, `backup`, `perf`, `content`, `event`, `error`, `sync`, `account`, `consent`, `social`.
- Sonucu belirsiz eylemler tek `_result` olayıyla ve `outcome` alanıyla yazılır (ayrı `_ok`/`_fail` olay çifti yerine), yalnızca hata yolunun ayrı sorusu varsa `_fail` kullanılır (`save_write_fail`).
- Alan adları camelCase İngilizce.
- Olay adı ve alan adı **asla yeniden kullanılmaz**; anlam değişirse yeni ad; eskisi katalogda `deprecated`.

### 3.4 Ortak zarf ve kovalar

**Zarf alanları** (her olayda; `setContext` ile tutulur, `track` başına kopyalanmaz)

| Alan | Tür | Açıklama |
|---|---|---|
| `v` | tamsayı | olay şeması sürümü |
| `e` | dizgi | olay adı |
| `sid` | dizgi | oturum kimliği |
| `n` | tamsayı | oturum içi sıra |
| `t` | tamsayı | oturum başından bu yana ms |
| `app` | dizgi | uygulama sürümü |
| `cv` | dizgi | içerik sürümü |
| `plat` | `ios` / `android` / `web` | — |
| `tier` | `min` / `mid` / `high` / `tablet` | cihaz katmanı (docs/37) |
| `q` | `low` / `mid` / `high` | o anki kalite profili |
| `as` | tamsayı | Ada Seviyesi |
| `ses` | tamsayı | kurulumdan bu yana oturum sayısı, 50'de tavan |
| `day` | kova | kurulumdan bu yana gün: `0`, `1`, `2`, `3`, `4_6`, `7_13`, `14_29`, `30_89`, `90p` |
| `lang` | dizgi | etkin dil paketi kodu |
| `guard` | `default` / `relaxed` | koruma profili varsayılanda mı (docs/33 §3.2) |
| `text` | `off` / `on` | "Etiketleri göster" ayarı (metinsiz oynanış ölçümü için) |

**Kova kümeleri**

| Ad | Kovalar |
|---|---|
| `dur` | `lt10s`, `10_30s`, `30_60s`, `1_3m`, `3_10m`, `10_30m`, `30_60m`, `60mp` |
| `cnt` | `0`, `1`, `2_3`, `4_7`, `8_15`, `16_31`, `32_63`, `64_127`, `128_255`, `256p` |
| `ms` | `lt50`, `50_100`, `100_250`, `250_500`, `500_1000`, `1_2s`, `2_5s`, `5sp` |
| `kb` | `lt16`, `16_64`, `64_256`, `256_1024`, `1_4mb`, `4mbp` |
| `pct` | `0`, `1_10`, `11_25`, `26_50`, `51_75`, `76_99`, `100` |

### 3.5 Olay sözlüğü

Sütunlar: **olay** · **tetik** · **alanlar** (zarf hariç) · **soru**. "Komut" kaynağı, olayın komut gözlemcisinden türediğini gösterir; "UI" arayüzden, "Sistem" yaşam döngüsü/hizmetlerden.

**Uygulama ve oturum**

| Olay | Kaynak / tetik | Alanlar | Soru |
|---|---|---|---|
| `app_session_start` | Sistem / oturum başı | `launch: cold/warm`, `coldMs: ms`, `restore: none/os_restore/file_restore` | açılış bütçesi tutuyor mu |
| `app_session_end` | Sistem / arka plana geçiş > 5 dk veya kapanış | `dur: dur`, `events: cnt` | oturum uzunluğu dağılımı |
| `app_quality_change` | Sistem | `from`, `to`, `reason: fps/thermal/memory/user` | uyarlamalı kalite ne sıklıkla düşüyor |
| `app_memory_warn` | Sistem | `level: moderate/critical` | bellek baskısı sıklığı |
| `app_context_lost` | Sistem | `recovered: bool` | WebGL bağlam kaybı |
| `app_device_unsupported` | Sistem | `reason: webgl/memory/os/webview` | desteklenmeyen cihaz oranı (beta) |

**Öğretici ve ilk deneyim**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `tutorial_step_show` | UI | `stepId` | adım görüldü mü |
| `tutorial_step_complete` | Komut | `stepId`, `dur: dur`, `hintShown: bool` | adım zorluğu |
| `tutorial_step_skip` | UI | `stepId` | atlanan adımlar |
| `tutorial_flow_complete` | Komut | `dur: dur` | öğretici tamamlama |

**Yerleştirme**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `build_mode_open` | UI | `entry: hud/building/quest` | Kur modu kullanımı |
| `build_object_place` | Komut | `assetId`, `category`, `firstOfAsset: bool` | hangi nesneler kullanılıyor |
| `build_place_reject` | Komut (doğrulayıcı) | `status: INTERSECTING/OCCUPIED/RESERVED/BLOCKED/OUTSIDE_ISLAND/FLOATING/UNSUPPORTED`, `category` | hangi ret nedenleri kafa karıştırıyor |
| `build_fix_apply` | Komut | `fix: nudge/drop/rotate/support` | tek dokunuş düzeltmeler işe yarıyor mu |
| `build_object_remove` | Komut | `assetId`, `to: storage/recycle` | — |
| `build_undo_use` | Komut | `ctx: island/editor`, `depth: cnt` | geri al ihtiyacı |
| `build_catalog_search` | UI | `resultCount: cnt`, `usedFilter: bool` | arama işe yarıyor mu (sorgu metni **yazılmaz**) |

**Binalar ve ilerleme**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `building_construct` | Komut | `buildingId` | bina sırası |
| `building_upgrade` | Komut | `buildingId`, `level` | yükseltme temposu |
| `building_specialize` | Komut | `buildingId`, `specId` | uzmanlaşma tercihleri |
| `progress_level_up` | Komut | `as` (yeni) | AS eğrisi (simülatörle karşılaştırma) |
| `progress_parcel_unlock` | Komut | `index`, `hasMarker: bool` | parsel temposu |
| `progress_research_complete` | Komut | `nodeId` | araştırma yolları |
| `progress_affinity_up` | Komut | `affinity`, `level` | eğilim dağılımı |

**Yaratım ve plan**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `creation_editor_open` | UI | `tier: easy/free/master`, `entry: atelier/free_atelier/open_and_edit/plan` | editör kullanımı |
| `creation_tier_change` | UI | `from`, `to` | kademe geçişleri |
| `creation_tool_use` | Komut (oturum sonunda toplulaştırılmış) | `toolId`, `count: cnt` | hangi araçlar kullanılıyor |
| `creation_unsupported_show` | Komut | `parts: cnt`, `resolved: drop/support/undo/draft` | destek uyarısı anlaşılıyor mu |
| `creation_finish` | Komut | `tier`, `parts: cnt`, `anim: cnt`, `drawings: cnt`, `modules: cnt`, `dur: dur`, `fromCard: bool` | yaratım derinliği; İlham kartı etkisi |
| `creation_name_set` | Komut | `kind: emblem/picker/text` | amblem/kelime seçici kullanımı |
| `creation_draft_save` | Komut | `parts: cnt` | yarım proje oranı |
| `creation_bake_fail` | Sistem | `reason: timeout/memory/geometry` | pişirme hataları |
| `plan_save` | Komut | `parts: cnt`, `origin: own/imported/sample` | plan kullanımı |
| `plan_rebuild` | Komut | `missing: cnt` | eksik tarif sürtünmesi |
| `plan_export` | Komut | `carrier: text/qr_single/qr_multi/file/card`, `size: kb` | taşıyıcı tercihleri |
| `plan_import_result` | Komut | `carrier`, `outcome: ok/rejected`, `reason`, `legacy: cnt` | içe aktarma sorunları |

**Ekonomi, zanaat, görev, koleksiyon, canlılar**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `economy_session_summary` | Sistem / oturum sonu | `coinEarned: cnt`, `coinSpent: cnt`, `inspirationEarned: cnt`, `materialsGathered: cnt`, `pearlsEarned: cnt` (kovalar x10 ölçekli) | simülatör kalibrasyonu |
| `economy_shortfall_show` | UI | `resourceId`, `context: build/upgrade/craft/parcel` | darboğaz malzemesi |
| `economy_shortfall_navigate` | UI | `resourceId` | "nereden bulunur" işe yarıyor mu |
| `craft_recipe_make` | Komut | `recipeId`, `building` | tarif kullanımı |
| `quest_complete` | Komut | `questId`, `type` | görev tamamlama |
| `quest_daily_pick` | UI | `picked: cnt` | günlük önerilerin gönüllü kullanımı |
| `collection_page_complete` | Komut | `pageId` | koleksiyon temposu |
| `achievement_unlock` | Komut | `achievementId` | — |
| `discovery_find` | Komut | `discoveryId`, `phase` | keşif koşulları |
| `npc_request_complete` | Komut | `npcType`, `requestId` | istek sistemi |
| `npc_request_decline` | UI | `npcType` | — |
| `pet_adopt` | Komut | `species` | hayvan yolları |
| `event_window_open` | Sistem | `eventId` | gömülü etkinlik açıldı mı |
| `event_token_convert` | Komut | `eventId`, `tokens: cnt` | etkinlik katılımı |

**Foto, paylaşım, dünya**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `photo_mode_open` | UI | `source: island/visit/atelier` | foto modu kullanımı |
| `photo_capture` | Komut | `ratio`, `tierOut: standard/high`, `filterId`, `frame: bool`, `tiltShift: bool`, `ms: ms`, `fallback: 0..4` | çekim süresi ve düşüş merdiveni |
| `photo_capture_fail` | Sistem | `reason: rt_alloc/context_lost/encode/disk` | çekim hataları |
| `share_card_create` | Komut | `templateId`, `ratio` | şablon tercihleri |
| `share_sheet_open` | UI | `kind: card/photo/plan_file/island_file` | dışa paylaşım girişimi |
| `share_sheet_result` | Sistem | `kind`, `outcome: completed/dismissed/unknown` | paylaşım tamamlama (hedef uygulama bilinmez) |
| `world_sample_visit` | Komut | `sampleId`, `first: bool` | örnek adaların çekiciliği |
| `visit_session_end` | Sistem | `source: sample/imported/remote`, `dur: dur`, `photos: cnt`, `plansSaved: cnt` | ziyaret derinliği |

**UGC, ebeveyn alanı, satın alma**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `ugc_name_block` | Sistem | `surface`, `category` | süzgeç yanlış pozitif tahmini (metin yok) |
| `ugc_input_mode` | UI | `mode: emblem/picker/keyboard` | giriş kipi tercihleri |
| `guardian_gate_show` | UI | `scope` | kapı sıklığı |
| `guardian_gate_result` | Sistem | `scope`, `outcome: pass/fail/cooldown`, `tries: 1..3` | kapı zorluğu |
| `guardian_setting_change` | Komut | `setting`, `value: bool` | varsayılanların değişme oranı |
| `iap_store_open` | UI | `entry: parent_area` (tek giriş yolu; docs/25 §3.5) | mağaza girişi |
| `iap_product_view` | UI | `productId` | ürün ilgisi |
| `iap_purchase_start` | Komut | `productId` | satın alma hunisi |
| `iap_purchase_result` | Sistem | `productId`, `outcome: purchased/pending/cancelled/failed`, `reason` | satın alma hataları |
| `iap_restore_result` | Sistem | `restored: cnt`, `outcome` | geri yükleme |
| `iap_entitlement_suspend` | Sistem | `productId`, `reason: refund/missing/cache` | askıya alma oranı |

**Kayıt, yedek, içerik, performans, hata**

| Olay | Kaynak | Alanlar | Soru |
|---|---|---|---|
| `save_load_result` | Sistem | `source: primary/previous/journal/daily/named/os_restore/recovery`, `ms: ms`, `quarantined: cnt`, `migrated: bool` | kayıt sağlığı |
| `save_write_fail` | Sistem | `reason: disk_full/io/timeout/serialize`, `size: kb` | kayıt hataları |
| `save_disk_low` | Sistem | `freeMb: cnt` | düşük disk |
| `save_migrate_result` | Sistem | `from`, `to`, `outcome` | geçiş hataları |
| `save_quarantine_add` | Sistem | `kind`, `reason` | bozulma türleri |
| `backup_export_result` | Komut | `kind: island_full/island_snapshot`, `outcome`, `size: kb` | yedek alma oranı |
| `backup_import_result` | Komut | `kind`, `action: visit/restore`, `outcome`, `reason` | içe aktarma sorunları |
| `backup_hint_show` | UI | — | öneri sıklığı |
| `backup_hint_act` | UI | `action: export/dismiss/mute` | öneri etkisi |
| `content_asset_missing` | Sistem | `assetId` | eksik varlık |
| `content_pack_hash_fail` | Sistem | `packId` | paket bozulması |
| `perf_frame_summary` | Sistem / 60 sn'de bir ve oturum sonu | `fpsP50`, `fpsP10`, `over33Pct: pct`, `drawP90: cnt`, `jsMsP90`, `objectsVisible: cnt` | performans bütçesi |
| `perf_memory_summary` | Sistem / 5 dk'da bir | `heapMb: cnt`, `texMb: cnt` | bellek bütçesi |
| `error_js_uncaught` | Sistem | `module`, `code` (hata kodu kataloğundan; mesaj metni yok) | yakalanmamış hatalar |
| `error_boundary_hit` | UI | `panelId` | çöken paneller |

**Çevrim içi (1.5; 1.0'da katalogda `status: reserved`)**

| Olay | Alanlar |
|---|---|
| `account_link_result` | `provider`, `outcome`, `rekeyed: bool` |
| `consent_state_change` | `from`, `to` |
| `sync_push_result` | `outcome`, `size: kb`, `ms: ms` |
| `sync_pull_result` | `outcome`, `size: kb` |
| `sync_conflict_show` | `deferCount: cnt` |
| `sync_conflict_resolve` | `choice: local/remote`, `previewed: bool` |
| `social_friend_add_result` | `method: qr/parent_code`, `outcome` |
| `social_sticker_leave` | `stickerId` |
| `social_report_submit` | `category`, `context` |

### 3.6 `Analytics` arayüzü

```
interface Analytics {
  capabilities(): { local: boolean, upload: boolean, eventStream: boolean }
  track<N extends EventName>(name: N, fields: EventFields<N>): void     // eşzamanlı, O(1), asla fırlatmaz
  setContext(ctx: Partial<ContextFields>): void
  flush(): Promise<void>
  readLocal(q?: { names?: EventName[], sinceSeq?: number, limit?: number }): Promise<Result<AnalyticsEvent[]>>
  localSummary(): Promise<Result<LocalSummary>>          // huni ve sayaç özetleri (cihazda hesaplanır)
  exportLocal(gate: GateToken): Promise<Result<FileRef>>
  clearLocal(): Promise<Result<void>>
}
```

- `EventName` ve `EventFields<N>` katalogdan üretilen türlerdir: katalogda olmayan ad veya yanlış alan **derleme hatasıdır**.
- Çalışma zamanında da doğrulanır (geliştirme derlemesinde hata, yayında olay sessizce düşer + tanılama sayacı `analytics.dropped` artar).

**Uygulamalar**

| Uygulama | Nerede | Davranış |
|---|---|---|
| `NullAnalytics` | testler; ebeveyn "cihaz içi kullanım günlüğü"nü kapatırsa | her şey işlemsiz; `capabilities` hepsi `false`; `readLocal` boş |
| `LocalRingAnalytics` | **1.0 varsayılanı** | halka tampona yazar (§3.7); `upload:false` |
| `FirstPartyAnalytics` | 1.5, onay varsa | `LocalRingAnalytics` + gönderim kuyruğu (§3.9) |
| `RecordingAnalytics` | testler | olayları bellekte tutar; iddia (assert) yardımcıları |

**Komut gözlemcisi:** `packages/services/analytics/commandMap` bir veri tablosudur: `komutTürü -> {olay, alanEşleme}`. Sistemler `track` çağırmaz; gözlemci komut **başarıyla uygulandıktan sonra** olay üretir (geri alınan komut ayrı olay üretmez; `build_undo_use` yeterlidir). UI olayları (panel açma, ekran gösterimi) doğrudan `track` ile.

**Oturum sonu toplulaştırmaları:** `creation_tool_use` ve `economy_session_summary` gibi yüksek frekanslı sayımlar olay başına değil, bellekte sayılıp oturum sonunda (arka plana geçişte) tek olay olarak yazılır.

### 3.7 Yerel halka tampon (1.0)

| Kural | Değer |
|---|---|
| Konum | `minik/diag/analytics/` (OS yedeğine, `.minik` dosyasına girmez; docs/41 §3.2) |
| Biçim | satır başına bir olay, MessagePack çerçeveli; parça dosyaları |
| Parçalar | 5 parça x 1.000 olay; beşinci dolunca en eski parça silinir |
| Toplam tavan | 5.000 olay veya 1,5 MB (hangisi önce) |
| Yazma | bellekte toplanır; 30 sn'de bir, arka plana geçişte ve 200 olayda bir parçaya eklenir |
| Kayıp kabulü | çökmede en çok son 30 sn'lik olaylar kaybolur |
| Okuyanlar | (a) geliştirici derlemesinde hata ayıklama menüsü olay görüntüleyici; (b) `localSummary` (Ebeveyn alanı -> Tanılama ekranında basit sayaçlar); (c) tanılama dosyası (§3.8) |
| Silme | "Verilerimi sil"; Ebeveyn alanı -> "Kullanım günlüğünü temizle" |
| Kapatma | Ebeveyn alanı -> "Cihaz içi kullanım günlüğü" (varsayılan açık; kapatınca `NullAnalytics`, mevcut tampon silinir) |
| Beklenen hacim | 30 dk'lık oturumda 150–400 olay -> tampon yaklaşık 15–30 oturum tutar |

`localSummary` cihazda şunları hesaplar (beta ve oynatma testi için): öğretici hunisi, ilk yaratım hunisi, ilk paylaşım hunisi, oturum uzunluğu dağılımı, `build_place_reject` nedenlerinin dağılımı, kalite düşüşleri.

### 3.8 Tanılama günlüğü, `diagnostics()`, destek kodu

**Tanılama günlüğü**

| Kural | Değer |
|---|---|
| Konum | `minik/diag/log/`, halka: 2.000 satır veya 512 KB |
| Satır | `{t, sid, sys, level: info/warn/error, code, counters?}` — `code` hata kodu kataloğundandır (`save.write.disk_full`, `bake.timeout` gibi); **mesaj metni, yol, ad yazılmaz** |
| Kaynak | tüm sistemler, platform eklentileri, servisler |
| Kalıcı olmayan sayaçlar | `analytics.dropped`, `gate.denied`, `command.denied`, `parser.rejected` vb. |

**`diagnostics()`** — her sistem (docs/46) ve servis şu biçimi döner:

```
{ system: "save", status: "ok" | "degraded" | "failed",
  counters: { snapshots: 412, journalBytes: 18234, quarantined: 0 },
  lastErrors: [{ code: "save.write.io", count: 1, sessionsAgo: 3 }] }
```

**Destek kodu:** Ebeveyn alanı -> Tanılama ekranında 12 karakterlik kod (Crockford base32, 4'lü gruplar). İçerir: uygulama/içerik sürümü, platform, cihaz katmanı, her sistemin `status` değeri (2 bit), en sık 2 hata kodunun katalog indeksi, kayıt sağlığı özeti. Kişisel veri içermez; telefonda okunabilir; destek e-postasında dosyasız sorun sınıflandırması sağlar.

**Tanılama dosyası (elle dışa aktarma):**

1. Ebeveyn alanı -> Tanılama -> "Destek için dosya hazırla" (ebeveyn kapısı).
2. İçerik listesi önizlemesi (ne var, ne yok): tanılama günlüğü, analitik halka tamponu, `diagnostics()` dökümü, cihaz katmanı ve OS sürümü, kayıt sağlık özeti. **Varsayılan olarak ada kaydı yoktur**; ebeveyn "adamı da ekle" anahtarıyla `.minik` (`island_full`) ekleyebilir (bozuk kayıt vakaları için).
3. Beta derlemelerinde ek seçenek: o anki ekranın görüntüsü.
4. Tek dosya `minik-tanilama.zip`; `ShareGateway` üzerinden (docs/30 §3.2).

### 3.9 Çevrim içi dönem gönderim tasarımı (1.5 hedef)

**Onay:** Ebeveyn alanında ayrı anahtar "Oyunu geliştirmemiz için anonim kullanım bilgisi gönder" — varsayılan **kapalı**; çevrim içi onay akışının (docs/29 §3.6) içinde ayrı madde. Kapatınca gönderim durur, sunucudaki olay akışı verisi 30 gün içinde silinir.

| Profil | Gönderilen | Kimlik |
|---|---|---|
| Çocuk (`under_13`, `13_15`, `16_17`) | **hiçbir şey** (G0: çocuk profillerinden asla; sayaçlar cihazda kalır) | — |
| Ebeveyn kapısından doğrulanmış (yetişkin) profil, ebeveyn onayıyla | olay akışı (bu sözlük) + `perf_*`, `error_*`, `save_*` toplulaştırmaları | `iid` (rastgele, sıfırlanabilir) |

**Taşıma:** birinci taraf Cloud Function `analyticsIngest` (AB bölgesi); toplu gönderim (<= 200 olay veya 64 KB sıkıştırılmış); Wi-Fi'ı beklemez ama pil tasarruf modunda ertelenir; başarısızlıkta tampon korunur, kuyruk tavanı aşılınca en eski düşer. IP adresi saklanmaz; istek günlüklerinde kısaltılır.

**Depo ve saklama:** projenin kendi veri ambarı; ham olay 14 ay, sonra yalnızca toplulaştırılmış tablolar. Panolarda her hücre en az 20 profil içermeden gösterilmez.

**Üçüncü taraf SDK kararı:** Firebase Analytics / Google Analytics / Sentry vb. **eklenmez**. Gerekçe: Kids Category ve Families kuralları (docs/42 §3.10), reklam kimliği riski, veri envanterinin sade kalması. Çökme verisi 1.5'te de mağaza panoları + birinci taraf `error_*` olaylarıdır. Plan §7.9 ile uyumludur (Sentry/PostHog yok; üçüncü taraf çökme SDK'sı hiçbir sürümde varsayılan değil); değişiklik ADR ile yapılır.

**Uygulama değişimi:** yalnızca DI kaydı: `analytics -> FirstPartyAnalytics`. `track` çağrıları, katalog ve şema değişmez (plan §7.10).

### 3.10 Huniler ve karar soruları

| Huni | Adımlar (olaylar) | Hangi karar |
|---|---|---|
| H1 Öğretici | `app_session_start (ses=1)` -> `tutorial_step_complete` (adım sırası) -> `tutorial_flow_complete` | takılan adımın yeniden tasarımı |
| H2 İlk yaratım | `creation_editor_open` -> `creation_finish` -> `creation_name_set` | editör eşiği; Kolay Yapı yeterli mi |
| H3 İlk paylaşım | `photo_capture` -> `share_card_create` -> `share_sheet_open` -> `share_sheet_result(completed)` | paylaşım sürtünmesi (ebeveyn kapısı etkisi) |
| H4 Satın alma | `iap_store_open` -> `iap_product_view` -> `iap_purchase_start` -> `iap_purchase_result(purchased)` | ürün sunumu, hata oranı |
| H5 Yedek | `backup_hint_show` -> `backup_hint_act(export)` -> `backup_export_result(ok)` | kayıp riskinin azaltılması |
| H6 Plan paylaşımı | `plan_export` -> (alıcıda) `plan_import_result(ok)` -> `plan_rebuild` | plan kodu işe yarıyor mu (beta'da iki cihazla) |

**Denge soruları (ekonomi simülatörü kalibrasyonu, docs/24):** AS'nin oturum sayısına göre eğrisi (`progress_level_up` x `ses`), darboğaz malzemesi (`economy_shortfall_show`), oturum başı kazanç (`economy_session_summary`), "48 saat ilerleme yok" benzeri durgunluk (ardışık oturumlarda `progress_*` olayı olmaması).

**Metinsiz oynanış:** `text: off` bağlamında H1 ve H2 tamamlama oranları (plan §5.4 sınama ölçütünün sahadaki karşılığı).

### 3.11 1.0'da karar verisi: mağaza panoları

| Kaynak | Ölçüm | Kullanım |
|---|---|---|
| App Store Connect | indirme, oturum ve tutunma (paylaşıma izin veren kullanıcılar), çökmeler, satışlar, puanlar | G13 D1/D7 eşiği, çökmesiz oran |
| Play Console | yükleme, elde tutulan yükleyiciler, Android vitals (çökme, ANR, yavaş açılış), satışlar, puanlar | aynı |
| Beta tanılama dosyaları | `localSummary`, halka tampon | huniler, denge |
| Çocuk/yetişkin oynatma testleri | gözlem + tampon | öğretici, ikonlar, editör |

Kısıt (dürüst not): mağaza tutunma ölçümleri yaklaşıktır ve yalnızca izin veren kullanıcıları kapsar; G13 kararı bu belirsizlikle verilir. Yumuşak lansmanda karar eşikleri iki mağazanın ölçümlerinden **düşük olanına** göre uygulanır.

---

## 4. Veri

```json
{
  "AnalyticsEvent": {
    "v": 1, "e": "creation_finish", "sid": "7Q2KX9…", "n": 188, "t": 1284000,
    "app": "1.0.2", "cv": "1.0.0", "plat": "android", "tier": "min", "q": "low",
    "as": 6, "ses": 3, "day": "1", "lang": "tr", "guard": "default", "text": "on",
    "f": { "tier": "easy", "parts": "8_15", "anim": "1", "drawings": "0", "modules": "0", "dur": "3_10m", "fromCard": false }
  },
  "EventCatalogEntry": {
    "name": "creation_finish",
    "since": "1.0.0",
    "status": "active | reserved | deprecated",
    "source": "command",
    "command": "creation.finish",
    "fields": {
      "tier": { "type": "enum", "values": ["easy", "free", "master"] },
      "parts": { "type": "bucket", "set": "cnt" },
      "fromCard": { "type": "bool" }
    },
    "question": "yaratım derinliği; İlham kartı etkisi",
    "funnels": ["H2"]
  },
  "DiagLine": { "t": 1284100, "sid": "7Q2KX9…", "sys": "bake", "level": "warn", "code": "bake.timeout", "counters": { "parts": 142 } },
  "LocalSummary": {
    "sessions": 17,
    "funnels": { "H1": [17, 17, 16], "H2": [9, 7, 7] },
    "rejects": { "FLOATING": 22, "UNSUPPORTED": 9 },
    "qualityDrops": 3
  }
}
```

- `f` olaya özel alanlardır; zarf alanları üst düzeydedir.
- `sid` yalnızca yereldir; 1.5'te çocuk profillerinde gönderilmez.
- Katalog: `content/analytics/events.json`; hata kodu kataloğu: `content/diag/codes.json`. Şemalar docs/47.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Katalog dışı olay | geliştirici hatası | tür üretimi + derleme hatası | derleme | — |
| Yanlış alan değeri | eşleme hatası | çalışma zamanı doğrulaması | `analytics.dropped` | olay düşer; oyun sürer |
| Serbest metin sızması | alanın yanlış türde tanımlanması | katalogda `string` türü **yok** (yalnızca enum, id, bucket, int, bool) | katalog doğrulayıcı | derleme hatası |
| Tampon yazma hatası | disk dolu, G/Ç | toplu yazma; disk denetimi | yazma hatası | bellekteki olaylar düşer; tanılama sayacı; oyun etkilenmez |
| Tampon dosyası bozuk | çökme, yarım yazma | parça başına çerçeve + CRC | okuma | bozuk parça atlanır/silinir |
| Analitik oyunu yavaşlatıyor | aşırı `track` | O(1) tasarım; yüksek frekanslı sayımlar toplulaştırılır | kare başı JS bütçesi testi | olay toplulaştırmaya taşınır |
| Kayıp olaylar | çökme | 30 sn toplu yazma | — | kabul edilir |
| Saat değişimi | kullanıcı | olaylarda duvar saati yok | — | etkilenmez |
| Tanılama dosyası çok büyük | "adamı da ekle" | boyut önizlemesi | boyut | uyarı; yine de oluşturulur |
| (1.5) gönderim başarısız | ağ | kuyruk + geri çekilme | hata kodu | tampon korunur |
| (1.5) onay geri alındı | ebeveyn | — | `consent_state_change` | gönderim durur; sunucuda silme işi |
| (1.5) çocuk profilinden olay akışı gönderildi | hata | `capabilities().eventStream` profil bandından hesaplanır + sunucu reddeder | sunucu doğrulaması | istek reddi; alarm |

---

## 6. Test ve kabul ölçütleri

**Sözleşme testleri (`ANA-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| ANA-C01 | `track` hiçbir uygulamada fırlatmaz; 10.000 çağrıda ortalama <= 5 mikrosaniye (orta cihaz), kare başı tahsis 0 |
| ANA-C02 | `LocalRingAnalytics` ağ çağrısı yapmaz (istek günlüğü 0) |
| ANA-C03 | Tampon tavanı: 6.000 olay sonrası tam 5.000 olay, en eskiler düşmüş |
| ANA-C04 | Katalog: hiçbir alan `string` serbest türünde değil; her olayın `question` alanı dolu |
| ANA-C05 | Yasak içerik taraması: 60 dk'lık bot koşusundan sonra tamponda `playerId`, `deviceId`, ad metinleri, yollar geçmiyor (bayt taraması: koşu sırasında üretilen kimlikler ve adlarla) |
| ANA-C06 | Komut gözlemcisi: katalogda `source: command` olan her olay, ilgili komut uygulandığında tam bir kez üretiliyor; geri alınan komut ek olay üretmiyor |
| ANA-C07 | `clearLocal` ve "Verilerimi sil" sonrası tampon boş |
| ANA-C08 | "Cihaz içi kullanım günlüğü" kapalıyken hiçbir dosya yazılmıyor |
| ANA-C09 | Sözlük tablosu (bu doküman) ile katalog birebir (CI betiği) |
| ANA-C10 | (sahte sunucu, 1.5) çocuk profili hiçbir analitik isteği göndermez; gelen istek sunucuda reddedilir |

**Tanılama**

- Her sistem `diagnostics()` uyguluyor (derleme zamanı arayüz denetimi).
- Destek kodu gidiş-dönüş: üret -> çöz -> aynı özet.
- Tanılama dosyası içerik listesi önizlemeyle birebir; varsayılan dosyada kayıt yok.

**Kabul ölçütleri (1.0)**

1. ANA-C01–C09 yeşil.
2. İlk 60 dakika botu koşusunun tamponundan H1–H3 hunileri `localSummary` ile doğru hesaplanıyor.
3. Ağ izleme: analitik kaynaklı istek 0 (docs/41 OFF-C07).
4. Beta sürecinde en az 20 tanılama dosyası toplanıp analiz betiğiyle (`tools/`) okunabiliyor.

**Kabul ölçütleri (1.5, G14)**

1. ANA-C10 gerçek backend'de yeşil.
2. Gizlilik politikası ve mağaza veri formları gönderilen alanlarla birebir.
3. Onay kapatma -> 30 gün içinde sunucuda ilgili olay akışı verisi 0.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/46 | servis katmanı, DI, komut yolu (gözlemci), `diagnostics()` sözleşmesi |
| docs/47 | olay kataloğu ve hata kodu kataloğu şemaları |
| docs/37 | cihaz katmanı, kalite profilleri, performans bütçeleri |
| docs/39 | kayıt olayları, sağlık özeti |
| docs/41 | `diag/` dizininin yedek dışı olması, uçak modu ağ izleme testi |
| docs/42 | yasak içerik, kapı, Kids/Families uyumu |
| docs/33 | veri envanteri, saklama, silme, onay |
| docs/24 | ekonomi simülatörü kalibrasyon soruları |
| docs/30, docs/31 | paylaşım ve foto olayları |
| docs/51 | hata ayıklama menüsü olay görüntüleyici |
| docs/61, docs/62 | huni adımlarının karşılık geldiği akışlar |
| docs/64 | yayın kontrol listesi, mağaza pano izleme rutini |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Halka tampon | 5 parça x 1.000 olay; tavan 5.000 olay / 1,5 MB | cihazda boyut ölçümüyle doğrulanır |
| Toplu yazma | 30 sn / arka plan / 200 olay | — |
| `track` maliyeti | <= 5 mikrosaniye, 0 tahsis | orta cihazda ölçülür |
| Tanılama günlüğü | 2.000 satır / 512 KB | — |
| Destek kodu | 12 karakter, Crockford base32 | — |
| Oturum bitiş eşiği | arka planda > 5 dk | — |
| `ses` tavanı | 50 | — |
| `day` kovaları | 0, 1, 2, 3, 4_6, 7_13, 14_29, 30_89, 90p | — |
| Kova kümeleri | §3.4 | — |
| `perf_frame_summary` aralığı | 60 sn | — |
| `perf_memory_summary` aralığı | 5 dk | — |
| 1.5 toplu gönderim | <= 200 olay / 64 KB | — |
| 1.5 ham olay saklama | 14 ay | docs/33 ile aynı |
| Pano asgari hücre | 20 profil | — |
| Onay geri alındığında silme | 30 gün | — |
