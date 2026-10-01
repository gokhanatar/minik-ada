// İkon kayıt defteri (sözlük sırası).
import type { Recipe } from "../recipe.ts";
import { recipe as build } from "./build.ts";
import { recipe as me } from "./me.ts";
import { recipe as book } from "./book.ts";
import { recipe as world } from "./world.ts";
import { recipe as photo } from "./photo.ts";
import { recipe as islandHome } from "./island-home.ts";
import { recipe as settings } from "./settings.ts";
import { recipe as confirm } from "./confirm.ts";
import { recipe as cancel } from "./cancel.ts";
import { recipe as undo } from "./undo.ts";
import { recipe as redo } from "./redo.ts";
import { recipe as del } from "./delete.ts";
import { recipe as stash } from "./stash.ts";
import { recipe as move } from "./move.ts";
import { recipe as rotate } from "./rotate.ts";
import { recipe as scale } from "./scale.ts";
import { recipe as duplicate } from "./duplicate.ts";
import { recipe as mirror } from "./mirror.ts";
import { recipe as group } from "./group.ts";
import { recipe as color } from "./color.ts";
import { recipe as magnet } from "./magnet.ts";
import { recipe as fixDrop } from "./fix-drop.ts";
import { recipe as fixSupport } from "./fix-support.ts";
import { recipe as materials } from "./materials.ts";
import { recipe as sikke } from "./sikke.ts";
import { recipe as ilham } from "./ilham.ts";
import { recipe as inci } from "./inci.ts";
import { recipe as upgrade } from "./upgrade.ts";
import { recipe as stNew } from "./new.ts";
import { recipe as locked } from "./locked.ts";
import { recipe as missing } from "./missing.ts";
import { recipe as pValid } from "./place-valid.ts";
import { recipe as pWarning } from "./place-warning.ts";
import { recipe as pOverlap } from "./place-overlapping.ts";
import { recipe as pIntersect } from "./place-intersecting.ts";
import { recipe as pOccupied } from "./place-occupied.ts";
import { recipe as pReserved } from "./place-reserved.ts";
import { recipe as pBlocked } from "./place-blocked.ts";
import { recipe as pOutside } from "./place-outside.ts";
import { recipe as pFloating } from "./place-floating.ts";
import { recipe as pUnsupported } from "./place-unsupported.ts";

export const ICONS: readonly Recipe[] = [
  build, me, book, world, photo, islandHome, settings,
  confirm, cancel, undo, redo, del, stash,
  move, rotate, scale, duplicate, mirror, group, color, magnet,
  fixDrop, fixSupport,
  materials, sikke, ilham, inci, upgrade,
  stNew, locked, missing,
  pValid, pWarning, pOverlap, pIntersect, pOccupied, pReserved, pBlocked, pOutside, pFloating, pUnsupported,
];
