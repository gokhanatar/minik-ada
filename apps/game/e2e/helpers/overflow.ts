import type { Page } from "@playwright/test";

/**
 * Taşma taraması (docs/45 §3.15, docs/50): UI kabuğundaki görünür metin taşıyan öğeler için
 *  - `clipped`: içerik kutusundan taşan metin (scrollWidth/Height > client + 1) — kesilme ya da taşma,
 *  - `offscreen`: görünüm alanı dışına çıkan öğe,
 *  - `overlap`: iki bağımsız etiketin/düğmenin kutuları üst üste biniyor (ata-çocuk hariç).
 * Ölçüm tarayıcıda yapılır; sonuç düz veri döner.
 */
export interface OverflowIssue {
  kind: "clipped" | "offscreen" | "overlap";
  el: string;
  other?: string;
  text: string;
  detail: string;
}

/** Varsayılan kök `#ui`: Svelte kabuğu + foto modu giriş düğmesi gibi kabuk dışı katmanlar (gizli geliştirici paneli boyutsuz kalır). */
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
      return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
    };
    // Kendi doğrudan metni olan öğeler (yaprak metin taşıyıcıları).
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
      // Satır içi öğe kendi kutusunda taşmaz ama kırpan ata taşar: en yakın overflow:hidden atası.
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
        // Kaydırılabilir kap içindeyse (katalog ızgarası) görünüm dışı olağandır.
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
    // Üst üste binme: etiketler ve düğmeler arasında, ata-çocuk olmayan çiftler.
    // Görünür kutu: kırpan (overflow != visible) atalarla kesişim; kaydırma kabında saklı kısım sayılmaz.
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
      .filter((el) => visible(el) && !el.closest(".sr-only"))
      .map((el) => ({ el, r: clipped(el) }))
      .filter((x) => x.r.right - x.r.left > 1 && x.r.bottom - x.r.top > 1);
    for (let i = 0; i < boxes.length; i++) {
      const { el: a, r: ra } = boxes[i]!;
      for (let j = i + 1; j < boxes.length; j++) {
        const { el: b, r: rb } = boxes[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ix > 2 && iy > 2) out.push({ kind: "overlap", el: describe(a), other: describe(b), text: `${text(a)} | ${text(b)}`, detail: `${Math.round(ix)}x${Math.round(iy)} px` });
      }
    }
    return out;
  }, root);
}
