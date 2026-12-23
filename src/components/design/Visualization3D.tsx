"use client";

import { Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentProps, type RefObject } from "react";
import type { DirectionalLight } from "three";
import { Canvas, type RootState, useFrame, useThree } from "@react-three/fiber";
import { Environment, OrbitControls, PerformanceMonitor, PerspectiveCamera, useGLTF, useProgress } from "@react-three/drei";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, Footprints, ImagePlus, Home, Lightbulb, LightbulbOff, MoonStar, RotateCcw, Sofa, Sun, Sunrise, Sunset } from "lucide-react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { clockTime, daylight, type Daylight } from "@/lib/daylight";
import { modelFile } from "@/lib/fine-models";
import { useDesign, type Design } from "@/lib/design-context";
import { levelBase, levelCount, levelName, roomsOn } from "@/lib/levels";
import { itemBox, joinBoxes, type Box } from "@/lib/outdoor";
import { wind } from "./breeze";
import { Horizon3D } from "./Horizon3D";
import { House3D, type ViewMode } from "./House3D";
import { Outdoor3D } from "./Outdoor3D";
import { boxGeometry } from "./patterns";
import { LightPool } from "./Lights3D";
import { savePicture, takeCover } from "./picture";
import { Ready3D } from "./Ready3D";
import { LampContext, Sky3D } from "./Sky3D";
import { PatternMaterial } from "./SurfaceMaterial";
import { WalkStick } from "./WalkStick";
import { Walk3D } from "./Walk3D";

