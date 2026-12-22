"use client";

import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { LampContext } from "./Sky3D";

/** Every light slows the view down. This many shine at once, nearest first; the rest still glow. */
const ROUND = 6;
const DOWN = 3;
/** Graphics cards can only look up a few shadows per surface. */
const SHADOWS = 1;
/** Seconds between looking for the nearest lamps, and between redrawing their shadows */
const EVERY = 0.2;
const SHADOW_EVERY = 1;
/** A lamp on another floor counts as this much further away. */
const FLOOR_AWAY = 14;
/** How far the light of an ordinary lamp carries, in metres */
const REACH = 7;

interface Source { group: THREE.Group; down: boolean; strength: number; reach: number }
const Sources = createContext<Set<Source> | null>(null);

/** Marks a spot that light comes from. The pool lends it a real light while it is among the nearest. */
export function LightSource({ position, down = false, strength = 1, reach = REACH }: { position?: [number, number, number]; down?: boolean; strength?: number; reach?: number }) {
  const sources = useContext(Sources);
  const group = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!sources || !group.current) return;
    const source = { group: group.current, down, strength, reach };
    sources.add(source);
    return () => { sources.delete(source); };
  }, [sources, down, strength, reach]);
  return <group ref={group} position={position} />;
}

interface Slot { light: THREE.PointLight | THREE.SpotLight; source: Source | null }

function shine({ light, source }: Slot, lamps: number) {
  light.intensity = source ? lamps * source.strength * (source.down ? 9 : 3.6) : 0;
  if (!source) return;
  light.distance = source.reach;
  source.group.getWorldPosition(light.position);
  if (!(light instanceof THREE.SpotLight)) return;
  light.target.position.copy(light.position);
  light.target.position.y -= 1;
  light.target.updateMatrixWorld();
}

/** Shares a fixed number of lights between all lamps. A changing number would make the view stutter each time. */
export function LightPool({ children }: { children: ReactNode }) {
  const lamps = useContext(LampContext);
  const sources = useMemo(() => new Set<Source>(), []);
  const pool = useRef<THREE.Group>(null);
  const slots = useRef<Slot[]>([]);
  const wait = useRef(0);
  const shadowWait = useRef(0);
  const scene = useThree(state => state.scene);

  useEffect(() => {
    const lights: Slot["light"][] = [];
    pool.current?.traverse(object => { if (object instanceof THREE.PointLight || object instanceof THREE.SpotLight) lights.push(object); });
    slots.current = lights.map(light => ({ light, source: null }));
    const targets = lights.flatMap(light => (light instanceof THREE.SpotLight ? [light.target] : []));
    if (targets.length) scene.add(...targets);
    return () => { scene.remove(...targets); };
  }, [scene]);

  useFrame(({ camera }, delta) => {
    if (!lamps) return;
    shadowWait.current -= delta;
    const redraw = shadowWait.current <= 0;
    if (redraw) shadowWait.current = SHADOW_EVERY;
    wait.current -= delta;
    if (wait.current <= 0) {
      wait.current = EVERY;
      const spot = new THREE.Vector3();
      const far = (source: Source) => {
        source.group.getWorldPosition(spot);
        const rise = Math.abs(spot.y - camera.position.y);
        return ((spot.distanceTo(camera.position) + (rise > 2.4 ? FLOOR_AWAY : 0)) * REACH) / source.reach;
      };
      for (const down of [true, false]) {
        const own = slots.current.filter(slot => slot.light instanceof THREE.SpotLight === down);
        const near = [...sources].filter(source => source.down === down).map(source => ({ source, away: far(source) })).sort((a, b) => a.away - b.away).slice(0, own.length).map(({ source }) => source);
        // Lamps keep their light while they stay among the nearest, so nothing flickers
        own.forEach(slot => { if (slot.source && !near.includes(slot.source)) slot.source = null; });
        const waiting = near.filter(source => !own.some(slot => slot.source === source));
        own.forEach(slot => { if (!slot.source) { slot.source = waiting.shift() ?? null; slot.light.shadow.needsUpdate = true; } });
      }
    }
    slots.current.forEach(slot => { shine(slot, lamps); if (redraw) slot.light.shadow.needsUpdate = true; });
  });

  return (
    <Sources.Provider value={sources}>
      {children}
      {/* By day the lights are left out altogether */}
      <group ref={pool} visible={lamps > 0}>
        {Array.from({ length: ROUND }, (_, i) => <pointLight key={`r${i}`} color="#ffc88a" intensity={0} distance={REACH} decay={1.7} castShadow={i < SHADOWS} shadow-autoUpdate={false} shadow-mapSize={[512, 512]} shadow-bias={-0.004} />)}
        {Array.from({ length: DOWN }, (_, i) => <spotLight key={`d${i}`} color="#ffc88a" intensity={0} angle={1.25} penumbra={1} distance={REACH} decay={1.7} castShadow={i < SHADOWS} shadow-autoUpdate={false} shadow-mapSize={[512, 512]} shadow-bias={-0.002} />)}
      </group>
    </Sources.Provider>
  );
}
