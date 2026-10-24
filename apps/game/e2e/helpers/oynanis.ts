import { expect, type Page } from "@playwright/test";
import { grantPlenty, openGame, sel, waitFrames, watch, type OpenOptions, type Session } from "./game";
import { ev, resetUi } from "./surfaces";

/**
 * Tarayıcı oynanış testleri için ortak yardımcılar (docs/66 satır 33, `@oynanis`). Seçiciler yapısaldır
 * (sınıf, `data-*`, rol); metne bağlı değildir. Kısa yollar (komut gönderme) yalnız HAZIRLIK içindir:
 * para/Ada Seviyesi vermek gibi. Sınanan eylemin kendisi gerçek arayüzden (tıklama, sürükleme) yapılır.
 */

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export { ev, resetUi };

/** Oyunu açar; konsol ve dış istek sayaçlarını kurar (`expectClean` ile denetlenir). */
export async function boot(page: Page, baseURL: string | undefined, o: OpenOptions = {}): Promise<Session> {
  const s = watch(page, baseURL);
  await openGame(page, { lang: "tr", ...o });
  return s;
}

/** Her test sonunda: konsol hatası 0 ve oyun kökeni dışına giden istek 0. */
export function expectClean(s: Session): void {
  expect(s.errors, `konsol hataları:\n${s.errors.join("\n")}`).toEqual([]);
  expect(s.external, `dış istekler:\n${s.external.join("\n")}`).toEqual([]);
}

/** Kayıt kökünden değer okur (`fn` sayfada çalışır, kapanım taşımaz; `arg` serileşir). */
export function root<T, A = undefined>(page: Page, fn: (r: Any, a: A) => T, arg?: A): Promise<T> {
  return ev(page, (m, a: { f: string; v: unknown }) => (new Function("r", "a", `return (${a.f})(r, a)`) as (r: unknown, a: unknown) => T)(m.store.getRoot(), a.v), { f: fn.toString(), v: arg });
}

export const objects = (page: Page) => root(page, (r) => r.islands[0].objects as number[][]);
export const objectCount = async (page: Page) => (await objects(page)).length;

/** Komut gönderir (HAZIRLIK: debug kökeni). */
export function dispatch(page: Page, type: string, payload: unknown, origin = "debug"): Promise<{ ok: boolean; code?: string }> {
  return ev(page, (m, a: { type: string; payload: unknown; origin: string }) => m.store.dispatch({ type: a.type, payload: a.payload }, a.origin), { type, payload, origin });
}

/** Kutlama perdelerini (seviye atlama vb.) kapatır; tıklamayı kesen perde kalmaz. */
export async function clearCelebrations(page: Page): Promise<void> {
  for (let i = 0; i < 10; i++) {
    const veil = page.locator(".minik-ui [data-levelup] .veil").last();
    if ((await veil.count()) === 0) return;
    await veil.click();
    await waitFrames(page, 5);
  }
}

/** Ada Seviyesi'ni tavana çıkarır (HAZIRLIK): kapılar açılır; kutlama perdesi kapatılır. */
export async function maxLevel(page: Page): Promise<void> {
  await dispatch(page, "progression.markUnique", { defIx: 300_000, cp: 1_000_000 });
  await waitFrames(page, 20);
  await clearCelebrations(page);
}

/** Bol malzeme + tam seviye. */
export async function richStart(page: Page): Promise<void> {
  await grantPlenty(page);
  // Tüm ham ve işlenmiş malzemelerden de yeterince: hangi tarif/istek çıkarsa çıksın bedel engel olmasın.
  await ev(page, (m) => {
    for (const id of m.ctx.content.withPrefix("res") as string[]) m.store.dispatch({ type: "economy.grant", payload: { id, n: 500, reason: "debug" } }, "debug");
  });
  await maxLevel(page);
}

/** Açık panel kimlikleri. */
export const panelIds = (page: Page) => ev(page, (m) => m.ctx.ui.panels.list.map((p: { id: string }) => p.id) as string[]);

