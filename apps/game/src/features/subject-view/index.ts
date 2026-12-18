import { cameraPosition, OcclusionFade, type Vec3 } from "@minik/render";
import { registerFeature, type GameContext } from "../../app/context";

/**
 * Focus subject view (docs/18 §3.8, §3.9): for the selected or moved object, (1) the camera smoothly keeps the subject
 * in a comfortable frame (it pans as the subject nears the edge; it stops when the user moves the camera manually
 * and resumes with a new subject or the Focus button), (2) objects between the subject and the camera
 * become semi-transparent. The subject itself comes from `placement.subject()`.
 */

let off: Array<() => void> = [];

function mount(ctx: GameContext): void {
  const material = ctx.scene.getMaterialByName("palette");
  const settings = () => ctx.store.getRoot().player.settings;
  const fade = material ? new OcclusionFade(ctx.scene, material, ctx.objects, ctx.content) : null;
  const cam: Vec3 = { x: 0, y: 0, z: 0 };
  let lastKey = "";
  off.push(
    ctx.loop.onFrame((dt) => {
      const sub = ctx.services.photo.active || ctx.services.visit.active ? null : ctx.placement.subject();
      if (sub && sub.key !== lastKey) ctx.rig.resumeFollow();
      lastKey = sub?.key ?? "";
      if (sub) ctx.rig.follow(sub.x, sub.y, sub.z, dt);
      if (fade) {
        fade.reducedMotion = settings().reducedMotion;
        cameraPosition(ctx.rig.current, cam);
        fade.update(dt, [cam.x, cam.y, cam.z], sub ? { x: sub.x, y: sub.y, z: sub.z, uid: sub.uid } : null);
      }
    }),
    () => fade?.dispose(),
  );
}

registerFeature({
  id: "subject-view",
  mount,
  dispose() {
    for (const f of off.reverse()) f();
    off = [];
  },
});
