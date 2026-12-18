import { registerFeature } from "../../app/context";

/**
 * Animate on the island (docs/14 §3.9): the animated nodes of creation copies play from the game clock
 * (render `CreationLayer.tick`). With the "Reduced motion" setting, spin and sway drop to 1/4 speed,
 * bounce turns off, blink is held steady. A single tap toggles a copy that has a tap-toggle node
 * (does not block selection); the state is not saved (it starts off on every launch). No timers: everything derives from the frame hook.
 */

let offs: Array<() => void> = [];

registerFeature({
  id: "creation-motion",
  mount(ctx) {
    const layer = () => ctx.objects.creations;
    offs = [
      ctx.loop.onFrame((dt) => layer()?.tick(dt, ctx.store.getRoot().player.settings.reducedMotion)),
      ctx.interactions.registerTapHandler(
        (t) => t.ref.startsWith("-"),
        (t) => {
          const l = layer();
          if (!l || !l.hasTap(-Number(t.ref))) return false;
          l.toggleAt(t.uid);
          ctx.audio.director.cue("build.rotate");
          // Do not consume the tap: the object is still selected, and the move/delete path stays open.
          return false;
        },
      ),
    ];
  },
  dispose() {
    for (const f of offs) f();
    offs = [];
  },
});
