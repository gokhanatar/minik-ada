<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import Pic from "../book/Pic.svelte";
  import type { ShopItemView, ShopView, WorldActions } from "./model";

  // Event shop and Memory Shop (docs/28 §3.5, §3.8): product picture + price (tokens / Coins),
  // a live "buy" button if affordable, a stamp on owned products. No countdown, stock or discount.
  interface Props {
    shop: ShopView;
    actions: WorldActions;
  }
  let { shop, actions }: Props = $props();
  const m = useModel();
  const TARGET = 64;

  let note = $state<string | null>(null);

  function buy(i: ShopItemView, memory: boolean) {
    const r = memory ? actions.buyMemory(i.event, i.id) : actions.buy(i.event, i.id);
    note = r.ok ? null : r.code;
  }
</script>

<div class="shop" data-shop>
  {#each shop.events as e (e.event)}
    <section class="evt" aria-label={m.t("ui.event.shop.aria", { name: m.t(e.nameKey) })}>
      <header>
        <Icon id="icon.world.event" size={36} />
        <span class="mi-label" class:hidden={!m.settings.labels}>{m.t(e.nameKey)}</span>
        <span class="bal" aria-label={m.t("ui.event.balance", { n: e.balance })}><Pic ref={e.token} size={30} /><b dir="ltr">{m.number(e.balance)}</b></span>
      </header>
      <ul class="items">
        {#each e.items as i (i.id)}
          {@render item(i, e.token, false)}
        {/each}
      </ul>
    </section>
  {/each}

  {#if shop.memory.length > 0}
    <section class="evt memory" aria-label={m.t("ui.event.memory.aria")}>
      <header>
        <Icon id="icon.world.memory" size={36} />
        <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.event.memory")}</span>
        <span class="bal" aria-label={m.t("ui.event.balance", { n: shop.sikke })}><Icon id="sikke" size={30} /><b dir="ltr">{m.number(shop.sikke)}</b></span>
      </header>
      <ul class="items">
        {#each shop.memory as i (`${i.event}/${i.id}`)}
          {@render item(i, "cur.soft.sikke_01", true)}
        {/each}
      </ul>
    </section>
  {/if}

  {#if shop.events.length === 0 && shop.memory.length === 0}
    <div class="empty" role="status"><Icon id="icon.book.empty" size={72} /><span class="sr-only">{m.t("ui.event.empty")}</span></div>
  {/if}

  {#if note}
    <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.has(`ui.event.error.${note}`) ? m.t(`ui.event.error.${note}`) : m.t("ui.event.error.generic")}</p>
  {/if}
</div>

{#snippet item(i: ShopItemView, cur: string, memory: boolean)}
  <li class="item" class:owned={i.owned} aria-label={m.t(i.owned ? "ui.event.item.owned" : i.affordable ? "ui.event.item.buy" : "ui.event.item.short", { name: m.t(i.nameKey), price: i.price })}>
    <Pic ref={i.id} size={56} />
    <span class="price" class:short={!i.affordable && !i.owned}><Pic ref={cur} size={22} /><b dir="ltr">{m.number(i.price)}</b></span>
    {#if i.owned}
      <Icon id="icon.book.stamp" size={40} />
    {:else}
      <IconButton icon="icon.world.buy" size={TARGET} variant="confirm" label={m.t("ui.event.buy")} sleep={!i.affordable} attention={i.affordable} onpress={() => i.affordable && buy(i, memory)} />
    {/if}
  </li>
{/snippet}

<style>
  .shop {
    display: grid;
    gap: 12px;
  }
  .evt {
    display: grid;
    gap: 8px;
    padding: 10px;
    border-radius: 20px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .bal {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .bal b,
  .price b {
    font: 800 calc(15px * var(--ts)) / 1 var(--font-numeric);
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
    gap: 8px;
  }
  .item {
    display: grid;
    justify-items: center;
    gap: 4px;
    padding: 8px 4px;
    border-radius: 16px;
    background: var(--cream);
  }
  .item.owned {
    opacity: 0.7;
  }
  .price {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .price.short {
    opacity: 0.55;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
</style>
