// Version rule (docs/adr/0005-native-projects.md): single source apps/game/package.json.
//   marketing version = "version" (MAJOR.MINOR.PATCH)
//   build number = MAJOR*1000000 + MINOR*10000 + PATCH*100 + buildSeq (0..99)
// Android build.gradle computes this itself at build time; for iOS this script writes it into the project file.
// `--print` only prints the values.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));

function buildNumber(version, seq) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) throw new Error(`sürüm MAJOR.MINOR.PATCH olmalı: ${version}`);
  const [maj, min, pat] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (min > 99 || pat > 99) throw new Error(`MINOR ve PATCH 0..99: ${version}`);
  if (!Number.isInteger(seq) || seq < 0 || seq > 99) throw new Error(`buildSeq 0..99 tamsayı: ${seq}`);
  return maj * 1000000 + min * 10000 + pat * 100 + seq;
}

const build = buildNumber(pkg.version, pkg.buildSeq ?? 0);
console.log(`sürüm ${pkg.version}, derleme ${build}`);
if (!process.argv.includes("--print")) {
  const pbx = join(appDir, "ios", "App", "App.xcodeproj", "project.pbxproj");
  if (existsSync(pbx)) {
    const src = readFileSync(pbx, "utf8");
    const out = src
      .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${pkg.version};`)
      .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`);
    if (out !== src) writeFileSync(pbx, out);
  }
}
