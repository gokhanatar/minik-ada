import { registerFeature } from "../../app/context";

/**
 * Adada Canlandır (docs/14 §3.9): yaratım kopyalarının hareketli düğümleri oyun saatinden oynar
 * (render `CreationLayer.tick`). "Azaltılmış hareket" ayarında dön ve sallan 1/4 hıza iner,
 * zıpla kapanır, yanıp sön sabitlenir. Dokununca aç/kapa düğümü olan kopyaya tek dokunuş çevirir
 * (seçimi engellemez); durum kayda girmez (her açılışta kapalı başlar). Zamanlayıcı yok: her şey kare kancasından türer.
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
          // Dokunuşu tüketme: nesne yine seçilir, taşıma/silme yolu kapanmaz.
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
