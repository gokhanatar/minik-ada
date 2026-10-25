<script lang="ts">
  import { useModel } from "../../context";
  import { TONES } from "../../icons/shapes";
  import Icon from "../../components/Icon.svelte";
  import type { CardView } from "./model";

  // Profil kartı (docs/29 §3.7): amblem (3 renkli nokta) + kapalı kümeden takma ad kimlikleri. Ham ad/foto yok.
  // Yetişkinin serbest takma adı yalnızca sunucu yetişkin izleyiciye gönderdiyse gelir (`nickText`).
  let { card }: { card: CardView | null } = $props();
  const m = useModel();
  const tones = Object.values(TONES);
  const word = (id: string): string => (m.has(`${id}.name`) ? m.t(`${id}.name`) : "");
  const label = $derived(card ? (card.nickText ?? `${word(card.adjId)} ${word(card.nounId)}`.trim()) : "");
</script>

<span class="chip" data-card={card ? `${card.adjId}|${card.nounId}` : "none"}>
  <Icon id="icon.nav.me" size={36} />
  {#if card}
    <span class="emblem" aria-hidden="true">{#each card.emblem as e, i (i)}<span class="dot" style:background={tones[e % tones.length]?.[1]}></span>{/each}</span>
    <span class="nick mi-label" class:hidden={!m.settings.labels}>{label}</span>
  {/if}
</span>

<style>
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-inline-size: 0;
  }
  .emblem {
    display: inline-flex;
    gap: 4px;
  }
  .dot {
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px rgb(0 0 0 / 0.12);
  }
  .nick {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
</style>
