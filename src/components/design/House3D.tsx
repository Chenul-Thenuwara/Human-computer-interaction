"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RoomData, WallSide } from "@/lib/design-context";
import { shadeColor } from "@/lib/color";
import { buildWalls, WALL_SIDES, wallPieces, type Opening, type Wall, type WallPiece } from "@/lib/walls";
import { Furniture3D } from "./Furniture3D";

export type ViewMode = "inside" | "outside";
type Vec3 = [number, number, number];

const STUB_HEIGHT = 0.08;
export const DEFAULT_ROOF_COLOR = "#8a4b38";

function Block({ size, position, color, roughness = 0.9 }: { size: Vec3; position: Vec3; color: string; roughness?: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** Four bars around an opening. */
function Frame({ width, height, depth, bar, color, sill = true }: { width: number; height: number; depth: number; bar: number; color: string; sill?: boolean }) {
  return (
    <>
      <Block size={[bar, height, depth]} position={[-width / 2 + bar / 2, 0, 0]} color={color} roughness={0.5} />
      <Block size={[bar, height, depth]} position={[width / 2 - bar / 2, 0, 0]} color={color} roughness={0.5} />
      <Block size={[width, bar, depth]} position={[0, height / 2 - bar / 2, 0]} color={color} roughness={0.5} />
      {sill && <Block size={[width, bar, depth]} position={[0, -height / 2 + bar / 2, 0]} color={color} roughness={0.5} />}
    </>
  );
}

function Door({ width, height, depth }: { width: number; height: number; depth: number }) {
  const bar = 0.05;
  const leafWidth = width - bar * 2;
  const leafHeight = height - bar;
  const handle = leafWidth / 2 - 0.08;
  return (
    <>
      <Frame width={width} height={height} depth={depth + 0.03} bar={bar} color="#efe9df" sill={false} />
      <Block size={[leafWidth, leafHeight, 0.045]} position={[0, -bar / 2, 0]} color="#8b5e3c" roughness={0.6} />
      {[-1, 1].map(face => (
        <group key={face}>
          {[0.24, -0.24].map(y => (
            <Block key={y} size={[leafWidth * 0.7, leafHeight * 0.36, 0.012]} position={[0, leafHeight * y - bar / 2, face * 0.026]} color="#7a5133" roughness={0.6} />
          ))}
          <mesh position={[handle, -height / 2 + Math.min(1, height / 2), face * 0.06]} castShadow>
            <sphereGeometry args={[0.03, 16, 12]} />
            <meshStandardMaterial color="#c9a45c" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Window({ width, height, depth }: { width: number; height: number; depth: number }) {
  const bar = 0.05;
  const panes = Math.max(1, Math.round(width / 0.7));
  return (
    <>
      <Frame width={width} height={height} depth={depth + 0.03} bar={bar} color="#f4f1ea" />
      {Array.from({ length: panes - 1 }, (_, i) => (
        <Block key={i} size={[0.035, height, 0.05]} position={[-width / 2 + (width / panes) * (i + 1), 0, 0]} color="#f4f1ea" roughness={0.5} />
      ))}
      <Block size={[width + 0.1, 0.035, depth + 0.12]} position={[0, -height / 2, 0]} color="#f4f1ea" roughness={0.5} />
      <mesh>
        <boxGeometry args={[width - bar, height - bar, 0.012]} />
        <meshStandardMaterial color="#bfe0ee" transparent opacity={0.28} roughness={0.05} metalness={0.1} depthWrite={false} />
      </mesh>
    </>
  );
}

/** How to stand each wall up: which way it faces, and whether distance along it runs backwards. */
function orientation(side: WallSide, width: number, length: number): { position: Vec3; turn: number; direction: 1 | -1 } {
  if (side === "front") return { position: [0, 0, -length / 2], turn: 0, direction: 1 };
  if (side === "back") return { position: [0, 0, length / 2], turn: Math.PI, direction: -1 };
  if (side === "left") return { position: [-width / 2, 0, 0], turn: Math.PI / 2, direction: -1 };
  return { position: [width / 2, 0, 0], turn: -Math.PI / 2, direction: 1 };
}

function WallMesh({ wall, data, color, mode }: { wall: Wall; data: RoomData; color: string; mode: ViewMode }) {
  const full = useRef<THREE.Group>(null);
  const stub = useRef<THREE.Group>(null);
  const { width, length, position } = data.room;
  const { position: place, turn, direction } = orientation(wall.side, width, length);
  const along = (distance: number) => direction * (distance - wall.length / 2);
  const z = wall.shared ? wall.depth / 2 : -wall.depth / 2;

  // In the inside view, walls between the camera and the room drop out of the way
  useFrame(({ camera }) => {
    if (!full.current || !stub.current) return;
    const x = position?.x ?? 0;
    const depth = position?.z ?? 0;
    const behind = {
      front: camera.position.z < depth,
      back: camera.position.z > depth + length,
      left: camera.position.x < x,
      right: camera.position.x > x + width,
    }[wall.side];
    const visible = mode === "outside" || !behind;
    full.current.visible = visible;
    stub.current.visible = !visible;
  });

  const blocks = (pieces: WallPiece[]) => pieces.map((piece, index) => (
    <Block
      key={index}
      size={[piece.end - piece.start, piece.top - piece.bottom, wall.depth]}
      position={[along((piece.start + piece.end) / 2), (piece.bottom + piece.top) / 2, z]}
      color={color}
    />
  ));

  const fitting = (opening: Opening) => {
    if (!opening.feature || opening.feature.type === "opening") return null;
    const Fitting = opening.feature.type === "door" ? Door : Window;
    // Sits across the whole wall, so in a shared wall it is centred on the boundary
    const depth = wall.shared ? wall.depth * 2 : wall.depth;
    return (
      <group key={opening.feature.id} position={[along((opening.start + opening.end) / 2), (opening.bottom + opening.top) / 2, wall.shared ? 0 : z]}>
        <Fitting width={opening.end - opening.start} height={opening.top - opening.bottom} depth={depth} />
      </group>
    );
  };

  return (
    <group position={place} rotation={[0, turn, 0]}>
      <group ref={full}>
        {blocks(wallPieces(wall))}
        {wall.openings.map(fitting)}
      </group>
      <group ref={stub} visible={false}>{blocks(wallPieces(wall, STUB_HEIGHT))}</group>
    </group>
  );
}

function Roof({ data, walls }: { data: RoomData; walls: Record<WallSide, Wall> }) {
  const { width, length, height, roof = "flat", roofColor = DEFAULT_ROOF_COLOR } = data.room;
  const overhang = roof === "pitched" ? 0.3 : 0.12;
  const reach = (side: WallSide) => (walls[side].shared ? 0 : walls[side].depth + overhang);
  const left = -width / 2 - reach("left");
  const right = width / 2 + reach("right");
  const front = -length / 2 - reach("front");
  const back = length / 2 + reach("back");
  const spanX = right - left;
  const spanZ = back - front;
  const ridgeAlongX = spanX >= spanZ;
  const span = ridgeAlongX ? spanZ : spanX;
  const run = ridgeAlongX ? spanX : spanZ;

  const geometry = useMemo(() => {
    const triangle = new THREE.Shape();
    triangle.moveTo(-span / 2, 0);
    triangle.lineTo(span / 2, 0);
    triangle.lineTo(0, (span / 2) * Math.tan(Math.PI / 6));
    triangle.closePath();
    return new THREE.ExtrudeGeometry(triangle, { depth: run, bevelEnabled: false }).translate(0, 0, -run / 2);
  }, [span, run]);

  if (roof === "none") return null;
  const centre: Vec3 = [(left + right) / 2, height, (front + back) / 2];
  if (roof === "flat") {
    return <Block size={[spanX, 0.18, spanZ]} position={[centre[0], height + 0.09, centre[2]]} color={roofColor} />;
  }
  return (
    <mesh geometry={geometry} position={centre} rotation={[0, ridgeAlongX ? Math.PI / 2 : 0, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={roofColor} roughness={0.85} />
    </mesh>
  );
}

export function House3D({ rooms, mode }: { rooms: RoomData[]; mode: ViewMode }) {
  return rooms.map(data => {
    const { width, length, wallColor, wallColors, floorColor, position, shade = 0 } = data.room;
    const walls = buildWalls(data, rooms);
    return (
      <group key={data.id} position={[(position?.x ?? 0) + width / 2, 0, (position?.z ?? 0) + length / 2]}>
        <Block size={[width, 0.1, length]} position={[0, -0.05, 0]} color={shadeColor(floorColor, shade)} roughness={0.8} />
        {data.furniture.map(item => item.position && (
          <group key={item.id} position={[item.position.x - width / 2, 0, item.position.y - length / 2]}>
            <Furniture3D item={{ ...item, color: shadeColor(item.color, shade + (item.shade ?? 0)) }} />
          </group>
        ))}
        {WALL_SIDES.map(side => (
          <WallMesh key={side} wall={walls[side]} data={data} mode={mode} color={shadeColor(wallColors?.[side] ?? wallColor, shade)} />
        ))}
        {mode === "outside" && <Roof data={data} walls={walls} />}
      </group>
    );
  });
}
