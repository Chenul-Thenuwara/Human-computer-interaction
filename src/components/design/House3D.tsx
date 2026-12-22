"use client";

import { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shadeColor } from "@/lib/color";
import type { Room, RoomData, WallSide } from "@/lib/design-context";
import { coveredShare, cutOut, levelBase, levelCount, levelOf, roomRect, roomsOn, SLAB, storeyHeight } from "@/lib/levels";
import type { MaterialId } from "@/lib/materials";
import { itemBox, joinBoxes, type OutdoorItem } from "@/lib/outdoor";
import { itemElevation } from "@/lib/placement";
import type { Roof } from "@/lib/roofs";
import { buildWalls, WALL_SIDES, wallPieces, type Opening, type Wall, type WallPiece } from "@/lib/walls";
import { Furniture3D } from "./Furniture3D";
import { Door, Window } from "./Openings3D";
import { boxGeometry } from "./patterns";
import { Roof3D } from "./Roof3D";
import { LampContext } from "./Sky3D";
import { SurfaceMaterial } from "./SurfaceMaterial";

export type ViewMode = "inside" | "walk" | "outside";
type Vec3 = [number, number, number];
interface Rect { x: number; z: number; width: number; length: number }

const STUB_HEIGHT = 0.08;
/** Every light slows the view down, so only this many shine at once. The rest still glow. */
const MAX_LIGHTS = 8;
/** Graphics cards can only look up a few shadows per surface. */
const MAX_LIGHT_SHADOWS = 2;
/** Beyond this many items, only the lowest floors are furnished when seen from outside. */
const MAX_FURNISHED = 150;
const LAMPS = ["table-lamp", "floor-lamp", "ceiling-light", "wall-light"];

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
function CeilingLight({ height, size, shines, castShadow }: { height: number; size: number; shines: boolean; castShadow: boolean }) {
  const lamps = useContext(LampContext);
  return (
    <group position={[0, height - 0.12, 0]}>
      <mesh>
        <sphereGeometry args={[0.12, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#fff7e6" emissive="#ffd9a0" emissiveIntensity={lamps * 2.5} />
      </mesh>
      {shines && lamps > 0 && (
        <pointLight position={[0, -0.2, 0]} color="#ffd2a0" intensity={lamps * Math.min(size, 8) * 3} distance={size * 3} decay={1.8} castShadow={castShadow} shadow-mapSize={[512, 512]} shadow-bias={-0.004} />
      )}
    </group>
  );
}

/** The warm light of a lamp the designer placed. */
function LampGlow({ height, hanging }: { height: number; hanging: boolean }) {
  const lamps = useContext(LampContext);
  return lamps > 0 && <pointLight position={[0, height * (hanging ? 0.2 : 0.85), 0.05]} color="#ffc583" intensity={lamps * 3.5} distance={6} decay={1.8} />;
}

/** How to stand each wall up: which way it faces, and whether distance along it runs backwards. */
function orientation(side: WallSide, width: number, length: number): { position: Vec3; turn: number; direction: 1 | -1 } {
  if (side === "front") return { position: [0, 0, -length / 2], turn: 0, direction: 1 };
  if (side === "back") return { position: [0, 0, length / 2], turn: Math.PI, direction: -1 };
  if (side === "left") return { position: [-width / 2, 0, 0], turn: Math.PI / 2, direction: -1 };
  return { position: [width / 2, 0, 0], turn: -Math.PI / 2, direction: 1 };
}

const FACE = 6; // indices per side of a box
const INSIDE = 4; // which side of a box looks into the room

/** One shape for a whole wall, with the face towards the room as its first material. */
function wallGeometry(pieces: WallPiece[], wall: Wall, direction: 1 | -1, z: number) {
  if (!pieces.length) return null;
  const merged = mergeGeometries(pieces.map(({ start, end, bottom, top }) =>
    boxGeometry(end - start, top - bottom, wall.depth, direction * ((start + end) / 2 - wall.length / 2), (bottom + top) / 2, z)));
  const index = Array.from(merged.index!.array);
  const inside: number[] = [];
  const outside: number[] = [];
  for (let i = 0; i < index.length; i += FACE) ((i / FACE) % 6 === INSIDE ? inside : outside).push(...index.slice(i, i + FACE));
  merged.setIndex([...inside, ...outside]);
  merged.clearGroups();
  merged.addGroup(0, inside.length, 0);
  merged.addGroup(inside.length, outside.length, 1);
  return merged;
}

interface Look { color: string; material?: MaterialId; facadeColor: string; facadeMaterial?: MaterialId }

function WallShape({ pieces, wall, direction, z, look }: { pieces: WallPiece[]; wall: Wall; direction: 1 | -1; z: number; look: Look }) {
  const geometry = useMemo(() => wallGeometry(pieces, wall, direction, z), [pieces, wall, direction, z]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <SurfaceMaterial attach="material-0" color={look.color} material={look.material} />
      <SurfaceMaterial attach="material-1" color={look.facadeColor} material={look.facadeMaterial} />
    </mesh>
  );
}

function WallMesh({ wall, data, look, cutaway }: { wall: Wall; data: RoomData; look: Look; cutaway: boolean }) {
  const full = useRef<THREE.Group>(null);
  const stub = useRef<THREE.Group>(null);
  const { width, length, position } = data.room;
  const { position: place, turn, direction } = orientation(wall.side, width, length);
  const along = (distance: number) => direction * (distance - wall.length / 2);
  const z = wall.shared ? wall.depth / 2 : -wall.depth / 2;
  const pieces = useMemo(() => wallPieces(wall), [wall]);
  const stubs = useMemo(() => wallPieces(wall, STUB_HEIGHT), [wall]);

  // In the inside view, walls between the camera and the room drop out of the way
  useFrame(({ camera }) => {
    if (!full.current) return;
    if (!cutaway) { full.current.visible = true; return; }
    const x = position?.x ?? 0;
    const depth = position?.z ?? 0;
    const behind = {
      front: camera.position.z < depth,
      back: camera.position.z > depth + length,
      left: camera.position.x < x,
      right: camera.position.x > x + width,
    }[wall.side];
    full.current.visible = !behind;
    if (stub.current) stub.current.visible = behind;
  });

  const fitting = (opening: Opening) => {
    if (!opening.feature || opening.feature.type === "opening") return null;
    const { id, type, style, color } = opening.feature;
    const Fitting = type === "door" ? Door : Window;
    // Sits across the whole wall, so in a shared wall it is centred on the boundary
    const depth = wall.shared ? wall.depth * 2 : wall.depth;
    return (
      <group key={id} position={[along((opening.start + opening.end) / 2), (opening.bottom + opening.top) / 2, wall.shared ? 0 : z]} rotation={[0, 0, 0]}>
        <Fitting width={opening.end - opening.start} height={opening.top - opening.bottom} depth={depth} style={style} color={color} />
      </group>
    );
  };

  return (
    <group position={place} rotation={[0, turn, 0]}>
      <group ref={full}>
        <WallShape pieces={pieces} wall={wall} direction={direction} z={z} look={look} />
        {wall.openings.map(fitting)}
      </group>
      {cutaway && (
        <>
          {pieces.map((piece, index) => (
            <Shade key={index} size={[piece.end - piece.start, piece.top - piece.bottom, wall.depth * 0.9]} position={[along((piece.start + piece.end) / 2), (piece.bottom + piece.top) / 2, z]} />
          ))}
          {wall.openings.filter(({ feature }) => feature?.type === "door" && !["glass", "sliding"].includes(feature.style ?? "")).map(({ start, end, bottom, top }) => (
            <Shade key={start} size={[end - start, top - bottom, 0.04]} position={[along((start + end) / 2), (bottom + top) / 2, wall.shared ? 0 : z]} />
          ))}
          <group ref={stub} visible={false}><WallShape pieces={stubs} wall={wall} direction={direction} z={z} look={look} /></group>
        </>
      )}
    </group>
  );
}

/** How far a room reaches past its inside edge on each side. */
const wallReach = (wall: Wall) => (wall.shared ? 0 : wall.depth);

/** A room's rectangle including its outside walls. */
function outerRect(room: Room, walls: Record<WallSide, Wall>): Rect {
  const { x, z, width, length } = roomRect(room);
  const [left, right, front, back] = [walls.left, walls.right, walls.front, walls.back].map(wallReach);
  return { x: x - left, z: z - front, width: width + left + right, length: length + front + back };
}

/** A flat layer of floor made of rectangles, placed in plan coordinates. */
function Layer({ rects, top, thickness, color, material }: { rects: Rect[]; top: number; thickness: number; color: string; material?: MaterialId }) {
  const geometry = useMemo(
    () => (rects.length ? mergeGeometries(rects.map(r => boxGeometry(r.width, thickness, r.length, r.x + r.width / 2, top - thickness / 2, r.z + r.length / 2))) : null),
    [rects, top, thickness],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry && <mesh geometry={geometry} castShadow receiveShadow><SurfaceMaterial color={color} material={material} /></mesh>;
}

function RoomRoof({ data, walls, above }: { data: RoomData; walls: Record<WallSide, Wall>; above: Rect[] }) {
  const { height, roof, wallColor, facadeColor, facadeMaterial, wallMaterial, shade } = data.room;
  const rect = outerRect(data.room, walls);
  const limit = (wall: Wall) => (wall.shared ? 0 : 5);
  const centre = { x: rect.x + rect.width / 2, z: rect.z + rect.length / 2 };
  return (
    <group position={[centre.x, height, centre.z]}>
      <Roof3D
        // A sloping roof can't fit under the floor above
        roof={above.length ? { ...roof, style: roof?.style === "none" ? "none" : "flat" } : roof}
        width={rect.width} length={rect.length} wallColor={shadeColor(facadeColor ?? wallColor, shade)} wallMaterial={facadeMaterial ?? wallMaterial}
        limits={{ left: limit(walls.left), right: limit(walls.right), front: limit(walls.front), back: limit(walls.back) }}
        covered={above.map(r => ({ ...r, x: r.x - centre.x, z: r.z - centre.z }))}
      />
    </group>
  );
}

function WholeRoof({ rooms, roof }: { rooms: RoomData[]; roof: Roof }) {
  const box = joinBoxes(rooms.map(data => {
    const rect = outerRect(data.room, buildWalls(data, rooms));
    return { left: rect.x, top: rect.z, right: rect.x + rect.width, bottom: rect.z + rect.length };
  }));
  const { wallColor, facadeColor, facadeMaterial, wallMaterial, shade } = rooms[0].room;
  return (
    <group position={[(box.left + box.right) / 2, Math.max(...rooms.map(({ room }) => room.height)), (box.top + box.bottom) / 2]}>
      <Roof3D roof={roof} width={box.right - box.left} length={box.bottom - box.top} wallColor={shadeColor(facadeColor ?? wallColor, shade)} wallMaterial={facadeMaterial ?? wallMaterial} />
    </group>
  );
}

const TRAY = { edge: 0.45, drop: 0.16 };

/** The ceiling, with a glowing strip around the raised middle of a tray ceiling. */
function Ceiling3D({ room: { width, length, height, ceiling }, shade }: { room: Room; shade: number }) {
  const lamps = useContext(LampContext);
  const { style = "flat", color = "#f7f5f0", material, glow } = ceiling ?? {};
  const tray = style === "tray" && Math.min(width, length) > TRAY.edge * 3;
  const rects = useMemo(() => {
    const whole = { x: -width / 2, z: -length / 2, width, length };
    return { whole: [whole], ring: cutOut(whole, [{ x: whole.x + TRAY.edge, z: whole.z + TRAY.edge, width: width - TRAY.edge * 2, length: length - TRAY.edge * 2 }]) };
  }, [width, length]);
  const tone = shadeColor(color, shade);
  const [w, l] = [width - TRAY.edge * 2, length - TRAY.edge * 2];
  const strength = 0.7 + lamps * 1.6;
  return (
    <>
      <Layer rects={rects.whole} top={height + 0.05} thickness={0.05} color={tone} material={material} />
      {tray && <Layer rects={rects.ring} top={height - TRAY.drop + 0.06} thickness={0.06} color={tone} material={material} />}
      {tray && glow && ([[w, 0, -l / 2], [w, 0, l / 2], [l, -w / 2, 0], [l, w / 2, 0]] as const).map(([long, x, z]) => (
        <group key={`${x},${z}`} position={[x, height - TRAY.drop + 0.075, z]}>
          <mesh><boxGeometry args={x ? [0.03, 0.02, long] : [long, 0.02, 0.03]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={strength * 2} toneMapped={false} /></mesh>
          <pointLight position={[-Math.sign(x) * 0.12, 0, -Math.sign(z) * 0.12]} color={glow} intensity={strength * 0.9} distance={4} decay={1.6} />
        </group>
      ))}
    </>
  );
}

interface RoomProps {
  data: RoomData;
  /** Rooms on the same floor */
  beside: RoomData[];
  /** Stairwells coming up from the floor below */
  holes: Rect[];
  cutaway: boolean;
  /** Seen from below, when walking through */
  ceiling: boolean;
  furnished: boolean;
  shines: boolean;
  /** Whether its light throws shadows */
  shadows: boolean;
  lamps: number;
}

function Room3D({ data, beside, holes, cutaway, ceiling, furnished, shines, shadows, lamps }: RoomProps) {
  const { room } = data;
  const { width, length, height, wallColor, wallColors, wallMaterial, wallMaterials, facadeMaterial, facadeColor, floorColor, floorMaterial, position, shade = 0 } = room;
  const walls = useMemo(() => buildWalls(data, beside), [data, beside]);
  const upper = levelOf(room) > 0;
  const floor = useMemo(() => cutOut(roomRect(room), holes), [room, holes]);
  const slab = useMemo(() => (upper ? cutOut(outerRect(room, walls), holes) : []), [upper, room, walls, holes]);
  const outside = shadeColor(facadeColor ?? wallColor, shade);
  const glowing = data.furniture.filter(item => LAMPS.includes(item.type)).slice(0, lamps).map(item => item.id);

  return (
    <>
      <Layer rects={slab} top={-0.004} thickness={SLAB - 0.004} color={outside} material={facadeMaterial ?? wallMaterial} />
      <Layer rects={floor} top={0} thickness={upper ? 0.03 : 0.1} color={shadeColor(floorColor, shade)} material={floorMaterial} />
      <group position={[(position?.x ?? 0) + width / 2, 0, (position?.z ?? 0) + length / 2]}>
        {furnished && data.furniture.map(item => item.position && (
          <group key={item.id} position={[item.position.x - width / 2, 0, item.position.y - length / 2]}>
            <Furniture3D item={{ ...item, elevation: itemElevation(item, room), shade: shade + (item.shade ?? 0) }} />
            {glowing.includes(item.id) && <group position={[0, itemElevation(item, room) ?? 0, 0]}><LampGlow height={item.height} hanging={item.mount === "ceiling"} /></group>}
          </group>
        ))}
        {WALL_SIDES.map(side => {
          const color = shadeColor(wallColors?.[side] ?? wallColor, shade);
          const look: Look = { color, material: wallMaterials?.[side] ?? wallMaterial, facadeColor: facadeColor ? outside : color, facadeMaterial: facadeMaterial ?? wallMaterial };
          return <WallMesh key={side} wall={walls[side]} data={data} cutaway={cutaway} look={look} />;
        })}
        {!data.furniture.some(item => item.type === "ceiling-light") && <CeilingLight height={height} size={Math.max(width, length)} shines={shines} castShadow={shadows} />}
        {ceiling && <Ceiling3D room={room} shade={shade} />}
        {cutaway && room.roof?.style !== "none" && <Shade size={[width + 0.3, 0.06, length + 0.3]} position={[0, height + 0.04, 0]} />}
      </group>
    </>
  );
}

interface House3DProps { rooms: RoomData[]; roof?: Roof; outdoor?: OutdoorItem[]; mode: ViewMode; level: number }

/** Inside shows one floor opened up, standing on the floors below. Outside shows the whole building. */
export function House3D({ rooms, roof, outdoor, mode, level }: House3DProps) {
  const inside = mode !== "outside";
  const top = levelCount(rooms) - 1;
  const itemCount = rooms.reduce((sum, { furniture }) => sum + furniture.length, 0);
  const floors = useMemo(() => Array.from({ length: top + 1 }, (_, floor) => {
    const storey = storeyHeight(rooms, floor) - SLAB;
    return {
      base: levelBase(rooms, floor),
      // Walls reach the floor above, even in lower rooms
      rooms: roomsOn(rooms, floor).map(data => (coveredShare(data, rooms) > 0.5 ? { ...data, room: { ...data.room, height: storey } } : data)),
      holes: (outdoor ?? []).filter(item => item.kind === "structure" && item.style === "stairs" && levelOf(item) === floor - 1).map(item => {
        const box = itemBox(item);
        return { x: box.left, z: box.top, width: box.right - box.left, length: box.bottom - box.top };
      }),
    };
  }), [rooms, outdoor, top]);

  return floors.map((floor, index) => {
    if (inside && index > level) return null;
    const open = inside && index === level;
    const cutaway = open && mode === "inside";
    const above = floors[index + 1]?.rooms.map(data => outerRect(data.room, buildWalls(data, floors[index + 1].rooms))) ?? [];
    const wholeRoof = index === top && roof;
    return (
      <group key={index} position={[0, floor.base, 0]}>
        {floor.rooms.map((data, i) => (
          <Room3D
            key={data.id} data={data} beside={floor.rooms} holes={floor.holes} cutaway={cutaway} ceiling={open && !cutaway}
            furnished={open || (!inside && (index < 2 || itemCount <= MAX_FURNISHED))}
            shines={(open || (!inside && index === 0)) && i < MAX_LIGHTS / 2} shadows={open && i < MAX_LIGHT_SHADOWS} lamps={open && i < MAX_LIGHTS / 2 ? 1 : 0}
          />
        ))}
        {(!inside || index < level) && !wholeRoof && floor.rooms.map(data => {
          const walls = buildWalls(data, floor.rooms);
          const rect = outerRect(data.room, walls);
          const over = above.filter(r => cutOut(rect, [r])[0] !== rect);
          return coveredShare(data, rooms) < 0.99 && <RoomRoof key={data.id} data={data} walls={walls} above={over} />;
        })}
        {!inside && wholeRoof && <WholeRoof rooms={floor.rooms} roof={roof} />}
      </group>
    );
  });
}
