/** Hangar-inspired spacing (meters metaphor). */
export const HANGAR_GAP = 0.36;
export const HANGAR_GARMENT_W = 0.72;
export const HANGAR_GARMENT_H = 1.28;
/** Soft card depth — opaque side shell only (no stacked print ghosts). */
export const HANGAR_THICKNESS = 0.07;
export const HANGAR_RAIL_Y = 1.55;
/** ~76° — enough profile without collapsing to a zero-thickness edge. */
export const HANGAR_SIDE_YAW = Math.PI * 0.42;
export const HANGAR_OPEN_Z = 0.85;
export const HANGAR_CAM_Z = 4.35;
export const HANGAR_CAM_Z_OPEN = 3.35;
export const HANGAR_CAM_Y = 0.95;

export type HangarFace = "front" | "side" | "back";
