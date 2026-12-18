<script lang="ts">
  import { useModel } from "../context";
  import IconButton from "./IconButton.svelte";

  const m = useModel();
  const CORE = 64;

  function toggleBuild() {
    m.sheet = m.sheet === "closed" ? "half" : "closed";
  }
</script>

<!-- Bottom 4 buttons (plan §5.3): only Build and Me for a new player; World at AS 8. -->
<nav class="bottom-nav" aria-label={m.t("a11y.nav.bar")}>
  {#if m.nav.build}
    <IconButton icon="build" tut="hud.build" size={CORE} tile label={m.t("ui.icon.nav.build")} expanded={m.sheet !== "closed"} onpress={toggleBuild} />
  {/if}
  {#if m.nav.me}
    <IconButton icon="me" tut="hud.me" size={CORE} tile label={m.t("ui.icon.nav.me")} onpress={() => m.deps.controller.open("me")} />
  {/if}
  {#if m.nav.book}
    <IconButton icon="book" tut="hud.book" size={CORE} tile label={m.t("ui.icon.nav.book")} attention={m.bookDot} onpress={() => m.deps.controller.open("book")} />
  {/if}
  {#if m.nav.world}
    <IconButton icon="world" size={CORE} tile label={m.t("ui.icon.nav.world")} onpress={() => m.deps.controller.open("world")} />
  {/if}
</nav>

<style>
  .bottom-nav {
    display: flex;
    justify-content: center;
    align-items: flex-start;
    gap: 8px;
    pointer-events: auto;
    padding-block-start: 8px;
  }
</style>
