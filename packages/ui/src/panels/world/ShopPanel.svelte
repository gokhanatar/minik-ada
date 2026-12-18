<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import type { PanelProps } from "../registry";
  import ShopBody from "./ShopBody.svelte";
  import { EMPTY_SHOP, isWorldSource, type ShopView } from "./model";

  // Event stall (docs/28 §3.5): tapping the stall on the island opens the shop. Completable without text:
  // product picture, price picture, live buy button (64 dp).
  let { args }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isWorldSource(args["source"]) ? args["source"] : null));
  let shop = $state.raw<ShopView>(source?.view().shop ?? EMPTY_SHOP);
  $effect(() => source?.subscribe(() => (shop = source.view().shop)));
</script>

{#if source}
  <section class="stall" aria-label={m.t("ui.event.title")} data-stall>
    <ShopBody {shop} actions={source} />
  </section>
{/if}
