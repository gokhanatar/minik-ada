<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import Glyph from "./Glyph.svelte";
  import Pips from "./Pips.svelte";
  import { pips, type NeedLine } from "./model";

  // Pictured cost (docs/11 §3.5, docs/22 §3.4): what you have is filled, what is missing is a faded outline; tapping
  // a missing item opens the "where to find it" bubble (the way in the bubble takes the camera to the source). The number is secondary (small text if labels are on); Inspiration is shown with a jar.
  interface Props {
    line: NeedLine;
    onmiss?: ((line: NeedLine) => void) | undefined;
    /** Multiplier per unit (crafting amount). */
    times?: number;
  }
  let { line, onmiss, times = 1 }: Props = $props();
  const m = useModel();
  const need = $derived(line.need * times);
  const ok = $derived(line.have >= need);
  const mat = $derived(line.kind === "material" ? m.deps.catalog.materials.find((x) => x.id === line.id) : undefined);
  const cur = $derived(line.kind !== "material" ? m.deps.catalog.currencies.find((x) => x.id === line.id) : undefined);
  const nameKey = $derived(mat?.nameKey ?? cur?.labelKey ?? null);
  const jar = $derived(line.kind === "inspire");
  const fill = $derived(pips(line.have, need, 8).filled / pips(line.have, need, 8).total);
</script>

<!-- A completed item is an info row (nothing to press): a picture, not a button. A missing item is a button. -->
<svelte:element
  this={ok ? "div" : "button"}
  type={ok ? undefined : "button"}
  role={ok ? "img" : undefined}
  class="need"
  class:miss={!ok}
  style:--tint={mat?.tint ?? "var(--accent-soft)"}
  aria-label={nameKey ? `${m.t(nameKey)} ${m.number(Math.min(line.have, need))}/${m.number(need)}` : `${m.number(Math.min(line.have, need))}/${m.number(need)}`}
  onclick={ok ? undefined : (e: MouseEvent) => m.openHelp(line.id, e.currentTarget as Element, onmiss ? () => onmiss(line) : null)}
>
  <span class="pic">
    {#if jar}<Glyph kind="jar" size={40} tint="var(--ink-soft)" fill={ok ? 1 : fill} />
    {:else if mat}<Icon id={mat.icon} size={40} />
    {:else if cur}<Icon id={cur.icon} size={40} />
    {:else}<Glyph kind="coin" size={40} />{/if}
  </span>
  <Pips have={line.have} need={need} tint={ok ? "var(--valid)" : "var(--accent)"} />
  <span class="mi-label" class:hidden={!m.settings.labels} aria-hidden="true">{m.number(need)}</span>
</svelte:element>

<style>
  .need {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-inline-size: 64px;
    min-block-size: 64px;
    padding: 6px;
    border: 0;
    border-radius: 16px;
    background: color-mix(in srgb, var(--tint) 35%, var(--paper));
    color: var(--ink);
    touch-action: manipulation;
  }
  button.need {
    cursor: pointer;
  }
  .need.miss {
    background: transparent;
    box-shadow: inset 0 0 0 2px var(--ink-soft);
  }
  .need.miss .pic {
    opacity: 0.45;
  }
</style>
