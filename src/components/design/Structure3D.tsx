"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Railing, Structure } from "@/lib/outdoor";
import { Lift3D } from "./Lift3D";
import { boxGeometry } from "./patterns";
import { SurfaceMaterial } from "./SurfaceMaterial";

const RAIL_HEIGHT = 1.05;
type Edge = [x1: number, z1: number, x2: number, z2: number];

function useMerged(parts: THREE.BufferGeometry[]) {
  const geometry = useMemo(() => (parts.length ? mergeGeometries(parts) : null), [parts]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry;
}

/** A railing along straight edges, standing on height zero. */
export function Rails({ edges, railing, color }: { edges: Edge[]; railing: Railing; color: string }) {
  const { solid, metal, glass } = useMemo(() => {
    const parts = { solid: [] as THREE.BufferGeometry[], metal: [] as THREE.BufferGeometry[], glass: [] as THREE.BufferGeometry[] };
    for (const [x1, z1, x2, z2] of edges) {
      const length = Math.hypot(x2 - x1, z2 - z1);
      if (length < 0.05) continue;
      const turn = -Math.atan2(z2 - z1, x2 - x1);
      const box = (w: number, h: number, d: number, x: number, y: number) =>
        boxGeometry(w, h, d, x, y, 0).rotateY(turn).translate((x1 + x2) / 2, 0, (z1 + z2) / 2);
      if (railing === "solid") {
        parts.solid.push(box(length + 0.1, RAIL_HEIGHT, 0.1, 0, RAIL_HEIGHT / 2));
        continue;
      }
      parts.metal.push(box(length + 0.04, 0.04, 0.05, 0, RAIL_HEIGHT));
      const gap = railing === "glass" ? 1.1 : 0.11;
      const count = Math.max(1, Math.round(length / gap));
      for (let i = 0; i <= count; i++) {
        const thick = railing === "glass" || i === 0 || i === count ? 0.035 : 0.014;
        parts.metal.push(box(thick, RAIL_HEIGHT, thick, -length / 2 + (length * i) / count, RAIL_HEIGHT / 2));
      }
      if (railing === "glass") parts.glass.push(box(length, RAIL_HEIGHT - 0.14, 0.012, 0, RAIL_HEIGHT / 2));
      else parts.metal.push(box(length, 0.03, 0.03, 0, 0.08));
    }
    return parts;
  }, [edges, railing]);
  const solidShape = useMerged(solid);
  const metalShape = useMerged(metal);
  const glassShape = useMerged(glass);
  return (
    <>
      {solidShape && <mesh geometry={solidShape} castShadow receiveShadow><SurfaceMaterial color={color} /></mesh>}
      {metalShape && <mesh geometry={metalShape} castShadow><meshStandardMaterial color="#3b4043" roughness={0.35} metalness={0.8} /></mesh>}
      {glassShape && <mesh geometry={glassShape}><meshStandardMaterial color="#b9d2d6" transparent opacity={0.28} roughness={0.03} metalness={0.5} depthWrite={false} /></mesh>}
    </>
  );
}

/** Solid parts, built with the item turned to 0: climbing and opening towards -z. */
function solidParts({ style, height }: Structure, w: number, l: number): THREE.BufferGeometry[] {
  const steps = Math.max(1, Math.round(height / 0.175));
  const rise = height / steps;
  const run = l / steps;
  const spread = (length: number, gap: number) => {
    const count = Math.max(1, Math.round(length / gap));
    return Array.from({ length: count + 1 }, (_, i) => -length / 2 + (length * i) / count);
  };
  switch (style) {
    case "stairs":
      return Array.from({ length: steps }, (_, i) => {
        const bottom = Math.max(0, (i - 1) * rise);
        const top = (i + 1) * rise;
        return boxGeometry(w, top - bottom, run + 0.02, 0, (top + bottom) / 2, l / 2 - (i + 0.5) * run);
      });
    case "steps":
      return Array.from({ length: steps }, (_, i) => boxGeometry(w, (i + 1) * rise, run, 0, ((i + 1) * rise) / 2, l / 2 - (i + 0.5) * run));
    case "ramp": {
      const wedge = boxGeometry(w, height, l, 0, height / 2);
      const { position } = wedge.attributes;
      for (let i = 0; i < position.count; i++) if (position.getZ(i) > 0 && position.getY(i) > 0) position.setY(i, 0.01);
      wedge.computeVertexNormals();
      return [wedge];
    }
    case "balcony": return [boxGeometry(w, height, l, 0, -height / 2 - 0.01)];
    case "pergola": {
      const post = 0.14;
      const across = spread(w - post, 3.2).flatMap(x => [-1, 1].map(side => boxGeometry(post, height, post, x, height / 2, side * (l / 2 - post / 2))));
      const beams = [-1, 1].map(side => boxGeometry(w + 0.3, 0.18, 0.08, 0, height + 0.09, side * (l / 2 - post / 2)));
      return [...across, ...beams, ...spread(w - 0.1, 0.45).map(x => boxGeometry(0.05, 0.14, l + 0.4, x, height + 0.22))];
    }
    case "screen": {
      const rails = [0.1, height / 2, height - 0.1].map(y => boxGeometry(w, 0.05, 0.03, 0, y, -0.03));
      return [...rails, ...spread(w - 0.05, 0.13).map(x => boxGeometry(0.05, height, Math.min(l, 0.09), x, height / 2, 0.02))];
    }
    default: return [boxGeometry(w, height, l, 0, height / 2)];
  }
}

export function Structure3D({ item, storey }: { item: Structure; storey: number }) {
  return item.style === "lift" ? <Lift3D item={item} /> : <Part3D item={item} storey={storey} />;
}

function Part3D({ item, storey }: { item: Structure; storey: number }) {
  const { style, width, length, height, turn, base = 0, railing = "none", color, material, x, z } = item;
  const sideways = turn % 2 === 1;
  const w = sideways ? length : width;
  const l = sideways ? width : length;
  const parts = useMemo(() => solidParts(item, w, l), [item, w, l]);
  const geometry = useMerged(parts);
  const edges = useMemo<Edge[]>(() => {
    const [a, b] = [w / 2 - 0.05, l / 2 - 0.05];
    const sides: Edge[] = [[-a, -l / 2, -a, b], [-a, b, a, b], [a, b, a, -l / 2]];
    return style === "slab" ? [...sides, [-a, -b, a, -b]] : sides;
  }, [style, w, l]);
  // The ground lies a little below the ground floor
  const onGround = storey === 0 && !["balcony", "stairs", "slab"].includes(style);
  const slope = Math.atan2(height, l);

  return (
    <group position={[x + width / 2, base - (onGround ? 0.1 : 0), z + length / 2]} rotation={[0, (-turn * Math.PI) / 2, 0]}>
      {geometry && <mesh geometry={geometry} castShadow receiveShadow><SurfaceMaterial material={material} color={color} /></mesh>}
      {(style === "balcony" || style === "slab") && railing !== "none" && (
        <group position={[0, style === "slab" ? height : -0.01, 0]}><Rails edges={edges} railing={railing} color={color} /></group>
      )}
      {style === "stairs" && [-1, 1].map(side => (
        <group key={side} position={[side * (w / 2 - 0.03), 0, 0]}>
          <mesh position={[0, height / 2 + 0.95, 0]} rotation={[slope, 0, 0]} castShadow>
            <boxGeometry args={[0.05, 0.05, Math.hypot(height, l)]} />
            <meshStandardMaterial color="#3b4043" roughness={0.35} metalness={0.8} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} position={[0, height * (i / 5) + 0.47, l / 2 - l * (i / 5)]} castShadow>
              <boxGeometry args={[0.02, 0.95, 0.02]} />
              <meshStandardMaterial color="#3b4043" roughness={0.35} metalness={0.8} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
