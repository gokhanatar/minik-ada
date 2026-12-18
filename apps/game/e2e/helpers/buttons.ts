import type { Page } from "@playwright/test";
import { waitFrames } from "./game";

/**
 * Button crawler helpers (docs/66 İP-24): counts the visible buttons on the page, presses them with a real
 * mouse click and measures whether there is "a visible change or didn't-work feedback".
 * Response signals: save change, controller event (panel/command/custom), meaningful DOM change in the UI tree
 * (press animation classes do not count), "didn't work" shake/sound on a dormant button, camera movement.
 */

export interface ButtonInfo {
  /** Order (document order). */
  ix: number;
  label: string;
  cls: string;
  x: number;
  y: number;
  w: number;
  h: number;
  disabled: boolean;
  /** Already selected member (tab/radio/selected category): pressing again does not change state. */
  active: boolean;
}

/** Visible buttons: inside `#ui` (HUD, panels, photo mode). Zero-size/hidden ones are not counted. */
export function listButtons(page: Page): Promise<ButtonInfo[]> {
  return page.evaluate(() => {
    const out: ButtonInfo[] = [];
    const host = document.querySelector("#ui");
    if (!host) return out;
    const all = Array.from(host.querySelectorAll<HTMLElement>("button"));
    all.forEach((b, i) => {
      if (b.closest(".sr-only") || b.matches(".scrim, .veil")) return;
      // Contents of a closed <details> are not rendered (like developer sections): invisible to the user.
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

/** Called before clicking: sets up listeners, resets counters. */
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
    // Game sound (minigame pads/drum: a wrong pad only plays its own sound, by design): a button that plays a "game." cue counts as having responded.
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

/** After the click: reads the counters and the camera delta. */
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
 * Waits for finite animations (panel slide, bounce, entry transition) to finish. While a panel opens, its sliding face temporarily
 * passes over other buttons: measuring before the animation ends produces a false "covered" finding under load.
 * Not a fixed wait but the real animation promises; infinite loops (attention grabbers) are not awaited. One more frame is awaited after they finish.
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
 * State at the button center: "ok" (button on top), "gizli" (behind another panel/scrim/canvas or a scroll
 * container: invisible to the user, not pressed), or the name of the covering element (an element on the same layer covers the button: a finding).
 */
export async function coverOf(page: Page, ix: number): Promise<string> {
  await settleAnimations(page);
  return page.evaluate((i) => {
    const host = document.querySelector("#ui")!;
    const b = host.querySelectorAll<HTMLElement>("button")[i];
    if (!b) return "gizli";
    b.scrollIntoView({ block: "center", inline: "center" });
    // A sticky strip (like the open family strip) sticks to the top of the container: the child scrolls the container to see the button.
    // If the button sits under the strip, the container is scrolled back until the button is below the strip, then occlusion is tested.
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
    // A button outside the viewport or outside the visible region of its scroll container is invisible to the user.
    if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return "gizli";
    for (let p = b.parentElement; p && p !== host; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(cs.overflowX + cs.overflowY)) {
        const pr = p.getBoundingClientRect();
        if (cx < pr.left || cx > pr.right || cy < pr.top || cy > pr.bottom) return "gizli";
      }
    }
    const hit = document.elementFromPoint(cx, cy);
    // If an element outside the scroll container (sticky header, panel edge) covers a button inside it: scrolled away, invisible.
    for (let p = b.parentElement; p && hit && p !== host; p = p.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) {
        if (!p.contains(hit)) return "gizli";
        break;
      }
    }
    if (!hit || b === hit || b.contains(hit)) return "ok";
    if (!host.contains(hit)) return "gizli";
    // The economy bubble (scrim + bubble) is a modal layer too.
    const bubble = (e: Element) => (e.closest(".bubble")?.previousElementSibling?.matches(".veil") ? e.closest(".bubble") : null);
    const layer = (e: Element) => bubble(e) ?? e.closest(".panel-layer, [data-panel], .sheet, .minik-ui > .dock");
    // HUD/bottom bar is behind an open panel: invisible.
    if (layer(hit) !== layer(b) && layer(hit)) return "gizli";
    if (hit.matches(".scrim, .veil")) return "gizli";
    const hb = hit.closest("button");
    const name = hb ? ` "${hb.getAttribute("aria-label") ?? hb.textContent?.trim().slice(0, 20) ?? ""}" (${Array.from(hb.classList).join(".")}; ${hb.parentElement?.className ?? ""} @${Math.round(cx)},${Math.round(cy)})` : "";
    return `${hit.tagName.toLowerCase()}.${Array.from(hit.classList).filter((c) => !c.startsWith("svelte-")).slice(0, 2).join(".")}${name}`;
  }, ix);
}
