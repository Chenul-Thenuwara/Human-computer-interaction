/**
 * The `sizes` of a wide photo cropped to fill a box. In a tall box the photo is drawn much wider than the box,
 * so asking for a copy as wide as the box alone would look blurred.
 */
export const croppedPhoto = (boxWidth: string, boxHeight: string) => `max(${boxWidth}, calc(${boxHeight} * 1.78))`;

/** A photo that fills the whole screen. */
export const FULL_SCREEN = croppedPhoto("100vw", "100vh");
