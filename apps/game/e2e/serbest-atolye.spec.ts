import { expect, test } from "@playwright/test";
import { grantPlenty, openGame, waitFrames, watch } from "./helpers/game";
import { buildAll, ev, resetUi } from "./helpers/surfaces";

/**
 * Serbest Atölye girişi (docs/10 §3.2 Atölye, docs/14 §3.1, docs/24 §3.2 kural 7): Atölye paneli ->
 * "Serbest atölye" eylemi -> editör `context: "free"` ile açılır (görsel işaret var) -> parça koy -> Bitir:
 * CP ve malzeme değişmez, yaratım adaya hayalet olarak çıkmaz.
 */
test("Atölye -> Serbest Atölye -> parça koy -> Bitir: CP ve malzeme değişmez", async ({ page, baseURL }) => {
  test.setTimeout(240_000);
  const s = watch(page, baseURL);
  await page.setViewportSize({ width: 390, height: 780 });
  await openGame(page, { lang: "tr", params: { tier: "low" } });
  await grantPlenty(page);
  const uids = await buildAll(page);
  const ws = uids["bld.home.workshop_01"]!;
  await resetUi(page);

  const snap = () =>
    ev(page, (m) => {
      const r = m.store.getRoot();
      return JSON.stringify({ cp: r.islands[0].cp, inv: r.inventory, level: r.islands[0].level });
    });
  const before = await snap();

  await ev(page, (m, uid: number) => m.ctx.ui.open("building", { uid }), ws);
  await waitFrames(page, 8);
  // Eylem şeridinde Serbest atölye düğmesi (AS 3 ile açık).
  const btn = page.locator('.minik-ui button.action[aria-label="Serbest atölye"]');
  await expect(btn).toBeVisible();
  await expect(btn).not.toHaveClass(/locked/);
  await btn.click();
  await waitFrames(page, 10);

  await expect(page.locator(".minik-ui .freemark")).toBeVisible();
  const free = await ev(page, () => (window as unknown as Record<string, any>)["__minikEditor"].session()?.free as boolean); // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(free).toBe(true);

  // Parça koy (raf karosuna dokunma = dokun-ekle).
  for (let i = 0; i < 4; i++) {
    await ev(page, () => {
      const e = (window as unknown as Record<string, any>)["__minikEditor"]; // eslint-disable-line @typescript-eslint/no-explicit-any
      let first: string | undefined;
      const off = e.port.subscribe((v: { shelf: { key: string }[] }) => (first = v.shelf[0]?.key));
      off?.();
      if (first) e.port.tapShelf(first);
    });
    await waitFrames(page, 3);
  }
  const parts = await ev(page, () => (window as unknown as Record<string, any>)["__minikEditor"].session().creation().parts.length as number); // eslint-disable-line @typescript-eslint/no-explicit-any
  expect(parts).toBe(4);

  // Bitir: onay düğmesi, ardından amblem onayı.
  await page.locator(".minik-ui .ed .right .mi-btn-confirm").click();
  await waitFrames(page, 6);
  const emblem = page.locator(".minik-ui .ed .emblem .acts .mi-btn-confirm");
  if (await emblem.isVisible()) await emblem.click();
  await waitFrames(page, 10);

  const panels = await ev(page, (m) => m.ctx.ui.panels.list.map((p: { id: string }) => p.id) as string[]);
  expect(panels).not.toContain("editor");
  expect(await snap()).toBe(before);
  // Hayalet çıkmaz: yerleştirme kipi kapalı.
  expect(await ev(page, (m) => m.ui.model.placement?.mode ?? "none")).toBe("none");
  const finished = await ev(page, (m) => m.store.getRoot().creations.filter((c: { state: string }) => c.state === "finished").length as number);
  expect(finished).toBe(1);
  expect(s.errors).toEqual([]);
});
