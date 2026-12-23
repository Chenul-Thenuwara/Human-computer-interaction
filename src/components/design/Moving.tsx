"use client";

import { useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/** How close someone walking comes before a door opens. */
const NEAR = 1.7;
const SPEED = 2.6;

interface Props {
  /** Height of the door, whose middle is at zero */
  height: number;
  /** Moves the door: `open` goes from 0 to 1, and `side` is 1 or -1 for the side it was approached from */
  move: (part: THREE.Group, open: number, side: number) => void;
  children: ReactNode;
}

/** A part of a door that moves aside for someone walking up to it. Seen from above or outside, doors stay shut. */
export function Moving({ height, move, children }: Props) {
  const still = useRef<THREE.Group>(null);
  const part = useRef<THREE.Group>(null);
  const state = useRef({ open: 0, side: 1 });
  const spot = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, delta) => {
    if (!still.current || !part.current) return;
    still.current.worldToLocal(spot.copy(camera.position));
    const eyes = spot.y + height / 2;
    const near = eyes > 0.9 && eyes < 2.1 && Math.hypot(spot.x, spot.z) < NEAR;
    const now = state.current;
    if (near && now.open === 0) now.side = spot.z >= 0 ? 1 : -1;
    const next = THREE.MathUtils.clamp(now.open + (near ? delta : -delta) * SPEED, 0, 1);
    if (next === now.open) return;
    now.open = next;
    move(part.current, next * next * (3 - 2 * next), now.side);
  });
  return <group ref={still}><group ref={part}>{children}</group></group>;
}
