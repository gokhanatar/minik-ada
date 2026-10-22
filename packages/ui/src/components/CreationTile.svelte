<script lang="ts">
  import { TONES } from "../icons/shapes";
  import { useModel } from "../context";
  import Icon from "./Icon.svelte";

  /**
   * Yaratım ve plan karosu (plan §5.4): ad yerine amblem/küçük resim; bedeli adaya konurken
   * parça tarifleri öder. Plan karosu planı yaratıma çevirip hayalet olarak getirir.
   */
  interface Props {
    kind: "creation" | "plan";
    /** Yaratım: ref (`-<id>`); plan: plan kimliği (metin). */
    id: string;
    name: string | null;
    emblem: readonly number[] | null;
    /** Plan: küçük resmi için kaynak yaratım ref'i. */
    thumbRef?: string | null;
    disabled?: boolean;
  }
  let { kind, id, name, emblem, thumbRef = null, disabled = false }: Props = $props();
  const m = useModel();
  const tile = $derived(m.easy ? 96 : 72);
  // Plan kendi küçük resmini taşımaz; türediği yaratımın küçük resmi kullanılır.
  const thumb = $derived(kind === "creation" ? m.thumbnail(id, tile * 2) : thumbRef ? m.thumbnail(thumbRef, tile * 2) : null);
  const label = $derived(name ?? m.t(kind === "creation" ? "ui.build.creation_unnamed" : "ui.build.plan_unnamed"));
  const tint = $derived(kind === "creation" ? TONES.sky[1] : TONES.honey[1]);
  const aria = $derived(m.t(kind === "creation" ? "a11y.build.creation" : "a11y.build.plan", { name: label }));
  function press() {
    if (disabled) return;
    if (kind === "creation") m.beginPlace(id);
    else m.placePlan(Number(id));
  }
</script>

<button type="button" class="tile" class:disabled style:--tile={`${tile}px`} aria-disabled={disabled} aria-label={aria} onclick={press}>
  <span class="thumb">
    {#if thumb}
      <img src={thumb} alt="" draggable="false" />
    {:else}
      <span class="blob" style:background={tint}></span>
      <span class="kind"><Icon id={kind === "creation" ? "cat.creations" : "cat.plans"} size={28} mode={disabled ? "sleep" : "idle"} /></span>
    {/if}
  </span>
  <!-- Amblem: üç nokta (idTable indeksi renk tohumu); ad yazısı ikincil. -->
  {#if emblem}
    <span class="emblem" aria-hidden="true">
      {#each emblem as e, i (i)}<span class="e" style:background={Object.values(TONES)[e % 12]?.[1]}></span>{/each}
    </span>
  {/if}
  <span class="name mi-label" class:hidden={!m.settings.labels}>{label}</span>
</button>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    inline-size: 100%;
    min-inline-size: var(--tile);
    padding: 6px 4px 8px;
    border: 0;
    border-radius: 16px;
    background: var(--paper);
    box-shadow: var(--shadow);
    color: inherit;
    font: inherit;
    cursor: pointer;
    touch-action: manipulation;
    transition: transform 120ms ease-out;
  }
  .tile:active {
    transform: scale(0.96);
  }
  .tile.disabled {
    opacity: 0.55;
    cursor: default;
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
  .blob {
    grid-area: 1 / 1;
    inline-size: 62%;
    block-size: 62%;
    border-radius: 50%;
    box-shadow: inset 0 -6px 0 rgba(74, 63, 58, 0.14), inset 0 3px 0 rgba(255, 255, 255, 0.45);
  }
  .kind {
    grid-area: 1 / 1;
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
  .name {
    max-inline-size: 100%;
  }
</style>
