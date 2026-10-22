<script lang="ts">
  import { blockUser } from "../lib/api";

  let userId = $state("");
  let reason = $state("");
  let msg = $state("");
  let busy = $state(false);

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    if (!confirm(`${userId} çevrim içi özelliklerden engellensin mi? Çevrimdışı oyun etkilenmez.`)) return;
    busy = true;
    msg = "";
    try {
      await blockUser(userId.trim(), reason.trim());
      msg = "Engellendi. Denetim günlüğüne yazıldı.";
      userId = "";
      reason = "";
    } catch (err) {
      msg = err instanceof Error ? err.message : "Engelleme başarısız.";
    } finally {
      busy = false;
    }
  }
</script>

<h2>Kullanıcı engelle</h2>
<p class="muted">Profil kimliği (playerId) ile çevrim içi erişim kapatılır. Yerel kayıt ve satın alınmış içerik etkilenmez; çocuk profilinde ebeveyne bildirim gider.</p>
<form class="card" onsubmit={submit}>
  <label>Profil kimliği <input bind:value={userId} required /></label>
  <label>Gerekçe (yalnızca iç kayıt) <textarea bind:value={reason} rows="3" required></textarea></label>
  <button class="danger" type="submit" disabled={busy}>Engelle</button>
  {#if msg}<p>{msg}</p>{/if}
</form>
