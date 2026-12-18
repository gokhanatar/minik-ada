# Testing on an Android phone (debug APK)

Build on a Windows PC and install on the phone over USB. For iOS, see `ios-build-mac.md`.

## 1. One-time setup
1. Android Studio must be installed. The script finds these paths on its own:
   - Java: `D:/install/android-studio/jbr`
   - SDK: `D:/install/android-sdk`
   If they live elsewhere, set them in PowerShell:
   `setx JAVA_HOME "C:\yol\android-studio\jbr"` and `setx ANDROID_HOME "C:\yol\Android\Sdk"` (then open a new terminal).
2. Android Studio > SDK Manager: make sure "Android SDK Platform 36" and "Build-Tools 36" are installed.
3. Developer mode on the phone: Settings ("Ayarlar") > About phone ("Telefon hakkında") > tap "Build number" ("Yapı numarası") 7 times.
4. Settings ("Ayarlar") > Developer options ("Geliştirici seçenekleri") > turn on "USB debugging" ("USB hata ayıklama").

## 2. Build
```
git pull
pnpm install
cd apps/game
pnpm android:debug
```
Output: `apps/game/android/app/build/outputs/apk/debug/app-debug.apk`

## 3. Install on the phone
Option A (USB): connect the phone, accept "Allow USB debugging" ("USB hata ayıklamaya izin ver") on the phone, then run:
```
D:\install\android-sdk\platform-tools\adb install -r apps\game\android\app\build\outputs\apk\debug\app-debug.apk
```
Option B (file): copy the APK to the phone, tap the file, accept "allow unknown sources" ("bilinmeyen kaynaklara izin ver"), and install.

## 4. Troubleshooting
- `SDK location not found`: delete `apps/game/android/local.properties`, set `ANDROID_HOME`, and rebuild.
- `adb` does not see the device: swap the cable and set the phone's USB mode to "File transfer" ("Dosya aktarımı").
- An older build is installed with a different signature: first uninstall "Minik Ada" from the phone.
- Debugging: open `chrome://inspect` in Chrome and select the device's WebView (console, network).

## Note
- The game is fully offline. The manifest has only the INTERNET permission (WebView requires it); the game makes no network requests.
- The backend is disabled. The debug APK does not connect to the real Firebase.
- Store: the real Play Billing plugin runs on the phone. A sideloaded APK is not registered on Play, so purchases do not open and no money is charged. To test the store flow, use `?iapdev=1` (mock store) in the browser build.
