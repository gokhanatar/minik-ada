<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { portOf, type TerrainPort, type TerrainView } from "./port";

  // Terrain tool mode (docs/17 §3.6, docs/19 tool mode rule): a frameless overlay. One finger
  // brushes, the camera uses two fingers; the mode indicator is always visible, the exit button is fixed.
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = $derived(portOf<TerrainPort>(args));
  let v = $state.raw<TerrainView | null>(null);

  $effect(() => port?.subscribe((s) => (v = s)));

  const size = $derived(m.easy ? 64 : 56);
  const current = $derived(v?.tools.find((t) => t.id === v?.tool) ?? null);
  const showPaints = $derived(v?.tool === "paint");
</script>

{#if port && v}
  <div class="mode" data-terrain-mode>
    <span class="chip" class:busy={v.stroking}>
      <Icon id={current?.icon ?? "icon.terrain.tool"} size={36} />
      {#if v.skipped}
        <span class="skip" role="status" aria-label={m.has(`ui.terrain.skip.${v.skipped}`) ? m.t(`ui.terrain.skip.${v.skipped}`) : m.t("ui.terrain.skip.generic")}><Icon id="icon.place.blocked" size={28} /></span>
      {/if}
    </span>
    <IconButton icon="close" {size} variant="cancel" label={m.t("ui.terrain.exit")} onpress={() => port.exit()} />
  </div>

  <div class="bar" role="toolbar" aria-label={m.t("ui.terrain.title")}>
    {#if showPaints}
      <div class="row paints">
        {#each v.paints as p (p.ix)}
          <button
            type="button"
            class="swatch"
            class:on={p.ix === v.paint}
            style:background={p.color}
            aria-label={m.t(p.labelKey)}
            aria-pressed={p.ix === v.paint}
            onclick={() => port.setPaint(p.ix)}
          ></button>
        {/each}
      </div>
    {/if}
    <div class="row">
      {#each v.tools as t (t.id)}
        <span class="tool">
          <IconButton
            icon={t.icon}
            size={48}
            label={m.t(`ui.terrain.tool.${t.id}`)}
            pressed={t.id === v.tool}
            sleep={t.locked}
            onpress={() => !t.locked && port.setTool(t.id)}
          />
          {#if t.locked}
            <span class="lock" aria-label={m.t("ui.terrain.locked", { level: t.need })}><Icon id="icon.st.locked" size={18} /><b>{m.number(t.need)}</b></span>
          {/if}
        </span>
      {/each}
    </div>
    <div class="row">
      {#each v.sizes as s (s)}
        <IconButton icon={`icon.terrain.size_${s}`} size={48} label={m.t(`ui.terrain.size.${s}`)} pressed={s === v.size} onpress={() => port.setSize(s)} />
      {/each}
      <span class="gap"></span>
      <IconButton icon="undo" size={48} label={m.t("ui.icon.act.undo")} sleep={m.history.undoCount === 0} onpress={() => m.deps.controller.undo()} />
      <IconButton icon="redo" size={48} label={m.t("ui.icon.act.redo")} sleep={m.history.redoCount === 0} onpress={() => m.deps.controller.redo()} />
    </div>
  </div>
{/if}

<style>
  .mode {
    position: absolute;
    inset-block-start: 12px;
    inset-inline: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 12px;
    pointer-events: none;
  }
  .mode > :global(*) {
    pointer-events: auto;
  }
  .chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--cream, #fffdf8);
    box-shadow: var(--shadow, 0 2px 8px rgba(0, 0, 0, 0.15));
    outline: 3px solid #e2705f;
  }
  .chip.busy {
    outline-color: #4fb86a;
  }
  .skip {
    margin-inline-start: 6px;
  }
  .bar {
    position: absolute;
    inset-block-end: 12px;
    inset-inline: 8px;
    margin-inline: auto;
    max-inline-size: 560px;
    /* Does not overlap the mode chip and exit button at the top: with long labels the bar scrolls within itself. */
    max-block-size: calc(100% - 200px);
    overflow-y: auto;
    display: grid;
    gap: 6px;
    padding: 8px;
    border-radius: 24px;
    background: var(--cream, #fffdf8);
    box-shadow: var(--shadow, 0 2px 8px rgba(0, 0, 0, 0.15));
    pointer-events: auto;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 4px;
  }
  .gap {
    inline-size: 16px;
  }
  .tool {
    position: relative;
  }
  .lock {
    position: absolute;
    inset-block-start: -4px;
    inset-inline-end: -4px;
    display: inline-flex;
    align-items: center;
    gap: 1px;
    padding: 0 4px;
    border-radius: 999px;
    background: #fff1c2;
    font-size: 12px;
    pointer-events: none;
  }
  .swatch {
    inline-size: 48px;
    block-size: 48px;
    border-radius: 12px;
    border: 3px solid transparent;
    box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.12);
    cursor: pointer;
  }
  .swatch.on {
    border-color: #4a3f3a;
  }
</style>
