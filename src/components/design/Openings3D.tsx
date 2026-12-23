"use client";

import { useContext } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Moving } from "./Moving";
import { LampContext } from "./Sky3D";

type Vec3 = [number, number, number];

export function Block({ size, position, color, roughness = 0.6, metalness = 0 }: { size: Vec3; position: Vec3; color: string; roughness?: number; metalness?: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

/** Clear glass that glows softly when the lights inside are on. */
function Glass({ width, height, x = 0, y = 0, z = 0 }: { width: number; height: number; x?: number; y?: number; z?: number }) {
  const lamps = useContext(LampContext);
  return (
    <mesh position={[x, y, z]}>
      <boxGeometry args={[width, height, 0.012]} />
      <meshStandardMaterial color="#a9c4cc" transparent opacity={0.3 + lamps * 0.25} emissive="#ffc987" emissiveIntensity={lamps * 0.7} roughness={0.03} metalness={0.6} envMapIntensity={1.6} depthWrite={false} />
    </mesh>
  );
}

interface BoxProps { width: number; height: number; depth: number; color: string; x?: number; z?: number }

const frames = new Map<string, THREE.BufferGeometry>();

/** One shape for all four bars, shared by every frame of the same size. A building has hundreds of them. */
function frameShape(width: number, height: number, depth: number, bar: number, sill: boolean) {
  const key = [width, height, depth, bar].map(size => size.toFixed(3)).join() + sill;
  let shape = frames.get(key);
  if (!shape) {
    const side = (x: number) => new THREE.BoxGeometry(bar, height, depth).translate(x, 0, 0);
    const beam = (y: number) => new THREE.BoxGeometry(width, bar, depth).translate(0, y, 0);
    shape = mergeGeometries([side(-width / 2 + bar / 2), side(width / 2 - bar / 2), beam(height / 2 - bar / 2), ...(sill ? [beam(-height / 2 + bar / 2)] : [])]);
    frames.set(key, shape);
  }
  return shape;
}

/** Four bars around an opening. */
function Frame({ width, height, depth, color, bar = 0.05, sill = true, x = 0, z = 0 }: BoxProps & { bar?: number; sill?: boolean }) {
  return (
    <mesh geometry={frameShape(width, height, depth, bar, sill)} position={[x, 0, z]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.6} />
    </mesh>
  );
}

const Handle = ({ x, y }: { x: number; y: number }) => [-1, 1].map(face => (
  <group key={face} position={[x, y, face * 0.055]}>
    <Block size={[0.03, 0.15, 0.012]} position={[0, 0, face * -0.024]} color="#b9bcbd" roughness={0.3} metalness={0.9} />
    <Block size={[0.12, 0.02, 0.02]} position={[-Math.sign(x) * 0.045, 0.02, 0]} color="#b9bcbd" roughness={0.3} metalness={0.9} />
  </group>
));

interface OpeningProps { width: number; height: number; depth: number; style?: string; color?: string }

/** `depth` is the wall's thickness. The frame lines the whole of it. */
export function Door({ width, height, depth, style = "panel", color }: OpeningProps) {
  const bar = 0.05;
  const leaf = width - bar * 2;
  const tall = height - bar;
  const handleY = -height / 2 + Math.min(1, height / 2);

  if (style === "garage") {
    const panels = Math.max(3, Math.round(height / 0.5));
    const each = height / panels;
    return (
      <>
        <Frame width={width} height={height} depth={depth + 0.03} color="#e9e6df" sill={false} />
        {/* Rolls up under the lintel */}
        <Moving height={height} move={(part, open) => { part.scale.y = 1 - open * 0.92; part.position.y = (height / 2) * open * 0.92; }}>
        {Array.from({ length: panels }, (_, i) => (
          <Block key={i} size={[leaf, each - 0.02, 0.05]} position={[0, -height / 2 + each * (i + 0.5), 0]} color={color ?? "#6e7376"} roughness={0.45} metalness={0.35} />
        ))}
        <Block size={[leaf, height - 0.02, 0.02]} position={[0, 0, 0]} color="#2c2f31" />
        </Moving>
      </>
    );
  }
  if (style === "sliding") {
    const frame = color ?? "#2f3335";
    const panels = Math.max(2, Math.round(width / 1.2));
    const each = width / panels;
    return (
      <>
        <Frame width={width} height={height} depth={depth + 0.02} color={frame} />
        {Array.from({ length: panels }, (_, i) => {
          const x = -width / 2 + each * (i + 0.5);
          const z = i % 2 ? 0.03 : -0.03;
          return (
            // Every second panel slides behind the one before it
            <Moving key={i} height={height} move={(part, open) => { part.position.x = i % 2 ? -each * 0.92 * open : 0; }}>
              <Frame width={each + 0.03} height={height - 0.04} depth={0.045} color={frame} x={x} z={z} />
              <Glass width={each - 0.05} height={height - 0.1} x={x} z={z} />
            </Moving>
          );
        })}
      </>
    );
  }
  const wood = color ?? (style === "flush" ? "#d9d4ca" : style === "glass" ? "#3a3f42" : "#7d5638");
  return (
    <>
      <Frame width={width} height={height} depth={depth + 0.03} color="#efe9df" sill={false} />
      {/* Swings on its hinges, away from whoever comes */}
      <Moving height={height} move={(part, open, side) => { const turn = open * side * 1.5; part.rotation.y = turn; part.position.set((leaf / 2) * (Math.cos(turn) - 1), 0, (-leaf / 2) * Math.sin(turn)); }}>
      {style === "glass" ? (
        <group position={[0, -bar / 2, 0]}>
          <Frame width={leaf} height={tall} depth={0.045} bar={0.1} color={wood} />
          <Glass width={leaf - 0.2} height={tall - 0.2} />
        </group>
      ) : <Block size={[leaf, tall, 0.045]} position={[0, -bar / 2, 0]} color={wood} roughness={0.5} />}
      {style === "panel" && [-1, 1].flatMap(face => [0.24, -0.24].map(y => (
        <group key={`${face}${y}`} position={[0, tall * y - bar / 2, face * 0.024]}>
          <Frame width={leaf * 0.74} height={tall * 0.4} depth={0.018} bar={0.03} color={wood} />
          <Block size={[leaf * 0.52, tall * 0.31, 0.014]} position={[0, 0, 0]} color={wood} roughness={0.5} />
        </group>
      )))}
      <Handle x={leaf / 2 - 0.09} y={handleY} />
      </Moving>
    </>
  );
}

export function Window({ width, height, depth, style = "casement", color = style === "casement" || style === "grid" ? "#f4f1ea" : "#33383a" }: OpeningProps) {
  const spread = (length: number, gap: number) => {
    const count = Math.max(1, Math.round(length / gap));
    return Array.from({ length: count - 1 }, (_, i) => -length / 2 + (length / count) * (i + 1));
  };
  return (
    <>
      <Frame width={width} height={height} depth={depth + (style === "fixed" ? 0.01 : 0.03)} color={color} bar={0.045} />
      {(style === "casement" || style === "grid") && spread(width, style === "grid" ? 0.4 : 0.7).map(x => (
        <Block key={x} size={[style === "grid" ? 0.025 : 0.05, height, 0.05]} position={[x, 0, 0]} color={color} />
      ))}
      {style === "grid" && spread(height, 0.4).map(y => <Block key={y} size={[width, 0.025, 0.05]} position={[0, y, 0]} color={color} />)}
      {style === "slats" && spread(height, 0.09).map(y => (
        <Block key={y} size={[width - 0.08, 0.055, 0.02]} position={[0, y, -depth / 2 + 0.02]} color={color} />
      ))}
      <Block size={[width + 0.08, 0.035, depth + 0.1]} position={[0, -height / 2 - 0.01, 0]} color={style === "fixed" || style === "slats" ? color : "#e9e5dc"} />
      <Glass width={width - 0.05} height={height - 0.05} />
    </>
  );
}
