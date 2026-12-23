/** Longest cover the database rules accept. Keep in step with firestore.rules */
export const MAX_COVER = 200_000;
export const COVER_SIZE = { width: 720, height: 405 };

/** Covers are small pictures kept inside the design itself. Anything else, such as a link, is ignored. */
export const isCover = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_COVER && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value);

/** The largest part of a picture with the shape of a cover, from its middle. */
export function coverCrop(width: number, height: number) {
  const shape = COVER_SIZE.width / COVER_SIZE.height;
  const [w, h] = width / height > shape ? [height * shape, height] : [width, width / shape];
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
