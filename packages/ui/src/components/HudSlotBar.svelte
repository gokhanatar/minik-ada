<script lang="ts">
  import { useModel } from "../context";
  import type { HudArea } from "../hud-slots";
  import IconButton from "./IconButton.svelte";
  import QuestBubble from "./QuestBubble.svelte";

  interface Props {
    area: HudArea;
  }
  let { area }: Props = $props();
  const m = useModel();
  // Kur sayfası açıkken yan düğmeler sayfanın tutamağı/kategori/kapat öğeleriyle örtüşür: sayfa ya da yerleştirme şeridi açıkken gizli.
  // Üst yuvalar (görev balonu, profil) da sayfa açıkken gizli: yarım sayfa ekranın yarısını aşmasın.
  // Yan sütunda 2+ düğme varsa tek "araçlar" düğmesine toplanır (nadir kullanılanlar kenarda küçük).
  let menuOpen = $state(false);
  const shown = (id: string) => !m.gate.on || id.startsWith("tut.") || id.startsWith("health.") || id.startsWith("visit.") || m.gate.open.includes(`hud.${id}`);
  const slots = $derived((area === "side" && m.placement.mode !== "none") || m.sheet !== "closed" ? [] : m.hudSlots.filter((s) => s.area === area && shown(s.id)));
</script>

{#if slots.length}
  {@const folded = area === "side" && slots.length > 1}
  <div class="hud-slots {area}">
    {#if folded}
      <IconButton icon="icon.menu.more" size={48} aria={m.t("ui.menu.more")} expanded={menuOpen} onpress={() => (menuOpen = !menuOpen)} />
    {/if}
    {#if !folded || menuOpen}
      {#each slots as s (s.id)}
        {#if s.quest}
          <QuestBubble slot={s} />
        {:else}
          <IconButton
            icon={s.icon}
            tut={`slot.${s.id}`}
            size={48}
            label={m.t(s.labelKey)}
            attention={s.attention ?? false}
            onpress={() => {
              menuOpen = false;
              s.press();
            }}
          />
        {/if}
      {/each}
    {/if}
  </div>
{/if}

<style>
  .hud-slots {
    display: flex;
    gap: 8px;
    pointer-events: none;
  }
  .hud-slots.side {
    position: fixed;
    inset-inline-end: var(--edge-inline);
    inset-block-start: 50%;
    flex-direction: column;
    transform: translateY(-50%);
  }
</style>