/** Bina paneli bu uid için açılana kadar bekler. */
export async function expectBuildingPanel(page: Page, uid: number): Promise<void> {
  await expect
    .poll(() => ev(page, (m) => (m.ctx.ui.panels.list.find((p: { id: string }) => p.id === "building")?.args?.uid ?? -1) as number), { message: `bina paneli ${uid} için açık olmalı` })
    .toBe(uid);
}

/** Açık panelleri kapatır. */
export async function closePanels(page: Page): Promise<void> {
  await ev(page, (m) => {
    for (let k = 0; k < 12 && m.ctx.ui.panels.list.length > 0; k++) m.ctx.ui.close();
  });
  await waitFrames(page, 3);
}

/** Panel açılana kadar bekler. */
export async function expectPanel(page: Page, id: string, present = true): Promise<void> {
  await expect.poll(async () => (await panelIds(page)).includes(id), { message: `panel ${id} ${present ? "açık" : "kapalı"} olmalı` }).toBe(present);
}

/** Hayalet yerleşimini onaylar (geçersizse en yakın geçerliye kaydırır). */
export async function confirmGhost(page: Page): Promise<void> {
  const confirm = page.locator(sel.confirm);
  await expect(confirm).toBeVisible();
  for (let i = 0; i < 4 && (await confirm.getAttribute("aria-disabled")) === "true"; i++) {
    const fix = page.locator(".minik-ui .place .status button").first();
    if ((await fix.count()) === 0) break;
    await fix.click();
    await waitFrames(page, 5);
  }
  await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
  await confirm.click();
}

/** Seçili nesneyi ya da hayaleti bırakır (Vazgeç / Tamam): alt çubuk geri gelir. */
export async function deselect(page: Page): Promise<void> {
  const mode = () => ev(page, (m) => m.ui.model.placement?.mode as string);
  for (let i = 0; i < 4; i++) {
    const m = await mode();
    if (m === "none") return;
    // Hayalet (art arda / taşıma): Vazgeç; seçili nesne: Tamam.
    await page.locator(m === "ghost" ? sel.cancel : sel.confirm).click();
    await waitFrames(page, 6);
  }
  await expect.poll(mode).toBe("none");
}

/**
 * Kur sayfasından bir tanımı yerleştirir (gerçek arayüz): sayfayı açar, karoyu `data-ref` ile bulur,
 * onaylar. Yeni nesnenin uid'ini döner; nesne seçili kalır (halka açık).
 */
export async function placeFromKur(page: Page, ref: string): Promise<number> {
  const before = new Set((await objects(page)).map((o) => o[0]!));
  if (!(await page.locator(sel.sheet).isVisible())) await page.locator(sel.navButtons).first().click();
  await expect(page.locator(sel.sheet)).toBeVisible();
  const tile = page.locator(`${sel.tiles}[data-ref="${ref}"]`).first();
  const cats = page.locator(".minik-ui .sheet .cats button");
  const n = await cats.count();
  for (let i = 0; i < n && (await tile.count()) === 0; i++) {
    await cats.nth(i).click();
    await waitFrames(page, 3);
  }
  await expect(tile, `Kur karosu ${ref}`).toBeVisible();
  await tile.click();
  // Aile karosu (varyantlar) ghost yerine seçenek şeridi açar: şeritteki aynı tanım (yoksa ilki) seçilir.
  const strip = page.locator(".minik-ui .sheet .strip .tile");
  await expect(page.locator(sel.confirm).or(strip.first())).toBeVisible();
  if (!(await page.locator(sel.confirm).isVisible())) {
    const same = page.locator(`.minik-ui .sheet .strip .tile[data-ref="${ref}"]`);
    await ((await same.count()) > 0 ? same : strip).first().click();
  }
  await confirmGhost(page);
  await expect.poll(async () => (await objects(page)).some((o) => !before.has(o[0]!))).toBe(true);
  const fresh = (await objects(page)).find((o) => !before.has(o[0]!))!;
  // Onaydan sonra yeni nesne seçili kalır (halka açık).
  await expect.poll(() => ev(page, (m) => m.ui.model.placement?.mode as string), { timeout: 8000 }).toBe("selected").catch(() => undefined);
  return fresh[0]!;
}

