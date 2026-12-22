import type { Side } from "three";
import type { MaterialId } from "@/lib/materials";
import type { Pattern } from "./patterns";
import { paint, patternSurface, surface } from "./surfaces";

interface MaterialProps { color: string; attach?: string; side?: Side }

/** A photographed surface, or plain paint when there is none. Texture coordinates must be in metres. */
export function SurfaceMaterial({ material, color, ...rest }: MaterialProps & { material?: MaterialId }) {
  const { key, ...look } = material ? surface(material, color) : paint(color);
  return <meshStandardMaterial key={key} {...look} {...rest} />;
}

/** The look of a roof covering, a piece of ground or a fence. */
export function PatternMaterial({ pattern, color, ...rest }: MaterialProps & { pattern: Pattern }) {
  const { key, ...look } = patternSurface(pattern, color);
  return <meshStandardMaterial key={key} {...look} {...rest} />;
}
