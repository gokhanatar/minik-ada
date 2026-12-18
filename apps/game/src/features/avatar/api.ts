/**
 * The character's external API (for the building action strip): binds the executor once the avatar feature is set up.
 * Features do not import each other; this is the single seam module. Returns false if there is no avatar (it failed).
 */
type Runner = (uid: number, anims: readonly string[]) => boolean;

let runner: Runner | null = null;

export const setActivityRunner = (r: Runner | null): void => {
  runner = r;
};

/** Walks the character to the interaction point of building `uid` and starts the activity; false if it cannot start. */
export const walkToBuildingActivity = (uid: number, anims: readonly string[]): boolean => runner?.(uid, anims) ?? false;
