<script lang="ts" module>
  let seq = 0;
</script>

<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../context";
  import { iconEntry } from "../icons/lexicon";
  import { renderIcon } from "../icons/render";

  interface Props {
    id: string;
    size?: number;
    mode?: "idle" | "sleep" | "attention" | "missing";
    /** On every increment the `act` animation plays once (docs/35 §3.11). */
    act?: number;
    /** Press-and-hold: the action plays in a loop (`hold` state). */
    hold?: boolean;
  }

  let { id, size = 32, mode = "idle", act = 0, hold = false }: Props = $props();
  const m = useModel();
  const instance = ++seq;
  const entry = $derived(iconEntry(id));
  const icon = $derived(renderIcon(id, m.deps.icons ?? null, instance));
  let el: HTMLSpanElement | undefined = $state();
  let played = untrack(() => act);

  const svg = () => el?.firstElementChild as SVGElement | null | undefined;

  $effect(() => {
    if (act > played && el) {
      played = act;
      if (m.reducedMotion) return;
      el.classList.remove("mi-act");
      svg()?.classList.remove("is-act");
      void el.offsetWidth;
      el.classList.add("mi-act");
      svg()?.classList.add("is-act");
    }
  });

  $effect(() => {
    void icon;
    svg()?.classList.toggle("is-hold", hold && !m.reducedMotion);
    svg()?.classList.toggle("is-still", m.reducedMotion);
  });

  function onEnd(e: AnimationEvent) {
    if (e.animationName.startsWith("mi-a-") || e.animationName.startsWith("k-")) {
      el?.classList.remove("mi-act");
      svg()?.classList.remove("is-act");
    }
  }
</script>

<span
  bind:this={el}
  class="mi-icon mi-anim-{entry?.act ?? 'pop'}"
  class:mi-mirror={icon.mirror}
  class:mi-sleep={mode === "sleep"}
  class:mi-attention={mode === "attention"}
  class:mi-missing={mode === "missing"}
  style:--mi-size="{size}px"
  aria-hidden="true"
  onanimationend={onEnd}
>{@html icon.markup}</span>
