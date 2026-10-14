<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import Art from "./Art.svelte";
  import type { SaveArtId } from "./art";
  import type { SaveCard } from "./bridge";

  // Ada kartı (docs/39 §3.10 adım 7): küçük resim, AS, nesne sayısı, oynama süresi; metin yok.
  let { card, badge = null, dim = false }: { card: SaveCard; badge?: SaveArtId | null; dim?: boolean } = $props();
  const m = useModel();
  const hours = $derived(Math.floor(card.playMin / 60));
  const mins = $derived(card.playMin % 60);
  const time = $derived(`${m.number(hours)}:${String(mins).padStart(2, "0")}`);
</script>

<div class="save-card" class:dim>
  <div class="thumb">
    {#if card.thumb}
      <img src={card.thumb} alt="" />
    {:else}
      <Art id="island" size={84} />
    {/if}
    {#if badge}
      <span class="badge"><Art id={badge} size={36} /></span>
    {/if}
  </div>
  <ul class="stats">
    <li aria-label={m.t("ui.save.card.level", { n: card.level })}><Icon id="hud.level" size={24} /><b>{m.number(card.level)}</b></li>
    <li aria-label={m.t("ui.save.card.objects", { n: card.objects })}><Art id="blocks" size={24} /><b>{m.number(card.objects)}</b></li>
    <li aria-label={m.t("ui.save.card.time", { h: hours, m: mins })}><Art id="clock" size={24} /><b>{time}</b></li>
  </ul>
</div>

<style>
  .save-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: 16px;
    background: var(--paper);
    border: 2px solid var(--line);
  }
  .save-card.dim {
    opacity: 0.75;
  }
  .thumb {
    position: relative;
    inline-size: 96px;
    block-size: 96px;
    display: grid;
    place-items: center;
    border-radius: 12px;
    background: var(--cream);
    overflow: hidden;
    flex: none;
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
  .badge {
    position: absolute;
    inset-inline-end: 2px;
    inset-block-end: 2px;
  }
  .stats {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
    font: 700 18px/1 system-ui, sans-serif;
    color: var(--ink);
  }
  .stats li {
    display: flex;
    align-items: center;
    gap: 8px;
  }
</style>
