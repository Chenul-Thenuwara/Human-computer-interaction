"use client";

import { Suspense, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, useProgress } from "@react-three/drei";
import { Home, RotateCcw, Sofa } from "lucide-react";
import { useDesign, type RoomData } from "@/lib/design-context";
import { House3D, type ViewMode } from "./House3D";

const BACKGROUND = "#1b2a24";

function Scene({ rooms, mode }: { rooms: RoomData[]; mode: ViewMode }) {
  // Tall, narrow screens need the camera further back to fit the rooms
  const [distance] = useState(useThree(state => Math.max(1, 1.15 / state.viewport.aspect)));
  const left = Math.min(...rooms.map(r => r.room.position?.x ?? 0));
  const front = Math.min(...rooms.map(r => r.room.position?.z ?? 0));
  const right = Math.max(...rooms.map(r => (r.room.position?.x ?? 0) + r.room.width));
  const back = Math.max(...rooms.map(r => (r.room.position?.z ?? 0) + r.room.length));
  const size = Math.max(right - left, back - front, 3);
  const reach = (size + 1) * distance;
  const x = (left + right) / 2;
  const z = (front + back) / 2;

  return (
    <>
      <color attach="background" args={[BACKGROUND]} />
      <fog attach="fog" args={[BACKGROUND, reach * 4, reach * 9]} />
      <PerspectiveCamera makeDefault position={mode === "inside" ? [x + reach * 0.5, reach * 0.95, z + reach * 0.95] : [x + reach * 0.85, reach * 0.6 + 1, z + reach * 1.25]} fov={45} />
      <OrbitControls makeDefault target={[x, 0.8, z]} minDistance={1.5} maxDistance={reach * 4} maxPolarAngle={Math.PI / 2.1} />

      <hemisphereLight args={["#ffffff", "#8a8272", 1.6]} />
      <directionalLight
        position={[x + size * 0.6, size * 1.6 + 4, z + size * 0.9]}
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-size * 1.2}
        shadow-camera-right={size * 1.2}
        shadow-camera-top={size * 1.2}
        shadow-camera-bottom={-size * 1.2}
        shadow-camera-far={size * 5 + 20}
      >
        <object3D attach="target" position={[-size * 0.6, -size * 1.6 - 4, -size * 0.9]} />
      </directionalLight>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.11, z]} receiveShadow>
        <planeGeometry args={[reach * 24, reach * 24]} />
        <meshStandardMaterial color="#33483d" roughness={1} />
      </mesh>
    </>
  );
}

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-[#10251f]/80 p-6">
      <div className="w-full max-w-xs space-y-3 text-center">
        <p className="text-lg text-white">Loading furniture… {Math.round(progress)}%</p>
        <div className="h-2 overflow-hidden rounded-full bg-white/15">
          <div className="h-full bg-[#f3b5a1] transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  );
}

const MODES = [
  { mode: "inside", label: "Inside", icon: Sofa },
  { mode: "outside", label: "Outside with roof", icon: Home },
] as const;

export function Visualization3D() {
  const { currentDesign } = useDesign();
  const [mode, setMode] = useState<ViewMode>("inside");
  const [viewKey, setViewKey] = useState(0);
  if (!currentDesign?.rooms.length) return null;

  return (
    <div className="absolute inset-0 bg-[#1b2a24]">
      <div role="img" aria-label={`3D view of ${currentDesign.name}`} className="absolute inset-0">
        <Canvas shadows dpr={[1, 2]}>
          <Scene key={`${mode}-${viewKey}`} rooms={currentDesign.rooms} mode={mode} />
          <Suspense fallback={null}>
            <House3D rooms={currentDesign.rooms} mode={mode} />
          </Suspense>
        </Canvas>
      </div>
      <LoadingOverlay />

      <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex max-w-full flex-wrap gap-1 rounded-xl border border-white/15 bg-[#10251f] p-1 shadow-lg">
          {MODES.map(({ mode: value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition-colors ${mode === value ? "bg-[#f3b5a1] font-medium text-[#233529]" : "text-white/85 hover:bg-white/10"}`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
          <button type="button" onClick={() => setViewKey(k => k + 1)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-white/85 hover:bg-white/10">
            <RotateCcw className="size-4" aria-hidden /> Reset view
          </button>
        </div>
        <p className="hidden rounded-lg bg-[#10251f] px-3 py-2 text-sm text-white/80 lg:block">Drag to turn · Scroll to zoom · Right-drag to move</p>
      </div>
    </div>
  );
}
