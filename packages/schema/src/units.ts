import { z } from "zod";

/** Basic integer types (docs/47 §3.1, K8). There is no floating point in state and commands. */

export const CELL_U = 16; // 1 cell = 16 sub-units = 1 m
export const PARCEL_CELLS = 8; // 1 parcel = 8x8 cells
export const PARCEL_U = CELL_U * PARCEL_CELLS;

export const int = () => z.number().int();
export const count = () => z.number().int().min(0).max(2 ** 31 - 1);

export const U = z.number().int().min(-32768).max(32767);
export const Deg = z.number().int().min(0).max(359);
export const Tilt = z.number().int().min(0).max(5);
export const ScaleQ = z.number().int().min(1).max(12); // 4 = 1.0
export const ColorIx = z.number().int().min(0).max(255);
export const Uid = z.number().int().min(1).max(2 ** 32 - 1);
export const GameMs = z.number().int().min(0);
export const WallMs = z.number().int().min(0);
export const Vec3U = z.tuple([U, U, U]);

export type U = z.infer<typeof U>;
export type Deg = z.infer<typeof Deg>;
export type ScaleQ = z.infer<typeof ScaleQ>;
export type Uid = z.infer<typeof Uid>;
export type Vec3U = z.infer<typeof Vec3U>;

/** UUID v4 metni (playerId, deviceId). */
export const UuidText = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

export const NameStatus = z.enum(["local_ok", "local_blocked", "pending", "approved", "rejected", "hidden", "picker_ok"]);
export type NameStatus = z.infer<typeof NameStatus>;

/** Emblem: idTable index of three `emb.*` pictograms (can stand in for the name, docs/14). */
export const Emblem = z.tuple([int().min(0), int().min(0), int().min(0)]);
