<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import type { PanelProps } from "../registry";

  // Ben paneli iskeleti (İP-05 doldurur: gardırop, renk, eğilimler, hayvanlar).
  let { args: _args }: PanelProps = $props();
  const m = useModel();
</script>

<section class="me-panel" aria-label={m.t("ui.icon.nav.me")}>
  <Icon id="me" size={48} />
</section>

<style>
  .me-panel {
    display: grid;
    place-items: center;
    min-block-size: 160px;
  }
</style>
