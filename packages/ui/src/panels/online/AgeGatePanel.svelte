<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { isSource, type AgeGateSource, type AgeGateView } from "./model";

  // Neutral age screen (ADR 0010 item 3): appears only when an online feature is opened for the FIRST time, in the real flow.
  // No nudging: there is no default age and no hint (no emphasis like "pick 13+" is drawn); the order is fixed ascending. An age
  // NUMBER wheel: a big numeral + counting dots (even a 4+ child who cannot read can count). The choice is only converted to a
  // BAND and written to the device as a band; age/date of birth is never stored (the source does that). With the flag and build
  // variable off, it cannot be opened from anywhere.
  let { args, close }: PanelProps = $props();
  const m = useModel();
  const source = untrack(() => (isSource<AgeGateView>(args["source"]) ? (args["source"] as AgeGateSource) : null));
  const TARGET = 64;
  const DOTS_MAX = 20;

  const view = untrack(() => source?.view() ?? null);
  const ages: number[] = untrack(() => {
    const out: number[] = [];
    if (view) for (let a = view.min; a <= view.max; a++) out.push(a);
    return out;
  });
  /** Selected age; null at the start (no preselection). */
  let picked = $state<number | null>(null);
  let busy = $state(false);
  let note = $state<string | null>(null);
  let wheel: HTMLDivElement | undefined = $state();

  /** Dots in rows of 5: easier to count. */
  const dotRows = (a: number): number[] => {
    if (a > DOTS_MAX) return [];
    const rows: number[] = [];
    for (let left = a; left > 0; left -= 5) rows.push(Math.min(5, left));
    return rows;
  };

  function step(dir: 1 | -1) {
    // Does NOT change the selection; only scrolls the wheel (no preselection/nudging).
    wheel?.scrollBy({ top: dir * 3 * 76, behavior: "smooth" });
  }

  function key(e: KeyboardEvent, a: number) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (e.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(`[data-age="${a + (e.key === "ArrowDown" ? 1 : -1)}"]`);
      next?.focus();
    }
  }

  async function confirm() {
    if (!source || picked === null || busy) return;
    busy = true;
    note = null;
    const r = await source.confirm(picked);
    busy = false;
    if (r.ok) close();
    else note = r.code;
  }

  function cancel() {
    source?.cancel();
    close();
  }
</script>

<section class="age" aria-label={m.t("ui.online.age.title")} data-online="agegate">
  {#if !source || !view}
    <div class="empty" role="status"><Icon id="icon.place.blocked" size={72} /><span class="sr-only">{m.t("ui.online.unavailable")}</span></div>
  {:else}
    <div class="head">
      <Icon id="icon.book.gift" size={72} />
      <span class="mi-label" class:hidden={!m.settings.labels}>{m.t("ui.online.age.title")}</span>
    </div>

    <div class="wrap">
      <IconButton icon="icon.edit.height_up" size={TARGET} label={m.t("ui.online.age.up")} onpress={() => step(-1)} />
      <div class="wheel" role="listbox" aria-label={m.t("ui.online.age.title")} bind:this={wheel} data-wheel>
        {#each ages as a (a)}
          <button type="button" role="option" class="item" class:on={picked === a} aria-selected={picked === a} data-age={a} aria-label={m.t("ui.online.age.item", { n: a })} onclick={() => (picked = a)} onkeydown={(e) => key(e, a)}>
            <span class="n" dir="ltr">{a}</span>
            <span class="dots" aria-hidden="true">
              {#each dotRows(a) as row}
                <span class="dotrow">{#each Array(row) as _}<i></i>{/each}</span>
              {/each}
            </span>
          </button>
        {/each}
      </div>
      <IconButton icon="icon.edit.height_down" size={TARGET} label={m.t("ui.online.age.down")} onpress={() => step(1)} />
    </div>

    <div class="row">
      <IconButton icon="icon.act.cancel" size={TARGET} variant="cancel" label={m.t("ui.online.close")} onpress={cancel} />
      <IconButton icon="confirm" size={TARGET} variant="confirm" label={m.t("ui.online.age.confirm")} attention={picked !== null} sleep={picked === null || busy} onpress={confirm} />
    </div>

    {#if note}
      <p class="note" role="status"><Icon id="icon.place.blocked" size={24} /> {m.has(`ui.online.note.${note}`) ? m.t(`ui.online.note.${note}`) : m.t("ui.online.note.generic")}</p>
    {/if}
  {/if}
</section>

<style>
  .age {
    display: grid;
    gap: 12px;
    justify-items: center;
  }
  .head {
    display: grid;
    justify-items: center;
    gap: 4px;
  }
  .wrap {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    inline-size: 100%;
  }
  .wheel {
    block-size: 228px;
    overflow-y: auto;
    scroll-snap-type: y mandatory;
    display: grid;
    gap: 4px;
    padding: 4px;
    border-radius: 24px;
    background: var(--paper);
    box-shadow: var(--shadow);
    overscroll-behavior: contain;
  }
  .item {
    scroll-snap-align: center;
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    min-block-size: 72px;
    padding: 4px 16px;
    border: 0;
    border-radius: 18px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    text-align: start;
  }
  .item.on {
    background: color-mix(in srgb, var(--accent, #7bbf8e) 28%, transparent);
    outline: 3px solid var(--accent, #7bbf8e);
  }
  .n {
    font-size: 2rem;
    font-weight: 700;
    line-height: 1;
  }
  .dots {
    display: grid;
    gap: 3px;
  }
  .dotrow {
    display: flex;
    gap: 4px;
  }
  .dotrow i {
    inline-size: 10px;
    block-size: 10px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.55;
  }
  .row {
    display: flex;
    justify-content: center;
    gap: 24px;
  }
  .note {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
  }
  .empty {
    display: grid;
    place-items: center;
    padding: 16px;
  }
</style>
