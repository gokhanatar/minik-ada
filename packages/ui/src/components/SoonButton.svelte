<script lang="ts">
  import { useModel } from "../context";
  import { soonFeature, type SoonId } from "../soon";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  /**
   * "Yakında" yer tutucu düğmesi (sunucu gerektiren özellikler, docs/64). Soluk görünür, köşesinde
   * filiz rozeti taşır (yazı okumayan çocuk için ikon); basınca ikon + "Yakında" balonu açar.
   * Ağ, hesap ya da veri yok. Ayar kapalıysa (`VITE_SOON_FEATURES=0`) hiç çizilmez.
   * `row`: ebeveyn alanı satırı; varsayılan: ikon düğmesi.
   */
  interface Props {
    id: SoonId;
    size?: number;
    row?: boolean;
  }
  let { id, size = 64, row = false }: Props = $props();
  const m = useModel();
  const f = $derived(soonFeature(id));
  const label = $derived(m.t(f.labelKey));
  let shown = $state(false);
  let box: HTMLElement | undefined = $state();

  const press = () => (shown = !shown);

  /**
   * Balonu panelden çıkarıp kabuk köküne (`.minik-ui`, ekranı kaplayan üst katman) taşır ve görünür alana
   * sıkıştırır: kırpan panel ya da ekran kenarı balonu kesmez (8 px kenar payı; fiziksel koordinat, RTL'de de doğru).
   * Önce düğmenin üstüne, sığmazsa altına konur.
   */
  const MARGIN = 8;
  function place(node: HTMLElement, anchor: HTMLElement | undefined) {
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
  // Balon dışında bir yere dokunulunca kapanır (zamanlayıcı yok).
  function away(e: PointerEvent) {
    if (shown && box && !box.contains(e.target as Node)) shown = false;
  }
</script>

<svelte:window onpointerdown={away} onresize={() => (shown = false)} />

{#if m.soonOn}
  <span class="soon" class:row bind:this={box} data-soon={id}>
    {#if row}
      <button type="button" class="wide" aria-label="{label}, {m.t('ui.soon.badge')}" aria-describedby={shown ? `soon-b-${id}` : undefined} onclick={press}>
        <Icon id={f.icon} size={32} mode="sleep" />
        <span class="txt">{label}</span>
        <span class="badge" aria-hidden="true"><Icon id="icon.world.soon" size={26} /></span>
      </button>
    {:else}
      <IconButton icon={f.icon} {size} {label} aria="{label}, {m.t('ui.soon.badge')}" onpress={press} />
      <span class="badge corner" aria-hidden="true"><Icon id="icon.world.soon" size={Math.round(size * 0.4)} /></span>
    {/if}
    {#if shown}
      <span class="balloon" id="soon-b-{id}" role="status" data-soon-balloon use:place={box}>
        <Icon id="icon.world.soon" size={32} />
        <b>{m.t("ui.soon.badge")}</b>
      </span>
    {/if}
  </span>
{/if}

<style>
  .soon {
    position: relative;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
  }
  .soon.row {
    display: flex;
    align-items: stretch;
  }
  .soon :global(.mi-btn) {
    opacity: 0.55;
  }
  .badge {
    display: inline-flex;
    pointer-events: none;
  }
  .corner {
    position: absolute;
    inset-block-start: -4px;
    inset-inline-end: -4px;
    background: var(--paper);
    border-radius: 50%;
    box-shadow: 0 0 0 2px var(--line);
  }
  .wide {
    display: flex;
    align-items: center;
    gap: 8px;
    inline-size: 100%;
    min-block-size: 48px;
    padding: 0 14px;
    font: inherit;
    font-weight: 700;
    color: inherit;
    text-align: start;
    cursor: pointer;
    touch-action: manipulation;
    border: 2px dashed var(--line);
    border-radius: 16px;
    background: var(--paper);
  }
  .wide .txt {
    flex: 1 1 auto;
    opacity: 0.6;
  }
  .wide :global(.mi-icon) {
    opacity: 0.55;
  }
  /* Kabuk köküne taşınır (action); konum ve boyut sınırı action'da hesaplanır. */
  .balloon {
    position: fixed;
    z-index: 60;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border: 2px solid var(--line);
    border-radius: 18px;
    background: var(--paper);
    color: var(--ink);
    font-weight: 700;
    box-shadow: 0 2px 8px rgb(0 0 0 / 18%);
    pointer-events: none;
  }
  :global(.minik-ui.hc) .wide,
  :global(.minik-ui.hc) .balloon {
    border-color: var(--ink);
  }
</style>
