import fine from "./fine-models.json";

/** Models that looked soft on a 4K screen. Each has a second copy with sharper textures. */
const FINE = new Set<string>(fine);

let big: boolean | null = null;
/** Big, sharp screens get the finer files. Phones, slow connections and small computers keep the light ones. */
export function wantsFineDetail(): boolean {
  if (typeof window === "undefined") return false;
  const { deviceMemory = 8, connection } = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (big ??= Math.max(screen.width, screen.height) * devicePixelRatio >= 2500 && deviceMemory >= 8 && !connection?.saveData && !matchMedia("(pointer: coarse)").matches);
}

/** The file to load for a model on this screen. */
export function modelFile(url: string, detailed = wantsFineDetail()): string {
  const id = /^\/library\/models\/([\w-]+)\.glb$/.exec(url)?.[1];
  return detailed && id && FINE.has(id) ? `/library/models-4k/${id}.glb` : url;
}
