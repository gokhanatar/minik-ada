<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Btn from "./Btn.svelte";
  import Glyph from "./Glyph.svelte";
  import Pips from "./Pips.svelte";
  import { buyCmd, sellCmd, type BuildingSource, type BuildingView, type SubView } from "./model";
  import type { UiCommand } from "../../types";

  // Market (docs/24 §3.10-3.11, docs/11 Market): selling (raw -> L1, processed -> L3), order shelf (L3),
  // traveling merchant (L2). Dots instead of numbers; the price is secondary small text. Every transaction is instant and undoable.
  interface Props {
    view: BuildingView;
    source: BuildingSource;
    send: (c: UiCommand) => boolean;
    back: () => void;
    goto: (s: SubView) => void;
  }
  let { view, source, send, back }: Props = $props();
  const m = useModel();

  const mk = $derived(view.market);
  type Tab = "sell" | "order" | "trader";
  const tabs = $derived(([mk?.sell ? "sell" : null, mk?.order ? "order" : null, mk?.trader ? "trader" : null].filter(Boolean) as Tab[]));
  let tab = $state<Tab>("sell");
  const active = $derived(tabs.includes(tab) ? tab : (tabs[0] ?? "sell"));

  const mat = (id: string) => m.deps.catalog.materials.find((x) => x.id === id);
</script>

<div class="market">
  <div class="top">
    <IconButton icon="undo" size={48} variant="cancel" label={m.t("ui.building.back")} onpress={back} />
    <span class="tabs" role="tablist">
      {#each tabs as t (t)}
        <button type="button" role="tab" class="tab" aria-selected={active === t} aria-label={m.t(`ui.building.market.${t}`)} onclick={() => (tab = t)}>
          <Glyph kind={t === "sell" ? "sell" : t === "order" ? "buy" : "trader"} size={40} tint="var(--accent)" />
        </button>
      {/each}
    </span>
    <span class="purse" role="img" aria-label={m.t("ui.building.market.purse")}>
      <Glyph kind="coin" size={32} />
      <span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(mk?.coin ?? 0)}</span>
    </span>
  </div>

  {#if mk}
          {#if active === "sell" && mk.sell}
        <ul class="rows">
          {#each mk.sell as r (r.id)}
            {@const mt = mat(r.id)}
            <li class="row" class:none={r.have < 1}>
              <span class="pic">{#if mt}<Icon id={mt.icon} size={40} />{:else}<Glyph kind="empty" size={36} />{/if}</span>
              <Pips have={r.have} need={Math.max(r.have, 1)} tint={mt?.tint ?? "var(--accent)"} />
              <span class="price"><Glyph kind="coin" size={20} /><span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(r.unit)}</span></span>
              <Btn aria={m.t("ui.building.market.sell_one")} size={64} sleep={r.have < 1} onpress={() => send(sellCmd(r.id, 1))}><Glyph kind="sell" size={36} tint="var(--accent)" /></Btn>
              <Btn aria={m.t("ui.building.market.sell_all")} size={64} sleep={r.have < 2} onpress={() => send(sellCmd(r.id, r.have))}><Glyph kind="jar" size={36} tint="var(--accent)" fill={1} /></Btn>
            </li>
          {/each}
        </ul>
      {:else if active === "order" && mk.order}
        <ul class="rows">
          {#each mk.order as r (r.id)}
            {@const mt = mat(r.id)}
            <li class="row" class:none={r.left < 1}>
              <span class="pic">{#if mt}<Icon id={mt.icon} size={40} />{:else}<Glyph kind="empty" size={36} />{/if}</span>
              <Pips have={r.left} need={Math.max(r.left, 1)} tint={mt?.tint ?? "var(--accent)"} />
              <span class="price"><Glyph kind="coin" size={20} /><span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(r.unit)}</span></span>
              <Btn aria={m.t("ui.building.market.buy_one")} size={64} sleep={!r.affordable} onpress={() => send(buyCmd(r.id, 1))}><Glyph kind="buy" size={36} tint="var(--accent)" /></Btn>
            </li>
          {/each}
        </ul>
      {:else if active === "trader" && mk.trader}
        <ul class="rows">
          {#each mk.trader as r (r.id)}
            <li class="row" class:none={r.sold}>
              <span class="pic">
                {#if m.thumbnail(r.out, 64)}<img src={m.thumbnail(r.out, 64)} alt="" draggable="false" />{:else}<Glyph kind="family" size={36} tint="var(--ink-soft)" />{/if}
              </span>
              <span class="price"><Glyph kind="coin" size={20} /><span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(r.price)}</span></span>
              {#if r.sold}
                <span class="sold" role="img" aria-label={m.t("ui.building.market.sold")}><Glyph kind="check" size={32} tint="var(--valid)" /></span>
              {:else}
                <Btn aria={m.t("ui.building.market.buy_one")} size={64} sleep={!r.affordable} onpress={() => send(buyCmd(r.id, 1))}><Glyph kind="buy" size={36} tint="var(--accent)" /></Btn>
              {/if}
            </li>
          {/each}
        </ul>
      {/if}
  {/if}
</div>

<style>
  .market {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .tabs {
    display: flex;
    gap: 8px;
    flex: 1;
    justify-content: center;
  }
  .tab {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
  }
  .tab[aria-selected="true"] {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .purse {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 6px 10px;
    border-radius: 20px;
    background: var(--paper);
  }
  .row.none {
    opacity: 0.5;
  }
  .pic {
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    flex: none;
  }
  .pic img {
    inline-size: 48px;
    block-size: 48px;
    object-fit: contain;
  }
  .price {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-inline-start: auto;
    flex: none;
  }
  /* The price stays on one line (digits never wrap with large text); buttons that do not fit move to the next line. */
  .price :global(.mi-label) {
    display: inline;
    max-inline-size: none;
    overflow: visible;
    white-space: nowrap;
  }
  .sold {
    display: grid;
    place-items: center;
    inline-size: 64px;
    block-size: 64px;
  }
</style>
