"use client";

import { createContext, useMemo } from "react";
import * as THREE from "three";
import type { Daylight } from "@/lib/daylight";

/** Brightness of the house and garden lights, 0 to 1. */
export const LampContext = createContext(0);

const VERTEX = `varying vec3 vDirection;
void main() { vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/** The photos hold the sky from slightly below the horizon to straight up. */
const FRAGMENT = `uniform vec3 top; uniform vec3 horizon; uniform sampler2D morning; uniform sampler2D day; uniform sampler2D evening;
uniform vec3 shown; uniform float sun; varying vec3 vDirection;
vec3 photo(sampler2D sky, float sunAt) {
  vec3 d = normalize(vDirection);
  vec2 at = vec2(fract((atan(d.z, d.x) - sun) / 6.2831853 + sunAt), (asin(d.y) / 3.1415927 + 0.06) / 0.56);
  return textureGrad(sky, at, vec2(0.0), vec2(0.0)).rgb;
}
void main() {
  vec3 color = mix(horizon, top, pow(clamp(vDirection.y, 0.0, 1.0), 0.55));
  float clear = smoothstep(0.0, 0.1, vDirection.y);
  if (shown.x > 0.0) color = mix(color, photo(morning, 0.605), shown.x * clear);
  if (shown.y > 0.0) color = mix(color, photo(day, 0.607), shown.y * clear);
  if (shown.z > 0.0) color = mix(color, photo(evening, 0.629), shown.z * clear);
  gl_FragColor = vec4(color, 1.0);
#include <colorspace_fragment>
}`;

/** Star positions on the upper half of the sky. The same every night. */
function starField(count: number) {
  let state = 11;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const positions: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < count; i++) {
    const y = 0.03 + random() * 0.97;
    const angle = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    positions.push(Math.cos(angle) * flat, y, Math.sin(angle) * flat);
    const brightness = 0.35 + random() ** 3 * 0.65;
    colors.push(brightness, brightness, Math.min(1, brightness * 1.12));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const photos = new Map<string, THREE.Texture>();
/** Shared by every view, and only downloaded once a view opens. */
function skyPhoto(name: string) {
  let texture = photos.get(name);
  if (!texture) {
    texture = new THREE.TextureLoader().load(`/library/sky/${name}.webp`);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    photos.set(name, texture);
  }
  return texture;
}

export function Sky3D({ now, radius, centre }: { now: Daylight; radius: number; centre: [number, number, number] }) {
  const stars = useMemo(() => starField(1800), []);
  const [x, y, z] = now.light;
  const { morning, day, evening } = now.skies;
  const uniforms = useMemo(() => ({
    top: { value: new THREE.Color(now.skyTop) }, horizon: { value: new THREE.Color(now.horizon) },
    morning: { value: skyPhoto("morning") }, day: { value: skyPhoto("day") }, evening: { value: skyPhoto("evening") },
    shown: { value: new THREE.Vector3(morning, day, evening) }, sun: { value: Math.atan2(z, x) },
  }), [now.skyTop, now.horizon, morning, day, evening, x, z]);
  return (
    <group position={centre}>
      <mesh scale={radius} renderOrder={-3}>
        <sphereGeometry args={[1, 32, 24]} />
        <shaderMaterial key={`${now.skyTop}${now.horizon}${x}`} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {now.stars > 0 && (
        <points geometry={stars} scale={radius * 0.97} renderOrder={-2}>
          <pointsMaterial vertexColors size={2.2} sizeAttenuation={false} transparent opacity={now.stars} depthWrite={false} fog={false} toneMapped={false} />
        </points>
      )}
      {/* The photographed skies have their own sun */}
      {morning + day + evening < 0.5 && <mesh position={[x * radius * 0.94, y * radius * 0.94, z * radius * 0.94]} scale={radius * (now.night ? 0.022 : 0.032)} renderOrder={-1}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={now.night ? "#eef2ff" : now.lightColor} fog={false} toneMapped={false} />
      </mesh>}
    </group>
  );
}
