<script lang="ts">
  import { useModel } from "../context";
  import Icon from "./Icon.svelte";

  interface Props {
    icon: string;
    /** Visible secondary label (text is secondary; the icon speaks on its own). */
    label?: string;
    /** Screen reader label; `label` if missing. */
    aria?: string;
    /** Button diameter (dp): core 64, standard 56, at least 48 (docs/19 §3.9). */
    size?: number;
    variant?: "plain" | "confirm" | "cancel" | "danger";
    sleep?: boolean;
    /** Tile: the label sits inside the same base as the icon (bottom bar; the box stays `size` x `size` for the HUD area budget). */
    tile?: boolean;
    attention?: boolean;
    armed?: boolean;
    expanded?: boolean | undefined;
    pressed?: boolean | undefined;
    /** Tutorial hint target: the hint layer finds the button by its `data-tut` key (text-free finger ghost). */
    tut?: string | undefined;
    onpress: () => void;
    /** Press-and-hold (350 ms): true starts, false ends; a held touch does not count as the action. */
    onhold?: ((active: boolean) => void) | undefined;
  }

  let { icon, label = "", aria, size = 56, variant = "plain", sleep = false, tile = false, attention = false, armed = false, expanded = undefined, pressed = undefined, tut = undefined, onpress, onhold }: Props = $props();
  const m = useModel();

  const HOLD_MS = 350;
  const REPEAT_GUARD_MS = 150;
  let act = $state(0);
  let lastPress = 0;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let held = false;

  let holding = $state(false);

  // Holding previews the icon's action in a loop (docs/35 §3.11 `hold`); on a button where that has no meaning,
  // releasing still counts as a tap (docs/19 §3.7 rule 3).
  function down(e: PointerEvent) {
    if (e.button > 0) return;
    held = false;
    holdTimer = setTimeout(() => {
      holding = true;
      if (onhold) {
        held = true;
        onhold(true);
      }
    }, HOLD_MS);
  }

  function up() {
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = null;
    holding = false;
    if (held) onhold?.(false);
  }

  function click(e: MouseEvent) {
    if (held) {
      held = false;
      e.preventDefault();
      return;
    }
    // Rapid repeated tap guard: no double placement/deletion (docs/19 §3.7 rule 11).
    const now = e.timeStamp;
    if (now - lastPress < REPEAT_GUARD_MS) return;
    lastPress = now;
    act++;
    onpress();
  }
</script>

<button
  type="button"
  class="mi-btn mi-btn-{variant}"
  class:sleep
  class:tile
  class:armed
  style:--btn={`${size}px`}
  aria-label={aria ?? label}
  aria-expanded={expanded}
  aria-pressed={pressed}
  aria-disabled={sleep ? "true" : undefined}
  data-tut={tut}
  data-icon={icon}
  onclick={click}
  onpointerdown={down}
  onpointerup={up}
  onpointercancel={up}
  onpointerleave={up}
  oncontextmenu={(e) => e.preventDefault()}
>
  <span class="mi-plate">
    <Icon id={icon} size={Math.round(size * (tile ? 0.5 : 0.62))} {act} hold={holding} mode={sleep ? "sleep" : attention ? "attention" : "idle"} />
  </span>
  <span class="mi-label" class:hidden={!m.settings.labels}>{label}</span>
</button>
