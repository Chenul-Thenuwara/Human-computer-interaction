"use client";

import { Suspense, useContext } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { modelFile } from "@/lib/fine-models";
import type { FurnitureItem } from "@/lib/design-context";
import { findGlow, guessGlow, type Glow } from "@/lib/glow";
import { ModelBoundary } from "./Furniture3D";
import { LightSource } from "./Lights3D";
import { LampContext } from "./Sky3D";

/** One spot of light can't stand in for a bar longer than this. */
const LONG = 0.9;

type Lamp = Pick<FurnitureItem, "width" | "depth" | "height" | "mount" | "modelUrl">;

const found = new WeakMap<THREE.Object3D, Glow>();
function glowOf(scene: THREE.Object3D, mount: Lamp["mount"]) {
  let glow = found.get(scene);
  if (!glow) { glow = findGlow(scene) ?? guessGlow(scene, mount); found.set(scene, glow); }
  return glow;
}

/** For lamps without a model to look at. */
const usual = ({ mount }: Lamp): Glow => ({ x: 0, y: mount === "ceiling" ? 0.12 : mount === "wall" ? 0.5 : 0.8, z: 0, spanX: 0, spanZ: 0, down: false, bulb: true });

function Shining({ lamp, glow }: { lamp: Lamp; glow: Glow }) {
  const lamps = useContext(LampContext);
  const { width, depth, height, mount } = lamp;
  // Just clear of the lamp itself, so it doesn't stand in its own light
  const [x, y, z] = [glow.x * width, glow.y * height - (glow.down ? 0.03 : 0), mount === "wall" ? depth / 2 + 0.06 : glow.z * depth];
  const [alongX, alongZ] = [glow.spanX * width, glow.spanZ * depth];
  const long = Math.max(alongX, alongZ);
  const wide = alongX >= alongZ;
  // A ring is as wide as it is deep, and lights evenly from its middle
  const bar = glow.down && long >= LONG && Math.min(alongX, alongZ) < long / 2;
  return (
    <>
      {(bar ? [-1, 1] : [0]).map(side => <LightSource key={side} position={[x + (wide ? (side * long) / 4 : 0), y, z + (wide ? 0 : (side * long) / 4)]} down={glow.down} strength={bar ? 0.55 : 1} />)}
      {glow.bulb && lamps > 0 && (
        <mesh position={[x, y, z]}><sphereGeometry args={[0.03, 14, 10]} /><meshStandardMaterial color="#fff3d8" emissive="#ffd9a0" emissiveIntensity={lamps * 5} toneMapped={false} /></mesh>
      )}
    </>
  );
}

function FromModel({ url, lamp }: { url: string; lamp: Lamp }) {
  const { scene } = useGLTF(modelFile(url));
  return <Shining lamp={lamp} glow={glowOf(scene, lamp.mount)} />;
}

/** The light of a lamp the designer placed, coming from the part that glows. */
export function LampGlow({ lamp }: { lamp: Lamp }) {
  const plain = <Shining lamp={lamp} glow={usual(lamp)} />;
  // Only the built-in models are read. Uploaded ones may live at an address that has to be looked up first
  if (!lamp.modelUrl?.startsWith("/library/")) return plain;
  return <ModelBoundary fallback={plain}><Suspense fallback={null}><FromModel url={lamp.modelUrl} lamp={lamp} /></Suspense></ModelBoundary>;
}
