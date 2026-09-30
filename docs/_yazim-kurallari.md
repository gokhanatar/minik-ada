# Üretim dokümanı yazım kuralları (Faz 0)

## Kaynaklar (öncelik sırası)
1. `docs/00-ana-plan.md` — **tek doğruluk kaynağı.** Kilitlenen kararlar (K0–K20), adlar, sayılar, kapsam buradan alınır. Çelişen hiçbir şey yazılmaz.
2. `D:\opus55 deneme\yeni 98.txt` — özgün brif (111 bölüm). Planın değinmediği ayrıntı istekleri için başvurulur; planla çelişirse **plan kazanır** (çevrimdışı 1.0, zamanlayıcı yok, 4+, yalnızca Türkçe, Firebase, StoreKit 2 / Play Billing, prosedürel sanat, emoji yasağı vb.).

## Görev
Ana plan özet düzeyindedir. Her doküman kendi konusunu **uygulanabilir ayrıntıya** açar: bir geliştirici yalnızca o dosyayı okuyarak sistemi kurabilmeli. Planı tekrar etmek yetmez; eksik kalan kuralları, tabloları, sayıları, kenar durumlarını tamamla.

## Her dosyanın kalıbı
```
# NN — Başlık
> Kapsam: 1.0 | 1.1–1.2 | çevrim içi (1.5+) | 2.0 — hangi parçası ne zaman
## 1. Amaç ve ilkeler
## 2. Kararlar            (plandaki ilgili K maddelerine atıfla)
## 3. Kurallar ve akışlar (adım adım; tablolar; durum makineleri)
## 4. Veri                (alanlar, örnek JSON, şemaya atıf: docs/47)
## 5. Hata durumları      (neden / önleme / tespit / kurtarma)
## 6. Test ve kabul ölçütleri
## 7. Bağımlılıklar       (hangi dokümanlara/sistemlere dayanır)
## 8. Yeni sabitler (öneri)  (planda olmayan, bu dosyada ilk kez verdiğin her sayı/ad — tablo halinde)
```
Konuya uymayan başlık "Uygulanmaz" diye tek satır geçilebilir; başlık silinmez.

## Dil ve biçim
- Türkçe, sade, kesin. Dolgu cümle yok. Tablo ve liste tercih edilir.
- **Emoji ve süs amaçlı Unicode sembolü kullanma** (K19 ruhu dokümanlarda da geçerli). Oklar için `->` yaz.
- Plandaki adları aynen kullan: Sikke, İlham, İnci, Canlılık Puanı (CP), Ada Seviyesi (AS), Eğilim, parsel, Yaratım, Plan (blueprint), Kolay/Serbest/Usta Yapı, Serbest Atölye, Resim Tahtası, Canlandır, Ada Defteri, Gök Kadranı, Keşif Balonu, Usta İşleri, Ada Günlüğü, ebeveyn kapısı.
- Kimlik biçimi: `alan.kategori.isim_nn`. Kod/alan adları İngilizce, açıklamalar Türkçe.
- Başka dokümana atıf: `docs/NN`. Başka dokümanın konusunu yeniden yazma; atıf ver.
- Sayı uydururken ekonomi simülatörüyle doğrulanacağını belirt ve §8'e yaz.
- Kod yazma (örnek veri/şema/sözde kod serbest); bu faz yalnızca dokümandır.
- Uzunluk: konu gerektirdiği kadar; tipik 250–700 satır. Kritik sistemlerde daha uzun olabilir.

## Dosya adları (64 bölüm)
01-yonetici-ozeti, 02-temel-fantezi, 03-tasarim-sutunlari, 04-hedef-kitle, 05-oyuncu-tipleri, 06-cekirdek-dongu, 07-meta-dongu, 08-ada-sistemi, 09-genisleme-sistemi, 10-bina-sistemi, 11-yukseltme-sistemi, 12-karakter-sistemi, 13-ozellestirme, 14-yaratici-editor, 15-nesne-fizigi-baglanti, 16-dekorasyon, 17-arazi, 18-kamera, 19-dokunmatik-kontroller, 20-npc, 21-evcil-hayvanlar, 22-zanaat, 23-kaynaklar, 24-ekonomi, 25-gelir-modeli, 26-koleksiyonlar, 27-gorevler, 28-etkinlikler, 29-sosyal, 30-paylasim, 31-foto-modu, 32-ugc, 33-moderasyon, 34-ses, 35-sanat-yonu, 36-animasyon, 37-performans, 38-bellek, 39-kayit-sistemi, 40-bulut-senkron, 41-cevrimdisi, 42-guvenlik, 43-analitik, 44-erisilebilirlik, 45-yerellestirme, 46-mimari, 47-veri-modelleri, 48-icerik-hatti, 49-test, 50-qa, 51-hata-ayiklama-araclari, 52-mvp, 53-dikey-dilim, 54-mvp-sonrasi, 55-uzun-vade-yol-haritasi, 56-riskler, 57-eksik-fikirler, 58-varsayim-itirazlari, 59-ozellik-matrisi, 60-bagimlilik-grafi, 61-ilk-60-dakika, 62-ilk-7-gun, 63-uzun-vade-oyun-sonu, 64-yayin-kontrol-listesi (hepsi `.md`, `D:\opus55 deneme\minik\docs\` altında).

## Teslim
Yalnızca sana verilen dosyaları yaz. Başka dosyaya dokunma, git komutu çalıştırma. Bitince tek paragraf rapor ver: yazdığın dosyalar, satır sayıları, planda bulduğun çelişki/boşluklar, §8'e koyduğun en önemli yeni sabitler.