/** Nesnenin ekran noktası (kameranın izdüşümü); `lift` metre cinsinden yükseklik. */
export async function screenOf(page: Page, uid: number, lift = 0.5): Promise<{ x: number; y: number }> {
  const p = await ev(
    page,
    (m, a: { uid: number; lift: number }) => {
      const o = m.store.getRoot().islands[0].objects.find((q: number[]) => q[0] === a.uid);
      if (!o) return null;
      m.placement.syncProjector?.();
      return m.placement.proj.project(o[2] / 16, o[3] / 16 + a.lift, o[4] / 16) as { x: number; y: number };
    },
    { uid, lift },
  );
  expect(p, `nesne ${uid} ekranda`).not.toBeNull();
  return { x: p!.x, y: p!.y };
}

/**
 * Gerçek dokunuş: iniş, iki kare, kalkış. Girdi katmanı olayları karelerle işler; kare içinde biten tıklama
 * (`mouse.click`) dokunuş sayılmaz. Çok uzun temas (>350 ms) basılı tutma olur ve nesneyi "taşıma" kipine alır.
 */
export async function tapAt(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await waitFrames(page, 2);
  await page.mouse.up();
  await waitFrames(page, 8);
}

/** Kamera durulana kadar bekler (iki ölçüm arası fark < 1 px): hareket eden hedefe dokunulmaz. */
export async function screenSettled(page: Page, uid: number, lift: number): Promise<{ x: number; y: number }> {
  let prev = await screenOf(page, uid, lift);
  for (let i = 0; i < 40; i++) {
    await waitFrames(page, 6);
    const cur = await screenOf(page, uid, lift);
    if (Math.hypot(cur.x - prev.x, cur.y - prev.y) < 1) return cur;
    prev = cur;
  }
  return prev;
}

/**
 * Nesnenin üstünde tıklanabilir ekran noktaları (yakından uzağa). Komşu bina ya da karakter örtebilir:
 * noktalar yerleştirme denetleyicisinin seçim kuralıyla (`pickAt`) doğrulanır.
 */
export async function pickablePoints(page: Page, uid: number): Promise<Array<{ x: number; y: number }>> {
  // Kamerayı nesneye getir (oyuncunun odaklama jestinin kısayolu; HAZIRLIK): komşu bina örtmesin.
  await ev(
    page,
    (m, a: { uid: number }) => {
      const o = m.store.getRoot().islands[0].objects.find((q: number[]) => q[0] === a.uid);
      if (o) m.ctx.rig.focus(o[2] / 16, o[3] / 16 + 1, o[4] / 16, 9);
    },
    { uid },
  );
  await screenSettled(page, uid, 1.2);
  const pts = await ev(
    page,
    (m, a: { uid: number }) => {
      const o = m.store.getRoot().islands[0].objects.find((q: number[]) => q[0] === a.uid);
      if (!o) return [];
      m.placement.syncProjector?.();
      const c = m.placement.proj.project(o[2] / 16, o[3] / 16 + 1.5, o[4] / 16) as { x: number; y: number };
      const out: Array<{ x: number; y: number; d: number }> = [];
      for (let dy = -300; dy <= 300; dy += 14) {
        for (let dx = -300; dx <= 300; dx += 14) {
          const x = c.x + dx;
          const y = c.y + dy;
          if (x < 8 || y < 8 || x > window.innerWidth - 8 || y > window.innerHeight - 8) continue;
          if (m.placement.pickAt({ x, y }) === a.uid) out.push({ x, y, d: Math.hypot(dx, dy) });
        }
      }
      out.sort((p, q) => p.d - q.d);
      // Yakından uzağa, birbirinden ayrık en çok 6 aday.
      const pick: Array<{ x: number; y: number }> = [];
      for (const p of out) if (pick.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 60)) pick.push({ x: p.x, y: p.y });
      return pick.slice(0, 6);
    },
    { uid },
  );
  expect(pts.length, `nesne ${uid} ekranda tıklanabilir bir yerde olmalı`).toBeGreaterThan(0);
  return pts;
}

