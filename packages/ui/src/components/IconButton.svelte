<script lang="ts">
  import { useModel } from "../context";
  import Icon from "./Icon.svelte";

  interface Props {
    icon: string;
    /** Görünür ikincil etiket (yazı ikincildir; ikon tek başına anlatır). */
    label?: string;
    /** Ekran okuyucu etiketi; yoksa `label`. */
    aria?: string;
    /** Düğme çapı (dp): çekirdek 64, standart 56, en az 48 (docs/19 §3.9). */
    size?: number;
    variant?: "plain" | "confirm" | "cancel" | "danger";
    sleep?: boolean;
    /** Karo: etiket ikonla aynı tabanın içinde (alt çubuk; HUD alan bütçesi için kutu `size` x `size` kalır). */
    tile?: boolean;
    attention?: boolean;
    armed?: boolean;
    expanded?: boolean | undefined;
    pressed?: boolean | undefined;
    /** Öğretici ipucu hedefi: ipucu katmanı düğmeyi `data-tut` anahtarıyla bulur (yazısız parmak hayaleti). */
    tut?: string | undefined;
    onpress: () => void;
    /** Basılı tutma (350 ms): true başlar, false biter; tutulan dokunuş eylem sayılmaz. */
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

  // Basılı tutunca ikon eylemi döngüde önizler (docs/35 §3.11 `hold`); anlamı olmayan
  // düğmede bırakınca yine dokunuş sayılır (docs/19 §3.7 kural 3).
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
    // Art arda hızlı dokunuş koruması: çift yerleştirme/silme olmaz (docs/19 §3.7 kural 11).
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
