import { expect, type Page } from "@playwright/test";
import type { Session } from "./game";
import { closePanels, dispatch, expectPanel, GATE_DIALOG, openParent, root, typeGateAnswer } from "./oynanis";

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
  /** Yayın kapsamını (`publishPlans`) açar (B5). */
  enablePublish(): Promise<void>;
  /** Adsız plan yükler (Storage kutusu + tetikleyici); plan kimliğini döner. */
  uploadPlan(o?: { audience?: "friends" | "public"; category?: string }): Promise<string>;
  /** Vitrin fotoğrafı yükler; öğe kimliğini döner. `exif` üst veriyle (sunucu reddeder). */
  uploadPhoto(o?: { audience?: "friends" | "public"; kind?: "exif" }): Promise<string>;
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
    async enablePublish() {
      await post(`/actor/${a.id}/consent`, { publish: true });
    },
    async uploadPlan(o = {}) {
      return ((await post(`/actor/${a.id}/plan`, o)) as { planId: string }).planId;
    },
    async uploadPhoto(o = {}) {
      return ((await post(`/actor/${a.id}/photo`, o)) as { entryId: string }).entryId;
    },
  };
}

/** Stüdyo içeriği: herkese açık, onaylı, küratörlü plan (emülatör yönetici yazımı); plan kimliğini döner. */
export async function seedCuratedPlan(o: { kidSafe: boolean; category: string }): Promise<string> {
  return ((await post("/seed/curated", o)) as { planId: string }).planId;
}

