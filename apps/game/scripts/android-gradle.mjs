// Android Gradle sarmalayıcısı: JAVA_HOME / ANDROID_HOME yoksa geliştirme makinesi varsayılanlarını
// dener, local.properties yoksa sdk.dir yazar, sonra gradlew'u verilen görevlerle çalıştırır.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const androidDir = join(dirname(fileURLToPath(import.meta.url)), "..", "android");
const win = process.platform === "win32";
const env = { ...process.env };
const DEFAULTS = win
  ? { JAVA_HOME: "D:/install/android-studio/jbr", ANDROID_HOME: "D:/install/android-sdk" }
  : { JAVA_HOME: "/Applications/Android Studio.app/Contents/jbr/Contents/Home", ANDROID_HOME: `${env.HOME ?? ""}/Library/Android/sdk` };
for (const [k, v] of Object.entries(DEFAULTS)) {
  if (!env[k] && existsSync(v)) env[k] = v;
}
if (!env.ANDROID_HOME && env.ANDROID_SDK_ROOT) env.ANDROID_HOME = env.ANDROID_SDK_ROOT;

const localProps = join(androidDir, "local.properties");
if (!existsSync(localProps) && env.ANDROID_HOME) {
  // .properties biçimi: ters bölü yerine düz bölü, iki nokta kaçışlı.
  writeFileSync(localProps, `sdk.dir=${env.ANDROID_HOME.replace(/\\/g, "/").replace(/:/g, "\\:")}\n`);
}

const tasks = process.argv.slice(2);
const r = spawnSync(win ? ".\\gradlew.bat" : "./gradlew", [...(tasks.length ? tasks : ["assembleDebug"]), "--console=plain"], {
  cwd: androidDir,
  env,
  stdio: "inherit",
  shell: win,
});
process.exit(r.status ?? 1);
