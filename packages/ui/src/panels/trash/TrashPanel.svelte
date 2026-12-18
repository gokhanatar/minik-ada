<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import { TONES } from "../../icons/shapes";
  import type { PanelProps } from "../registry";
  import { restoreErrorKey, selectTrash, type TrashItem } from "./model";

  /**
   * Recycle Bin (docs/14 §3.21): each item with a thumbnail + emblem; one tap brings it back.
   * Fullness is shown with a yellow badge; no time or countdown is shown. "Kutuyu boşalt" ("Empty the bin") appears
   * only when opened from the parent area (`args.parent`) and asks for a separate confirmation.
   */
  let { args }: PanelProps = $props();
  const m = useModel();
  const store = m.deps.store;
  const parent = $derived(args["parent"] === true);

  let root = $state.raw(store.getState().root);
  $effect(() => store.subscribe((s) => (root = s.root)));
  const v = $derived(selectTrash(root));
  const tile = $derived(m.easy ? 96 : 72);

  let note = $state<string | null>(null);
  let asking = $state(false);

  function restore(it: TrashItem) {
    if (!it.restore) return;
    const r = m.deps.controller.dispatch(it.restore);
    note = r.ok ? null : restoreErrorKey(r.code);
    if (r.ok) m.deps.controller.sfx?.("ui.tap");
  }
  function emptyAll() {
    asking = false;
    const r = m.deps.controller.dispatch({ type: "trash.empty", payload: {} });
    note = r.ok ? null : "ui.trash.error.blocked";
  }
  const label = (it: TrashItem) => it.name ?? m.t(`ui.trash.kind.${it.kind}`);
</script>

<section class="trash" aria-labelledby="trash-title" data-trash>
  <header class="head">
    <Icon id="delete" size={40} />
    <h2 id="trash-title">{m.t("ui.trash.title")}</h2>
    <span class="badge" class:warn={v.warn} data-trash-badge={v.warn ? "warn" : "ok"} aria-label={m.t(v.warn ? "ui.trash.badge.full" : "ui.trash.badge", { n: v.count })}>
      <b>{m.number(v.count)}</b>
    </span>
  </header>

  {#if v.warn}<p class="small" role="status">{m.t("ui.trash.full")}</p>{/if}

  {#if v.items.length === 0}
    <p class="empty" role="status" data-trash-empty>
      <Icon id="delete" size={64} mode="sleep" />
      <span>{m.t("ui.trash.empty")}</span>
    </p>
  {:else}
    <ul class="grid" style:--tile={`${tile}px`}>
      {#each v.items as it (it.kind + ":" + it.uid)}
        {@const thumb = it.thumbRef ? m.thumbnail(it.thumbRef, tile * 2) : null}
        <li>
          <button type="button" class="tile" disabled={!it.restore} data-trash-item={it.kind} aria-label={m.t("ui.trash.restore.aria", { name: label(it) })} onclick={() => restore(it)}>
            <span class="thumb">
              {#if thumb}
                <img src={thumb} alt="" draggable="false" />
              {:else}
                <Icon id={it.icon} size={40} />
              {/if}
              <span class="back" aria-hidden="true"><Icon id="undo" size={24} /></span>
            </span>
            {#if it.emblem}
              <span class="emblem" aria-hidden="true">
                {#each it.emblem as e, i (i)}<span class="e" style:background={Object.values(TONES)[e % 12]?.[1]}></span>{/each}
              </span>
            {/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if note}<p class="small err" role="status" data-trash-note>{m.has(note) ? m.t(note) : m.t("ui.trash.error.blocked")}</p>{/if}

  {#if parent && v.count > 0}
    {#if asking}
      <div class="ask" role="group" aria-label={m.t("ui.trash.empty_all.ask")} data-trash-ask>
        <p class="small">{m.t("ui.trash.empty_all.ask")}</p>
        <div class="row">
          <IconButton icon="cancel" size={56} variant="cancel" label={m.t("ui.trash.empty_all.no")} onpress={() => (asking = false)} />
          <IconButton icon="confirm" size={56} variant="danger" label={m.t("ui.trash.empty_all.yes")} onpress={emptyAll} />
        </div>
      </div>
    {:else}
      <button type="button" class="wide-btn" data-trash-empty-all onclick={() => (asking = true)}>
        <Icon id="delete" size={28} />
        <span>{m.t("ui.trash.empty_all")}</span>
      </button>
    {/if}
  {/if}
</section>

<style>
  .trash {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  h2 {
    margin: 0;
    flex: 1 1 auto;
    font-size: 1.25em;
  }
  .badge {
    min-inline-size: 40px;
    padding: 4px 12px;
    border-radius: 999px;
    background: #eaf4c4;
    text-align: center;
  }
  .badge.warn {
    background: #ffd84d;
    box-shadow: 0 0 0 2px #c98b1e inset;
  }
  .small {
    margin: 0;
    font-size: 0.85em;
    color: var(--ink-soft);
  }
  .err {
    color: var(--block);
  }
  .empty {
    display: grid;
    justify-items: center;
    gap: 6px;
    margin: 12px 0;
    color: var(--ink-soft);
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--tile) + 8px), 1fr));
    gap: 8px;
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    inline-size: 100%;
    padding: 6px 4px 8px;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  .tile:disabled {
    opacity: 0.55;
    cursor: default;
  }
  .tile:active:not(:disabled) {
    transform: scale(0.96);
  }
  .tile:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .thumb {
    position: relative;
    inline-size: var(--tile);
    block-size: var(--tile);
    display: grid;
    place-items: center;
    border-radius: 16px;
    background: var(--cream);
    overflow: hidden;
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: contain;
  }
  .back {
    position: absolute;
    inset-inline-end: 2px;
    inset-block-end: 2px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow);
  }
  .emblem {
    display: inline-flex;
    gap: 4px;
    min-block-size: 10px;
  }
  .e {
    inline-size: 10px;
    block-size: 10px;
    border-radius: 50%;
  }
  .row {
    display: flex;
    gap: 16px;
    justify-content: center;
  }
  .ask {
    display: grid;
    gap: 8px;
    justify-items: center;
    text-align: center;
  }
  .wide-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 48px;
    padding: 0 14px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: var(--paper);
    font: inherit;
    font-weight: 700;
    color: inherit;
    cursor: pointer;
    touch-action: manipulation;
  }
  :global(.minik-ui.hc) .wide-btn {
    border-color: var(--ink);
  }
</style>
