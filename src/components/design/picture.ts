import type { RootState } from "@react-three/fiber";
import { toast } from "sonner";
import { COVER_SIZE, coverCrop, isCover } from "@/lib/cover";

/** What the 3D view shows right now. The browser clears the view after each frame, so it is drawn again first. */
function redraw({ get }: Pick<RootState, "get">): HTMLCanvasElement {
  const { gl, scene, camera } = get();
  gl.render(scene, camera);
  return gl.domElement;
}

/** A small picture of the view to keep with the design, or null if the browser can't make one. */
export function takeCover(state: Pick<RootState, "get">): string | null {
  const source = redraw(state);
  const picture = document.createElement("canvas");
  Object.assign(picture, COVER_SIZE);
  const { x, y, width, height } = coverCrop(source.width, source.height);
  picture.getContext("2d")?.drawImage(source, x, y, width, height, 0, 0, picture.width, picture.height);
  return [0.8, 0.6, 0.4].map(quality => picture.toDataURL("image/jpeg", quality)).find(isCover) ?? null;
}

const fileName = (name: string) => `${name.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "design"}.png`;

/** Downloads the current 3D view as an image. */
export function savePicture(state: Pick<RootState, "get">, name: string) {
  redraw(state).toBlob(blob => {
    if (!blob) { toast.error("The picture couldn't be saved. Please try again."); return; }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName(name);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast.success("Picture saved to your downloads.");
  }, "image/png");
}
