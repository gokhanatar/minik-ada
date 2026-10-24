import type { Page } from "@playwright/test";
import { waitFrames } from "./game";

/**
 * Düğme tarayıcısı yardımcıları (docs/66 İP-24): sayfadaki görünür düğmeleri sayar, gerçek fare
 * tıklamasıyla basar ve "görünür değişiklik ya da olmadı geri bildirimi" olup olmadığını ölçer.
 * Tepki sinyalleri: kayıt değişimi, denetleyici olayı (panel/komut/özel), UI ağacında anlamlı DOM
 * değişimi (basış animasyonu sınıfları sayılmaz), uykudaki düğmede "olmadı" sallanması/sesi, kamera hareketi.
 */

export interface ButtonInfo {
  /** Sıra (belge sırası). */
  ix: number;
  label: string;
  cls: string;
  x: number;
  y: number;
  w: number;
  h: number;
  disabled: boolean;
  /** Zaten seçili üye (sekme/radyo/seçili kategori): yeniden basış durumu değiştirmez. */
  active: boolean;
}

/** Görünür düğmeler: `#ui` içinde (HUD, paneller, foto kipi). Boyutsuz/gizli olanlar sayılmaz. */
export function listButtons(page: Page): Promise<ButtonInfo[]> {
  return page.evaluate(() => {
    const out: ButtonInfo[] = [];
    const host = document.querySelector("#ui");
    if (!host) return out;
    const all = Array.from(host.querySelectorAll<HTMLElement>("button"));
    all.forEach((b, i) => {
      if (b.closest(".sr-only") || b.matches(".scrim, .veil")) return;
      // Kapalı <details> içeriği çizilmez (geliştirici bölümleri gibi): kullanıcıya görünmez.
      const det = b.closest("details");
      if (det && !det.open && !b.closest("summary")) return;
      const r = b.getBoundingClientRect();
      const cs = getComputedStyle(b);
      if (r.width < 1 || r.height < 1 || cs.visibility === "hidden" || cs.display === "none") return;
      out.push({
        ix: i,
        label: b.getAttribute("aria-label") ?? "",
        cls: Array.from(b.classList).filter((c) => !c.startsWith("svelte-")).join("."),
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        w: r.width,
        h: r.height,
        disabled: b.getAttribute("aria-disabled") === "true",
        active: b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-checked") === "true" || (b.getAttribute("aria-pressed") === "true" && !!b.closest(".cats, [role=tablist], [role=radiogroup], .tabs")),
      });
    });
    return out;
  });
}

/** Tıklamadan önce çağrılır: dinleyicileri kurar, sayaçları sıfırlar. */
export async function armProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const m = w["__minik"];
    const p = (w["__probe"] ??= { store: 0, events: 0, dom: 0, denied: 0, cam: 0, snd: 0, off: [] as Array<() => void> });
    for (const f of p.off) f();
    p.off = [];
    p.store = p.events = p.dom = p.denied = p.cam = p.snd = 0;
    p.off.push(m.store.subscribe(() => p.store++));
    p.off.push(m.ctx.ui.onEvent(() => p.events++));
    const origSfx = m.ctx.ui.sfx;
    m.ctx.ui.sfx = (cue: string) => {
      if (cue === "ui.denied") p.denied++;
      return origSfx?.call(m.ctx.ui, cue);
    };
    p.off.push(() => (m.ctx.ui.sfx = origSfx));
    // Oyun sesi (mini oyun pedleri/davul: yanlış ped yalnız kendi sesini çalar, tasarım gereği): "game." ipucu çalan düğme tepki vermiş sayılır.
    const dir = m.ctx.audio?.director;
    if (dir?.cue) {
      const origCue = dir.cue;
      dir.cue = (id: string, ...rest: unknown[]) => {
        if (String(id).startsWith("game.")) p.snd++;
        return origCue.call(dir, id, ...rest);
      };
      p.off.push(() => (dir.cue = origCue));
    }
    const ui = document.querySelector("#ui")!;
    const AMBIENT = new Set(["mi-act", "is-act", "is-hold", "is-still", "mi-attention"]);
    const mo = new MutationObserver((list) => {
      for (const r of list) {
        if (r.type === "attributes" && r.attributeName === "class") {
          const before = new Set((r.oldValue ?? "").split(/\s+/).filter(Boolean));
          const after = new Set(((r.target as Element).getAttribute("class") ?? "").split(/\s+/).filter(Boolean));
          const diff = [...before, ...after].filter((c) => before.has(c) !== after.has(c) && !AMBIENT.has(c) && !c.startsWith("svelte-"));
          if (diff.length) p.dom++;
        } else if (r.type === "attributes") {
          if (r.oldValue !== (r.target as Element).getAttribute(r.attributeName!)) p.dom++;
        } else p.dom++;
      }
    });
    mo.observe(ui, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true });
    p.off.push(() => mo.disconnect());
    const cam = m.scene.activeCamera;
    p.camBefore = cam ? [cam.position.x, cam.position.y, cam.position.z, (cam.rotation?.y ?? 0)] : null;
  });
}

export interface Reaction {
  store: number;
  events: number;
  dom: number;
  denied: number;
  cam: number;
  snd: number;
  shake: boolean;
}

