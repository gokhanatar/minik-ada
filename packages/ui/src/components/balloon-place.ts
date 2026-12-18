/**
 * Moves the bubble out of the panel into the shell root (`.minik-ui`, the full-screen top layer) and clamps it
 * to the visible area: neither a clipping panel nor the screen edge cuts the bubble (8 px margin; physical
 * coordinates, correct in RTL too). Placed above the button first, below it if it does not fit. Shared by the
 * "coming soon" and "almost there" bubbles.
 */
const MARGIN = 8;
export function place(node: HTMLElement, anchor: HTMLElement | undefined) {
  const host = (anchor?.closest(".minik-ui") as HTMLElement | null) ?? document.body;
  host.appendChild(node);
  const a = anchor?.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  node.style.maxWidth = `${Math.max(0, vw - 2 * MARGIN)}px`;
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  const cx = a ? a.left + a.width / 2 : vw / 2;
  const left = Math.min(Math.max(cx - w / 2, MARGIN), Math.max(MARGIN, vw - w - MARGIN));
  let top = a ? a.top - h - 6 : MARGIN;
  if (a && top < MARGIN) top = a.bottom + 6;
  top = Math.min(Math.max(top, MARGIN), Math.max(MARGIN, vh - h - MARGIN));
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  return { destroy: () => node.remove() };
}
