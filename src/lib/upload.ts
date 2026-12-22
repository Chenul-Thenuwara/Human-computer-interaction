import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";

/** Uploads a file under a unique name and returns its public address. */
export async function uploadFile(file: File, folder: string): Promise<string> {
  const target = ref(storage, `${folder}/${Date.now()}_${file.name}`);
  await uploadBytes(target, file);
  return getDownloadURL(target);
}
