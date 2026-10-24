# Android telefonda deneme (debug APK)

Windows bilgisayarda derle, USB ile telefona kur. iOS için: `ios-derleme-mac.md`.

## 1. Bir kez hazırla
1. Android Studio kurulu olmalı. Betik şu yolları kendisi bulur:
   - Java: `D:/install/android-studio/jbr`
   - SDK: `D:/install/android-sdk`
   Başka yerdeyse PowerShell'de ayarla:
   `setx JAVA_HOME "C:\yol\android-studio\jbr"` ve `setx ANDROID_HOME "C:\yol\Android\Sdk"` (yeni terminal aç).
2. Android Studio > SDK Manager: "Android SDK Platform 36" ve "Build-Tools 36" kurulu olsun.
3. Telefonda geliştirici modu: Ayarlar > Telefon hakkında > "Yapı numarası"na 7 kez dokun.
4. Ayarlar > Geliştirici seçenekleri > "USB hata ayıklama" aç.

## 2. Derle
```
git pull
pnpm install
cd apps/game
pnpm android:debug
```
Çıktı: `apps/game/android/app/build/outputs/apk/debug/app-debug.apk`

## 3. Telefona kur
Yol A (USB): Telefonu bağla, telefonda "USB hata ayıklamaya izin ver" de, sonra:
```
D:\install\android-sdk\platform-tools\adb install -r apps\game\android\app\build\outputs\apk\debug\app-debug.apk
```
Yol B (dosya): APK'yı telefona kopyala, dosyaya dokun, "bilinmeyen kaynaklara izin ver" de, kur.

## 4. Sorun olursa
- `SDK location not found`: `apps/game/android/local.properties` dosyasını sil, `ANDROID_HOME` ayarla, yeniden derle.
- `adb` cihazı görmüyor: kabloyu değiştir, telefonda USB modunu "Dosya aktarımı" yap.
- Eski sürüm kurulu ve imza farklı: önce telefondan "Minik Ada"yı kaldır.
- Hata ayıklama: Chrome'da `chrome://inspect` aç, cihazdaki WebView'i seç (konsol, ağ).

## Not
- Oyun tamamen çevrimdışı. Manifestte yalnız INTERNET izni var (WebView ister); oyun ağ isteği atmaz.
- Backend kapalı. Debug APK gerçek Firebase'e bağlanmaz.
- Mağaza: telefonda gerçek Play Billing eklentisi çalışır. Elle kurulan APK Play'de kayıtlı olmadığı için alım açılmaz; para çekilmez. Mağaza akışını denemek için tarayıcı sürümünde `?iapdev=1` (sahte mağaza) kullan.