/** Nesneye dokunur (seçer). Binayı panel açmak için `openBuilding` kullanın. */
export async function tapObject(page: Page, uid: number): Promise<void> {
  const [p] = await pickablePoints(page, uid);
  await tapAt(page, p!.x, p!.y);
}

/** Binaya dokunur ve paneli açar; karakter ya da başka bir şey dokunuşu yutarsa başka noktayı dener. */
export async function openBuilding(page: Page, uid: number): Promise<void> {
  await closePanels(page);
  const pts = await pickablePoints(page, uid);
  for (const p of pts) {
    await tapAt(page, p.x, p.y);
    for (let i = 0; i < 8; i++) {
      const open = await ev(page, (m, a: { uid: number }) => m.ctx.ui.panels.list.some((q: { id: string; args?: { uid?: number } }) => q.id === "building" && q.args?.uid === a.uid), { uid });
      if (open) return;
      await waitFrames(page, 4);
    }
    // Dokunuş binayı seçtiyse bırak.
    await deselect(page);
  }
  await expectBuildingPanel(page, uid);
}

/** Nesneyi ekranda `dx,dy` kadar sürükler (taşıma; bırakınca yerleşir). */
export async function dragObject(page: Page, uid: number, dx: number, dy: number, lift = 0.5): Promise<void> {
  const p = await screenSettled(page, uid, lift);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await waitFrames(page, 3);
  await page.mouse.move(p.x + dx, p.y + dy, { steps: 8 });
  await waitFrames(page, 5);
  await page.mouse.up();
  await waitFrames(page, 10);
}

/** Halka düğmesi (seçili nesne): simge adıyla (`data-icon`). */
export const ringButton = (page: Page, icon: "rotate" | "raise" | "color" | "duplicate" | "store" | "delete") => page.locator(`.minik-ui .ring [data-icon="${icon}"]`);

/** Ebeveyn kapısı: Ayarlar içindeki alan (`[data-gate=asking]`) ve pencere (`[data-parent-gate]`, foto/plan kodu). */
export const GATE_PANEL = '.minik-ui [data-gate="asking"]';
export const GATE_DIALOG = "[data-parent-gate]";

/**
 * Ebeveyn kapısı sorusunu çözer. Soru sayı SÖZCÜKLERİYLE yazılır; sözcükler dil paketinden gelir
 * (`number.N`). Burada soru metni aynı paketle çözülür: ilk çarpan 11-19, ikinci 3-9 (GATE_RULES).
 * `wrong: true` ise bilerek yanlış yanıt (doğru çarpım + 1) girilir. Tuşlar `data-key` ile bulunur.
 */
export async function typeGateAnswer(page: Page, host: string, o: { wrong?: boolean } = {}): Promise<void> {
  const answer = await page.evaluate((sc) => {
    const m = (window as unknown as Any)["__minik"];
    const tr = (k: string) => String(m.i18n.t(k));
    const el = document.querySelector(sc) as HTMLElement | null;
    const q = el?.querySelector("[data-gate-question], [data-gate=question]") as HTMLElement | null;
    let text = q?.textContent ?? "";
    const find = (lo: number, hi: number): number | null => {
      let best: { n: number; len: number } | null = null;
      for (let n = lo; n <= hi; n++) {
        const w = tr(`number.${n}`);
        if (w && text.includes(w) && (!best || w.length > best.len)) best = { n, len: w.length };
      }
      if (best) text = text.replace(tr(`number.${best.n}`), " ");
      return best?.n ?? null;
    };
    const a = find(11, 19);
    const b = find(3, 9);
    return a && b ? a * b : null;
  }, host);
  expect(answer, "ebeveyn kapısı sorusu çözülebilmeli").not.toBeNull();
  const digits = String(o.wrong ? answer! + 1 : answer!);
  for (const d of digits) await page.locator(`${host} [data-key="${d}"]`).click();
  await page.locator(`${host} [data-key="ok"]`).click();
}

