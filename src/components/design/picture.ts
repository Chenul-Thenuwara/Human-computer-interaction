import type { RootState } from "@react-three/fiber";
import { toast } from "sonner";

/** Copies what the 3D view shows right now. The browser clears the view after each frame, so it is drawn again first. */
export function takePicture({ get }: Pick<RootState, "get">, width?: number): HTMLCanvasElement {
  const { gl, scene, camera } = get();
  gl.render(scene, camera);
  const source = gl.domElement;
  const picture = document.createElement("canvas");
  const scale = width ? Math.min(1, width / source.width) : 1;
  picture.width = Math.round(source.width * scale);
  picture.height = Math.round(source.height * scale);
  picture.getContext("2d")?.drawImage(source, 0, 0, picture.width, picture.height);
  return picture;
}

const fileName = (name: string) => `${name.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "design"}.png`;

/** Downloads the current 3D view as an image. */
export function savePicture(state: Pick<RootState, "get">, name: string) {
  takePicture(state).toBlob(blob => {
    if (!blob) { toast.error("The picture couldn't be saved. Please try again."); return; }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = fileName(name);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast.success("Picture saved to your downloads.");
  }, "image/png");
}
