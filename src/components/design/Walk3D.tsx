"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { RoomData } from "@/lib/design-context";
import { levelBase, roomsOn } from "@/lib/levels";
import { startingPoint, wallBlocks } from "@/lib/walk";

const EYE = 1.6;
const SPEED = 2.2;
const KEYS: Record<string, string> = { w: "ahead", arrowup: "ahead", s: "back", arrowdown: "back", a: "left", d: "right", arrowleft: "turnLeft", arrowright: "turnRight" };

/** Moves held down on the on-screen buttons or keyboard. */
export type Moves = RefObject<Set<string>>;

/** Walking through the house at eye height: drag to look around, keys or buttons to move. */
export function Walk3D({ rooms, room, level, moves }: { rooms: RoomData[]; room: RoomData; level: number; moves: Moves }) {
  const camera = useThree(state => state.camera);
  const canvas = useThree(state => state.gl.domElement);
  const look = useRef({ yaw: 0, pitch: 0 });
  const base = levelBase(rooms, level);
  const blocks = useMemo(() => wallBlocks(roomsOn(rooms, level)), [rooms, level]);

  // Start again only when another room is opened, not on every edit
  const start = useRef(startingPoint(room));
  useEffect(() => {
    const { x, z, yaw } = start.current;
    camera.position.set(x, base + EYE, z);
    look.current = { yaw, pitch: -0.05 };
  }, [camera, base]);

  useEffect(() => {
    const held = moves.current;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { last = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!last) return;
      look.current.yaw += (e.clientX - last.x) * 0.004;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch + (e.clientY - last.y) * 0.004, -1.3, 1.3);
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => { last = null; };
    const key = (e: KeyboardEvent) => {
      const name = KEYS[e.key.toLowerCase()];
      const typing = e.target instanceof HTMLElement && e.target.closest("input, select, textarea, [role=slider]");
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
    const ahead = (held.has("ahead") ? 1 : 0) - (held.has("back") ? 1 : 0);
    const side = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
    const step = (SPEED * time) / Math.max(1, Math.hypot(ahead, side));
    const dx = (-Math.sin(state.yaw) * ahead + Math.cos(state.yaw) * side) * step;
    const dz = (-Math.cos(state.yaw) * ahead - Math.sin(state.yaw) * side) * step;
    const free = (x: number, z: number) => !blocks.some(b => x > b.left && x < b.right && z > b.top && z < b.bottom);
    // Trying each direction on its own lets you slide along walls
    if (dx && free(view.position.x + dx, view.position.z)) view.position.x += dx;
    if (dz && free(view.position.x, view.position.z + dz)) view.position.z += dz;
    view.position.y = base + EYE;
    view.rotation.set(state.pitch, state.yaw, 0, "YXZ");
  });
  return null;
}
