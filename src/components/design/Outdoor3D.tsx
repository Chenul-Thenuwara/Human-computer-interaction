"use client";

import { useContext, useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { RoomData } from "@/lib/design-context";
import { levelBase, levelOf } from "@/lib/levels";
import { barrierLength, BARRIERS, barrierSpans, isLamp, isLeafy, type Barrier, type BarrierStyle, type Ground, type Model, type OutdoorItem, type Prop, type Span } from "@/lib/outdoor";
import { Furniture3D } from "./Furniture3D";
import { boxGeometry, patternTexture, type Pattern } from "./patterns";
import { Plant3D } from "./Plants3D";
import { LampContext } from "./Sky3D";
import { Rails, Structure3D } from "./Structure3D";
import { PatternMaterial, SurfaceMaterial } from "./SurfaceMaterial";

/** More lights than this would slow the view down. The rest still glow. */
const MAX_LAMP_LIGHTS = 6;
/** Canopies this high would hide the opened-up rooms. */
const OVERHEAD = 1.8;

/** Ground pieces sit at slightly different heights so overlapping ones don't flicker. */
function Ground3D({ item, layer }: { item: Ground; layer: number }) {
  const { surface, width, length, color } = item;
  const height = surface === "decking" ? 0.12 : 0.02 + layer * 0.004;
  const geometry = useMemo(() => boxGeometry(width, height, length), [width, height, length]);
  const water = surface === "water";
  return (
    <group position={[item.x + width / 2, height / 2 - 0.1, item.z + length / 2]}>
      <mesh geometry={geometry} receiveShadow castShadow={surface === "decking"}>
        {water ? <meshStandardMaterial color={color} map={patternTexture("water")} roughness={0.05} metalness={0.35} envMapIntensity={1.4} /> : <PatternMaterial pattern={surface} color={color} />}
      </mesh>
      {water && [[0, -1], [0, 1], [1, 0], [-1, 0]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * (width / 2 + 0.12), 0.04, z * (length / 2 + 0.12)]} receiveShadow castShadow>
          <boxGeometry args={x ? [0.24, 0.12, length + 0.48] : [width, 0.12, 0.24]} />
          <meshStandardMaterial color="#e6e0d4" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

const PATTERNS: Partial<Record<BarrierStyle, Pattern>> = { brick: "brick", hedge: "leaves" };

/** The boxes that make up one solid stretch of fence, measured from the fence's start. */
function fenceBoxes(style: BarrierStyle, { start, end }: Span, height: number): THREE.BufferGeometry[] {
  const length = end - start;
  const middle = (start + end) / 2;
  const { thickness } = BARRIERS[style];
  const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => boxGeometry(w, h, d, x, y, z);
  if (style === "hedge") return [box(length, height, thickness, middle, height / 2)];
  if (style === "wall" || style === "brick") {
    return [box(length, height, thickness, middle, height / 2), box(length + 0.06, 0.07, thickness + 0.1, middle, height + 0.035)];
  }

  const every = (gap: number, make: (x: number) => THREE.BufferGeometry) => {
    const count = Math.max(1, Math.round(length / gap));
    return Array.from({ length: count + 1 }, (_, i) => make(start + (length * i) / count));
  };
  const rail = (y: number, size = 0.07, z = 0) => box(length, size, 0.04, middle, y, z);
  const posts = every(style === "metal" ? 2.4 : 2, x => box(0.09, height + 0.06, 0.09, x, (height + 0.06) / 2));
  if (style === "picket") return [...posts, rail(height * 0.3), rail(height * 0.72), ...every(0.16, x => box(0.09, height * 0.92, 0.02, x, height * 0.5, 0.035))];
  if (style === "panel") return [...posts, rail(height - 0.05, 0.06, 0.03), ...every(0.15, x => box(0.145, height * 0.94, 0.025, x, height * 0.5))];
  if (style === "rail") return [...posts, rail(height * 0.3, 0.1), rail(height * 0.6, 0.1), rail(height * 0.9, 0.1)];
  if (style === "slat") return [...posts, ...Array.from({ length: Math.max(2, Math.round(height / 0.14)) }, (_, i, all = Math.max(2, Math.round(height / 0.14))) => box(length, height / all - 0.03, 0.025, middle, (height * (i + 0.5)) / all, 0.05))];
  if (style === "metal") return [...posts, rail(0.12, 0.035), rail(height - 0.12, 0.035), ...every(0.12, x => box(0.018, height, 0.018, x, height / 2))];
  // Wire mesh
  const wires = Math.round(height / 0.15);
  return [...posts, ...every(0.15, x => box(0.008, height, 0.008, x, height / 2)), ...Array.from({ length: wires + 1 }, (_, i) => box(length, 0.008, 0.008, middle, (height * i) / wires))];
}

/** One gate leaf: a frame with bars or boards to suit the fence. */
function leafBoxes(style: BarrierStyle, start: number, end: number, height: number, z = 0): THREE.BufferGeometry[] {
  const width = end - start;
  const middle = (start + end) / 2;
  const boards = style === "panel" || style === "picket" || style === "rail" || style === "hedge";
  const gap = boards ? 0.14 : 0.11;
  const count = Math.max(1, Math.round(width / gap));
  return [
    ...[0.1, height - 0.05].map(y => boxGeometry(width, 0.06, 0.05, middle, y, z)),
    ...[start + 0.03, end - 0.03].map(x => boxGeometry(0.06, height - 0.05, 0.05, x, height / 2 + 0.02, z)),
    ...Array.from({ length: count - 1 }, (_, i) => boxGeometry(boards ? 0.12 : 0.02, height - 0.1, 0.02, start + (width * (i + 1)) / count, height / 2 + 0.02, z)),
  ];
}

function Merged({ parts, color, pattern }: { parts: THREE.BufferGeometry[]; color: string; pattern?: Pattern }) {
  const geometry = useMemo(() => (parts.length ? mergeGeometries(parts) : null), [parts]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      {pattern ? <PatternMaterial pattern={pattern} color={color} /> : <SurfaceMaterial color={color} />}
    </mesh>
  );
}

function GlassFence({ item }: { item: Barrier }) {
  const edges = useMemo(() => {
    const { x1, z1, x2, z2 } = item;
    const length = barrierLength(item);
    const at = (d: number): [number, number] => [x1 + ((x2 - x1) * d) / length, z1 + ((z2 - z1) * d) / length];
    return barrierSpans(item).solid.map(({ start, end }): [number, number, number, number] => [...at(start), ...at(end)]);
  }, [item]);
  return <group scale={[1, item.height / 1.05, 1]}><Rails edges={edges} railing="glass" color={item.color} /></group>;
}

function Barrier3D({ item }: { item: Barrier }) {
  const { style, height, color, x1, z1, x2, z2 } = item;
  const { fence, pillars, gates } = useMemo(() => {
    const spans = barrierSpans(item);
    const solidWall = style === "wall" || style === "brick" || style === "hedge";
    const pillar = solidWall ? 0.32 : 0.14;
    return {
      fence: spans.solid.flatMap(span => fenceBoxes(style, span, height)),
      pillars: spans.gates.flatMap(({ start, end }) => [start, end].map(x => boxGeometry(pillar, height + 0.2, pillar, x, (height + 0.2) / 2))),
      gates: spans.gates.flatMap(({ gate, start, end }) => {
        const from = start + pillar / 2;
        const to = end - pillar / 2;
        if (gate.style === "double") return [...leafBoxes(style, from, (from + to) / 2 - 0.01, height), ...leafBoxes(style, (from + to) / 2 + 0.01, to, height)];
        // A sliding gate runs behind the fence, so it sits slightly off the line
        return leafBoxes(style, from, to, height, gate.style === "sliding" ? 0.09 : 0);
      }),
    };
  }, [item, style, height]);
  const gateColor = style === "wall" || style === "brick" || style === "hedge" ? "#3a3f42" : color;

  if (style === "glass") return <group position={[0, -0.1, 0]}><GlassFence item={item} /></group>;

  return (
    <group position={[x1, -0.1, z1]} rotation={[0, -Math.atan2(z2 - z1, x2 - x1), 0]}>
      <Merged parts={fence} color={color} pattern={PATTERNS[style]} />
      <Merged parts={pillars} color={style === "hedge" ? "#8a6742" : color} pattern={style === "brick" ? "brick" : undefined} />
      <Merged parts={gates} color={gateColor} />
    </group>
  );
}

function Prop3D({ item, lit }: { item: Prop; lit: boolean }) {
  const lamps = useContext(LampContext);
  const { style, height, color, x, z } = item;
  if (style !== "lamp") return <group position={[x, -0.1, z]}><Plant3D {...item} /></group>;
  return (
    <group position={[x, -0.1, z]}>
      <mesh position={[0, height / 2, 0]} castShadow><cylinderGeometry args={[0.035, 0.06, height, 12]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.4} /></mesh>
      <mesh position={[0, height + 0.1, 0]}><sphereGeometry args={[0.14, 20, 16]} /><meshStandardMaterial color="#fff3d6" emissive="#ffdf9e" emissiveIntensity={lamps * 3} /></mesh>
      {lit && lamps > 0 && <pointLight position={[0, height + 0.1, 0]} color="#ffd59a" intensity={lamps * 14} distance={12} decay={1.8} />}
    </group>
  );
}

function Model3D({ item, base, lit }: { item: Model; base: number; lit: boolean }) {
  const lamps = useContext(LampContext);
  const { height, elevation = 0, x, z } = item;
  return (
    <group position={[x, -0.1, z]}>
      <Furniture3D item={item} windFrom={isLeafy(item) ? base + elevation - 0.1 : undefined} />
      {lit && lamps > 0 && <pointLight position={[0, elevation + height * (item.mount === "wall" ? 0.5 : 0.9), 0]} color="#ffd59a" intensity={lamps * (height > 2 ? 26 : 7)} distance={height > 2 ? 16 : 7} decay={1.7} />}
    </group>
  );
}

/** `rooms` give the height of each floor. `only` shows just that floor's building parts; `below` leaves out higher floors. */
export function Outdoor3D({ items, rooms, only, below = Infinity }: { items: OutdoorItem[]; rooms: RoomData[]; only?: number; below?: number }) {
  const lit = new Set(items.filter(item => (item.kind === "prop" && item.style === "lamp") || (item.kind === "model" && isLamp(item))).slice(0, MAX_LAMP_LIGHTS).map(item => item.id));
  const shown = only === undefined ? items.filter(item => levelOf(item) <= below) : items.filter(item => levelOf(item) === only && ((item.kind === "structure" && (item.base ?? 0) < OVERHEAD) || (item.kind === "model" && only > 0)));
  const baseOf = (item: OutdoorItem) => levelBase(rooms, levelOf(item)) + (levelOf(item) > 0 && item.kind !== "structure" ? 0.1 : 0);
  return shown.map((item, index) => (
    <group key={item.id} position={[0, baseOf(item), 0]}>
      {item.kind === "ground" && <Ground3D item={item} layer={Math.min(index, 12)} />}
      {item.kind === "prop" && <Prop3D item={item} lit={lit.has(item.id)} />}
      {item.kind === "model" && <Model3D item={item} base={baseOf(item)} lit={lit.has(item.id)} />}
      {item.kind === "structure" && <Structure3D item={item} storey={levelOf(item)} />}
      {item.kind === "barrier" && barrierLength(item) > 0 && <Barrier3D item={item} />}
    </group>
  ));
}