/** Atölye kurar (Kur sayfası), dokunur ve "yaratım editörü" eylemiyle editörü açar; `free` ise Serbest Atölye eylemiyle. */
export async function openEditorViaWorkshop(page: Page, free = false): Promise<number> {
  const uid = await placeFromKur(page, "bld.home.workshop_01");
  await deselect(page);
  await openBuilding(page, uid);
  await page.locator(`.minik-ui section.bld .action[data-action="${free ? "free_workshop" : "creation_editor"}"]`).click();
  await expectPanel(page, "editor");
  await expect(page.locator(".minik-ui div.ed[role=group]")).toBeVisible();
  return uid;
}

/** Editörde parça rafını açar ve n parça koyar (raf karosuna gerçek dokunuş). */
export async function addParts(page: Page, n: number): Promise<void> {
  if (!(await page.locator(".minik-ui .ed .shelf").isVisible())) await page.locator(".minik-ui .ed .strip .tool").first().click();
  await expect(page.locator(".minik-ui .ed .shelf .tile").first()).toBeVisible();
  const count = () => ev(page, () => (window as unknown as Any)["__minikEditor"].session().creation().parts.length as number);
  const start = await count();
  for (let i = 0; i < n; i++) {
    await page.locator(".minik-ui .ed .shelf .tile").first().click();
    await expect.poll(count).toBe(start + i + 1);
  }
}

/** Editörde Bitir -> amblem onayı. Bitmiş yaratım sayısı artar. */
export async function finishCreation(page: Page): Promise<void> {
  const before = await root(page, (r) => r.creations.filter((c: { state: string }) => c.state === "finished").length as number);
  await page.locator(".minik-ui .ed .right .mi-btn-confirm").click({ force: true });
  const emblem = page.locator(".minik-ui .ed .emblem .acts .mi-btn-confirm");
  await expect(emblem).toBeVisible();
  await emblem.click();
  await expect.poll(() => root(page, (r) => r.creations.filter((c: { state: string }) => c.state === "finished").length as number)).toBe(before + 1);
  await expectPanel(page, "editor", false);
}

/** Profil düğmesi (yan "araçlar" grubunda) -> Ayarlar paneli. */
export async function openSettings(page: Page): Promise<void> {
  await pressSlot(page, "profile");
  await expectPanel(page, "settings");
}

/** Ayarlar -> Ebeveyn alanı -> kapıyı geç. */
export async function openParent(page: Page): Promise<void> {
  await openSettings(page);
  await page.locator('.minik-ui [data-setting="parent"]').click();
  await expectPanel(page, "parent");
  await expect(page.locator('.minik-ui [data-gate="question"]')).toBeVisible();
  await typeGateAnswer(page, GATE_PANEL);
  await expect(page.locator('.minik-ui [data-gate="open"]')).toBeVisible();
}

/** Ebeveyn alanı -> Geri Dönüşüm Kutusu girişi. */
export async function openTrashViaParent(page: Page): Promise<void> {
  await openParent(page);
  await page.locator('.minik-ui [data-entry="trash"]').click();
  await expectPanel(page, "trash");
  await waitFrames(page, 5);
}

export interface VisitorAsk {
  key: string;
  id: string;
  picture: string;
  give: Array<{ id: string; n: number }>;
  objectives: Array<{ type: string; count: number; id?: string; tag?: string }>;
  near: { kind: string; within: number } | null;
}

