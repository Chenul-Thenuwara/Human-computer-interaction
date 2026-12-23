import { IDENTITY, PlanFileError, type PlanDrawing } from "./drawing";
import { parseDxf } from "./dxf";
import { parsePdf, type ReadPhoto } from "./pdf";
import { upright } from "./straighten";

export type PlanKind = "cad" | "pdf" | "photo";
export interface OpenedPlan { kind: PlanKind; drawing: PlanDrawing; pages: number }

export const PLAN_FILES = ".dxf,.pdf,.png,.jpg,.jpeg,.webp";
export const MAX_PLAN_FILE = 50 * 1024 * 1024;
/** Long side of a photo. More detail than this doesn't make walls more exact */
const PHOTO_SIDE = 3000;

/** Decodes a photo into one brightness per pixel. Works in a page and in a worker. */
const readPhoto: ReadPhoto = async bytes => {
  const image = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>])).catch(() => { throw new PlanFileError("This picture can't be opened. Save it as a JPG or PNG and try again."); });
  const share = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height)), width = Math.max(1, Math.round(image.width * share)), height = Math.max(1, Math.round(image.height * share));
  const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, 0, 0, width, height);
  image.close();
  const { data } = pen.getImageData(0, 0, width, height), grey = new Uint8Array(width * height);
  for (let i = 0; i < grey.length; i++) grey[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11;
  return { width, height, grey };
};

/** Older CAD programs don't write UTF-8. */
function textOf(bytes: Uint8Array): string {
  const text = new TextDecoder().decode(bytes);
  return text.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : text;
}

/** Reads a plan from a file. What the file holds counts, not its name. */
export async function openPlan(bytes: Uint8Array, name: string, page = 0): Promise<OpenedPlan> {
  const start = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  if (start.includes("%PDF-")) {
    const { pages, ...drawing } = await parsePdf(bytes, readPhoto, page);
    if (drawing.picture) drawing.picture = upright(drawing.picture);
    return { kind: "pdf", drawing, pages };
  }
  if (/^AC10\d\d/.test(start) || /\.(dxf|dwg)$/i.test(name) || /^\s*0\s+SECTION/.test(start)) return { kind: "cad", drawing: parseDxf(textOf(bytes)), pages: 1 };
  return { kind: "photo", drawing: { lines: [], areas: [], texts: [], marks: [], metres: null, picture: { ...(await readPhoto(bytes)), place: IDENTITY } }, pages: 1 };
}
