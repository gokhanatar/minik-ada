# Minik Ada — çalışma kuralları

- Kaldığın yer: `docs/_devam-noktasi.md`. Plan: `docs/00-ana-plan.md`, iş paketleri: `docs/66-1.0-is-paketleri.md`.
- Soru sorma; her şey onaylı. Kısa ve basit Türkçe yaz.
- Backend'i deploy etme, gerçek Firebase projesine bağlama.
- Push yalnız `node scripts/verify-all.mjs --push` yeşilse.
- Kayıt satırı çakışmasında iki tarafı tut; içerik/ayar çakışmasında anlamsal birleştir.

## Model routing
- Plan, kararlar ve son kod incelemesi: kendin yap, devretme.
- Kod tabanında arama ve okuma: Explore ajanına ver.
- Web belgesi ve API bilgisi: researcher ajanına ver.
- Sabit bir plan adımı için dosya düzenleme, derleme ve test: worker ajanına ver.
- Çok adımlı işte (3+ adım ya da 2+ dosya): kısa numaralı plan yaz, her adımı sırayla worker'a ver, her sonucu incele, son incelemeyi kendin yap.
- Devrederken model parametresi verme; her ajan kendi dosyasındaki modeli kullanır (`.claude/agents/`).
- Büyük plana girmeden önce, aynı hata iki kez olunca ve uzun işi bitti saymadan önce advisor'a danış.
