"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildRoof, roofSettings, type Limits, type Roof } from "@/lib/roofs";
import type { MaterialId } from "@/lib/materials";
import { cutOut } from "@/lib/levels";
import { boxGeometry } from "./patterns";
import { Rails } from "./Structure3D";
import { PatternMaterial, SurfaceMaterial } from "./SurfaceMaterial";

interface Rect { x: number; z: number; width: number; length: number }
type Face = [number, number, number][];

/** Gives flat faces some thickness. Texture coordinates run along and down each slope, in metres. */
function slab(faces: Face[], thickness: number) {
  const positions: number[] = [];
  const uvs: number[] = [];
  for (const face of faces) {
    const points = face.map(p => new THREE.Vector3(...p));
    const normal = new THREE.Vector3();
    for (let i = 1; i < points.length - 1 && normal.lengthSq() < 1e-8; i++) {
      normal.crossVectors(points[i].clone().sub(points[0]), points[i + 1].clone().sub(points[0]));
    }
    if (normal.lengthSq() < 1e-8) continue;
    normal.normalize();
    if (normal.y < 0) { normal.negate(); points.reverse(); }
    const along = new THREE.Vector3(0, 1, 0).cross(normal);
    if (along.lengthSq() < 1e-6) along.set(1, 0, 0);
    along.normalize();
    const down = along.clone().cross(normal);
    const add = (point: THREE.Vector3, raised: boolean) => {
      positions.push(point.x, point.y + (raised ? thickness : 0), point.z);
      uvs.push(point.dot(along), point.dot(down));
    };
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      if (i > 0 && i < points.length - 1) {
        [points[0], point, next].forEach(p => add(p, true));
        [points[0], next, point].forEach(p => add(p, false));
      }
      if (thickness > 0) {
        add(point, false); add(next, false); add(next, true);
        add(point, false); add(next, true); add(point, true);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

type ShapeProps = Required<Roof> & Partial<Limits> & { width: number; length: number; wallColor: string; wallMaterial?: MaterialId; covered?: Rect[] };

const NONE: Rect[] = [];

/** A raised wall or railing around a flat roof, left out where a neighbour or the floor above is. */
function RoofEdge({ edge, width, length, left = 5, right = 5, front = 5, back = 5, covered = NONE, wallColor, wallMaterial }: Omit<ShapeProps, "style" | "pitch" | "overhang" | "turn" | "material" | "color">) {
  const strips = useMemo(() => {
    const t = 0.14;
    const [w, l] = [width / 2, length / 2];
    const sides = [
      front && { x: -w, z: -l, width, length: t }, back && { x: -w, z: l - t, width, length: t },
      left && { x: -w, z: -l, width: t, length }, right && { x: w - t, z: -l, width: t, length },
    ].filter(strip => !!strip);
    return sides.flatMap(strip => cutOut(strip, covered));
  }, [width, length, left, right, front, back, covered]);
  const lines = useMemo(() => strips.map(({ x, z, width: w, length: l }): [number, number, number, number] =>
    (w >= l ? [x, z + l / 2, x + w, z + l / 2] : [x + w / 2, z, x + w / 2, z + l])), [strips]);
  if (edge === "none") return null;
  if (edge !== "parapet") return <group position={[0, 0.18, 0]}><Rails edges={lines} railing={edge} color={wallColor} /></group>;
  return strips.map(({ x, z, width: w, length: l }, i) => (
    <group key={i} position={[x + w / 2, 0.45, z + l / 2]}>
      <mesh geometry={boxGeometry(w, 0.9, l)} castShadow receiveShadow><SurfaceMaterial color={wallColor} material={wallMaterial} /></mesh>
      <mesh position={[0, 0.47, 0]} castShadow><boxGeometry args={[w + 0.06, 0.04, l + 0.06]} /><meshStandardMaterial color="#c9c7c1" roughness={0.6} /></mesh>
    </group>
  ));
}

function RoofShape({ style, pitch, overhang, turn, edge, material, color, width, length, left, right, front, back, wallColor, wallMaterial, covered }: ShapeProps) {
  const { covering, walls } = useMemo(() => {
    const shape = buildRoof({ style, pitch, overhang, turn }, width, length, { left, right, front, back });
    return { covering: slab(shape.covering, style === "flat" ? 0.18 : 0.1), walls: slab(shape.walls, 0) };
  }, [style, pitch, overhang, turn, width, length, left, right, front, back]);
  useEffect(() => () => { covering.dispose(); walls.dispose(); }, [covering, walls]);

  return (
    <>
      <mesh geometry={covering} castShadow receiveShadow>
        {material === "smooth" ? <SurfaceMaterial color={color} side={THREE.DoubleSide} /> : <PatternMaterial pattern={material} color={color} side={THREE.DoubleSide} />}
      </mesh>
      <mesh geometry={walls} castShadow receiveShadow>
        <SurfaceMaterial color={wallColor} material={wallMaterial} side={THREE.DoubleSide} />
      </mesh>
      <RoofEdge {...{ edge, width, length, left, right, front, back, covered, wallColor, wallMaterial }} />
    </>
  );
}

interface Roof3DProps {
  roof: Roof | undefined;
  width: number;
  length: number;
  limits?: Limits;
  wallColor: string;
  wallMaterial?: MaterialId;
  /** Parts of the roof with another floor on them, measured from the middle */
  covered?: Rect[];
}

/** Stands on the walls: place it at the middle of the house, at wall height. */
export function Roof3D({ roof, limits, ...rest }: Roof3DProps) {
  return <RoofShape {...roofSettings(roof)} {...limits} {...rest} />;
}
