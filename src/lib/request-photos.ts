import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";

/** Longest side of a stored photo, in pixels. Sharp on a large screen, without phone photos of 10 MB. */
const LONGEST = 2560;

/** Makes a photo small enough to send. Rejects when the browser can't open it. */
async function shrink(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  // Photos have no see-through parts, but a drawing may
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error("The photo couldn't be prepared"))), "image/jpeg", 0.86));
}

/** Uploads a photo for a request or a message. Storage rules expect the name to start with the owner's ID. */
export async function uploadPhoto(file: File, uid: string): Promise<string> {
  const target = ref(storage, `request-photos/${uid}_${crypto.randomUUID()}.jpg`);
  await uploadBytes(target, await shrink(file), { contentType: "image/jpeg" });
  return getDownloadURL(target);
}
