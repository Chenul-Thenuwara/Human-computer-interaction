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
    texture.anisotropy = 16;
    if (!suffix) texture.colorSpace = THREE.SRGBColorSpace;
    cache.set(key, texture);
  }
  return texture;
}

const LAWN = `
  float patches = 0.5 + 0.25 * (sin(vMapUv.x * 0.31 + sin(vMapUv.y * 0.23) * 2.1) + sin(vMapUv.y * 0.37 + sin(vMapUv.x * 0.19) * 1.7));
  vec3 wide = texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.21).rgb;
  grain = mix(grain, vec3(dot(wide, LUMA) / dot(usual, LUMA)), 0.45) * mix(vec3(0.82, 0.9, 0.8), vec3(1.14, 1.06, 0.95), patches);`;

/**
 * Gives a photo the wanted average colour while keeping its grain. The further the new colour is from the
 * photo's own, the less of the photo's colour is kept, or the leftovers would turn yellow and purple.
 */
function recolour(id: MaterialId, color: string, lawn: boolean) {
  const wanted = new THREE.Color(color);
  const average = new THREE.Color(MATERIALS[id].color);
  const ratios = (["r", "g", "b"] as const).map(part => wanted[part] / Math.max(average[part], 0.004));
  const grey = THREE.MathUtils.clamp((Math.max(...ratios) / Math.max(Math.min(...ratios), 0.001) - 1.15) / 1.2, 0, 1);
  return {
    color: wanted,
    onBeforeCompile: (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.usual = { value: average };
      shader.uniforms.grey = { value: grey };
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 usual; uniform float grey;\nconst vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);")
        .replace("#include <map_fragment>", `vec3 photo = texture2D(map, vMapUv).rgb;
  vec3 grain = mix(photo / max(usual, vec3(0.004)), vec3(dot(photo, LUMA) / dot(usual, LUMA)), grey);${lawn ? LAWN : ""}
  diffuseColor.rgb *= grain;`);
    },
    customProgramCacheKey: () => (lawn ? "lawn" : "recolour"),
  };
}

/** Material settings for a photographed surface. Texture coordinates must be in metres. */
export const surface = (id: MaterialId, color: string, lawn = false) => ({
  key: id + color,
  ...recolour(id, color, lawn),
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
  return id ? surface(id, color, pattern === "grass") : { key: pattern, color, map: patternTexture(pattern), roughness: 0.95 };
}
