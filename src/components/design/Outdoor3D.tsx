"use client";

import { useContext, useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shadeColor } from "@/lib/color";
import { barrierLength, BARRIERS, barrierSpans, type Barrier, type BarrierStyle, type Ground, type OutdoorItem, type Prop, type Span } from "@/lib/outdoor";
import { boxGeometry, patternTexture, type Pattern } from "./patterns";
import { LampContext } from "./Sky3D";

/** More lights than this would slow the view down. The rest still glow. */
const MAX_LAMP_LIGHTS = 6;

/** Ground pieces sit at slightly different heights so overlapping ones don't flicker. */
function Ground3D({ item, layer }: { item: Ground; layer: number }) {
  const { surface, width, length, color } = item;
  const height = surface === "decking" ? 0.12 : 0.02 + layer * 0.004;
  const geometry = useMemo(() => boxGeometry(width, height, length), [width, height, length]);
  const water = surface === "water";
  return (
    <group position={[item.x + width / 2, height / 2 - 0.1, item.z + length / 2]}>
      <mesh geometry={geometry} receiveShadow castShadow={surface === "decking"}>
        <meshStandardMaterial key={surface} color={color} map={patternTexture(surface)} roughness={water ? 0.08 : 0.95} metalness={water ? 0.15 : 0} />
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
      <meshStandardMaterial key={pattern} color={color} map={pattern ? patternTexture(pattern) : null} roughness={0.85} />
    </mesh>
  );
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
  const leaves = (level: number) => <meshStandardMaterial color={shadeColor(color, level)} roughness={1} flatShading />;
  return (
    <group position={[x, -0.1, z]}>
      {style === "lamp" ? (
        <>
          <mesh position={[0, height / 2, 0]} castShadow><cylinderGeometry args={[0.035, 0.06, height, 12]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.4} /></mesh>
          <mesh position={[0, height + 0.1, 0]}><sphereGeometry args={[0.14, 20, 16]} /><meshStandardMaterial color="#fff3d6" emissive="#ffdf9e" emissiveIntensity={lamps * 3} /></mesh>
          {lit && lamps > 0 && <pointLight position={[0, height + 0.1, 0]} color="#ffd59a" intensity={lamps * 14} distance={12} decay={1.8} />}
        </>
      ) : style === "bush" ? (
        [[0, 0, 0.5], [0.3, 0.12, 0.38], [-0.28, -0.12, 0.4]].map(([dx, dz, r], i) => (
          <mesh key={i} position={[dx * height, r * height * 0.8, dz * height]} castShadow receiveShadow><icosahedronGeometry args={[r * height, 2]} />{leaves(i * 0.05)}</mesh>
        ))
      ) : (
        <>
          <mesh position={[0, height * 0.2, 0]} castShadow><cylinderGeometry args={[height * 0.025, height * 0.04, height * 0.4, 10]} /><meshStandardMaterial color="#6b4c33" roughness={1} /></mesh>
          {style === "tree"
            ? [[0, 0.68, 0, 0.27], [0.16, 0.55, 0.08, 0.2], [-0.15, 0.58, -0.1, 0.21], [0.02, 0.84, -0.04, 0.16]].map(([dx, dy, dz, r], i) => (
              <mesh key={i} position={[dx * height, dy * height, dz * height]} castShadow receiveShadow><icosahedronGeometry args={[r * height, 2]} />{leaves(i * 0.04)}</mesh>
            ))
            : [[0.38, 0.23, 0.42], [0.6, 0.18, 0.36], [0.82, 0.12, 0.36]].map(([y, r, h], i) => (
              <mesh key={i} position={[0, y * height, 0]} castShadow receiveShadow><coneGeometry args={[r * height, h * height, 12]} />{leaves(i * 0.05)}</mesh>
            ))}
        </>
      )}
    </group>
  );
}

export function Outdoor3D({ items }: { items: OutdoorItem[] }) {
  const lit = new Set(items.filter(item => item.kind === "prop" && item.style === "lamp").slice(0, MAX_LAMP_LIGHTS).map(item => item.id));
  return items.map((item, index) => {
    if (item.kind === "ground") return <Ground3D key={item.id} item={item} layer={Math.min(index, 12)} />;
    if (item.kind === "prop") return <Prop3D key={item.id} item={item} lit={lit.has(item.id)} />;
    return barrierLength(item) > 0 && <Barrier3D key={item.id} item={item} />;
  });
}
