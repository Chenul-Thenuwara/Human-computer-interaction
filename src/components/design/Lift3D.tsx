"use client";

import { useContext, useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LIFT } from "@/lib/footing";
import type { Structure } from "@/lib/outdoor";
import { boxGeometry } from "./patterns";
import { LampContext } from "./Sky3D";
import { SurfaceMaterial } from "./SurfaceMaterial";

const DOOR = 2.1;
const OPENS_WITHIN = 2.4;
const STEEL = { color: "#b9bec1", roughness: 0.28, metalness: 0.75 };

/** One stop of a lift: the shaft, a lit cabin, and doors that slide open when someone comes near. */
export function Lift3D({ item }: { item: Structure }) {
  const lamps = useContext(LampContext);
  const { width, length, height, turn, base = 0, color, material, x, z } = item;
  const [w, l] = turn % 2 ? [length, width] : [width, length];
  const door = Math.min(LIFT.door, w - 0.3);
  const tall = Math.min(DOOR, height - 0.1);
  const { shaft, lining } = useMemo(() => {
    const [t, side, front] = [LIFT.wall, (w - door) / 2, -l / 2 + LIFT.wall / 2];
    const box = (bw: number, bh: number, bl: number, bx: number, by: number, bz: number) => boxGeometry(bw, bh, bl, bx, by).translate(0, 0, bz);
    return {
      shaft: mergeGeometries([
        box(w, height, t, 0, height / 2, l / 2 - t / 2), box(t, height, l, w / 2 - t / 2, height / 2, 0), box(t, height, l, -w / 2 + t / 2, height / 2, 0),
        box(side, height, t, (w - side) / 2, height / 2, front), box(side, height, t, (side - w) / 2, height / 2, front),
        box(door, height - tall, t, 0, (height + tall) / 2, front),
      ]),
      lining: mergeGeometries([
        box(w - 2 * t, 0.02, l - 2 * t, 0, 0.012, 0), box(w - 2 * t, 0.03, l - 2 * t, 0, tall + 0.12, 0),
        box(w - 2 * t, tall, 0.01, 0, tall / 2, l / 2 - t - 0.008), box(0.01, tall, l - 2 * t, w / 2 - t - 0.008, tall / 2, 0), box(0.01, tall, l - 2 * t, -w / 2 + t + 0.008, tall / 2, 0),
        // Handrail
        box(w - 0.4, 0.04, 0.04, 0, 0.95, l / 2 - t - 0.06),
      ]),
    };
  }, [w, l, height, door, tall]);
  useEffect(() => () => { shaft.dispose(); lining.dispose(); }, [shaft, lining]);

  const frame = useRef<THREE.Group>(null);
  const leaves = useRef<(THREE.Mesh | null)[]>([]);
  const open = useRef(0);
  const spot = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, delta) => {
    if (!frame.current) return;
    frame.current.getWorldPosition(spot);
    const rise = camera.position.y - spot.y;
    const near = rise > 0.8 && rise < height && Math.hypot(camera.position.x - spot.x, camera.position.z - spot.z) < OPENS_WITHIN;
    open.current = THREE.MathUtils.clamp(open.current + (near ? 1 : -1) * delta * 1.6, 0, 1);
    leaves.current.forEach((leaf, i) => { if (leaf) leaf.position.x = (i ? 1 : -1) * door * (0.25 + 0.46 * open.current); });
  });

  return (
    <group ref={frame} position={[x + width / 2, base, z + length / 2]} rotation={[0, (-turn * Math.PI) / 2, 0]}>
      <mesh geometry={shaft} castShadow receiveShadow><SurfaceMaterial color={color} material={material} /></mesh>
      <mesh geometry={lining} receiveShadow><meshStandardMaterial {...STEEL} color="#d3cfc6" metalness={0.35} roughness={0.45} /></mesh>
      {[0, 1].map(i => (
        <mesh key={i} ref={leaf => { leaves.current[i] = leaf; }} position={[(i ? 1 : -1) * door * 0.25, tall / 2, -l / 2 + LIFT.wall + 0.03]} castShadow>
          <boxGeometry args={[door / 2 - 0.004, tall, 0.03]} />
          <meshStandardMaterial {...STEEL} />
        </mesh>
      ))}
      {/* Call button outside, floor buttons inside, and a light in the cabin */}
      <mesh position={[door / 2 + 0.13, 1.1, -l / 2 - 0.006]}><boxGeometry args={[0.08, 0.16, 0.015]} /><meshStandardMaterial color="#f3c48b" emissive="#f0a040" emissiveIntensity={0.6} /></mesh>
      <mesh position={[w / 2 - LIFT.wall - 0.025, 1.2, -l / 4]}><boxGeometry args={[0.02, 0.5, 0.18]} /><meshStandardMaterial color="#2c3235" roughness={0.3} metalness={0.6} /></mesh>
      <mesh position={[0, tall + 0.1, 0.05]}><boxGeometry args={[w * 0.5, 0.012, l * 0.4]} /><meshStandardMaterial color="#fff4de" emissive="#fff0d2" emissiveIntensity={1 + lamps * 2} toneMapped={false} /></mesh>
    </group>
  );
}