/** Adadaki ziyaretçinin açık isteği (kayıt + içerik tanımı); yoksa null. */
export function visitorAsk(page: Page): Promise<VisitorAsk | null> {
  return ev(page, (m) => {
    const r = m.store.getRoot();
    for (const n of r.npcs) {
      if (!n.visit || !n.request) continue;
      const defId = r.idTable[n.defIx] as string;
      const t = (m.ctx.content.get(defId).requests as Array<Record<string, unknown>>).find((q) => q["id"] === n.request.id);
      if (!t) continue;
      return { key: `${defId}#${n.visit.seq}`, id: t["id"], picture: t["picture"], give: (t["give"] as unknown[]) ?? [], objectives: (t["objectives"] as unknown[]) ?? [], near: (t["near"] as unknown) ?? null } as never;
    }
    return null;
  });
}

/** Ziyaretçi balonuna dokunur (dünya uzayı balon düğmesi; gerçek işaretçi). */
export async function tapBubble(page: Page, key: string): Promise<void> {
  const b = page.locator(`.minik-actors-layer button[data-npc="${key}"]`);
  await expect(b).toBeVisible();
  await expect.poll(async () => (await b.boundingBox())?.width ?? 0).toBeGreaterThan(8);
  // Balon düğmesi basış süresini kendi ölçer (650 ms üstü = "şimdi değil"): kare beklemeden hızlı dokunuş.
  // Balon HUD'un altındadır (karakter bir HUD düğmesinin arkasında durabilir; düğme kazanır): olaylar doğrudan balona
  // gönderilir, böylece oynanış testi ekrandaki yerleşime bağlı kalmaz (yerleşim düğme tarayıcısında sınanır).
  const init = { pointerId: 1, pointerType: "touch", button: 0, bubbles: true };
  await b.dispatchEvent("pointerdown", init);
  await b.dispatchEvent("pointerup", init);
}

/** Ada kıyısına yakın (denizle <= 3 hücre) geçerli bir yere taşır (HAZIRLIK: hücre hücre dener). */
export async function moveNearShore(page: Page, uid: number): Promise<boolean> {
  return ev(
    page,
    (m, a: { uid: number }) => {
      const o = m.store.getRoot().islands[0].objects.find((q: number[]) => q[0] === a.uid);
      if (!o) return false;
      const cells: Array<[number, number]> = [];
      // Kıyı: açılmamış parsele <= 1 hücre kalan, açık parseller içindeki hücreler (ilk parselin kenar halkası).
      const open = new Set((m.store.getRoot().islands[0].parcels as Array<{ px: number; pz: number }>).map((p) => `${p.px},${p.pz}`));
      const isOpen = (cx: number, cz: number) => open.has(`${Math.floor(cx / 8)},${Math.floor(cz / 8)}`);
      for (const p of m.store.getRoot().islands[0].parcels as Array<{ px: number; pz: number }>) {
        for (let z = 0; z < 8; z++) {
          for (let x = 0; x < 8; x++) {
            const cx = p.px * 8 + x;
            const cz = p.pz * 8 + z;
            if (!isOpen(cx - 2, cz) || !isOpen(cx + 2, cz) || !isOpen(cx, cz - 2) || !isOpen(cx, cz + 2)) cells.push([cx, cz]);
          }
        }
      }
      for (const [cx, cz] of cells) {
        const r = m.store.dispatch({ type: "island.moveObjects", payload: { moves: [[a.uid, cx * 16 + 8, o[3], cz * 16 + 8, o[5]]] } }, "debug");
        if (r.ok) return true;
      }
      return false;
    },
    { uid },
  );
}

/** Yan HUD yuvası (`slot.<id>`): 2+ yuva "araçlar" düğmesinde toplanır; gerekirse önce o açılır. */
export async function pressSlot(page: Page, id: string): Promise<void> {
  const slot = page.locator(`.minik-ui [data-tut="slot.${id}"]`);
  if (!(await slot.isVisible())) await page.locator('.minik-ui .hud-slots.side [data-icon="icon.menu.more"]').click();
  await slot.click();
}
