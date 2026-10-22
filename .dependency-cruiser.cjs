/**
 * Katman matrisi (docs/46 §3.2). Satır paketi sütun paketini içe aktarabilir mi?
 * Burada yalnızca YASAK yönler tanımlanır; listelenmeyen yön serbesttir.
 */
const pkg = (name) => `^packages/${name}/`;

const forbidden = (from, toList, comment) =>
  toList.map((to) => ({
    name: `layers/${from}-x-${to}`,
    comment,
    severity: "error",
    from: { path: pkg(from) },
    to: { path: pkg(to) },
  }));

const ALL = ["schema", "core", "content", "geo", "i18n", "platform", "services", "render", "input", "ui", "testkit"];
const except = (...allowed) => ALL.filter((p) => !allowed.includes(p));

module.exports = {
  forbidden: [
    { name: "layers/no-cycle", severity: "error", from: {}, to: { circular: true } },
    ...forbidden("schema", except("schema"), "schema yaprak pakettir"),
    ...forbidden("core", except("core", "schema"), "core yalnızca schema'ya bağımlıdır"),
    ...forbidden("content", except("content", "schema"), ""),
    ...forbidden("geo", except("geo"), "geo hiçbir şeye bağımlı değildir"),
    { name: "layers/character-only-geo", comment: "character yalnızca geo'ya bağımlıdır (içerik JSON'u yalnızca testlerde okunur)", severity: "error", from: { path: "^packages/character/" }, to: { path: "^packages/(schema|core|content|i18n|platform|services|render|input|ui|testkit)/", pathNot: "^packages/content/defs/" } },
    ...forbidden("i18n", except("i18n", "schema"), ""),
    ...forbidden("platform", except("platform", "schema", "core"), ""),
    ...forbidden("services", except("services", "schema", "core", "platform"), ""),
    ...forbidden("render", except("render", "schema", "core", "content", "geo"), ""),
    ...forbidden("input", except("input", "core"), ""),
    ...forbidden("ui", except("ui", "schema", "core", "i18n"), ""),
    ...forbidden("testkit", ["render", "input", "ui"], ""),
    ...forbidden("audio", except("core"), "audio yalnızca core tiplerine/olaylarına bağımlıdır (docs/34 §3.1)"),
    {
      name: "server/no-game-or-package-dependency",
      comment: "apps/game ve packages/* (services-firebase haric) @minik/server'a bagimli olamaz (docs/adr/0008)",
      severity: "error",
      from: { path: "^(apps/game|packages)/", pathNot: "^packages/services-firebase/" },
      to: { path: "^apps/server/" },
    },
    {
      name: "server/no-firebase-outside-services-firebase",
      comment: "firebase* paketleri yalnizca packages/services-firebase ve apps/server icinde kullanilir",
      severity: "error",
      from: { path: "^(apps/game|packages)/", pathNot: "^packages/services-firebase/" },
      to: { dependencyTypes: ["npm", "npm-dev", "npm-peer", "npm-optional"], path: "node_modules/(firebase|firebase-admin|firebase-functions|firebase-tools|@firebase|@google-cloud)/" },
    },
    {
      name: "core/system-isolation",
      comment: "core/systems/a, core/systems/b'yi içe aktaramaz",
      severity: "error",
      from: { path: "^packages/core/src/systems/([^/]+)/" },
      to: { path: "^packages/core/src/systems/([^/]+)/", pathNot: "^packages/core/src/systems/$1/" },
    },
    {
      name: "core/dep-allowlist",
      comment: "core dış kütüphane beyaz listesi: zod, @msgpack/msgpack, fflate (fast-check yalnızca test)",
      severity: "error",
      from: { path: "^packages/core/src/", pathNot: "\\.test\\.ts$" },
      to: { dependencyTypes: ["npm"], pathNot: "node_modules/(zod|@msgpack/msgpack|fflate)/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(node_modules|dist|android|ios)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.base.json" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "default"] },
  },
};
