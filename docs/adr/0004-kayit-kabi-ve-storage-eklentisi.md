# ADR 0004 — Kayıt kabı biçimi ve yerel `Storage` eklentisi

- Durum: kabul
- Tarih: 2026-10-01

## Bağlam

`docs/39` kayıt kabını (`.mks`), günlüğü (`.mkj`) ve atomik yazma sırasını bayt düzeyinde tanımlar. Uygulama sırasında üç ayrıntı netleşti.

## Kararlar

1. **Özet fonksiyonları saf TypeScript.** CRC-32C, SHA-256, HMAC-SHA256 ve HKDF core içinde yazıldı (WebCrypto asenkron ve ortam API'sidir; core'a girmez). Bilinen test vektörleriyle doğrulanır.
2. **Günlük kayıt gövdeleri** `docs/39` §3.3'ten iki noktada ayrılır:
   - `kind=1`: `[gestureId, gameMs, [[type, payload], ...], check, flags]` — `flags` bit0 önemli, **bit1 işlem geri al yığınına yazıldı**. Yeniden oynatma yığını aynen kurar; aksi halde anlık görüntüden sonraki bir "geri al" kaydı oynatılamıyordu (çökme testi bu hatayı buldu).
   - `kind=4`: `[dir, gestureId, gameMs, check, stack, entry?]` — yinele kaydı, yinelenen girdiyi taşır. Yinele yığını oturumda yaşar ve kaydedilmez; anlık görüntüden sonra yeniden oynatmada yığın boş olacağı için kayıt kendi başına yeterli olmalıdır.
3. **`Storage` portu** yazma ile kalıcılığı ayırır: `write(path, bytes, sync)`, `append(path, bytes, sync)`, `rename`, `syncDir`, `freeSpace`, `read`, `remove`, `list`, `stat`. Yerel uygulama ince özel eklenti `MinikStorage`'dır (`packages/platform/native/{android,ios}`): Android `FileDescriptor.sync()` + `File.renameTo` + dizin `FileChannel.force`; iOS `FileHandle.synchronize()` + `rename(2)` + dizin `fsync` + yedekten hariç dizinler. Tarayıcı geliştirmesi için `IdbStorage` (üretimde kullanılmaz).

## Doğrulama

`packages/testkit/src/save-crash.test.ts`: kötümser kalıcılık modelli bellek deposu (sync edilmemiş yazma ve `syncDir` görmemiş yeniden adlandırma çökmede kaybolur, yarım ekleme kalabilir). 150 rastgele senaryo + sabit senaryoda 90 çökme noktasının her biri: yüklenen durum her zaman işlenmiş bir seq'in birebir durumu, kalıcı olduğu bildirilen hiçbir işlem kaybolmuyor.

## Sonuçlar

- Olumlu: atomik yazma değişmezi testle kanıtlı; köprü maliyeti Faz 2 ölçümüne açık (base64).
- Olumsuz: iOS eklentisinin App hedefine kaydı `apps/game` kurulurken yapılacak (Faz 3); şimdilik yalnızca Android derlemesiyle doğrulandı.

## Etkilenen dokümanlar

`docs/39` §3.3–3.4, `docs/46` §3.8.
