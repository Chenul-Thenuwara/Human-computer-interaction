"use client";

import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls } from "@react-three/drei";
import type { FurnitureItem } from "@/lib/design-context";
import { LampContext } from "./design/Sky3D";
import { Furniture3D } from "./design/Furniture3D";

/** One piece to turn around and look at from every side. */
export default function ItemView3D({ item }: { item: FurnitureItem }) {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const { width, depth, height } = item;
  // Far enough back for the longest diagonal to fit while it turns
  const reach = Math.hypot(Math.hypot(width, depth), height) * 1.45;
  return (
    <div role="img" aria-label={`${item.name} in 3D`} className="absolute inset-0 cursor-grab active:cursor-grabbing">
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: [reach * 0.55, height / 2 + reach * 0.35, reach * 0.8], fov: 38, near: reach / 100, far: reach * 20 }}>
        <hemisphereLight color="#ffffff" groundColor="#cfd8cf" intensity={0.7} />
        <directionalLight position={[reach, reach * 1.6, reach]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
          shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-far={reach * 5} />
        <Suspense fallback={null}><Environment files="/library/sky/day.hdr" environmentIntensity={0.55} /></Suspense>
        <Suspense fallback={null}>
          <LampContext.Provider value={0.8}><Furniture3D item={{ ...item, elevation: 0, rotation: 0 }} /></LampContext.Provider>
          <ContactShadows position={[0, -0.002, 0]} scale={Math.max(width, depth) * 2.4} far={Math.max(0.5, height)} blur={2.2} opacity={0.5} resolution={512} />
        </Suspense>
        <OrbitControls makeDefault autoRotate={!still} autoRotateSpeed={0.9} enablePan={false} target={[0, height / 2, 0]} minDistance={reach * 0.45} maxDistance={reach * 1.8} maxPolarAngle={Math.PI / 1.9} />
      </Canvas>
    </div>
  );
}
