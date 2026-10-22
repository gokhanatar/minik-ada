<script lang="ts">
  import { watchAudit } from "../lib/api";
  import type { AuditRow } from "../lib/types";

  let rows = $state<AuditRow[]>([]);
  let error = $state("");

  $effect(() => watchAudit((r) => (rows = r), (e) => (error = e.message)));
</script>

<h2>Denetim günlüğü</h2>
<p class="muted">Kayıtlar değiştirilemez; yalnızca sunucu yazar (docs/33 §3.7).</p>
{#if error}<p class="error">{error}</p>{/if}
<table>
  <thead><tr><th>Zaman</th><th>Moderatör</th><th>Eylem</th><th>İçerik</th><th>Kullanıcı</th><th>Kural</th></tr></thead>
  <tbody>
    {#each rows as r (r.id)}
      <tr>
        <td>{new Date(r.at).toLocaleString("tr-TR")}</td>
        <td>{r.actorUid}</td>
        <td>{r.action}</td>
        <td>{r.itemId ?? ""}</td>
        <td>{r.targetUserId ?? ""}</td>
        <td>{r.rule ?? ""}</td>
      </tr>
    {:else}
      <tr><td colspan="6" class="muted">Kayıt yok.</td></tr>
    {/each}
  </tbody>
</table>
