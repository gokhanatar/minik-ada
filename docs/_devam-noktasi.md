# Devam noktası (2026-10-04)

Kullanıcı token tasarrufu için durdurdu. Plan: `docs/66-1.0-is-paketleri.md`.

## master'da biten
Tüm core sistemleri, ikonlar, ses, render (nesne/hayalet/seçim, arazi), karakter, bina modelleri, 60 parça, i18n + UI kabuğu, çit dizme + serbest döndürme, İP-00 bileşim dikişi, İP-15 native (iOS/Android projeleri), İP-03 mağaza ekranı.

## Yarım kalan dallar (GitHub'da `wip/<paket>` adıyla; her biri master'dan sonra commit'li)
| Dal | Paket | Durum |
|---|---|---|
| wip/ip01-kayit | İP-01 kayıt yaşam döngüsü | büyük ölçüde yazıldı, testler yeniden koşuluyordu |
| wip/ip02-ayarlar | İP-02 ayarlar/ebeveyn alanı | büyük ölçüde bitti, test doğrulaması kaldı |
| wip/ip04-karakter-dunyada | İP-04 karakter adada | yazıldı, test doğrulaması kaldı |
| wip/ip05-ben-paneli | İP-05 Ben paneli | BİTTİ (ajan raporu: tarayıcıda doğrulandı) -> merge edilebilir |
| wip/ip06-npc-hayvan | İP-06 NPC/hayvan görselleri | yarım (WIP) |
| wip/ip09-yaratim-render | İP-09 yaratım render + küçük resim | yarım |
| wip/ip13-ada-dunya | İP-13 arazi/parsel/gök araçları | yarım |
| wip/ip16a-dekor | İP-16a dekor 33->180 | reçeteler yazıldı, tanım/ad/koleksiyon kısmen |
| wip/ip16b-icerik | İP-16b 120 kpart, 60 görev, 6 ada | büyük ölçüde bitti |
| wip/ip17-qa | İP-17 e2e/QA altyapısı | yarım |

## Devam ederken
1. Her `wip/*` dalını yeni worktree ajanına ver: "dalı al, `git merge master`, kalanı bitir, doğrula, commit".
2. Aynı anda en çok 4-5 ajan çalıştır (makine yükü testleri zaman aşımına düşürüyor; token tüketimi).
3. Sıradaki dalga: İP-07 bina paneli, İP-08 katalog, İP-10/11 yaratım editörü, İP-12 Defter/Dünya, sonra İP-14 öğretici, en son tam tarama (docs/66 sonu).
4. Bilinen: yük altında bazı testkit testleri zaman aşımına düşüyor (tek başına geçiyor); contract-services 50 ms testi yük hassas.
