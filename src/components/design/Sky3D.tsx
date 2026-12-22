"use client";

import { createContext, useMemo } from "react";
import * as THREE from "three";
import type { Daylight } from "@/lib/daylight";

/** Brightness of the house and garden lights, 0 to 1. */
export const LampContext = createContext(0);

const VERTEX = `varying vec3 vDirection;
void main() { vDirection = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAGMENT = `uniform vec3 top; uniform vec3 horizon; varying vec3 vDirection;
void main() { gl_FragColor = vec4(mix(horizon, top, pow(clamp(vDirection.y, 0.0, 1.0), 0.55)), 1.0);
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

export function Sky3D({ now, radius, centre }: { now: Daylight; radius: number; centre: [number, number, number] }) {
  const uniforms = useMemo(() => ({ top: { value: new THREE.Color(now.skyTop) }, horizon: { value: new THREE.Color(now.horizon) } }), [now.skyTop, now.horizon]);
  const stars = useMemo(() => starField(1800), []);
  const [x, y, z] = now.light;
  return (
    <group position={centre}>
      <mesh scale={radius} renderOrder={-3}>
        <sphereGeometry args={[1, 32, 24]} />
        <shaderMaterial key={now.skyTop + now.horizon} vertexShader={VERTEX} fragmentShader={FRAGMENT} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {now.stars > 0 && (
        <points geometry={stars} scale={radius * 0.97} renderOrder={-2}>
          <pointsMaterial vertexColors size={2.2} sizeAttenuation={false} transparent opacity={now.stars} depthWrite={false} fog={false} toneMapped={false} />
        </points>
      )}
      <mesh position={[x * radius * 0.94, y * radius * 0.94, z * radius * 0.94]} scale={radius * (now.night ? 0.022 : 0.032)} renderOrder={-1}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={now.night ? "#eef2ff" : now.lightColor} fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
