"use client";

import { useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shadeColor } from "@/lib/color";
import type { Room, RoomData, WallSide } from "@/lib/design-context";
import { coveredShare, levelBase, levelCount, levelOf, roomRect, roomsOn, SLAB, storeyHeight } from "@/lib/levels";
import type { MaterialId } from "@/lib/materials";
import { itemBox, joinBoxes, type OutdoorItem } from "@/lib/outdoor";
import { itemElevation } from "@/lib/placement";
import { bounds, convexPieces, coverWithRects, innerPoint, intersect, isSquare, offset, rectCorners, subtractAll, type Point, type Rect } from "@/lib/polygon";
import type { Roof, RoofBase } from "@/lib/roofs";
import { floorArea, footprint, footprintPieces, outlineProblem, roomOutline, wallLine } from "@/lib/shape";
import { buildWalls, planLine, wallPieces, wallSides, type Opening, type Wall, type WallPiece } from "@/lib/walls";
import { Furniture3D } from "./Furniture3D";
import { Door, Window } from "./Openings3D";
import { boxGeometry, plateGeometry } from "./patterns";
import { Roof3D, ShapedRoof3D } from "./Roof3D";
import { LampContext } from "./Sky3D";
import { SurfaceMaterial } from "./SurfaceMaterial";

export type ViewMode = "inside" | "walk" | "outside";
type Vec3 = [number, number, number];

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
function orientation(side: WallSide, room: Room): { position: Vec3; turn: number; direction: 1 | -1 } {
  const { x, y, dir, normal, length } = wallLine(room, side);
  return {
    position: [x + (dir.x * length) / 2 - room.width / 2, 0, y + (dir.y * length) / 2 - room.length / 2],
    turn: Math.atan2(normal.x, normal.y),
    direction: dir.x * normal.y - dir.y * normal.x > 0 ? 1 : -1,
  };
}

const FACE = 6; // indices per side of a box
const INSIDE = 4; // which side of a box looks into the room

