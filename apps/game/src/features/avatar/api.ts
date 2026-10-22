/**
 * Karakterin dış API'si (bina eylem şeridi için): avatar özelliği kurulunca yürütücüyü bağlar.
 * Özellikler birbirini içe aktarmaz; bu tek dikiş modülüdür. Avatar yoksa (düştüyse) false döner.
 */
type Runner = (uid: number, anims: readonly string[]) => boolean;

let runner: Runner | null = null;

export const setActivityRunner = (r: Runner | null): void => {
  runner = r;
};

/** Karakteri `uid` binasının etkileşim noktasına yürütüp etkinliği başlatır; başlayamazsa false. */
export const walkToBuildingActivity = (uid: number, anims: readonly string[]): boolean => runner?.(uid, anims) ?? false;
