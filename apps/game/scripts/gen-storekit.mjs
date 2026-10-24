// StoreKit yapılandırma dosyası (Xcode yerel test / StoreKit Testing) üretici.
// Kaynak: packages/content/defs/iap/*.json (Purchase tanımları) + locales/tr/content.json (adlar).
// Fiyatlar docs/25 kademe tablosundan (K1..K7, TL). Çıktı belirleyicidir: kimlikler ürün kimliğinin
// özetinden türetilir, böylece yeniden üretim gereksiz fark yaratmaz.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(appDir, "..", "..");
const defsDir = join(repo, "packages", "content", "defs", "iap");
const outDir = join(appDir, "ios", "App", "App");
const out = join(outDir, "Minik.storekit");
const outTest = join(outDir, "Minik-Test.storekit");

// docs/25 §fiyat kademeleri (packages/platform/src/web/fake-iap.ts ile aynı tablo).
const TIER = { K1: "29.99", K2: "49.99", K3: "59.99", K4: "79.99", K5: "99.99", K6: "149.99", K7: "199.99" };
const TYPE = { non_consumable: "NonConsumable", consumable: "Consumable" };

const tr = JSON.parse(readFileSync(join(repo, "locales", "tr", "content.json"), "utf8"));
const hex = (s, n) => createHash("sha256").update(s).digest("hex").slice(0, n).toUpperCase();
const numId = (s) => String(6700000000 + (parseInt(hex(s, 8), 16) % 100000000));

const products = readdirSync(defsDir)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(defsDir, f), "utf8")))
  .filter((d) => d.origin === "paid" && d.productId)
  .map((d) => {
    const type = TYPE[d.type];
    const price = TIER[d.priceTier];
    if (!type) throw new Error(`${d.id}: desteklenmeyen tür ${d.type}`);
    if (!price) throw new Error(`${d.id}: bilinmeyen fiyat kademesi ${d.priceTier}`);
    const name = tr[d.nameKey] ?? d.id;
    return {
      displayPrice: price,
      familyShareable: d.familyShareable === true,
      internalID: numId(d.productId),
      localizations: [{ description: tr[d.descKey] ?? name, displayName: name, locale: "tr" }],
      productID: d.productId,
      referenceName: d.id,
      type,
    };
  });

const config = {
  identifier: hex("minik-storekit", 8),
  nonRenewingSubscriptions: [],
  products,
  settings: { _failTransactionsEnabled: false, _locale: "tr", _storefront: "TUR", _storeKitErrors: [] },
  subscriptionGroups: [],
  version: { major: 4, minor: 0 },
};
writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
console.log(`storekit: ${products.length} ürün -> ${out}`);

// Hata/Ask to Buy deneme yapılandırması: aynı ürünler; "Ask to Buy" açık (her satın alma onay bekler),
// StoreKit hata enjeksiyonu alanları hazır ama kapalı (Xcode: Debug > StoreKit > Manage Transactions
// ya da yapılandırma düzenleyicisinde "Errors" sekmesinden seçilir; `current` null = hata yok).
// Şemada varsayılan Minik.storekit kalır; geçiş yolu docs/store/iap-baglama.md.
const ERROR_NAMES = ["Load Products", "Purchase", "Verification", "App Store Sync", "Subscription Status", "App Transaction", "Manage Subscriptions Sheet", "Refund Request Sheet", "Offer Code Redeem Sheet"];
const testConfig = {
  ...config,
  identifier: hex("minik-storekit-test", 8),
  settings: {
    _askToBuyEnabled: true,
    _billingGracePeriodEnabled: false,
    _billingIssuesEnabled: false,
    _failTransactionsEnabled: false,
    _locale: "tr",
    _storefront: "TUR",
    _storeKitErrors: ERROR_NAMES.map((name) => ({ current: null, enabled: false, name })),
  },
};
writeFileSync(outTest, JSON.stringify(testConfig, null, 2) + "\n");
console.log(`storekit: ${products.length} ürün (Ask to Buy açık) -> ${outTest}`);
