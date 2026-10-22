<script lang="ts">
  import { watchQueue, watchReports } from "../lib/api";
  import { isSevereCategory, thresholdView } from "../lib/sla";
  import type { QueueItem, ReportRow } from "../lib/types";

  let items = $state<QueueItem[]>([]);
  let reports = $state<ReportRow[]>([]);
  let error = $state("");

  $effect(() => {
    const a = watchQueue((r) => (items = r), (e) => (error = e.message));
    const b = watchReports((r) => (reports = r), (e) => (error = e.message));
    return () => {
      a();
      b();
    };
  });

  const rows = $derived(
    items
      .filter((i) => i.reportCount > 0)
      .map((i) => {
        const mine = reports.filter((r) => r.itemId === i.id);
        const severe = i.reportCategories.some(isSevereCategory);
        return { item: i, view: thresholdView(i.audience, mine.map((r) => r.weight), severe) };
      }),
  );
</script>

<h2>Şikâyet eşiği</h2>
<p class="muted">Herkese açık: 3 ağırlıklı şikâyet; arkadaş çemberi: 1; ağır kategori: 1 (docs/33 §3.5). Ağırlıklar sunucuda hesaplanır.</p>
{#if error}<p class="error">{error}</p>{/if}
<table>
  <thead><tr><th>İçerik</th><th>Kitle</th><th>Ağırlıklı toplam</th><th>Gereken</th><th>Ağır kategori</th><th>Durum</th></tr></thead>
  <tbody>
    {#each rows as { item, view } (item.id)}
      <tr>
        <td>{item.id}</td>
        <td>{item.audience === "public" ? "Herkese açık" : "Arkadaş çemberi"}</td>
        <td>{view.weighted.toFixed(2)}</td>
        <td>{view.needed}</td>
        <td>{view.hasSevere ? "Evet" : "Hayır"}</td>
        <td class={view.wouldAutoHide ? "sla-breach" : "sla-ok"}>{view.wouldAutoHide ? "Otomatik gizleme eşiği aşıldı" : "Eşik altında"}</td>
      </tr>
    {:else}
      <tr><td colspan="6" class="muted">Şikâyetli öğe yok.</td></tr>
    {/each}
  </tbody>
</table>
