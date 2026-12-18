<script lang="ts">
  import type { Snippet } from "svelte";

  // Panel button: 64 dp target (K18/docs/19 §3.9), the icon comes as content. `sleep`: requirements not met
  // (the button sleeps but stays tappable, to show what is missing); `bounce`: requirements met.
  interface Props {
    aria: string;
    size?: number;
    variant?: "plain" | "confirm" | "cancel";
    sleep?: boolean;
    bounce?: boolean;
    pressed?: boolean | undefined;
    onpress: () => void;
    children: Snippet;
  }
  let { aria, size = 64, variant = "plain", sleep = false, bounce = false, pressed = undefined, onpress, children }: Props = $props();
</script>

<button type="button" class="btn {variant}" class:sleep class:bounce style:--btn="{size}px" aria-label={aria} aria-pressed={pressed} aria-disabled={sleep ? "true" : undefined} onclick={onpress}>
  {@render children()}
</button>

<style>
  .btn {
    display: inline-grid;
    place-items: center;
    inline-size: var(--btn);
    block-size: var(--btn);
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: var(--paper);
    color: var(--ink);
    box-shadow: var(--shadow);
    cursor: pointer;
    touch-action: manipulation;
    flex: none;
  }
  .btn:active {
    transform: scale(0.94);
  }
  .btn.confirm {
    background: var(--valid);
    color: white;
  }
  .btn.cancel {
    background: var(--accent-soft);
  }
  .btn[aria-pressed="true"] {
    box-shadow: 0 0 0 3px var(--accent), var(--shadow);
  }
  .btn.sleep {
    opacity: 0.5;
    background: var(--line);
    color: var(--ink-soft);
  }
  .btn.bounce {
    animation: bld-bounce 1.4s ease-in-out infinite;
  }
  @keyframes bld-bounce {
    0%,
    100% {
      transform: translateY(0);
    }
    40% {
      transform: translateY(-6px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .btn.bounce {
      animation: none;
    }
  }
</style>
