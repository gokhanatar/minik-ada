import { blk, icon, type IconDef } from "../book/icons";

/**
 * Öğretici HUD ikonları (docs/61 §3.3; docs/35 §3.9 grameri): sesli yönlendirme (hoparlör: koni +
 * iki yay), yakınlaş / uzaklaş (büyüyen ve küçülen daire), döndür (dönen yay). Etiketler
 * `locales/tr/ui/tutorial.json`'dadır: girdi etiketi boş. Harf, rakam, ok karakteri yok.
 */
export const TUTORIAL_ICONS: readonly IconDef[] = [
  icon("icon.tut.voice", "pop", [
    { k: "rbox", x: 6, y: 18, w: 10, h: 12, r: 3, tone: "inkSoft", v: 2 },
    { k: "wedge", x: 21, y: 24, w: 22, h: 14, rot: 90, tone: "coral" },
    { k: "arc", x: 22, y: 24, r: 11, a0: -50, a1: 50, t: 3, tone: "honey", cls: "p-a" },
    { k: "arc", x: 22, y: 24, r: 18, a0: -50, a1: 50, t: 3, tone: "honey", cls: "p-b" },
  ]),
  icon("icon.tut.zoom_in", "pop", [
    { k: "disc", x: 24, y: 24, d: 14, tone: "sky", cls: "p-a" },
    { k: "ring", x: 24, y: 24, d: 38, t: 4, tone: "inkSoft" },
    blk(24, 24, 6, "paper", { flat: true }),
  ]),
  icon("icon.tut.zoom_out", "pop", [
    { k: "disc", x: 24, y: 24, d: 30, tone: "sky", cls: "p-a" },
    { k: "ring", x: 24, y: 24, d: 38, t: 4, tone: "inkSoft" },
  ]),
  icon("icon.tut.rotate", "spin", [
    { k: "arc", x: 24, y: 24, r: 15, a0: -30, a1: 250, t: 5, tone: "lagoon", cls: "p-a" },
    { k: "wedge", x: 38, y: 12, w: 12, h: 12, rot: 140, tone: "lagoon", cls: "p-a" },
    { k: "disc", x: 24, y: 24, d: 10, tone: "honey" },
  ]),
];
