<script lang="ts">
  import { useModel } from "../context";
  import { dialAngle, dialRest, dialStep } from "../ring-layout";
  import Icon from "./Icon.svelte";

  /**
   * Rotation handle (plan §4.5, docs/19 §3.3 HANDLE_DRAG): a ring around the selected object / ghost with a
   * single handle on it. Turning the handle along the ring rotates the object; the angle softly snaps to the
   * definition's step in the controller, with a haptic tick every 15 degrees. Releasing issues a single command
   * (a single undo). Text-free: ring + rotating arrow icon.
   */
  const m = useModel();
  const c = m.deps.controller;
  const a = $derived(m.rotateAnchor);
  const knob = $derived(m.easy ? 64 : 56);

  let dragging = $state(false);
  let angle = $state(0);
  let last = 0;
  let total = 0;

  const rest = $derived(dialRest(m.settings.handed));
  const shown = $derived(dragging ? angle : rest);
  const kx = $derived(a ? a.x + a.r * Math.cos((shown * Math.PI) / 180) : 0);
  const ky = $derived(a ? a.y + a.r * Math.sin((shown * Math.PI) / 180) : 0);

  function down(e: PointerEvent) {
    if (!a || e.button > 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragging = true;
    last = dialAngle(a.x, a.y, e.clientX, e.clientY);
    angle = last;
    total = 0;
    c.rotateBegin?.();
  }

  function move(e: PointerEvent) {
    if (!dragging || !a) return;
    const now = dialAngle(a.x, a.y, e.clientX, e.clientY);
    total += dialStep(last, now);
    last = now;
    angle = now;
    c.rotateBy?.(total);
  }

  function up() {
    if (!dragging) return;
    dragging = false;
    c.rotateEnd?.();
  }
</script>

{#if a}
  <div class="dial" aria-hidden="true" style:transform={`translate(${a.x - a.r}px, ${a.y - a.r}px)`} style:--d={`${a.r * 2}px`} class:on={dragging}></div>
  <button
    type="button"
    class="knob"
    class:on={dragging}
    aria-label={m.t("a11y.ring.rotate_handle")}
    style:--k={`${knob}px`}
    style:transform={`translate(${kx - knob / 2}px, ${ky - knob / 2}px)`}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onkeydown={(e) => {
      // Klavye/erişilebilirlik: oklar bir adım döndürür.
      if (e.key === "ArrowRight") c.rotate(1);
      else if (e.key === "ArrowLeft") c.rotate(-1);
    }}
    oncontextmenu={(e) => e.preventDefault()}
  >
    <Icon id="rotate_handle" size={Math.round(knob * 0.6)} hold={dragging} />
  </button>
{/if}

<style>
  /* Layer tied to the 3D projection: positions are physical screen pixels (exception to docs/45 §3.9). */
  .dial {
    position: fixed;
    inset: 0 auto auto 0;
    inline-size: var(--d);
    block-size: var(--d);
    box-sizing: border-box;
    border-radius: 50%;
    border: 3px dashed color-mix(in srgb, var(--accent) 55%, transparent);
    pointer-events: none;
  }
  .dial.on {
    border-style: solid;
    border-color: var(--accent);
  }
  .knob {
    position: fixed;
    inset: 0 auto auto 0;
    inline-size: var(--k);
    block-size: var(--k);
    display: grid;
    place-items: center;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: var(--paper);
    box-shadow: var(--shadow), 0 0 0 3px var(--accent);
    pointer-events: auto;
    touch-action: none;
    cursor: grab;
  }
  .knob.on {
    cursor: grabbing;
    background: var(--accent-soft);
  }
  .knob:focus-visible {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
</style>