/** One shape for a whole wall, with the face towards the room as its first material. */
function wallGeometry(pieces: WallPiece[], wall: Wall, direction: 1 | -1, z: number) {
  if (!pieces.length) return null;
  const merged = mergeGeometries(pieces.map(({ start, end, bottom, top }) => {
    const box = boxGeometry(end - start, top - bottom, wall.depth, direction * ((start + end) / 2 - wall.length / 2), (bottom + top) / 2, z);
    const { mitre } = wall;
    if (!mitre || (start > 0.001 && end < wall.length - 0.001)) return box;
    // Slant the ends so the wall meets the next one at any angle
    const { position, uv, normal } = box.attributes;
    for (let i = 0; i < position.count; i++) {
      const face = position.getZ(i) > z ? "inner" : "outer";
      const atStart = position.getX(i) < (start + end) / 2 - wall.length / 2;
      if (atStart ? start > 0.001 : end < wall.length - 0.001) continue;
      const moved = position.getX(i) + mitre[atStart ? "start" : "end"][face];
      position.setX(i, moved);
      if (Math.abs(normal.getX(i)) < 0.5) uv.setX(i, moved);
    }
    return box;
  }));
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
  const { position: place, turn, direction } = orientation(wall.side, data.room);
  const line = planLine(data.room, wall.side);
  const along = (distance: number) => direction * (distance - wall.length / 2);
  const z = wall.shared ? wall.depth / 2 : -wall.depth / 2;
  const pieces = useMemo(() => wallPieces(wall), [wall]);
  const stubs = useMemo(() => wallPieces(wall, STUB_HEIGHT), [wall]);

  // In the inside view, walls between the camera and the room drop out of the way
  useFrame(({ camera }) => {
    if (!full.current) return;
    if (!cutaway) { full.current.visible = true; return; }
    const behind = (camera.position.x - line.x) * line.normal.x + (camera.position.z - line.y) * line.normal.y < 0;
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
          {pieces.map((piece, index) => {
            // Reach right into the corners, or sunlight slips through them
            const start = piece.start < 0.001 && wall.mitre ? Math.min(wall.mitre.start.outer, wall.mitre.start.inner, 0) : piece.start;
            const end = piece.end > wall.length - 0.001 && wall.mitre ? wall.length + Math.max(wall.mitre.end.outer, wall.mitre.end.inner, 0) : piece.end;
            return <Shade key={index} size={[end - start, piece.top - piece.bottom, wall.depth * 0.9]} position={[along((start + end) / 2), (piece.bottom + piece.top) / 2, z]} />;
          })}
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

/** A room's corners including its outside walls. */
function outerCorners(room: Room, walls: Record<WallSide, Wall>): Point[] {
  return room.outline ? offset(footprint(room), wallSides(room).map(side => wallReach(walls[side]))) : rectCorners(outerRect(room, walls));
}

const roofBase = (room: Room, walls: Record<WallSide, Wall>): RoofBase => ({
  corners: outerCorners(room, walls),
  // The corners of a rectangle start with its top wall and go round clockwise
  open: (room.outline ? wallSides(room) : (["front", "right", "back", "left"] as const)).map(side => !walls[side].shared),
});

function usePlates(pieces: Point[][], top: number, thickness: number) {
  const geometry = useMemo(() => (pieces.length ? mergeGeometries(pieces.map(piece => plateGeometry(piece, top - thickness, top))) : null), [pieces, top, thickness]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return geometry;
}

/** A flat layer of floor made of convex pieces, placed in plan coordinates. */
function Layer({ pieces, top, thickness, color, material }: { pieces: Point[][]; top: number; thickness: number; color: string; material?: MaterialId }) {
  const geometry = usePlates(pieces, top, thickness);
  return geometry && <mesh geometry={geometry} castShadow receiveShadow><SurfaceMaterial color={color} material={material} /></mesh>;
}

/** Blocks the sun over a room of any shape, without being seen. */
function ShadePlate({ pieces, top }: { pieces: Point[][]; top: number }) {
  const geometry = usePlates(pieces, top, 0.06);
  return geometry && <mesh geometry={geometry} castShadow><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>;
}

/** Rectangles that cover what stands on a roof. */
const asRects = (corners: Point[]): Rect[] => {
  if (isSquare(corners)) return coverWithRects(convexPieces(corners), 0);
  const { left, top, right, bottom } = bounds(corners);
  return [{ x: left, z: top, width: right - left, length: bottom - top }];
};

/** The roof of a room with its own corners. */
function OutlineRoof({ data, walls, above }: { data: RoomData; walls: Record<WallSide, Wall>; above: Point[][] }) {
  const { room } = data;
  const { height, roof, wallColor, facadeColor, facadeMaterial, wallMaterial, shade } = room;
  const bases = useMemo(() => [roofBase(room, walls)], [room, walls]);
  const under = above.length > 0;
  const fitted = useMemo((): Roof | undefined => (under ? { ...roof, style: roof?.style === "none" ? "none" : "flat" } : roof), [under, roof]);
  return (
    <group position={[0, height, 0]}>
      <ShapedRoof3D roof={fitted} bases={bases} covered={above} wallColor={shadeColor(facadeColor ?? wallColor, shade)} wallMaterial={facadeMaterial ?? wallMaterial} />
    </group>
  );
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
  // Houses made only of rectangles keep one rectangular roof around them all
  const bases = useMemo(() => (rooms.some(({ room }) => room.outline) ? rooms.map(data => roofBase(data.room, buildWalls(data, rooms))) : null), [rooms]);
  const box = joinBoxes(rooms.map(data => {
    const rect = outerRect(data.room, buildWalls(data, rooms));
    return { left: rect.x, top: rect.z, right: rect.x + rect.width, bottom: rect.z + rect.length };
  }));
  const { wallColor, facadeColor, facadeMaterial, wallMaterial, shade } = rooms[0].room;
  if (bases) {
    return (
      <group position={[0, Math.max(...rooms.map(({ room }) => room.height)), 0]}>
        <ShapedRoof3D roof={roof} bases={bases} wallColor={shadeColor(facadeColor ?? wallColor, shade)} wallMaterial={facadeMaterial ?? wallMaterial} />
      </group>
    );
  }
  return (
    <group position={[(box.left + box.right) / 2, Math.max(...rooms.map(({ room }) => room.height)), (box.top + box.bottom) / 2]}>
      <Roof3D roof={roof} width={box.right - box.left} length={box.bottom - box.top} wallColor={shadeColor(facadeColor ?? wallColor, shade)} wallMaterial={facadeMaterial ?? wallMaterial} />
    </group>
  );
}

const TRAY = { edge: 0.45, drop: 0.16 };

/** The ceiling, with a glowing strip around the raised middle of a tray ceiling. */
function Ceiling3D({ room, shade }: { room: Room; shade: number }) {
  const { width, length, height, ceiling } = room;
  const lamps = useContext(LampContext);
  const { style = "flat", color = "#f7f5f0", material, glow } = ceiling ?? {};
  const { whole, ring, strips } = useMemo(() => {
    const corners = roomOutline(room).map(p => ({ x: p.x - width / 2, y: p.y - length / 2 }));
    const whole = convexPieces(corners);
    const raised = offset(corners, -TRAY.edge);
    // Rooms with narrow parts have no space for a raised middle
    if (Math.min(width, length) <= TRAY.edge * 3 || (room.outline && outlineProblem(raised))) return { whole, ring: null, strips: [] };
    const strips = raised.map((a, i) => {
      const b = raised[(i + 1) % raised.length];
      return { x: (a.x + b.x) / 2, z: (a.y + b.y) / 2, long: Math.hypot(b.x - a.x, b.y - a.y), turn: -Math.atan2(b.y - a.y, b.x - a.x) };
    }).sort((a, b) => b.long - a.long);
    return { whole, ring: subtractAll(whole, convexPieces(raised)), strips };
  }, [room, width, length]);
  const tray = style === "tray" && ring;
  const tone = shadeColor(color, shade);
  const strength = 0.7 + lamps * 1.6;
  return (
    <>
      <Layer pieces={whole} top={height + 0.05} thickness={0.05} color={tone} material={material} />
      {tray && <Layer pieces={tray} top={height - TRAY.drop + 0.06} thickness={0.06} color={tone} material={material} />}
      {tray && glow && strips.map(({ long, x, z, turn }, i) => (
        <group key={i} position={[x, height - TRAY.drop + 0.075, z]} rotation={[0, turn, 0]}>
          <mesh><boxGeometry args={[long, 0.02, 0.03]} /><meshStandardMaterial color={glow} emissive={glow} emissiveIntensity={strength * 2} toneMapped={false} /></mesh>
          {i < 4 && <pointLight position={[0, 0, 0.12]} color={glow} intensity={strength * 0.9} distance={4} decay={1.6} />}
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
  const floor = useMemo(() => subtractAll(footprintPieces(room), holes.map(rectCorners)), [room, holes]);
  const slab = useMemo(() => (upper ? subtractAll(convexPieces(outerCorners(room, walls)), holes.map(rectCorners)) : []), [upper, room, walls, holes]);
  // Lights and shade follow the shape of the room
  const { lamp, cover } = useMemo(() => {
    if (!room.outline) return { lamp: { x: 0, z: 0 }, cover: null };
    const middle = innerPoint(room.outline);
    return { lamp: { x: middle.x - width / 2, z: middle.y - length / 2 }, cover: convexPieces(offset(room.outline, 0.15).map(p => ({ x: p.x - width / 2, y: p.y - length / 2 }))) };
  }, [room, width, length]);
  const outside = shadeColor(facadeColor ?? wallColor, shade);
  const glowing = data.furniture.filter(item => LAMPS.includes(item.type)).slice(0, lamps).map(item => item.id);

  return (
    <>
      <Layer pieces={slab} top={-0.004} thickness={SLAB - 0.004} color={outside} material={facadeMaterial ?? wallMaterial} />
      <Layer pieces={floor} top={0} thickness={upper ? 0.03 : 0.1} color={shadeColor(floorColor, shade)} material={floorMaterial} />
      <group position={[(position?.x ?? 0) + width / 2, 0, (position?.z ?? 0) + length / 2]}>
        {furnished && data.furniture.map(item => item.position && (
          <group key={item.id} position={[item.position.x - width / 2, 0, item.position.y - length / 2]}>
            <Furniture3D item={{ ...item, elevation: itemElevation(item, room), shade: shade + (item.shade ?? 0) }} />
            {glowing.includes(item.id) && <group position={[0, itemElevation(item, room) ?? 0, 0]}><LampGlow height={item.height} hanging={item.mount === "ceiling"} /></group>}
          </group>
        ))}
        {wallSides(room).map(side => {
          const color = shadeColor(wallColors?.[side] ?? wallColor, shade);
          const look: Look = { color, material: wallMaterials?.[side] ?? wallMaterial, facadeColor: facadeColor ? outside : color, facadeMaterial: facadeMaterial ?? wallMaterial };
          return <WallMesh key={side} wall={walls[side]} data={data} cutaway={cutaway} look={look} />;
        })}
        {!data.furniture.some(item => item.type === "ceiling-light") && <group position={[lamp.x, 0, lamp.z]}><CeilingLight height={height} size={room.outline ? Math.sqrt(floorArea(room)) * 1.2 : Math.max(width, length)} shines={shines} castShadow={shadows} /></group>}
        {ceiling && <Ceiling3D room={room} shade={shade} />}
        {cutaway && room.roof?.style !== "none" && cover && <ShadePlate pieces={cover} top={height + 0.07} />}
        {cutaway && room.roof?.style !== "none" && !cover && <Shade size={[width + 0.3, 0.06, length + 0.3]} position={[0, height + 0.04, 0]} />}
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
    const above = floors[index + 1]?.rooms.map(data => outerCorners(data.room, buildWalls(data, floors[index + 1].rooms))) ?? [];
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
          if (coveredShare(data, rooms) >= 0.99) return null;
          const own = convexPieces(outerCorners(data.room, walls));
          const over = above.filter(corners => convexPieces(corners).some(piece => own.some(part => intersect(part, piece))));
          if (data.room.outline) return <OutlineRoof key={data.id} data={data} walls={walls} above={over} />;
          return <RoomRoof key={data.id} data={data} walls={walls} above={over.flatMap(asRects)} />;
        })}
        {!inside && wholeRoof && <WholeRoof rooms={floor.rooms} roof={roof} />}
      </group>
    );
  });
}