/** Moderatör oturumu (özel talep `moderator`): plan/ada kuyruğundaki karar. Yalnızca emülatör aktör sunucusunda. */
export interface Moderator {
  call(name: string, data?: Record<string, unknown>): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export async function newModerator(): Promise<Moderator> {
  const a = (await post("/moderator", {})) as { id: string };
  return {
    async call(name, data = {}) {
      const r = await post(`/actor/${a.id}/call`, { name, data });
      if (!r.ok) throw new Error(`${r.http}:${r.reason}`);
      return r.value;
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
export async function grantConsentViaParentArea(page: Page, scopes: readonly string[] = ["cloudSave", "friends", "stickers"]): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("consent")).click();
  await expect(page.locator(AGE)).toBeVisible();
  await page.locator(`${AGE} [data-age="7"]`).click();
  await page.locator(`${AGE} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toBeVisible();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-mode", "parent");
  await page.locator(`${CONSENT} [data-contact]`).fill("approve@aile.test");
  for (const s of scopes) await page.locator(`${CONSENT} [data-scope="${s}"]`).click();
  await page.locator(`${CONSENT} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "pending");
  // Sağlayıcıya sor: sahte sağlayıcı onaylar, sunucu onayı verir.
  await page.locator(`${CONSENT} [data-icon="icon.act.recent"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "granted");
  await closePanels(page);
}

/**
 * Yetişkin: Ebeveyn alanı -> Çevrim içi izinler; yaş ekranı (30 yaş = yetişkin), kendi onayı TEK ekranda (VPC yok); kapsamlar açılır.
 * Sonunda onay `granted`.
 */
export async function grantConsentAsAdult(page: Page, scopes: readonly string[] = ["cloudSave", "friends", "stickers", "publish"]): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("consent")).click();
  await expect(page.locator(AGE)).toBeVisible();
  await page.locator(`${AGE} [data-age="30"]`).click();
  await page.locator(`${AGE} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-mode", "self");
  for (const s of scopes) await page.locator(`${CONSENT} [data-scope="${s}"]`).click();
  await page.locator(`${CONSENT} [data-icon="confirm"]`).click();
  await expect(page.locator(CONSENT)).toHaveAttribute("data-state", "granted");
  await closePanels(page);
}

/**
 * Yerel plan rafına bir plan koyar (HAZIRLIK: debug kökenli komutlar): 3 parçalı bitmiş yaratım, isteğe bağlı serbest ad
 * (yalnızca `freeTextNames` gevşetmesi açıkken yazılır), `blueprint.save`. Dönen değer plan kimliğidir.
 */
export async function seedPlan(page: Page, o: { name?: string } = {}): Promise<number> {
  if (o.name) await dispatch(page, "settings.set", { set: { relaxations: ["freeTextNames"] }, gate: "settings" });
  expect((await dispatch(page, "creation.create", { maxParts: 40 })).ok).toBe(true);
  const creation = await root(page, (r) => r.creations[r.creations.length - 1].id as number);
  for (const pos of [[64, 0, 64], [80, 0, 64], [64, 16, 64]]) {
    const r = await dispatch(page, "creation.addPart", { creation, ref: "part.prim.block_01", pos, yaw: 0 });
    expect(r, `parça eklenemedi: ${JSON.stringify(r)}`).toMatchObject({ ok: true });
  }
  expect(await dispatch(page, "creation.finish", { creation })).toMatchObject({ ok: true });
  if (o.name) expect(await dispatch(page, "creation.rename", { creation, name: o.name })).toMatchObject({ ok: true });
  const saved = await dispatch(page, "blueprint.save", { creation });
  expect(saved, `plan kaydedilemedi: ${JSON.stringify(saved)}`).toMatchObject({ ok: true });
  return root(page, (r) => r.blueprints[r.blueprints.length - 1].id as number);
}

/** Dünya -> Planlar sekmesi -> Yayınla düğmesi (çevrim içi katman kuruluysa vardır) -> yayın paneli. */
export async function openPublish(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.plan"]').click();
  await page.locator('.minik-ui [data-online-row="plans"] [data-icon="icon.world.share"]').click();
}

export const PUBLISH = '[data-online="publish"]';
export const GUESTBOOK = '[data-online="guestbook"]';
export const SHOWCASE = '[data-online="showcase"]';
export const DISCOVER = '[data-online="discover"]';

/** Dünya -> Tema sekmesi -> Haftalık vitrin düğmesi -> vitrin paneli (çevrim içi katman + `online.challenge` bayrağı). */
export async function openShowcase(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui .world .tabs [data-icon="icon.world.theme"]').click();
  await page.locator('.minik-ui [data-online-row="showcase"] [data-icon="icon.world.theme"]').click();
}

/** Dünya -> alt satır Keşfet düğmesi -> Keşfet paneli (`online.discover` bayrağı). */
export async function openDiscover(page: Page): Promise<void> {
  await page.locator('.minik-ui .bottom-nav [data-icon="world"]').click();
  await expectPanel(page, "world");
  await page.locator('.minik-ui [data-online-row="discover-bottom"] [data-icon="icon.world.discover"]').click();
}

/** Oyuncunun sunucudaki profil kimliği (ebeveyn alanından bağımsız, yalnızca doğrulama için). */
export const myPlayerId = (page: Page): Promise<string> => root(page, (r) => r.meta.playerId as string);

/** Bekleyen isteğin ebeveyn kapısı arkasında ebeveyn alanından kabulü: arkadaşlık `active`. */
export async function approveInParentArea(page: Page): Promise<void> {
  await openParent(page);
  await page.locator(parentEntry("friends")).click();
  await expect(page.locator(PARENT_FRIENDS)).toBeVisible();
  await expect(page.locator(`${PARENT_FRIENDS} [data-request]`)).toHaveCount(1);
  await page.locator(`${PARENT_FRIENDS} [data-request] [data-icon="confirm"]`).click();
  await expect(page.locator(`${PARENT_FRIENDS} [data-friend]`)).toHaveCount(1);
  await closePanels(page);
}

/** Sayfa (13 altı) ile aktör arasında arkadaşlık: aktör kod üretir, sayfa girer, iki ebeveyn de onaylar. */
export async function befriend(page: Page, b: Actor): Promise<void> {
  const code = (await b.call("parentCodeCreate")).code as string;
  await redeemCode(page, code);
  const req = (await b.call("friendRequestList")).items[0].requestId as string;
  expect(await b.call("friendResolve", { requestId: req, approve: true })).toEqual({ state: "pending_parent" });
  await closePanels(page);
  await approveInParentArea(page);
  expect((await b.call("friendList")).items.map((f: { friendId: string }) => f.friendId)).toEqual([await myPlayerId(page)]);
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
