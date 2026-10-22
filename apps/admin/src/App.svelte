<script lang="ts">
  import type { User } from "firebase/auth";
  import { login, logout, watchModerator } from "./lib/api";
  import { emulatorMode } from "./lib/firebase";
  import Queue from "./views/Queue.svelte";
  import Reports from "./views/Reports.svelte";
  import Appeals from "./views/Appeals.svelte";
  import Audit from "./views/Audit.svelte";
  import BlockUser from "./views/BlockUser.svelte";

  type Tab = "queue" | "reports" | "appeals" | "block" | "audit";
  const TABS: { id: Tab; label: string }[] = [
    { id: "queue", label: "İnceleme kuyruğu" },
    { id: "reports", label: "Şikâyet eşiği" },
    { id: "appeals", label: "İtirazlar" },
    { id: "block", label: "Kullanıcı engelle" },
    { id: "audit", label: "Denetim günlüğü" },
  ];

  let user = $state<User | null>(null);
  let ready = $state(false);
  let notice = $state("");
  let tab = $state<Tab>("queue");
  let email = $state("");
  let password = $state("");
  let busy = $state(false);

  $effect(() => {
    const off = watchModerator((u, reason) => {
      user = u;
      ready = true;
      if (reason === "not_moderator") notice = "Bu hesapta moderatör yetkisi yok.";
    });
    return off;
  });

  async function submit(e: Event): Promise<void> {
    e.preventDefault();
    busy = true;
    notice = "";
    try {
      await login(email, password);
    } catch {
      notice = "Giriş başarısız.";
    } finally {
      busy = false;
      password = "";
    }
  }
</script>

{#if !ready}
  <p class="muted pad">Yükleniyor...</p>
{:else if !user}
  <form class="login card" onsubmit={submit}>
    <h1>Minik Moderasyon</h1>
    {#if emulatorMode}<p class="tag">Emülatör modu</p>{/if}
    <label>E-posta <input type="email" bind:value={email} autocomplete="username" required /></label>
    <label>Parola <input type="password" bind:value={password} autocomplete="current-password" required /></label>
    <button type="submit" disabled={busy}>Giriş yap</button>
    {#if notice}<p class="error">{notice}</p>{/if}
  </form>
{:else}
  <header class="bar">
    <strong>Minik Moderasyon</strong>
    {#if emulatorMode}<span class="tag">Emülatör</span>{/if}
    <nav>
      {#each TABS as t (t.id)}
        <button class:active={tab === t.id} onclick={() => (tab = t.id)}>{t.label}</button>
      {/each}
    </nav>
    <span class="grow"></span>
    <span class="muted">{user.email}</span>
    <button onclick={() => void logout()}>Çıkış</button>
  </header>
  <main class="pad">
    {#if tab === "queue"}<Queue />
    {:else if tab === "reports"}<Reports />
    {:else if tab === "appeals"}<Appeals myUid={user.uid} />
    {:else if tab === "block"}<BlockUser />
    {:else}<Audit />{/if}
  </main>
{/if}