/** Tıklama sonrası: sayaçları ve kamera farkını okur. */
export async function readProbe(page: Page, at: { x: number; y: number }): Promise<Reaction> {
  await waitFrames(page, 5);
  return page.evaluate((pt) => {
    const w = window as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const p = w["__probe"];
    const m = w["__minik"];
    const cam = m.scene.activeCamera;
    const now = cam ? [cam.position.x, cam.position.y, cam.position.z, cam.rotation?.y ?? 0] : null;
    const moved = p.camBefore && now ? now.some((v: number, i: number) => Math.abs(v - p.camBefore[i]) > 1e-4) : false;
    const el = document.elementFromPoint(pt.x, pt.y)?.closest("button");
    const shake = !!el && el.getAnimations().length > 0 && el.getAttribute("aria-disabled") === "true";
    return { store: p.store, events: p.events, dom: p.dom, denied: p.denied, cam: moved ? 1 : 0, snd: p.snd, shake };
  }, at);
}

export const reacted = (r: Reaction, disabled: boolean): boolean => (disabled ? r.denied > 0 || r.shake : r.store > 0 || r.events > 0 || r.dom > 0 || r.cam > 0 || r.denied > 0 || r.snd > 0);

/**
 * Sonlu animasyonların (panel kayması, sıçrama, giriş geçişi) bitmesini bekler. Panel açılırken kayan yüzü geçici olarak
 * başka düğmelerin üstünden geçer: ölçüm animasyon bitmeden yapılırsa yük altında "kaplanmış" yanlış bulgusu çıkar.
 * Sabit bekleme değil, gerçek animasyon sözleri; sonsuz döngüler (dikkat çekme) beklenmez. Bitişten sonra bir kare daha beklenir.
 */
export async function settleAnimations(page: Page): Promise<void> {
  for (let k = 0; k < 4; k++) {
    const n = await page.evaluate(async () => {
      const finite = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity && a.playState !== "finished" && a.playState !== "idle");
      await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      return finite.length;
    });
    if (n === 0) return;
  }
}

/**
 * Düğme merkezindeki durum: "ok" (düğme üstte), "gizli" (başka bir panelin/perdenin/kanvasın ya da kaydırma kabının
 * arkasında: kullanıcıya görünmez, basılmaz), ya da kaplayan öğenin adı (aynı katmandaki bir öğe düğmeyi örtüyor: bulgu).
 */
export async function coverOf(page: Page, ix: number): Promise<string> {
  await settleAnimations(page);
  return page.evaluate((i) => {
    const host = document.querySelector("#ui")!;
    const b = host.querySelectorAll<HTMLElement>("button")[i];
    if (!b) return "gizli";
    b.scrollIntoView({ block: "center", inline: "center" });
    // Yapışkan şerit (açık aile şeridi gibi) kabın üstüne yapışır: çocuk düğmeyi görmek için kabı kaydırır.
    // Düğme şeridin altında kalıyorsa kap düğme şeridin altına inene kadar geri kaydırılır, sonra örtü sınanır.
    for (let k = 0; k < 2; k++) {
      const br = b.getBoundingClientRect();
      const top = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
      let sticky: Element | null = null;
      for (let e: Element | null = top; e && e !== host; e = e.parentElement) {
        if (getComputedStyle(e).position === "sticky") {
          sticky = e;
          break;
        }
      }
      if (!sticky || sticky.contains(b)) break;
      let sc: HTMLElement | null = sticky.parentElement;
      while (sc && sc !== host && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      if (!sc || sc === host) break;
      sc.scrollTop -= sticky.getBoundingClientRect().bottom - br.top + 4;
    }
    const r = b.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    // Görünüm dışında ya da kaydırma kabının görünür bölgesi dışında kalan düğme kullanıcıya görünmez.
    if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return "gizli";
    for (let p = b.parentElement; p && p !== host; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(cs.overflowX + cs.overflowY)) {
        const pr = p.getBoundingClientRect();
        if (cx < pr.left || cx > pr.right || cy < pr.top || cy > pr.bottom) return "gizli";
      }
    }
    const hit = document.elementFromPoint(cx, cy);
    // Kaydırma kabının içindeki düğmeyi kabın dışındaki bir öğe (yapışkan başlık, panel kenarı) örtüyorsa: kaydırılmış, görünmez.
    for (let p = b.parentElement; p && hit && p !== host; p = p.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) {
        if (!p.contains(hit)) return "gizli";
        break;
      }
    }
    if (!hit || b === hit || b.contains(hit)) return "ok";
    if (!host.contains(hit)) return "gizli";
    // Ekonomi balonu (perde + balon) da modal katmandır.
    const bubble = (e: Element) => (e.closest(".bubble")?.previousElementSibling?.matches(".veil") ? e.closest(".bubble") : null);
    const layer = (e: Element) => bubble(e) ?? e.closest(".panel-layer, [data-panel], .sheet, .minik-ui > .dock");
    // HUD/alt çubuk, açık bir panelin arkasında kalmış: görünmez.
    if (layer(hit) !== layer(b) && layer(hit)) return "gizli";
    if (hit.matches(".scrim, .veil")) return "gizli";
    const hb = hit.closest("button");
    const name = hb ? ` "${hb.getAttribute("aria-label") ?? hb.textContent?.trim().slice(0, 20) ?? ""}" (${Array.from(hb.classList).join(".")}; ${hb.parentElement?.className ?? ""} @${Math.round(cx)},${Math.round(cy)})` : "";
    return `${hit.tagName.toLowerCase()}.${Array.from(hit.classList).filter((c) => !c.startsWith("svelte-")).slice(0, 2).join(".")}${name}`;
  }, ix);
}
