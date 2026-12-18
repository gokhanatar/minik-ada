<script lang="ts">
  import { useModel } from "../../context";
  import IconButton from "../../components/IconButton.svelte";
  import Art from "./Art.svelte";
  import type { SaveArtId } from "./art";
  import type { SaveProblem } from "./bridge";

  // Pictured error card: corrupt / old / newer version / not a backup / could not write. A calm picture instead of a crash.
  let { problem, onok }: { problem: SaveProblem; onok: () => void } = $props();
  const m = useModel();
  const ART: Record<SaveProblem, readonly SaveArtId[]> = {
    broken: ["fileBroken"],
    old: ["fileOld"],
    newer: ["fileNewer", "arrow", "update"],
    notBackup: ["fileView"],
    failed: ["failed"],
  };
</script>

<div class="problem" role="alert" aria-label={m.t(`ui.save.problem.${problem}`)} data-problem={problem}>
  <div class="art">
    {#each ART[problem] as a, i (i)}
      <Art id={a} size={a === "arrow" ? 48 : 96} />
    {/each}
  </div>
  <IconButton icon="act.confirm" size={64} variant="confirm" label={m.t("ui.icon.act.confirm")} onpress={onok} />
</div>

<style>
  .problem {
    display: grid;
    justify-items: center;
    gap: 16px;
    padding-block: 8px;
  }
  .art {
    display: flex;
    align-items: center;
    gap: 4px;
  }
</style>
