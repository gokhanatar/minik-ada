import type { Page } from "@playwright/test";

/**
 * Overflow scan (docs/45 §3.15, docs/50): for visible text-bearing elements in the UI shell
 *  - `clipped`: text overflowing its content box (scrollWidth/Height > client + 1) - clipping or overflow,
 *  - `offscreen`: element extending outside the viewport,
 *  - `overlap`: the boxes of two independent labels/buttons overlap (ancestor-descendant excluded).
 * Measurement runs in the browser; the result is returned as plain data.
 */
export interface OverflowIssue {
  kind: "clipped" | "offscreen" | "overlap";
  el: string;
  other?: string;
  text: string;
  detail: string;
}

/** Default root `#ui`: the Svelte shell + layers outside the shell such as the photo mode entry button (the hidden developer panel stays zero-size). */
export async function scanOverflow(page: Page, root = "#ui"): Promise<OverflowIssue[]> {
  return page.evaluate((rootSel) => {
    const out: { kind: "clipped" | "offscreen" | "overlap"; el: string; other?: string; text: string; detail: string }[] = [];
    const host = document.querySelector(rootSel);
    if (!host) return out;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const describe = (el: Element): string => {
      const cls = Array.from(el.classList).filter((c) => !c.startsWith("svelte-")).slice(0, 3).join(".");
      const parent = el.parentElement;
      const pcls = parent ? Array.from(parent.classList).filter((c) => !c.startsWith("svelte-")).slice(0, 2).join(".") : "";
      return `${pcls ? `${parent!.tagName.toLowerCase()}.${pcls} > ` : ""}${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}`;
    };
    const visible = (el: Element): boolean => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return false;
      const cs = getComputedStyle(el);
      if (!(cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05)) return false;
      // An occluded element (a modal panel/scrim on top) is invisible to the user: not scanned. If the element on top is outside
      // the UI (world canvas: pointer-events pass-through), it does not count as occlusion.
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // If the center is outside the viewport, occlusion cannot be tested (it remains an overflow finding).
      const hit = cx >= 0 && cy >= 0 && cx < vw && cy < vh ? document.elementFromPoint(cx, cy) : null;
      if (hit && host.contains(hit) && !el.contains(hit) && !hit.contains(el)) return false;
      return true;
    };
    // Elements with their own direct text (leaf text carriers).
    const texty: HTMLElement[] = [];
    for (const el of Array.from(host.querySelectorAll<HTMLElement>("*"))) {
      if (el.closest(".sr-only")) continue;
      const own = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim().length > 0);
      if (own && visible(el)) texty.push(el);
    }
    const text = (el: Element) => (el.textContent ?? "").trim().slice(0, 40);
    for (const el of texty) {
      const r = el.getBoundingClientRect();
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) out.push({ kind: "clipped", el: describe(el), text: text(el), detail: `yatay ${el.scrollWidth} > ${el.clientWidth}` });
      else if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) out.push({ kind: "clipped", el: describe(el), text: text(el), detail: `dikey ${el.scrollHeight} > ${el.clientHeight}` });
      // An inline element does not overflow its own box but its clipping ancestor does: the nearest overflow:hidden ancestor.
      let a = el.parentElement;
      while (a && a !== host) {
        const cs = getComputedStyle(a);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const ar = a.getBoundingClientRect();
          const scrolls = cs.overflowX === "auto" || cs.overflowX === "scroll" || cs.overflowY === "auto" || cs.overflowY === "scroll";
          if (!scrolls && (r.left < ar.left - 1 || r.right > ar.right + 1 || r.top < ar.top - 1 || r.bottom > ar.bottom + 1)) {
            out.push({ kind: "clipped", el: describe(el), text: text(el), detail: `ata ${describe(a)} tarafından kırpılıyor` });
          }
          break;
        }
        a = a.parentElement;
      }
      if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) {
        // Being outside the viewport is normal inside a scrollable container (catalog grid).
        let sc: Element | null = el.parentElement;
        let inScroller = false;
        while (sc && sc !== host) {
          const cs = getComputedStyle(sc);
          if (/(auto|scroll)/.test(cs.overflowX + cs.overflowY)) {
            inScroller = true;
            break;
          }
          sc = sc.parentElement;
        }
        if (!inScroller) out.push({ kind: "offscreen", el: describe(el), text: text(el), detail: `kutu ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.right)}x${Math.round(r.bottom)} görünüm ${vw}x${vh}` });
      }
    }
    // Overlap: between labels and buttons, for non-ancestor-descendant pairs.
    // Visible box: intersection with clipping (overflow != visible) ancestors; the part hidden in a scroll container does not count.
    const clipped = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      let l = r.left, t = r.top, rr = r.right, b = r.bottom;
      let p = el.parentElement;
      while (p && p !== host) {
        const cs = getComputedStyle(p);
        if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          const pr = p.getBoundingClientRect();
          l = Math.max(l, pr.left);
          t = Math.max(t, pr.top);
          rr = Math.min(rr, pr.right);
          b = Math.min(b, pr.bottom);
        }
        p = p.parentElement;
      }
      return { left: l, top: t, right: rr, bottom: b };
    };
    const boxes = Array.from(host.querySelectorAll<HTMLElement>("button, .mi-label, h3"))
      // The backdrop (scrim/veil: full screen, below content) and the world-anchored handle (knob: floats at the object's
      // screen projection) may intentionally intersect other buttons; this is not a content collision.
      .filter((el) => visible(el) && !el.closest(".sr-only") && !el.matches(".scrim, .veil, .knob"))
      .map((el) => ({ el, r: clipped(el) }))
      .filter((x) => x.r.right - x.r.left > 1 && x.r.bottom - x.r.top > 1);
    for (let i = 0; i < boxes.length; i++) {
      const { el: a, r: ra } = boxes[i]!;
      for (let j = i + 1; j < boxes.length; j++) {
        const { el: b, r: rb } = boxes[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        // Tile corner badges (favorite, edit, where): intentionally intersect the tile in the same wrapper.
        const badge = (x: HTMLElement, y: HTMLElement) => x.matches(".wrap > .fav, .wrap > .edit, .wrap > .where") && x.parentElement === y.parentElement;
        if (badge(a, b) || badge(b, a)) continue;
        const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ix > 2 && iy > 2) {
          // If a third element (modal panel, scrim) sits in the middle of the intersection, the pair is not visible to the user together.
          const px = Math.max(ra.left, rb.left) + ix / 2;
          const py = Math.max(ra.top, rb.top) + iy / 2;
          const top = px >= 0 && py >= 0 && px < vw && py < vh ? document.elementFromPoint(px, py) : null;
          if (top && host.contains(top) && !a.contains(top) && !top.contains(a) && !b.contains(top) && !top.contains(b)) continue;
        }
        if (ix > 2 && iy > 2) out.push({ kind: "overlap", el: describe(a), other: describe(b), text: `${text(a)} | ${text(b)}`, detail: `${Math.round(ix)}x${Math.round(iy)} px` });
      }
    }
    return out;
  }, root);
}
