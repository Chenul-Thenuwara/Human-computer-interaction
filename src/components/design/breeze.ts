import * as THREE from "three";

/** Seconds of wind so far, shared by every plant so a gust crosses the garden as one. */
export const wind = { value: 0 };

const SWAY = `uniform float windTime;
uniform float windGround;
vec3 breeze(vec3 at, float up, float tip) {
  float along = dot(at.xz, vec2(0.86, 0.5));
  // A gust every few seconds, travelling with the wind and never quite repeating
  float gust = 0.5 + 0.5 * sin(along * 0.32 - windTime * 1.05);
  gust = 0.18 + gust * gust * (0.55 + 0.45 * sin(along * 0.11 - windTime * 0.31 + 1.7));
  float lean = gust * min(up * up * 0.006, 0.02 * up);
  vec3 shiver = sin(vec3(5.1, 6.3, 4.7) * windTime + at.zxy * vec3(7.0, 5.0, 9.0)) * (0.25 + gust) * tip;
  return vec3(0.86, -0.12, 0.5) * lean * (1.0 + 0.25 * sin(windTime * 2.3 + along)) + shiver;
}`;

const PLACE = `vec4 swaying = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  float tip = length(instanceMatrix[1].xyz) * transformed.y * 0.13;
  swaying = instanceMatrix * swaying;
#else
  float tip = 0.004;
#endif
swaying = modelMatrix * swaying;
float up = max(swaying.y - (windGround < -999.0 ? modelMatrix[3].y : windGround), 0.0);
swaying.xyz += breeze(swaying.xyz, up, min(tip, up * 0.05));
vec4 mvPosition = viewMatrix * swaying;
gl_Position = projectionMatrix * mvPosition;`;

/** Leaves let light through, so both faces are lit mostly by the sky above, not by which way each flat card happens to point. */
const LEAF_LIGHT = `#include <normal_fragment_maps>
normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.65));`;

/** Makes a plant's material move in the wind. `ground` is where it stands, for models whose parts have their own middles. */
export function sway<T extends THREE.Material>(material: T, ground = -1000): T {
  const leaves = material.alphaTest > 0;
  material.onBeforeCompile = shader => {
    shader.uniforms.windTime = wind;
    shader.uniforms.windGround = { value: ground };
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${SWAY}`).replace("#include <project_vertex>", PLACE);
    if (leaves) shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", LEAF_LIGHT);
  };
  material.customProgramCacheKey = () => (leaves ? "sway-leaves" : "sway");
  return material;
}

/** So that shadows move along with the leaves. */
export const swayingShadow = (alpha?: THREE.MeshStandardMaterial, ground?: number) =>
  sway(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, ...(alpha && { map: alpha.map, alphaTest: alpha.alphaTest || 0.5 }) }), ground);
