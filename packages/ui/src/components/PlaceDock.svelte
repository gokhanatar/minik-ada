<script lang="ts">
  import { CONFIRMABLE } from "@minik/core";
  import { useModel } from "../context";
  import { statusIcon, statusLabelKey } from "../icons/lexicon";
  import { costView, lineCostView } from "../selectors";
  import { NO_TOOLS, type FixKind } from "../types";
  import ContextRing from "./ContextRing.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import RotateDial from "./RotateDial.svelte";

  /**
   * Placement bottom strip: status pictogram area + one-tap adjustments + confirm/cancel
   * (docs/35 §3.10: confirm at the end of the reading direction, larger than cancel; >= 24 dp between them).
   * On a ghost, quick build tools (rotate, line mode, place repeatedly, face direction) and, while a line is
   * being drawn, the pictured total cost; on a selected object the ring appears too (docs/14 §3.5). The rotation
   * handle around the object is visible in both cases.
   */
  const m = useModel();
  const c = m.deps.controller;
  const p = $derived(m.placement);
  const tools = $derived(p.tools ?? NO_TOOLS);

  const FIX: Record<FixKind, { icon: string; label: string }> = {
    nudgeToValid: { icon: "nearest", label: "ui.icon.fix.nearest" },
    dropToGround: { icon: "drop", label: "ui.icon.fix.drop" },
    rotate90: { icon: "rotate", label: "ui.fix.rotate90" },
  };

  const item = $derived(m.placingRef ? m.itemsByRef.get(m.placingRef) : undefined);
  const affordable = $derived.by(() => {
    if (p.mode !== "ghost") return true;
    return item ? costView(item, m.balances, m.deps.catalog).affordable : true;
  });
  // If there is not enough material, OK sleeps; show the reason in pictures (missing material + how many are missing).
  const missing = $derived(p.mode === "ghost" && !affordable && item ? costView(item, m.balances, m.deps.catalog).lines.filter((l) => !l.enough) : []);
  const lineCost = $derived(item && tools.line ? lineCostView(item, tools.line.count, m.balances, m.deps.catalog) : null);
  const statusOk = $derived(p.status === null || CONFIRMABLE.has(p.status));
  const canConfirm = $derived(statusOk && affordable);
  const statusText = $derived(p.status ? m.t(statusLabelKey(p.status)) : "");
  const ghostTools = $derived(p.mode === "ghost" && m.placingRef !== null && p.uid === null);
  const toolSize = $derived(m.easy ? 64 : 56);
</script>

