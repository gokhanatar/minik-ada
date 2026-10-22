<script lang="ts">
  import { resolveAppeal, watchAppeals } from "../lib/api";
  import { formatRemaining, slaInfo } from "../lib/sla";
  import type { AppealRow } from "../lib/types";

  let { myUid }: { myUid: string } = $props();

  let rows = $state<AppealRow[]>([]);
  let error = $state("");
  let now = $state(Date.now());

  $effect(() => {
    const off = watchAppeals((r) => (rows = r), (e) => (error = e.message));
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => {
      off();
      clearInterval(tick);
    };
  });

  const open = $derived(rows.filter((r) => r.status === "open"));

  async function resolve(id: string, outcome: "upheld" | "overturned"): Promise<void> {
    error = "";
    try {
      await resolveAppeal(id, outcome);
    } catch (e) {
      error = e instanceof Error ? e.message : "İşlem başarısız.";
    }
  }
</script>

<h2>İtirazlar ({open.length})</h2>
<p class="muted">Her ret için bir itiraz hakkı. İkinci inceleme farklı kişi tarafından yapılır; tek kişilik operasyonda 48 saat soğuma süresi vardır (docs/33 §3.7).</p>
{#if error}<p class="error">{error}</p>{/if}
{#each open as a (a.id)}
  {@const sla = slaInfo("P2", a.createdAt, now)}
  {@const cooling = a.cooldownUntil > now}
  {@const sameReviewer = a.firstReviewerUid === myUid}
  <article class="card">
    <div class="row">
      <strong>İçerik: {a.itemId}</strong>
      <span class="grow"></span>
      <span class={`sla-${sla.state}`}>SLA: {formatRemaining(sla.remainingMs)}</span>
    </div>
    {#if cooling}<p class="muted">Soğuma süresi: {formatRemaining(a.cooldownUntil - now)}</p>{/if}
    {#if sameReviewer}<p class="muted">İlk kararı siz verdiniz; başka bir moderatör bakmalı.</p>{/if}
    <div class="row">
      <button disabled={cooling || sameReviewer} onclick={() => void resolve(a.id, "overturned")}>Kararı geri al (onayla)</button>
      <button class="danger" disabled={cooling || sameReviewer} onclick={() => void resolve(a.id, "upheld")}>Reddi onayla (kesin)</button>
    </div>
  </article>
{:else}
  <p class="muted">Açık itiraz yok.</p>
{/each}
