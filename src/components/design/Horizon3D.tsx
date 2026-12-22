"use client";

import { useMemo } from "react";
import * as THREE from "three";

let woods: THREE.Texture | null = null;

/** A strip of distant trees, painted once from thousands of leaf clusters. */
function woodland() {
  if (woods) return woods;
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 256;
  const paint = canvas.getContext("2d")!;
  let state = 5;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const { width, height } = canvas;
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 90; i++) {
      const x = random() * width;
      const tall = height * (0.42 + random() * 0.42 - layer * 0.1);
      const wide = tall * (0.3 + random() * 0.22);
      const pine = random() < 0.25;
      const [hue, light] = [78 + random() * 45, 13 + layer * 5 + random() * 7];
      for (let leaf = 0; leaf < 260; leaf++) {
        const up = random();
        const reach = pine ? 1 - up : Math.sqrt(1 - (up * 2 - 1) ** 2);
        const at = x + (random() * 2 - 1) * wide * reach * (pine ? 0.6 : 1);
        paint.fillStyle = `hsl(${hue} ${pine ? 22 : 30}% ${light * (0.55 + up * 0.75) + random() * 5}%)`;
        // Drawn on both ends so the strip joins up
        for (const shift of [-width, 0, width]) {
          paint.beginPath();
          paint.ellipse(at + shift, height - tall * (pine ? 0.05 : 0.15) - up * tall * 0.85, 3 + random() * 6, 2 + random() * 4, random() * 3, 0, 7);
          paint.fill();
        }
      }
    }
  }
  paint.fillStyle = "hsl(88 26% 15%)";
  paint.fillRect(0, height * 0.86, width, height);
  woods = new THREE.CanvasTexture(canvas);
  woods.colorSpace = THREE.SRGBColorSpace;
  woods.wrapS = THREE.RepeatWrapping;
  woods.anisotropy = 4;
  return woods;
}

/** Woods around the edge of the view, so the lawn doesn't end in an empty line. */
export function Horizon3D({ radius, centre }: { radius: number; centre: [number, number, number] }) {
  const [x, , z] = centre;
  const map = useMemo(() => woodland(), []);
  const tall = Math.max(9, radius * 0.085);
  return (
    <mesh position={[x, tall / 2 - 0.4, z]}>
      <cylinderGeometry args={[radius, radius, tall, 64, 1, true]} />
      <meshLambertMaterial map={map} map-repeat={[Math.max(1, Math.round((radius * 6.28) / tall / 16)), 1]} side={THREE.BackSide} alphaTest={0.35} />
    </mesh>
  );
}
