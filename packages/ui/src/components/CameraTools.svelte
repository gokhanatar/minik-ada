<script lang="ts">
  import type { CameraOp } from "../types";
  import { useModel } from "../context";
  import IconButton from "./IconButton.svelte";

  /**
   * Kamera düğmeleri (jestlerin yedeği): yerleştirme/seçim sürerken her açıdan görmek için çevir,
   * yakınlaş/uzaklaş, eğ, odakla. Tek "göz" düğmesi açar/kapar; çekirdek 64 dp'yi kaplamaz (48 dp).
   * Başlangıçta kapalı: yeni oyuncuda tek küçük düğme.
   */
  const m = useModel();
  /** Verilirse bileşen yerleştirme kipinden bağımsız çalışır (yaratım editörü) ve işlemi buraya yollar. */
  let { onop }: { onop?: (op: CameraOp) => void } = $props();
  let open = $state(false);
  const send = (op: CameraOp) => (onop ? onop(op) : m.deps.controller.camera?.(op));

  const OPS: { op: CameraOp; icon: string; key: string }[] = [
    { op: "orbit_l", icon: "icon.cam.orbit_l", key: "ui.cam.orbit_l" },
    { op: "orbit_r", icon: "icon.cam.orbit_r", key: "ui.cam.orbit_r" },
    { op: "zoom_in", icon: "icon.cam.zoom_in", key: "ui.cam.zoom_in" },
    { op: "zoom_out", icon: "icon.cam.zoom_out", key: "ui.cam.zoom_out" },
    { op: "tilt", icon: "icon.cam.tilt", key: "ui.cam.tilt" },
    { op: "focus", icon: "icon.cam.focus", key: "ui.cam.focus" },
  ];
</script>

{#if onop || (m.placement.mode !== "none" && m.deps.controller.camera)}
  <div class="cam" class:ed={!!onop} role="toolbar" aria-label={m.t("ui.cam.title")}>
    <IconButton icon="icon.cam.main" size={48} aria={m.t("ui.cam.title")} expanded={open} onpress={() => (open = !open)} />
    {#if open}
      {#each OPS as o (o.op)}
        <IconButton icon={o.icon} size={48} aria={m.t(o.key)} onpress={() => send(o.op)} />
      {/each}
    {/if}
  </div>
{/if}

<style>
  .cam {
    position: fixed;
    inset-inline-end: var(--edge-inline);
    inset-block-start: 84px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    pointer-events: none;
  }
  /* Editörde küçük ızgara: dar ekranda alt rafı kaplamaz (2 satır x 4 sütun; göz düğmesi sağda). */
  /* Resim Tahtası tam ekran açıkken kamera düğmesi onun düğmelerinin üstüne binmesin. */
  :global(.minik-ui:has([data-panel="editor.board"])) .cam.ed {
    visibility: hidden;
  }
  .cam.ed {
    /* Sağ alt köşe: araç sütunu ve sağ üst düğmelerle çakışmaz; açılınca yukarı doğru büyür. */
    inset-block-start: auto;
    inset-block-end: max(12px, env(safe-area-inset-bottom));
    inset-inline-end: max(12px, env(safe-area-inset-right));
    flex-flow: row-reverse wrap-reverse;
    align-content: flex-end;
    max-inline-size: 216px;
    gap: 4px;
    z-index: 2;
  }
</style>
