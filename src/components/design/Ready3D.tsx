"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/** Whether the graphics card has finished preparing everything it was given. Asking doesn't hold up the page. */
const allPrepared = (gl: THREE.WebGLRenderer) => (gl.info.programs as unknown as { isReady: () => boolean }[] | null)?.every(program => program.isReady()) ?? true;

const isDrawn = (object: THREE.Object3D) => (object as THREE.Mesh).isMesh || (object as THREE.Points).isPoints || (object as THREE.Line).isLine;

/**
 * Keeps new things and new lights out of sight until the graphics card is ready to draw them.
 * Drawn straight away, each new surface would freeze the page while it is prepared, one after another.
 */
export function Ready3D({ onReady }: { onReady: () => void }) {
  const seen = useRef(new WeakSet<THREE.Object3D>());
  const lit = useRef(new Set<THREE.Object3D>());
  const waiting = useRef<{ object: THREE.Object3D; layers: number }[]>([]);
  const opened = useRef(false);

  useFrame(({ gl, scene, camera }) => {
    if (waiting.current.length) {
      if (!allPrepared(gl)) return;
      waiting.current.forEach(({ object, layers }) => { object.layers.mask = layers; });
      waiting.current = [];
      if (!opened.current) { opened.current = true; onReady(); }
    }
    const shapes: THREE.Object3D[] = [];
    scene.traverse(object => { if (isDrawn(object) && !seen.current.has(object)) shapes.push(object); });
    const shining = new Set<THREE.Object3D>();
    scene.traverseVisible(object => { if ((object as THREE.Light).isLight) shining.add(object); });
    const lights = [...shining].filter(light => !lit.current.has(light));
    lit.current = shining;
    if (!shapes.length && !lights.length) return;

    shapes.forEach(object => seen.current.add(object));
    // Every surface depends on how many lights there are. New shapes alone are lent to a group just for this call.
    const batch = new THREE.Group();
    batch.children = shapes;
    gl.compile(lights.length ? scene : batch, camera, scene);
    waiting.current = [...shapes, ...lights].map(object => ({ object, layers: object.layers.mask }));
    waiting.current.forEach(({ object }) => object.layers.disableAll());
  }, -1);
  return null;
}