/** Photographed grass as far as the eye can see. */
function Lawn({ size, x, z }: { size: number; x: number; z: number }) {
  const geometry = useMemo(() => boxGeometry(size, 0.02, size), [size]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={[x, -0.12, z]} receiveShadow><PatternMaterial pattern="grass" color="#66794a" /></mesh>;
}

/** Keeps the wind blowing, unless the visitor prefers less movement. */
function Wind() {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useFrame((_, delta) => { if (!still) wind.value += Math.min(delta, 0.1); });
  return null;
}

/** Shadows of swaying leaves look smooth enough at ten drawings a second, for a fraction of the work. */
function SunShadows({ sunRef }: { sunRef: RefObject<DirectionalLight | null> }) {
  const wait = useRef(0);
  useFrame((_, delta) => {
    wait.current -= delta;
    if (wait.current > 0 || !sunRef.current) return;
    wait.current = 0.1;
    sunRef.current.shadow.needsUpdate = true;
  });
  return null;
}

/** What the sky looks like in reflections and soft light. */
function Surroundings({ now, inside }: { now: Daylight; inside: boolean }) {
  const { morning, day, evening } = now.skies;
  const name = day >= 0.5 ? "day" : evening >= 0.5 ? "evening" : morning >= 0.5 ? "morning" : "night";
  // The old sky stays until the new one has loaded. Without any, every surface would have to be prepared again
  const shown = useDeferredValue(name);
  return <Environment files={`/library/sky/${shown}.hdr`} environmentIntensity={(shown === "night" ? 0.25 : 0.45) * (inside ? 0.8 : 1)} />;
}

function Scene({ design, mode, now, level, roomId, ...walk }: { design: Design; mode: ViewMode; now: Daylight; level: number; roomId: string | null } & Pick<ComponentProps<typeof Walk3D>, "moves" | "pushRef" | "rideRef" | "onLevel" | "onLift">) {
  // Tall, narrow screens need the camera further back to fit everything
  const [distance] = useState(useThree(state => Math.max(1, 1.15 / state.viewport.aspect)));
  const outside = mode === "outside";
  const boxes: Box[] = (outside ? design.rooms : roomsOn(design.rooms, level)).map(({ room }) => ({
    left: room.position?.x ?? 0, top: room.position?.z ?? 0,
    right: (room.position?.x ?? 0) + room.width, bottom: (room.position?.z ?? 0) + room.length,
  }));
  const { left, top, right, bottom } = joinBoxes(outside ? [...boxes, ...(design.outdoor ?? []).map(itemBox)] : boxes);
  const size = Math.max(right - left, bottom - top, 3);
  const base = levelBase(design.rooms, level);
  const tall = outside ? levelBase(design.rooms, levelCount(design.rooms)) : 0;
  const reach = (Math.max(size, tall * 1.1) + 1) * distance;
  const lit = Math.max(size, tall * 1.2);
  // Outside, the house matters more than the far corners of the garden
  const home = joinBoxes(outside ? boxes : [{ left, top, right, bottom }]);
  const view = outside ? (Math.max(home.right - home.left, home.bottom - home.top, size * 0.62, tall * 1.1) + 1) * distance : reach;
  const [viewX, viewZ] = [(home.left + home.right) / 2, (home.top + home.bottom) / 2];
  const x = (left + right) / 2;
  const z = (top + bottom) / 2;
  const sun = useRef<DirectionalLight>(null);
  const [lightX, lightY, lightZ] = now.light.map(part => part * (lit * 2 + 12));

  return (
    <>
      <Sky3D now={now} radius={reach * 15} centre={[x, 0, z]} />
      <fog attach="fog" args={[now.horizon, reach * 4, reach * 10]} />
      {mode === "walk" ? (
        <>
          <PerspectiveCamera makeDefault fov={68} near={0.05} far={reach * 40} />
          <Walk3D rooms={design.rooms} outdoor={design.outdoor} room={design.rooms.find(data => data.id === roomId) ?? design.rooms[0]} level={level} {...walk} />
        </>
      ) : <>
      <PerspectiveCamera makeDefault position={outside ? [viewX + view * 0.55, view * 0.2 + 1.2 + tall * 0.3, viewZ + view * 1.25] : [x + reach * 0.5, base + reach * 0.95, z + reach * 0.95]} fov={45} far={reach * 40} />
      <OrbitControls makeDefault target={[viewX, outside ? Math.max(1.6, tall * 0.4) : base + 0.8, viewZ]} minDistance={1.5} maxDistance={reach * 4} maxPolarAngle={Math.PI / 2.1} />
      </>}

      <hemisphereLight color={now.night ? "#8ea6d8" : "#ffffff"} groundColor={now.night ? "#3a3f4a" : outside ? "#a59a86" : "#e0d8ca"} intensity={now.ambient * (mode === "walk" ? 0.8 : 0.55)} />
      <directionalLight
        ref={sun}
        shadow-autoUpdate={false}
        position={[x + lightX, lightY + base * (outside ? 0 : 1), z + lightZ]}
        color={now.lightColor}
        intensity={now.lightIntensity}
        castShadow
        shadow-mapSize={lit > 14 ? [4096, 4096] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-lit * 1.2}
        shadow-camera-right={lit * 1.2}
        shadow-camera-top={lit * 1.2}
        shadow-camera-bottom={-lit * 1.2}
        shadow-camera-far={lit * 5 + 30}
      >
        <object3D attach="target" position={[-lightX, -lightY, -lightZ]} />
      </directionalLight>

      <SunShadows sunRef={sun} />
      <Wind />
      <Horizon3D radius={reach * 6} centre={[x, 0, z]} />
      <Lawn size={Math.ceil(reach * 24)} x={x} z={z} />
    </>
  );
}

/** Pixels drawn per point on the screen, fewer when the computer can't keep the picture moving smoothly. */
const sharpnessAt = (speed: number) => Math.round((0.9 + 1.1 * speed) * 10) / 10;

function LoadingOverlay({ ready }: { ready: boolean }) {
  const { active, progress } = useProgress();
  if (!active && ready) return null;
  return (
    <div role="status" className="absolute inset-0 z-10 grid place-items-center bg-forest/80 p-6">
      <div className="w-full max-w-xs space-y-3 text-center">
        <p className="text-lg text-white">{active ? `Loading… ${Math.round(progress)}%` : "Getting the view ready…"}</p>
        <div className="h-2 overflow-hidden rounded-full bg-white/15">
          <div className="h-full bg-peach transition-[width]" style={{ width: `${active ? progress : 100}%` }} />
        </div>
      </div>
    </div>
  );
}

const MODES = [
  { mode: "inside", label: "Inside", icon: Sofa },
  { mode: "walk", label: "Walk", icon: Footprints },
  { mode: "outside", label: "Outside", icon: Home },
] as const;

const WALK = [
  { move: "turnLeft", label: "Turn left", icon: ArrowLeft }, { move: "ahead", label: "Walk forwards", icon: ArrowUp },
  { move: "back", label: "Walk backwards", icon: ArrowDown }, { move: "turnRight", label: "Turn right", icon: ArrowRight },
];

const TIMES = [
  { label: "Morning", hour: 7, icon: Sunrise },
  { label: "Midday", hour: 12, icon: Sun },
  { label: "Evening", hour: 17.75, icon: Sunset },
  { label: "Night", hour: 22, icon: MoonStar },
];

/** `onCover` adds a button that makes the current view the picture of the design. */
export function Visualization3D({ onCover }: { onCover?: (cover: string) => void } = {}) {
  const { currentDesign, outside, level, setLevel, activeRoomId } = useDesign();
  const [mode, setMode] = useState<ViewMode>(outside ? "outside" : "inside");
  const [viewKey, setViewKey] = useState(0);
  const [hour, setHour] = useState(10);
  const [lights, setLights] = useState(true);
  const [ready, setReady] = useState(false);
  const [sharpness, setSharpness] = useState(sharpnessAt(1));
  const view = useRef<RootState>(null);
  const moves = useRef(new Set<string>());
  const push = useRef({ x: 0, y: 0 });
  const ride = useRef<number | null>(null);
  const [stops, setStops] = useState<number[]>([]);
  // Opening another room starts the walk there. Walking up to the next floor doesn't.
  const [walked, setWalked] = useState<{ room?: string; visit: string | null }>({ visit: null });
  const visit = walked.room === activeRoomId ? walked.visit : activeRoomId;
  const rooms = currentDesign?.rooms;
  const arrive = useCallback((next: number) => {
    setWalked({ room: roomsOn(rooms ?? [], next)[0]?.id, visit });
    setLevel(next);
  }, [rooms, visit, setLevel]);
  const now = useMemo(() => daylight(hour), [hour]);
  // Ask for everything at once. Otherwise each model waits for the one before it
  useEffect(() => {
    const items = [...(currentDesign?.outdoor ?? []), ...roomsOn(rooms ?? [], level).flatMap(data => data.furniture)];
    const urls = new Set(items.flatMap(item => ("modelUrl" in item && item.modelUrl?.startsWith("/library/") ? [item.modelUrl] : [])));
    urls.forEach(url => useGLTF.preload(modelFile(url)));
  }, [currentDesign?.outdoor, rooms, level]);
  if (!currentDesign?.rooms.length) return null;
  const floors = levelCount(currentDesign.rooms);

  return (
    <div className="absolute inset-0 bg-moss">
      <div role="img" aria-label={`3D view of ${currentDesign.name}`} className="absolute inset-0">
        <Canvas shadows="percentage" dpr={[Math.min(1, sharpness), sharpness]} onCreated={state => { view.current = state; }}>
          <Ready3D onReady={() => setReady(true)} />
          {ready && <PerformanceMonitor factor={1} flipflops={3} bounds={() => [50, 58]} onChange={({ factor }) => setSharpness(sharpnessAt(factor))} onFallback={() => setSharpness(1)} />}
          <Scene key={`${mode}-${viewKey}-${mode === "inside" ? level : mode === "walk" ? visit : ""}`} design={currentDesign} mode={mode} now={now} level={level} roomId={activeRoomId} moves={moves} pushRef={push} rideRef={ride} onLevel={arrive} onLift={setStops} />
          <Suspense fallback={null}><Surroundings now={now} inside={mode !== "outside"} /></Suspense>
          <Suspense fallback={null}>
            <LampContext.Provider value={lights ? now.lamps : 0}>
            <LightPool>
            <House3D rooms={currentDesign.rooms} roof={currentDesign.rooms.length > 1 ? currentDesign.roof : undefined} outdoor={currentDesign.outdoor} mode={mode} level={level} />
            <Outdoor3D items={currentDesign.outdoor ?? []} rooms={currentDesign.rooms} only={mode === "inside" ? level : undefined} below={mode === "walk" ? level : undefined} />
            </LightPool>
            </LampContext.Provider>
          </Suspense>
        </Canvas>
      </div>
      <LoadingOverlay ready={ready} />

      <div data-tour="time" className="absolute inset-x-3 top-3 z-10 mx-auto flex max-w-2xl flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/15 bg-forest px-3 py-2 shadow-lg">
        <div role="group" aria-label="Time of day" className="flex flex-1 justify-between gap-1">
          {TIMES.map(({ label, hour: value, icon: Icon }) => (
            <button key={label} type="button" aria-pressed={hour === value} onClick={() => setHour(value)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-sm transition-colors ${hour === value ? "bg-sage font-medium text-night" : "text-white/85 hover:bg-white/10"}`}>
              <Icon className="hidden size-4 sm:block" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={lights} aria-label="Lights after dark" title="Lights after dark" onClick={() => setLights(!lights)} className={`grid size-11 place-items-center rounded-lg hover:bg-white/10 ${lights ? "text-amber-200" : "text-white/75"}`}>
          {lights ? <Lightbulb className="size-5" /> : <LightbulbOff className="size-5" />}
        </button>
        <div className={`w-full items-center gap-3 pb-1 ${mode === "walk" ? "hidden sm:flex" : "flex"}`}>
          <Slider aria-label="Time of day" min={0} max={23.75} step={0.25} value={[hour]} onValueChange={([value]) => setHour(value)} onPointerUp={() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }} />
          <output className="w-12 text-right text-sm font-medium tabular-nums">{clockTime(hour)}</output>
        </div>
      </div>

      <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div data-tour="look" className="flex max-w-full flex-wrap gap-1 rounded-xl border border-white/15 bg-forest p-1 shadow-lg">
          {MODES.map(({ mode: value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition-colors ${mode === value ? "bg-sage font-medium text-night" : "text-white/85 hover:bg-white/10"}`}
            >
              <Icon className="size-4 max-sm:hidden" aria-hidden /> {label}
            </button>
          ))}
          {mode !== "outside" && floors > 1 && (
            <select aria-label="Floor to show" value={level} onChange={e => { setLevel(Number(e.target.value)); if (!e.target.matches(":focus-visible")) e.target.blur(); }} className="h-11 rounded-lg bg-transparent px-2 text-sm text-white [&>option]:bg-forest">
              {Array.from({ length: floors }, (_, i) => <option key={i} value={i}>{levelName(i)}</option>)}
            </select>
          )}
          <button type="button" onClick={() => setViewKey(k => k + 1)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-white/85 hover:bg-white/10">
            <RotateCcw className="size-4" aria-hidden /> <span className="max-sm:sr-only">Reset view</span>
          </button>
          <button type="button" onClick={() => { if (view.current) savePicture(view.current, currentDesign.name); }} data-tour="picture" aria-label="Save a picture of this view" title="Save a picture of this view" className="grid size-11 place-items-center rounded-lg text-white/85 hover:bg-white/10">
            <Camera className="size-5" aria-hidden />
          </button>
          {onCover && (
            <button type="button" onClick={() => { const cover = view.current && takeCover(view.current); if (cover) { onCover(cover); toast.success("This view is now the design's cover. Save to keep it."); } else toast.error("The cover couldn't be made. Please try again."); }} aria-label="Use this view as the cover" title="Use this view as the cover" className="grid size-11 place-items-center rounded-lg text-white/85 hover:bg-white/10">
              <ImagePlus className="size-5" aria-hidden />
            </button>
          )}
        </div>
        {mode === "walk" && stops.length > 1 && (
          <div role="group" aria-label="Lift" className="order-first mr-auto flex basis-full flex-wrap items-center gap-1 rounded-xl border border-peach/60 bg-forest p-1 shadow-lg">
            <span className="px-3 text-sm text-white">Lift to</span>
            {stops.map(stop => (
              <button key={stop} type="button" aria-label={levelName(stop)} aria-current={stop === level} disabled={stop === level} onClick={() => { ride.current = stop; }}
                className="grid size-11 place-items-center rounded-lg font-medium text-white tabular-nums hover:bg-white/10 disabled:bg-sage disabled:text-pine">
                {stop === 0 ? "G" : stop}
              </button>
            ))}
          </div>
        )}
        {mode === "walk" && (
          <div className="order-first ml-auto sm:hidden"><WalkStick pushRef={push} /></div>)}
        {mode === "walk" && (
          <div role="group" aria-label="Walk" className="hidden gap-1 rounded-xl border border-white/15 bg-forest p-1 shadow-lg sm:flex">
            {WALK.map(({ move, label, icon: Icon }) => (
              <button key={move} type="button" aria-label={label} title={label}
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); moves.current.add(move); }}
                onPointerUp={() => moves.current.delete(move)} onPointerCancel={() => moves.current.delete(move)}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") moves.current.add(move); }} onKeyUp={() => moves.current.delete(move)} onBlur={() => moves.current.delete(move)}
                className="grid size-11 touch-none place-items-center rounded-lg text-white/90 hover:bg-white/10">
                <Icon className="size-5" aria-hidden />
              </button>
            ))}
          </div>
        )}
        <p className="hidden rounded-lg bg-forest px-3 py-2 text-sm text-white/80 lg:block">{mode === "walk" ? "Drag to look around · W A S D or arrow keys to walk" : "Drag to turn · Scroll to zoom · Right-drag to move"}</p>
      </div>
    </div>
  );
}
