"use client";

import { useContext, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RoomData, WallSide } from "@/lib/design-context";
import { shadeColor } from "@/lib/color";
import { buildWalls, WALL_SIDES, wallPieces, type Opening, type Wall, type WallPiece } from "@/lib/walls";
import { joinBoxes } from "@/lib/outdoor";
import type { Roof } from "@/lib/roofs";
import { Furniture3D } from "./Furniture3D";
import { Roof3D } from "./Roof3D";
import { LampContext } from "./Sky3D";

export type ViewMode = "inside" | "outside";
type Vec3 = [number, number, number];

const STUB_HEIGHT = 0.08;

function Block({ size, position, color, roughness = 0.9 }: { size: Vec3; position: Vec3; color: string; roughness?: number }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** Blocks light without being seen, so the cut-away view is still lit through its windows. */
function Shade({ size, position }: { size: Vec3; position: Vec3 }) {
  return (
    <mesh position={position} castShadow>
      <boxGeometry args={size} />
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

/** A ceiling light that comes on after dark. Only the first few cast shadows, to keep things smooth. */
function CeilingLight({ height, size, castShadow }: { height: number; size: number; castShadow: boolean }) {
  const lamps = useContext(LampContext);
  return (
    <group position={[0, height - 0.12, 0]}>
      <mesh>
        <sphereGeometry args={[0.12, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#fff7e6" emissive="#ffd9a0" emissiveIntensity={lamps * 2.5} />
      </mesh>
      {lamps > 0 && (
        <pointLight position={[0, -0.2, 0]} color="#ffd2a0" intensity={lamps * size * 3} distance={size * 3} decay={1.8} castShadow={castShadow} shadow-mapSize={[512, 512]} shadow-bias={-0.004} />
      )}
    </group>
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
  const lamps = useContext(LampContext);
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
        <meshStandardMaterial color="#bfe0ee" transparent opacity={0.28 + lamps * 0.25} emissive="#ffc987" emissiveIntensity={lamps * 0.8} roughness={0.05} metalness={0.1} depthWrite={false} />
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
      {wallPieces(wall).map((piece, index) => (
        <Shade key={index} size={[piece.end - piece.start, piece.top - piece.bottom, wall.depth * 0.9]} position={[along((piece.start + piece.end) / 2), (piece.bottom + piece.top) / 2, z]} />
      ))}
      {wall.openings.filter(({ feature }) => feature?.type === "door").map(({ start, end, bottom, top }) => (
        <Shade key={start} size={[end - start, top - bottom, 0.04]} position={[along((start + end) / 2), (bottom + top) / 2, wall.shared ? 0 : z]} />
      ))}
      <group ref={stub} visible={false}>{blocks(wallPieces(wall, STUB_HEIGHT))}</group>
    </group>
  );
}

/** How far a room reaches past its inside edge on each side, and whether its roof may overhang there. */
const wallReach = (wall: Wall) => (wall.shared ? 0 : wall.depth);

function RoomRoof({ data, walls }: { data: RoomData; walls: Record<WallSide, Wall> }) {
  const { width, length, height, roof, wallColor, shade } = data.room;
  const [left, right, front, back] = [walls.left, walls.right, walls.front, walls.back].map(wallReach);
  const limit = (wall: Wall) => (wall.shared ? 0 : 5);
  return (
    <group position={[(right - left) / 2, height, (back - front) / 2]}>
      <Roof3D
        roof={roof} width={width + left + right} length={length + front + back} wallColor={shadeColor(wallColor, shade)}
        limits={{ left: limit(walls.left), right: limit(walls.right), front: limit(walls.front), back: limit(walls.back) }}
      />
    </group>
  );
}

function WholeRoof({ rooms, roof }: { rooms: RoomData[]; roof: Roof }) {
  const box = joinBoxes(rooms.map(data => {
    const { width, length, position } = data.room;
    const walls = buildWalls(data, rooms);
    const x = position?.x ?? 0;
    const z = position?.z ?? 0;
    return { left: x - wallReach(walls.left), top: z - wallReach(walls.front), right: x + width + wallReach(walls.right), bottom: z + length + wallReach(walls.back) };
  }));
  const { wallColor, shade } = rooms[0].room;
  return (
    <group position={[(box.left + box.right) / 2, Math.max(...rooms.map(({ room }) => room.height)), (box.top + box.bottom) / 2]}>
      <Roof3D roof={roof} width={box.right - box.left} length={box.bottom - box.top} wallColor={shadeColor(wallColor, shade)} />
    </group>
  );
}

export function House3D({ rooms, roof, mode }: { rooms: RoomData[]; roof?: Roof; mode: ViewMode }) {
  const house = rooms.map((data, index) => {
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
        <CeilingLight height={data.room.height} size={Math.max(width, length)} castShadow={index < 4} />
        {mode === "inside" && data.room.roof?.style !== "none" && <Shade size={[width + 0.3, 0.06, length + 0.3]} position={[0, data.room.height + 0.04, 0]} />}
        {mode === "outside" && !roof && <RoomRoof data={data} walls={walls} />}
      </group>
    );
  });
  return <>{house}{mode === "outside" && roof && <WholeRoof rooms={rooms} roof={roof} />}</>;
}
