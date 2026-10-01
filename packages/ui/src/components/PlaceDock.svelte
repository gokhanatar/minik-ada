<script lang="ts">
  import { CONFIRMABLE } from "@minik/core";
  import { useModel } from "../context";
  import { statusIcon, statusLabelKey } from "../icons/lexicon";
  import { costView } from "../selectors";
  import type { FixKind } from "../types";
  import ContextRing from "./ContextRing.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";

  /**
   * Yerleştirme alt şeridi: durum piktogramı alanı + tek dokunuş düzeltmeler + onay/iptal
   * (docs/35 §3.10: onay okuma yönünün sonunda, iptalden büyük; aralarında >= 24 dp).
   * Hayalette yalnızca onay, iptal ve durum görünür; seçili nesnede halka da çıkar (docs/14 §3.5).
   */
  const m = useModel();
  const c = m.deps.controller;
  const p = $derived(m.placement);

  const FIX: Record<FixKind, { icon: string; label: string }> = {
    nudgeToValid: { icon: "nearest", label: "ui.icon.fix.nearest" },
    dropToGround: { icon: "drop", label: "ui.icon.fix.drop" },
    rotate90: { icon: "rotate", label: "ui.fix.rotate90" },
  };

  const affordable = $derived.by(() => {
    if (p.mode !== "ghost") return true;
    const item = m.placingRef ? m.itemsByRef.get(m.placingRef) : undefined;
    return item ? costView(item, m.balances, m.deps.catalog).affordable : true;
  });
  const statusOk = $derived(p.status === null || CONFIRMABLE.has(p.status));
  const canConfirm = $derived(statusOk && affordable);
  const statusText = $derived(p.status ? m.t(statusLabelKey(p.status)) : "");
</script>

{#if p.mode !== "none"}
  <div class="place">
    {#if p.mode === "selected"}
      <ContextRing />
    {/if}
    {#if p.status && p.status !== "VALID"}
      <div class="status">
        <span class="picto" class:bad={!statusOk}><Icon id={statusIcon(p.status)} size={40} /></span>
        <span class="status-label mi-label" class:hidden={!m.settings.labels}>{statusText}</span>
        {#if !statusOk}
          {#each p.fixes as fix, i (i)}
            <IconButton icon={FIX[fix].icon} size={56} label={m.t(FIX[fix].label)} attention={i === 0} onpress={() => c.applyFix(i)} />
          {/each}
        {/if}
      </div>
    {/if}
    <div class="sr-only" aria-live="polite" aria-label={m.t("a11y.status.region")}>{statusText}</div>
    <div class="cc">
      <IconButton icon="cancel" size={48} variant="cancel" label={m.t("ui.icon.act.cancel")} onpress={() => c.cancel()} />
      <IconButton icon="confirm" size={64} variant="confirm" label={m.t("ui.icon.act.confirm")} sleep={!canConfirm} attention={canConfirm && p.mode === "ghost"} onpress={() => canConfirm && c.confirm()} />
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
  .status {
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
