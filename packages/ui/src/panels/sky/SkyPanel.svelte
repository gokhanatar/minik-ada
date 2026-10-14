<script lang="ts">
  import { useModel } from "../../context";
  import Icon from "../../components/Icon.svelte";
  import IconButton from "../../components/IconButton.svelte";
  import type { PanelProps } from "../registry";
  import { portOf, type SkyDialView, type SkyPhaseChoice, type SkyPort, type SkyWeatherChoice } from "../terrain/port";

  // Gök Kadranı (docs/08 §3.12, Gözlemevi): evre ve hava ön ayarı anında seçilir; "doğal akış"
  // seçimi kaldırır. Kilitli seçenek uykuda ve kilit rozetli.
  let { args }: PanelProps = $props();
  const m = useModel();
  const port = $derived(portOf<SkyPort>(args));
  let v = $state.raw<SkyDialView | null>(null);
  $effect(() => port?.subscribe((s) => (v = s)));

  const PHASES: SkyPhaseChoice[] = ["auto", "sunrise", "day", "sunset", "night"];
  const WEATHERS: SkyWeatherChoice[] = ["auto", "clear", "rain", "fog", "snow"];
  const phaseIcon = (p: SkyPhaseChoice) => (p === "auto" ? "icon.sky.auto" : `icon.sky.${p}`);
  const weatherIcon = (w: SkyWeatherChoice) => (w === "auto" ? "icon.sky.auto" : `icon.weather.${w}`);
  const phaseOk = (p: SkyPhaseChoice) => p === "auto" || !!v?.phaseOpen;
  const weatherOk = (w: SkyWeatherChoice) => w === "auto" || !!v?.weathers.includes(w);
</script>

{#if port && v}
  <section class="dial" aria-label={m.t("ui.sky.title")} data-sky-dial>
    <div class="now" aria-label={m.t("ui.sky.now", { phase: m.t(`ui.sky.phase.${v.nowPhase}`), weather: m.t(`ui.sky.weather.${v.nowWeather}`) })}>
      <Icon id="icon.sky.dial" size={56} />
      <Icon id={`icon.sky.${v.nowPhase}`} size={36} />
      <Icon id={`icon.weather.${v.nowWeather}`} size={36} />
    </div>
    <div class="row" role="radiogroup" aria-label={m.t("ui.sky.phase.title")}>
      {#each PHASES as p (p)}
        <IconButton icon={phaseIcon(p)} size={56} label={m.t(`ui.sky.phase.${p}`)} pressed={v.phase === p} sleep={!phaseOk(p)} onpress={() => phaseOk(p) && port.setPhase(p)} />
      {/each}
    </div>
    <div class="row" role="radiogroup" aria-label={m.t("ui.sky.weather.title")}>
      {#each WEATHERS as w (w)}
        <IconButton icon={weatherIcon(w)} size={56} label={m.t(`ui.sky.weather.${w}`)} pressed={v.weather === w} sleep={!weatherOk(w)} onpress={() => weatherOk(w) && port.setWeather(w)} />
      {/each}
    </div>
  </section>
{/if}

<style>
  .dial {
    display: grid;
    gap: 12px;
    justify-items: center;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
</style>
