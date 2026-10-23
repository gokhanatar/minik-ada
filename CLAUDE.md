# Minik Ada — çalışma kuralları

## Model dağıtımı
- Plan, birleştirme kararı, son kontrol: Opus (ana oturum).
- Dosya okuma, arama, tarama: Haiku (`Explore` ajanı, `model: haiku`).
- Kod yazma, test düzeltme: Sonnet (`general-purpose`, `model: sonnet`).
- Zor hata ayıklama: Opus.
- Ana oturum işi böler, ajanlara verir, sonucu kendisi doğrular.

## Kurallar
- Kısa ve basit Türkçe yaz (ASD-STE100 tarzı).
- Devam noktası: `docs/_devam-noktasi.md`. Plan: `docs/66-1.0-is-paketleri.md`.
- Her ajan kendi worktree'sinde çalışır: `node scripts/agent-worktree.mjs klasör:dal`.
- Push yalnız `node scripts/verify-all.mjs --push` yeşilse.
- Kayıt satırı çakışmasında iki tarafı tut; içerik çakışmasında anlamsal birleştir.
- Backend'i deploy etme, gerçek Firebase'e bağlama.
