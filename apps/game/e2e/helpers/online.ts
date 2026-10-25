import { expect, type Page } from "@playwright/test";
import type { Session } from "./game";
import { closePanels, expectPanel, GATE_DIALOG, openParent, typeGateAnswer } from "./oynanis";

/**
 * Çevrim içi katman e2e yardımcıları (B3). Sunucu tarafı senaryoları yalnızca Firebase EMÜLATÖRÜ varken koşar
 * (`pnpm --filter @minik/server test:e2e-online`; gerçek projeye bağlanılmaz). "Öbür taraf" hesapları yerel aktör sunucusundan gelir
 * (`packages/services-firebase/src/testing/e2e-actors.ts`).
 */

export const EMULATOR = process.env["MINIK_FIREBASE_EMULATOR"] === "1";
const ACTORS = `http://127.0.0.1:${process.env["MINIK_E2E_ACTOR_PORT"] ?? 5297}`;

export interface Actor {
  id: string;
  playerId: string;
  uid: string;
  /** Başarıda ham yanıt; sunucu reddinde `Error("<sınıf>:<neden>")`. */
  call(name: string, data?: Record<string, unknown>): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Reddi fırlatmadan döner. */
  tryCall(name: string, data?: Record<string, unknown>): Promise<{ ok: true; value: any } | { ok: false; http: string; reason: string }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Arkadaşlara açık, onaylı bir ada anlık görüntüsü yayınlar. */
  island(): Promise<void>;
}

