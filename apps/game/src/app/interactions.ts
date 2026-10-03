import type { Intent, Point } from "@minik/input";

/**
 * Nesne dokunuşu yönlendirici (docs/66 İP-00): seçili olmayan bir nesneye tek dokunuş,
 * yerleştirme denetleyicisinden ÖNCE kayıtlı işleyicilere sorulur (bina -> panel, toplama
 * düğümü -> toplama). İlk eşleşen ve `true` döndüren işleyici dokunuşu tüketir; hiçbiri
 * tüketmezse davranış eskisi gibidir (denetleyici nesneyi seçer). Hayalet varken, ziyaret/kıyas
 * modunda veya çift dokunuşta yönlendirme yapılmaz.
 */

export interface TapTarget {
  uid: number;
  /** Tanım kimliği (`bld.art.music_studio_01`). */
  ref: string;
  /** Kimliğin ilk parçası (`bld`). */
  prefix: string;
  /** İçerik tanımının etiketleri (`building`, ...). */
  tags: readonly string[];
  at: Point;
}

export type TapPredicate = (t: TapTarget) => boolean;
/** `true`: dokunuş tüketildi (nesne seçilmez). `false`: sıradaki işleyiciye / seçime geç. */
export type TapHandler = (t: TapTarget) => boolean;

export const byPrefix =
  (...prefixes: string[]): TapPredicate =>
  (t) =>
    prefixes.includes(t.prefix);

export const byTag =
  (...tags: string[]): TapPredicate =>
  (t) =>
    tags.some((x) => t.tags.includes(x));

export interface InteractionsDeps {
  /** Ekran noktasındaki nesne (yerleştirme denetleyicisiyle aynı seçim kuralları). */
  pick(p: Point): { uid: number; ref: string } | null;
  tagsOf(ref: string): readonly string[];
  /** Yönlendirme şu an kapalı mı (hayalet var, ziyaret/foto/kıyas modu). */
  blocked(): boolean;
}

export class Interactions {
  private readonly handlers: Array<{ when: TapPredicate; run: TapHandler }> = [];

  constructor(private readonly d: InteractionsDeps) {}

  /** Kayıt sırası önceliktir. Dönen fonksiyon kaydı siler. */
  registerTapHandler(when: TapPredicate, run: TapHandler): () => void {
    const h = { when, run };
    this.handlers.push(h);
    return () => {
      const i = this.handlers.indexOf(h);
      if (i >= 0) this.handlers.splice(i, 1);
    };
  }

  /** applyIntent "tap" dalı; tüketildiyse true. */
  handleIntent(i: Intent): boolean {
    if (i.type !== "tap" || i.double || i.target !== "object" || this.handlers.length === 0 || this.d.blocked()) return false;
    const hit = this.d.pick(i.at);
    if (!hit) return false;
    const t: TapTarget = { uid: hit.uid, ref: hit.ref, prefix: hit.ref.split(".")[0] ?? "", tags: this.d.tagsOf(hit.ref), at: i.at };
    for (const h of [...this.handlers]) if (h.when(t) && h.run(t)) return true;
    return false;
  }
}