{#if p.mode !== "none"}
  <RotateDial />
  <div class="place">
    {#if p.mode === "selected"}
      <ContextRing />
    {/if}
    {#if tools.line && lineCost}
      <!-- While a line is being drawn: piece count and total cost (pictured; insufficient material is faded). -->
      <div class="line-cost" aria-live="polite" aria-label={m.t("a11y.place.line_count", { count: tools.line.count, total: tools.line.total })}>
        <span class="pieces"><Icon id="line" size={28} /><span class="n" dir="ltr">{m.number(tools.line.count)}</span></span>
        {#each lineCost.lines as line (line.id)}
          <button type="button" class="cl" class:missing={!line.enough} disabled={line.enough} aria-label={m.t("ui.economy.where")} onclick={(e) => m.openHelp(line.id, e.currentTarget)}>
            <Icon id={line.icon} size={24} mode={line.enough ? "idle" : "missing"} />
            <span class="n" dir="ltr">{m.number(line.need)}</span>
          </button>
        {/each}
        {#if tools.line.count < tools.line.total}
          <span class="skip" aria-hidden="true"><Icon id="INTERSECTING" size={24} /><span class="n" dir="ltr">{m.number(tools.line.total - tools.line.count)}</span></span>
        {/if}
      </div>
    {:else if p.status && p.status !== "VALID"}
      <div class="status">
        <span class="picto" class:bad={!statusOk}><Icon id={statusIcon(p.status)} size={40} /></span>
        <span class="status-label mi-label" class:hidden={!m.settings.labels}>{statusText}</span>
        {#if !statusOk}
          {#each p.fixes as fix, i (i)}
            <IconButton icon={FIX[fix].icon} tut="place.fix" size={56} label={m.t(FIX[fix].label)} attention={i === 0} onpress={() => c.applyFix(i)} />
          {/each}
        {/if}
      </div>
    {/if}
    {#if missing.length && !tools.line}
      <div class="line-cost" aria-live="polite" aria-label={m.t("a11y.place.need")}>
        {#each missing as line (line.id)}
          <span class="cl missing">
            <Icon id={line.icon} size={28} mode="missing" />
            <span class="n" dir="ltr">{m.number(line.need - line.have)}</span>
          </span>
        {/each}
      </div>
    {/if}
    {#if ghostTools && !tools.line}
      <div class="tools" role="toolbar" aria-label={m.t("a11y.place.tools")}>
        <IconButton icon="rotate" tut="place.rotate" size={toolSize} label={m.t("ui.icon.edit.rotate")} onpress={() => c.rotate(1)} onhold={(on) => c.rotateHold?.(1, on)} />
        {#if tools.lineable}
          <IconButton icon="line" size={toolSize} label={m.t("ui.icon.edit.line")} pressed={tools.lineMode} onpress={() => c.setLineMode?.(!tools.lineMode)} />
        {/if}
        <IconButton icon="repeat" size={toolSize} label={m.t("ui.icon.edit.repeat")} pressed={tools.repeat} onpress={() => c.setRepeat?.(!tools.repeat)} />
        {#if !m.easy}
          <IconButton icon="face_dir" size={toolSize} label={m.t("ui.icon.edit.face_dir")} pressed={tools.faceDir} onpress={() => c.setFaceDir?.(!tools.faceDir)} />
        {/if}
      </div>
    {/if}
    <div class="sr-only" aria-live="polite" aria-label={m.t("a11y.status.region")}>{statusText}</div>
    <div class="cc">
      <!-- On a selected object, Cancel and OK would do the same thing (release the selection); only OK remains. -->
      {#if p.mode === "ghost"}
        <IconButton icon="cancel" size={48} variant="cancel" label={m.t("ui.icon.act.cancel")} onpress={() => c.cancel()} />
      {:else}
        <span></span>
      {/if}
      <IconButton icon="confirm" tut="place.confirm" size={64} variant="confirm" label={m.t("ui.icon.act.confirm")} sleep={!canConfirm} attention={canConfirm && p.mode === "ghost"} onpress={() => canConfirm && (p.mode === "selected" ? c.select(null) : c.confirm())} />
    </div>
  </div>
{/if}

<style>
  .place {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    pointer-events: none;
  }
  .status,
  .line-cost {
    display: flex;
    align-items: center;
    gap: 8px;
    max-inline-size: 100%;
    padding: 6px 10px 6px 6px;
    border-radius: 32px;
    background: var(--paper);
    box-shadow: var(--shadow);
    pointer-events: auto;
  }
  .line-cost {
    padding: 6px 14px;
    gap: 12px;
  }
  .pieces,
  .cl,
  .skip {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .skip {
    opacity: 0.75;
  }
  button.cl {
    min-block-size: 44px;
    padding: 0 4px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    pointer-events: auto;
    touch-action: manipulation;
  }
  button.cl:disabled {
    cursor: default;
  }
  .n {
    font: 700 calc(15px * var(--ts)) / 1 var(--font-numeric);
  }
  .missing .n {
    color: var(--block);
  }
  .tools {
    display: flex;
    gap: 12px;
    padding: 6px;
    border-radius: 40px;
    background: color-mix(in srgb, var(--paper) 80%, transparent);
    pointer-events: auto;
  }
  .tools :global([aria-pressed="true"] .mi-plate) {
    box-shadow: 0 0 0 3px var(--accent);
  }
  .picto {
    display: grid;
    place-items: center;
    inline-size: 48px;
    block-size: 48px;
    border-radius: 50%;
    background: var(--cream);
    flex: none;
  }
  .picto.bad {
    box-shadow: 0 0 0 2px var(--block);
  }
  .status-label {
    flex: 1 1 auto;
    min-inline-size: 0;
    text-align: start;
    font-size: max(var(--label-min), calc(14px * var(--ts) * var(--font-scale)));
  }
  .cc {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    inline-size: 100%;
    max-inline-size: 300px;
    gap: 24px;
    pointer-events: none;
  }
</style>