async function post(path: string, body: unknown): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const res = await fetch(`${ACTORS}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json()) as unknown;
  if (!res.ok) throw new Error(`aktör sunucusu ${path}: ${res.status} ${JSON.stringify(json)}`);
  return json;
}

export async function newActor(o: { ageBand?: string; nickText?: string; country?: string; consent?: boolean } = {}): Promise<Actor> {
  const a = (await post("/actor", o)) as { id: string; playerId: string; uid: string };
  const tryCall: Actor["tryCall"] = async (name, data = {}) => post(`/actor/${a.id}/call`, { name, data });
  return {
    ...a,
    tryCall,
    async call(name, data) {
      const r = await tryCall(name, data);
      if (!r.ok) throw new Error(`${r.http}:${r.reason}`);
      return r.value;
    },
    async island() {
      await post(`/actor/${a.id}/island`, {});
    },
  };
}

export const AGE = '[data-online="agegate"]';
export const CONSENT = '[data-online="consent"]';
export const PARENT_FRIENDS = '[data-online="parent-friends"]';
export const BACKUPS = '[data-online="backups"]';
export const DATA = '[data-online="data"]';
export const REPORT = '[data-online="report"]';

/** Ebeveyn alanındaki çevrim içi girişe git (kapı açık olmalı). */
export const parentEntry = (id: "consent" | "friends" | "backups" | "data") => `.minik-ui [data-entry="online.${id}"]`;

/**
 * Ebeveyn alanı -> Çevrim içi izinler: ilk kullanımda tarafsız yaş ekranı (7 yaş = 13 altı), ebeveyn doğrulaması
 * (emülatörde sahte sağlayıcı: `approve*` e-postası onaylar), bulut yedek + arkadaşlar + çıkartma kapsamları. Sonunda onay `granted`.
 */
export async function grantConsentViaParentArea(page: Page): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("consent")).click();
  await expect(page.locator(AGE)).toBeVisible();
  await page.locator(`${AGE} [data-age="7"]`).click();
  await page.locator(`${AGE} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toBeVisible();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-mode", "parent");
  await page.locator(`${CONSENT} [data-contact]`).fill("approve@aile.test");
  for (const s of ["cloudSave", "friends", "stickers"]) await page.locator(`${CONSENT} [data-scope="${s}"]`).click();
  await page.locator(`${CONSENT} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "pending");
  // Sağlayıcıya sor: sahte sağlayıcı onaylar, sunucu onayı verir.
  await page.locator(`${CONSENT} [data-icon="icon.act.recent"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "granted");
  await closePanels(page);
}

/** Dünya -> Arkadaşlar sekmesi -> verilen düğme (hesap, arkadaş ekle, adalar). */
export async function openWorldFriends(page: Page, button: "friends" | "visits" | "account"): Promise<void> {
  const icon = button === "friends" ? "icon.world.friends" : button === "visits" ? "icon.obj.visit" : "icon.nav.me";
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.friends"]').click();
  await page.locator(`.minik-ui [data-pane="friends"] [data-icon="${icon}"]`).click();
}

/** Arkadaşlık isteği: sayfa, aktörün ebeveyn kodunu girer (kod yalnız ebeveyn akışında üretilir/girilir). */
export async function redeemCode(page: Page, code: string): Promise<void> {
  await openWorldFriends(page, "friends");
  await expect(page.locator('[data-online="friends"]')).toBeVisible();
  await page.locator('[data-online="friends"] [data-redeem]').fill(code);
  await page.locator('[data-online="friends"] .redeem [data-icon="confirm"]').click();
  await expect(page.locator('[data-online="friends"] [data-pending] [data-waiting]')).toHaveCount(1);
}

/** Taze ebeveyn kapısı penceresi (geri yükleme, hesap silme): soru çözülür. */
export async function passFreshGate(page: Page): Promise<void> {
  await expect(page.locator(GATE_DIALOG)).toBeVisible();
  await typeGateAnswer(page, GATE_DIALOG);
  await expect(page.locator(GATE_DIALOG)).toHaveCount(0);
}

/** Başarısız (4xx/5xx) yanıtlar: konsoldaki "Failed to load resource" hatasının hangi uçtan geldiğini iletiye ekler. */
const failed = new WeakMap<Page, string[]>();
export function watchFailedResponses(page: Page): void {
  const list: string[] = [];
  failed.set(page, list);
  page.on("response", (r) => {
    if (r.status() < 400) return;
    // Gövde (işlev hatası: `{"error":{"message":"<neden>"}}`) iletiye eklenir; okunamazsa yalnızca durum yazılır.
    void r.text().then(
      (t) => list.push(`${r.status()} ${r.request().method()} ${r.url()} ${t.slice(0, 160)}`),
      () => list.push(`${r.status()} ${r.request().method()} ${r.url()}`),
    );
  });
}
export const failedResponses = (page: Page): string[] => failed.get(page) ?? [];

/** Emülatör uçları (Auth, Functions, Firestore, Storage): yerel döngü adresi, sabit portlar. */
const EMULATOR_PORTS = new Set(["9099", "5001", "8080", "9199"]);

/**
 * Beklenen, kendi kendine geçen sunucu yanıtları (konsola "Failed to load resource" olarak düşer): yeni misafir kimlikten hemen sonra
 * ilk `accountLink`, Auth tetikleyicisi hesap belgesini yazmadan gelirse `no_account` döner ve istemci kısa aralıkla yeniden dener.
 */
const EXPECTED_FAILURES = [/\/accountLink .*"no_account"/];

/**
 * Konsol hatası 0 ve oyun kökeni dışına yalnızca YEREL EMÜLATÖRE istek (gerçek Firebase'e hiç gidilmez). Emülatör dışındaki her dış istek
 * hatadır; beklenen yeniden deneme yanıtları (`EXPECTED_FAILURES`) hariç başarısız yanıt da hatadır.
 */
export function expectCleanOnline(s: Session, page?: Page): void {
  const failures = page ? failedResponses(page) : [];
  const unexpected = failures.filter((f) => !EXPECTED_FAILURES.some((re) => re.test(f)));
  // Konsolda her başarısız yanıt için bir "Failed to load resource" satırı vardır; beklenenlerin satırları düşülür.
  let skip = failures.length - unexpected.length;
  const errors = s.errors.filter((e) => !(skip > 0 && /^Failed to load resource/.test(e) && (skip--, true)));
  expect(errors, `konsol hataları:\n${errors.join("\n")}\nbaşarısız yanıtlar:\n${unexpected.join("\n")}`).toEqual([]);
  expect(unexpected, `başarısız yanıtlar:\n${unexpected.join("\n")}`).toEqual([]);
  const stray = s.external.filter((u) => {
    const x = new URL(u);
    return !(x.hostname === "127.0.0.1" && EMULATOR_PORTS.has(x.port));
  });
  expect(stray, `emülatör dışı istekler:\n${stray.join("\n")}`).toEqual([]);
}
