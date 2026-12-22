"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildRoof, roofSettings, type Limits, type Roof } from "@/lib/roofs";
import { patternTexture } from "./patterns";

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

type ShapeProps = Required<Roof> & Partial<Limits> & { width: number; length: number; wallColor: string };

function RoofShape({ style, pitch, overhang, turn, material, color, width, length, left, right, front, back, wallColor }: ShapeProps) {
  const { covering, walls } = useMemo(() => {
    const shape = buildRoof({ style, pitch, overhang, turn }, width, length, { left, right, front, back });
    return { covering: slab(shape.covering, style === "flat" ? 0.18 : 0.1), walls: slab(shape.walls, 0) };
  }, [style, pitch, overhang, turn, width, length, left, right, front, back]);
  useEffect(() => () => { covering.dispose(); walls.dispose(); }, [covering, walls]);

  return (
    <>
      <mesh geometry={covering} castShadow receiveShadow>
        <meshStandardMaterial
          key={material}
          color={color}
          map={material === "smooth" ? null : patternTexture(material)}
          roughness={material === "metal" ? 0.45 : 0.9}
          metalness={material === "metal" ? 0.35 : 0}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={walls} castShadow receiveShadow>
        <meshStandardMaterial color={wallColor} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

interface Roof3DProps {
  roof: Roof | undefined;
  width: number;
  length: number;
  limits?: Limits;
  wallColor: string;
}

/** Stands on the walls: place it at the middle of the house, at wall height. */
export function Roof3D({ roof, limits, ...rest }: Roof3DProps) {
  return <RoofShape {...roofSettings(roof)} {...limits} {...rest} />;
}
