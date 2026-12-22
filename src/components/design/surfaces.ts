import * as THREE from "three";
import { MATERIALS, type MaterialId } from "@/lib/materials";
import { patternTexture, type Pattern } from "./patterns";

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();

function photo(id: MaterialId, suffix: "" | "_n" | "_r") {
  const key = id + suffix;
  let texture = cache.get(key);
  if (!texture) {
    texture = loader.load(`/library/materials/${key}.webp`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(1 / MATERIALS[id].size);
    texture.anisotropy = 8;
    if (!suffix) texture.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, texture);
  }
  return texture;
}

/** Multiplying the photo by this gives it the wanted average colour while keeping its grain. */
function tint(id: MaterialId, color: string) {
  const wanted = new THREE.Color(color);
  const average = new THREE.Color(MATERIALS[id].color);
  const part = (channel: "r" | "g" | "b") => Math.min(wanted[channel] / Math.max(average[channel], 0.02), 6);
  return new THREE.Color().setRGB(part("r"), part("g"), part("b"));
}

/** Material settings for a photographed surface. Texture coordinates must be in metres. */
export const surface = (id: MaterialId, color: string) => ({
  key: id,
  color: tint(id, color),
  map: photo(id, ""),
  normalMap: photo(id, "_n"),
  roughnessMap: photo(id, "_r"),
  roughness: 1,
  metalness: 0,
});

/** Plain paint: flat colour with the slight unevenness of a real wall. */
export const paint = (color: string) => ({ key: "paint", color, normalMap: photo("plastered_wall", "_n"), normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.88 });

const PHOTOS: Partial<Record<Pattern, MaterialId>> = {
  tile: "clay_roof_tiles_02", slate: "roof_slates_02", shingle: "grey_roof_tiles_02", metal: "box_profile_metal_sheet", thatch: "thatch_roof_angled",
  grass: "leafy_grass", paving: "concrete_pavement", brick: "red_brick", cobble: "cobblestone_floor_04", gravel: "gravel_floor_02",
  concrete: "concrete_floor_02", asphalt: "clean_asphalt", decking: "wood_floor_deck", soil: "farm_soil",
};

/** Photographed where there is a photo, drawn where there isn't (water and leaves). */
export function patternSurface(pattern: Pattern, color: string) {
  const id = PHOTOS[pattern];
  return id ? surface(id, color) : { key: pattern, color, map: patternTexture(pattern), roughness: 0.95 };
}
