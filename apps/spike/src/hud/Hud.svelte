<script lang="ts">
  import { onMount } from "svelte";

  interface Metrics {
    fps: number;
    frameMs: number;
    drawCalls: number;
    tris: number;
    heapMb: number | null;
    chunkMeshes: number;
    groups: number;
    objects: number;
    backend: string;
    test: string;
  }

  interface Props {
    read: () => Metrics;
    onRun: (id: "p2" | "p4") => void;
    onExport: () => void;
    onProbe: () => void;
    log: () => string[];
  }

  let { read, onRun, onExport, onProbe, log }: Props = $props();
  let m = $state<Metrics>(read());
  let lines = $state<string[]>([]);
  let showGrid = $state(false);
  let collapsed = $state(false);

  // Mock inventory with 200 DOM nodes: to measure the frame cost of the HUD open/closed (docs/37).
  const tiles = Array.from({ length: 48 }, (_, i) => i);

  onMount(() => {
    const id = setInterval(() => {
      m = read();
      lines = log();
    }, 500);
    return () => clearInterval(id);
  });
</script>

<div class="panel" class:collapsed>
  <button class="toggle" onclick={() => (collapsed = !collapsed)}>{collapsed ? "+" : "-"}</button>
  {#if !collapsed}
    <div class="row"><b>{m.fps.toFixed(0)}</b> fps · {m.frameMs.toFixed(1)} ms</div>
    <div class="row">çizim {m.drawCalls} · üçgen {(m.tris / 1000).toFixed(0)}k</div>
    <div class="row">chunk {m.chunkMeshes} · grup {m.groups} · nesne {m.objects}</div>
    <div class="row">yığın {m.heapMb === null ? "-" : m.heapMb.toFixed(0) + " MB"} · {m.backend}</div>
    <div class="row test">{m.test}</div>
    <div class="buttons">
      <button onclick={() => onRun("p2")}>P2 FPS</button>
      <button onclick={() => onRun("p4")}>P4 20 dk</button>
      <button onclick={onProbe}>Ölçümler</button>
      <button onclick={onExport}>Dışa aktar</button>
      <button onclick={() => (showGrid = !showGrid)}>DOM {showGrid ? "kapat" : "aç"}</button>
    </div>
    <div class="log">
      {#each lines as l}<div>{l}</div>{/each}
    </div>
  {/if}
</div>

{#if showGrid}
  <div class="grid">
    {#each tiles as t}
      <div class="tile"><div class="thumb" style="background:hsl({t * 30} 50% 80%)"></div><span>{t}</span><i></i></div>
    {/each}
  </div>
{/if}

<style>
  .panel {
    position: fixed;
    top: max(8px, env(safe-area-inset-top));
    left: max(8px, env(safe-area-inset-left));
    pointer-events: auto;
    background: rgb(255 250 242 / 0.9);
    color: #3b3340;
    font: 12px/1.35 system-ui, sans-serif;
    border-radius: 12px;
    padding: 8px 10px;
    max-width: 280px;
    box-shadow: 0 2px 10px rgb(0 0 0 / 0.08);
  }
  .panel.collapsed { padding: 4px; }
  .toggle { position: absolute; top: 4px; right: 4px; min-width: 28px; }
  .row { margin-right: 32px; }
  .test { color: #b24f3a; }
  .buttons { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  button {
    min-height: 36px;
    border: 0;
    border-radius: 9px;
    background: #f08a6c;
    color: white;
    font: 600 12px system-ui, sans-serif;
    padding: 0 10px;
  }
  .log { margin-top: 6px; max-height: 160px; overflow: auto; font-size: 11px; }
  .grid {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: 40%;
    pointer-events: auto;
    overflow: auto;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
    gap: 8px;
    padding: 12px;
    padding-bottom: max(12px, env(safe-area-inset-bottom));
    background: rgb(255 250 242 / 0.95);
  }
  .tile { background: white; border-radius: 12px; padding: 6px; text-align: center; font-size: 11px; }
  .thumb { height: 44px; border-radius: 8px; }
</style>
