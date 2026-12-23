"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { RoomData } from "@/lib/design-context";
import { buildWorld, levelAt, liftStops, stepTo } from "@/lib/footing";
import type { OutdoorItem } from "@/lib/outdoor";
import type { Push } from "./WalkStick";
import { startingPoint } from "@/lib/walk";

const EYE = 1.6;
const SPEED = 2.2;
const KEYS: Record<string, string> = { w: "ahead", arrowup: "ahead", s: "back", arrowdown: "back", a: "left", d: "right", arrowleft: "turnLeft", arrowright: "turnRight" };

/** Moves held down on the on-screen buttons or keyboard. */
export type Moves = RefObject<Set<string>>;

interface Props {
  rooms: RoomData[]; outdoor?: OutdoorItem[]; room: RoomData; level: number; moves: Moves; pushRef: Push;
  /** Floor to ride to, set by the lift's buttons */
  rideRef: RefObject<number | null>;
  onLevel: (level: number) => void;
  /** Called with the floors a lift goes to on stepping in, and none on stepping out */
  onLift: (stops: number[]) => void;
}

/** Walking through the house at eye height, up and down its stairs and lifts: drag to look around, keys or buttons to move. */
export function Walk3D({ rooms, outdoor, room, level, moves, pushRef, rideRef, onLevel, onLift }: Props) {
  const camera = useThree(state => state.camera);
  const canvas = useThree(state => state.gl.domElement);
  const look = useRef({ yaw: 0, pitch: 0 });
  const world = useMemo(() => buildWorld(rooms, outdoor), [rooms, outdoor]);
  const feet = useRef(0);
  const stops = useRef("");
  /** The floor reached on foot or by lift. Any other change of floor or room starts again there. */
  const walkedTo = useRef<number | null>(null);

  const latest = useRef({ world, room });
  useEffect(() => { latest.current = { world, room }; });
  const placed = useRef<THREE.Camera | null>(null);
  useEffect(() => {
    if (placed.current === camera && walkedTo.current === level) return;
    placed.current = camera;
    walkedTo.current = level;
    const { x, z, yaw } = startingPoint(latest.current.room);
    feet.current = latest.current.world.bases[level] ?? 0;
    camera.position.set(x, feet.current + EYE, z);
    look.current = { yaw, pitch: -0.05 };
  }, [camera, level]);
  useEffect(() => () => onLift([]), [onLift]);

  useEffect(() => {
    const held = moves.current;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); last = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!last) return;
      look.current.yaw += (e.clientX - last.x) * 0.004;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch + (e.clientY - last.y) * 0.004, -1.3, 1.3);
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => { last = null; };
    const key = (e: KeyboardEvent) => {
      const name = KEYS[e.key.toLowerCase()];
      // Sliders and lists only need the arrow keys, so W A S D still walks
      const typing = e.target instanceof HTMLElement && e.target.closest(name?.startsWith("turn") || e.key.startsWith("Arrow") ? "input, select, textarea, [role=slider]" : "input, textarea");
      if (!name || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.type === "keyup") { held.delete(name); return; }
      if (typing) return;
      held.add(name);
      e.preventDefault();
    };
    const stop = () => held.clear();
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", stop);
    return () => {
      stop();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", stop);
    };
  }, [canvas, moves]);

  useFrame(({ camera: view }, delta) => {
    const held = moves.current;
    const time = Math.min(delta, 0.1);
    const state = look.current;
    state.yaw += ((held.has("turnLeft") ? 1 : 0) - (held.has("turnRight") ? 1 : 0)) * 1.6 * time;
    const ahead = (held.has("ahead") ? 1 : 0) - (held.has("back") ? 1 : 0) + pushRef.current.y;
    const side = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0) + pushRef.current.x;
    const step = (SPEED * time) / Math.max(1, Math.hypot(ahead, side));
    const dx = (-Math.sin(state.yaw) * ahead + Math.cos(state.yaw) * side) * step;
    const dz = (-Math.cos(state.yaw) * ahead - Math.sin(state.yaw) * side) * step;
    const { position } = view;
    // Trying each direction on its own lets you slide along walls
    for (const [x, z] of [[dx, 0], [0, dz]]) {
      if (!x && !z) continue;
      const next = stepTo(world, feet.current, position.x + x, position.z + z);
      if (next === null) continue;
      feet.current = next;
      position.x += x;
      position.z += z;
    }
    const riding = rideRef.current !== null && world.bases[rideRef.current] !== undefined;
    if (riding) { feet.current = world.bases[rideRef.current!]; rideRef.current = null; }
    // Steps are taken smoothly, lifts arrive at once
    position.y = riding ? feet.current + EYE : THREE.MathUtils.damp(position.y, feet.current + EYE, 14, time);
    const now = levelAt(world, feet.current);
    if (now !== walkedTo.current) { walkedTo.current = now; onLevel(now); }
    const here = liftStops(world, now, position.x, position.z);
    if (here.join() !== stops.current) { stops.current = here.join(); onLift(here); }
    view.rotation.set(state.pitch, state.yaw, 0, "YXZ");
  });
  return null;
}
