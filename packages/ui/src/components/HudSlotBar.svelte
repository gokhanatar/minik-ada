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
  // Öğretici açıkken HUD yuvaları `hud.<kimlik>` bayrağına kadar gizli (docs/61 §3.3); öğreticinin kendi yuvaları ve eve dönüş hep görünür.
  const shown = (id: string) => !m.gate.on || id.startsWith("tut.") || id === "visit.home" || m.gate.open.includes(`hud.${id}`);
  const slots = $derived(area === "side" && (m.sheet !== "closed" || m.placement.mode !== "none") ? [] : m.hudSlots.filter((s) => s.area === area && shown(s.id)));
</script>

{#if slots.length}
  <div class="hud-slots {area}">
    {#each slots as s (s.id)}
      {#if s.quest}
        <QuestBubble slot={s} />
      {:else}
        <IconButton icon={s.icon} tut={`slot.${s.id}`} size={56} label={m.t(s.labelKey)} attention={s.attention ?? false} onpress={() => s.press()} />
      {/if}
    {/each}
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
