# Minik moderasyon aracı (iç araç)

Oyundan bağımsız Vite + Svelte web uygulaması (docs/33 §3.7). 1.0'da yayınlanmaz, dağıtılmaz.
Giriş: Firebase Auth e-posta/parola; hesapta özel talep `moderator: true` olmalıdır.
Salt-okunur veriyi Firestore'dan okur; karar/engel/itiraz yazımları yalnızca Cloud Functions (callable) üzerinden gider.

Emülatörle çalıştırma: `VITE_USE_EMULATOR=1 pnpm --filter @minik/admin dev`
(Auth 9099, Firestore 8080, Functions 5001; proje kimliği `VITE_FIREBASE_PROJECT_ID`, varsayılan `demo-minik`).
Gerçek proje için `VITE_FIREBASE_*` ortam değişkenlerini `.env.local` içinde verin; dosya depoya girmez.
