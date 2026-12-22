"use client";

import { Suspense, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera, useProgress } from "@react-three/drei";
import { Home, Lightbulb, LightbulbOff, MoonStar, RotateCcw, Sofa, Sun, Sunrise, Sunset } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { clockTime, daylight, type Daylight } from "@/lib/daylight";
import { useDesign, type Design } from "@/lib/design-context";
import { itemBox, joinBoxes, type Box } from "@/lib/outdoor";
import { House3D, type ViewMode } from "./House3D";
import { Outdoor3D } from "./Outdoor3D";
import { LampContext, Sky3D } from "./Sky3D";

function Scene({ design, mode, now }: { design: Design; mode: ViewMode; now: Daylight }) {
  // Tall, narrow screens need the camera further back to fit everything
  const [distance] = useState(useThree(state => Math.max(1, 1.15 / state.viewport.aspect)));
  const outside = mode === "outside";
  const boxes: Box[] = design.rooms.map(({ room }) => ({
    left: room.position?.x ?? 0, top: room.position?.z ?? 0,
    right: (room.position?.x ?? 0) + room.width, bottom: (room.position?.z ?? 0) + room.length,
  }));
  const { left, top, right, bottom } = joinBoxes(outside ? [...boxes, ...(design.outdoor ?? []).map(itemBox)] : boxes);
  const size = Math.max(right - left, bottom - top, 3);
  const reach = (size + 1) * distance;
  const x = (left + right) / 2;
  const z = (top + bottom) / 2;
  const [lightX, lightY, lightZ] = now.light.map(part => part * (size * 2 + 12));

  return (
    <>
      <Sky3D now={now} radius={reach * 15} centre={[x, 0, z]} />
      <fog attach="fog" args={[now.horizon, reach * 4, reach * 10]} />
      <PerspectiveCamera makeDefault position={outside ? [x + reach * 0.6, reach * 0.22 + 1.2, z + reach * 1.2] : [x + reach * 0.5, reach * 0.95, z + reach * 0.95]} fov={45} far={reach * 40} />
      <OrbitControls makeDefault target={[x, outside ? 2 : 0.8, z]} minDistance={1.5} maxDistance={reach * 4} maxPolarAngle={Math.PI / 2.1} />

      <hemisphereLight args={[now.night ? "#8ea6d8" : "#ffffff", now.night ? "#3a3f4a" : "#a59a86", now.ambient]} />
      <directionalLight
        position={[x + lightX, lightY, z + lightZ]}
        color={now.lightColor}
        intensity={now.lightIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-size * 1.2}
        shadow-camera-right={size * 1.2}
        shadow-camera-top={size * 1.2}
        shadow-camera-bottom={-size * 1.2}
        shadow-camera-far={size * 5 + 30}
      >
        <object3D attach="target" position={[-lightX, -lightY, -lightZ]} />
      </directionalLight>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.11, z]} receiveShadow>
        <planeGeometry args={[reach * 24, reach * 24]} />
        <meshStandardMaterial color="#7f9f67" roughness={1} />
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
  { mode: "outside", label: "Outside", icon: Home },
] as const;

const TIMES = [
  { label: "Morning", hour: 7, icon: Sunrise },
  { label: "Midday", hour: 12, icon: Sun },
  { label: "Evening", hour: 17.75, icon: Sunset },
  { label: "Night", hour: 22, icon: MoonStar },
];

export function Visualization3D() {
  const { currentDesign, outside } = useDesign();
  const [mode, setMode] = useState<ViewMode>(outside ? "outside" : "inside");
  const [viewKey, setViewKey] = useState(0);
  const [hour, setHour] = useState(10);
  const [lights, setLights] = useState(true);
  const now = useMemo(() => daylight(hour), [hour]);
  if (!currentDesign?.rooms.length) return null;

  return (
    <div className="absolute inset-0 bg-[#1b2a24]">
      <div role="img" aria-label={`3D view of ${currentDesign.name}`} className="absolute inset-0">
        <Canvas shadows="percentage" dpr={[1, 2]}>
          <Scene key={`${mode}-${viewKey}`} design={currentDesign} mode={mode} now={now} />
          <Suspense fallback={null}>
            <LampContext.Provider value={lights ? now.lamps : 0}>
            <House3D rooms={currentDesign.rooms} roof={currentDesign.rooms.length > 1 ? currentDesign.roof : undefined} mode={mode} />
            {mode === "outside" && <Outdoor3D items={currentDesign.outdoor ?? []} />}
            </LampContext.Provider>
          </Suspense>
        </Canvas>
      </div>
      <LoadingOverlay />

      <div className="absolute inset-x-3 top-3 z-10 mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/15 bg-[#10251f] px-3 py-2 shadow-lg">
        <div role="group" aria-label="Time of day" className="flex flex-1 justify-between gap-1">
          {TIMES.map(({ label, hour: value, icon: Icon }) => (
            <button key={label} type="button" aria-pressed={hour === value} onClick={() => setHour(value)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm transition-colors ${hour === value ? "bg-[#f3b5a1] font-medium text-[#233529]" : "text-white/85 hover:bg-white/10"}`}>
              <Icon className="hidden size-4 sm:block" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={lights} aria-label="Lights after dark" title="Lights after dark" onClick={() => setLights(!lights)} className={`grid size-11 place-items-center rounded-lg hover:bg-white/10 ${lights ? "text-amber-200" : "text-white/75"}`}>
          {lights ? <Lightbulb className="size-5" /> : <LightbulbOff className="size-5" />}
        </button>
        <div className="flex w-full items-center gap-3 pb-1">
          <Slider aria-label="Time of day" min={0} max={23.75} step={0.25} value={[hour]} onValueChange={([value]) => setHour(value)} />
          <output className="w-12 text-right text-sm font-medium tabular-nums">{clockTime(hour)}</output>
        </div>
      </div>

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
