<script lang="ts">
  import { untrack } from "svelte";
  import { useModel } from "../context";
  import { iconEntry } from "../icons/lexicon";
  import { iconSvg } from "../icons/render";

  interface Props {
    id: string;
    size?: number;
    mode?: "idle" | "sleep" | "attention" | "missing";
    /** Her artışta `act` animasyonu bir kez oynar (docs/35 §3.11). */
    act?: number;
  }

  let { id, size = 32, mode = "idle", act = 0 }: Props = $props();
  const m = useModel();
  const entry = $derived(iconEntry(id));
  const markup = $derived(iconSvg(id, m.deps.icons ?? null));
  let el: HTMLSpanElement | undefined = $state();
  let played = untrack(() => act);

  $effect(() => {
    if (act > played && el) {
      played = act;
      el.classList.remove("mi-act");
      void el.offsetWidth;
      el.classList.add("mi-act");
    }
  });

  function onEnd(e: AnimationEvent) {
    if (e.animationName.startsWith("mi-a-")) el?.classList.remove("mi-act");
  }
</script>

<span
  bind:this={el}
  class="mi-icon mi-anim-{entry?.act ?? 'pop'}"
  class:mi-mirror={entry?.mirrorInRtl === true}
  class:mi-sleep={mode === "sleep"}
  class:mi-attention={mode === "attention"}
  class:mi-missing={mode === "missing"}
  style:--mi-size="{size}px"
  aria-hidden="true"
  onanimationend={onEnd}
>{@html markup}</span>
