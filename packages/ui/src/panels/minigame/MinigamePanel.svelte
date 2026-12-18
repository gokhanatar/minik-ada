<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isMinigamePort, type MinigamePort, type MinigameView } from "./port";

  // Minigames (docs/66 İP-19): untimed, penalty-free tap activities. Fishing/shell: three calm taps
  // (cast, reel, lift); rhythm: target pads in order, a wrong pad only makes a sound; studio: a layer
  // choice unlocked by records. No time limits, countdowns, scores or misses; playable without text.
  let { args }: PanelProps = $props();
  const m = useModel();
  const maybe = untrack(() => args["port"]);
  const port: MinigamePort | null = isMinigamePort(maybe) ? maybe : null;
  let v = $state.raw<MinigameView | null>(null);
  $effect(() => port?.subscribe((s) => (v = s)));

  const STAGE_ICON = ["icon.mg.cast", "icon.mg.tug", "icon.mg.lift"] as const;
  const PADS = [0, 1, 2, 3, 4] as const;
</script>

{#if port && v}
  <section class="game" data-minigame={v.kind}>
    {#if v.kind === "fish" || v.kind === "shell"}
      {@const f = v}
      <div class="sky" aria-label={m.t("ui.minigame.sky", { phase: m.t(`ui.sky.phase.${f.phase}`), weather: m.t(`ui.sky.weather.${f.weather}`) })}>
        <Icon id={`icon.sky.${f.phase}`} size={40} />
        <Icon id={`icon.weather.${f.weather}`} size={40} />
        <span class="count" aria-label={m.t("ui.minigame.found", { n: f.found, total: f.total })}>{f.found}/{f.total}</span>
      </div>
      {#if f.result}
        <div class="card" class:fresh={f.result.isNew} data-result>
          <Icon id={f.result.icon} size={96} act={1} />
          <span class="name">{f.result.name}</span>
          {#if f.result.isNew}<Icon id="icon.mg.sparkle" size={32} />{/if}
        </div>
        <div class="row">
          <IconButton icon="icon.mg.again" size={64} variant="confirm" label={m.t("ui.minigame.again")} onpress={() => port.again()} />
          <IconButton icon="icon.nav.book" size={64} label={m.t("ui.minigame.collection")} onpress={() => port.openCollection()} />
        </div>
      {:else}
        <div class="steps" aria-label={m.t("ui.minigame.step", { n: f.stage + 1, total: f.steps })}>
          {#each Array.from({ length: f.steps }, (_, i) => i) as i (i)}
            <span class="dot" class:on={i <= f.stage}></span>
          {/each}
        </div>
        <div class="big">
          <IconButton icon={STAGE_ICON[f.stage]} size={96} variant="confirm" attention label={m.t(`ui.minigame.stage.${f.stage}`)} onpress={() => port.tap()} />
        </div>
      {/if}
    {:else if v.kind === "rhythm" || v.kind === "pads"}
      {@const r = v}
      {#if r.kind === "rhythm"}
        <div class="slots" aria-label={m.t("ui.minigame.pattern", { n: r.step, total: r.pattern.length })}>
          {#each r.pattern as p, i (i)}
            <span class="slot" class:done={i < r.step} class:now={i === r.step && !r.record}><Icon id={`icon.mg.pad.${p}`} size={40} mode={i < r.step ? "idle" : i === r.step && !r.record ? "attention" : "sleep"} /></span>
          {/each}
        </div>
      {/if}
      {#if r.record}
        <div class="card fresh" data-result>
          <Icon id={r.record.icon} size={96} act={1} />
          <span class="name">{r.record.name}</span>
          {#if r.record.isNew}<Icon id="icon.mg.sparkle" size={32} />{/if}
        </div>
        <div class="row">
          <IconButton icon="icon.mg.again" size={64} variant="confirm" label={m.t("ui.minigame.again")} onpress={() => port.again()} />
          <IconButton icon="icon.nav.book" size={64} label={m.t("ui.minigame.collection")} onpress={() => port.openCollection()} />
        </div>
      {:else}
        <div class="pads" role="group" aria-label={m.t("ui.minigame.pads")}>
          {#each PADS as p (p)}
            <IconButton icon={`icon.mg.pad.${p}`} size={64} attention={r.kind === "rhythm" && r.pattern[r.step] === p} label="" aria={m.t(`ui.minigame.pad.${p}`)} onpress={() => port.pad(p)} />
          {/each}
          <IconButton icon="icon.mg.drum" size={64} label="" aria={m.t("ui.minigame.drum")} onpress={() => port.drum()} />
        </div>
      {/if}
      <span class="count" aria-label={m.t("ui.minigame.records", { n: r.recordsFound, total: r.recordsTotal })}>
        <Icon id="icon.mg.record.0" size={24} />{r.recordsFound}/{r.recordsTotal}
      </span>
    {:else if v.kind === "studio"}
      {@const s = v}
      <h2 class="head"><Icon id="icon.mg.studio" size={40} /><span class="count">{s.recordsFound}/{s.recordsTotal}</span></h2>
      <div class="group" role="radiogroup" aria-label={m.t("ui.minigame.studio.base")}>
        <IconButton icon="icon.sky.auto" size={56} pressed={s.base < 0} label={m.t("ui.minigame.studio.auto")} onpress={() => port.pickBase(-1)} />
        {#each s.bases as b (b.ix)}
          <IconButton icon={b.icon} size={56} pressed={s.base === b.ix} sleep={!b.open} label={m.t(b.labelKey)} onpress={() => port.pickBase(b.ix)} />
        {/each}
      </div>
      <div class="group" role="radiogroup" aria-label={m.t("ui.minigame.studio.zone")}>
        <IconButton icon="icon.sky.auto" size={56} pressed={s.zone < 0} label={m.t("ui.minigame.studio.auto")} onpress={() => port.pickZone(-1)} />
        {#each s.zones as z (z.ix)}
          <IconButton icon={z.icon} size={56} pressed={s.zone === z.ix} sleep={!z.open} label={m.t(z.labelKey)} onpress={() => port.pickZone(z.ix)} />
        {/each}
      </div>
      <div class="group" role="group" aria-label={m.t("ui.minigame.studio.layers")}>
        <IconButton icon="icon.sky.sunset" size={56} pressed={s.phase} label={m.t("ui.minigame.studio.phase")} onpress={() => port.setLayer("phase", !s.phase)} />
        <IconButton icon="icon.mg.drum" size={56} pressed={s.event} label={m.t("ui.minigame.studio.event")} onpress={() => port.setLayer("event", !s.event)} />
      </div>
    {/if}
  </section>
{/if}

<style>
  .game {
    display: grid;
    gap: 14px;
    justify-items: center;
    padding-block: 4px 8px;
  }
  .sky,
  .head,
  .row,
  .group,
  .slots,
  .steps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin: 0;
  }
  .count {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--ink-soft);
    font-size: 0.9rem;
  }
  .big {
    display: grid;
    place-items: center;
    min-block-size: 120px;
  }
  .steps {
    gap: 8px;
  }
  .dot {
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    background: var(--line);
  }
  .dot.on {
    background: var(--accent);
  }
  .card {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 14px 24px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .card.fresh {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .name {
    color: var(--ink-soft);
    font-size: 0.95rem;
  }
  .pads {
    display: grid;
    grid-template-columns: repeat(3, auto);
    gap: 10px;
    justify-content: center;
  }
  .slot {
    display: grid;
    place-items: center;
    padding: 4px;
    border-radius: 14px;
    background: var(--line);
    opacity: 0.6;
  }
  .slot.done {
    opacity: 1;
    background: var(--paper);
  }
  .slot.now {
    opacity: 1;
    background: var(--paper);
    box-shadow: 0 0 0 3px var(--accent);
  }
</style>
