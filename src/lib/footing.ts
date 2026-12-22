import type { RoomData } from "./design-context";
import { levelBase, levelCount, levelOf, roomsOn } from "./levels";
import { itemBox, type OutdoorItem, type Structure } from "./outdoor";
import { contains, offset, type Point } from "./polygon";
import { footprint } from "./shape";
import { isBlocked, SHOULDER, wallBlocks, type WallBlock } from "./walk";

/** Highest step someone takes without stairs, and the space they need above it. */
const STEP = 0.4;
const HEAD = 1.75;
/** Doorways and balcony edges lie a little outside the rooms. */
const SILL = 0.35;
export const LIFT = { wall: 0.07, door: 1 };

interface Area { left: number; top: number; right: number; bottom: number }
/** Something to stand on or bump into, with its height at each point. */
interface Solid { holds: (p: Point) => boolean; bottom: (p: Point) => number; top: (p: Point) => number }
export interface World { rooms: RoomData[]; bases: number[]; walls: WallBlock[][]; floors: ((p: Point) => boolean)[]; steps: Solid[]; solids: Solid[]; lifts: { level: number; area: Area }[] }

const grow = ({ left, top, right, bottom }: Area, by: number): Area => ({ left: left - by, top: top - by, right: right + by, bottom: bottom + by });
const within = (area: Area) => (p: Point) => p.x >= area.left && p.x <= area.right && p.y >= area.top && p.y <= area.bottom;

/** A point measured from a part's middle, as if the part wasn't turned. Stairs and lifts open towards -y. */
function unturned(item: Structure, p: Point): Point {
  const [x, y] = [p.x - item.x - item.width / 2, p.y - item.z - item.length / 2];
  return [{ x, y }, { x: y, y: -x }, { x: -x, y: -y }, { x: -y, y: x }][item.turn % 4];
}
const unturnedSize = ({ turn, width, length }: Structure) => (turn % 2 ? { w: length, l: width } : { w: width, l: length });

/** Whether a point is in a lift's walls, leaving its doorway free. */
function inLiftWall(item: Structure, p: Point) {
  const { x, y } = unturned(item, p);
  const { w, l } = unturnedSize(item);
  const [across, along] = [w / 2 - Math.abs(x), l / 2 - Math.abs(y)];
  if (across < -SHOULDER || along < -SHOULDER) return false;
  const reach = LIFT.wall + SHOULDER * 0.7;
  const doorway = y < 0 && Math.abs(x) < LIFT.door / 2 - SHOULDER * 0.6;
  return across < reach || (along < reach && !doorway);
}

/** Everything that decides where someone can walk in a design. */
export function buildWorld(rooms: RoomData[], outdoor: OutdoorItem[] = []): World {
  const bases = Array.from({ length: levelCount(rooms) }, (_, level) => levelBase(rooms, level));
  const parts = outdoor.filter((item): item is Structure => item.kind === "structure" && levelOf(item) < bases.length);
  const baseOf = (item: Structure) => bases[levelOf(item)] + (item.base ?? 0);
  const stairs = parts.filter(item => item.style === "stairs");
  const climb = (item: Structure) => (p: Point) => {
    const { l } = unturnedSize(item);
    return baseOf(item) + item.height * Math.min(Math.max((l / 2 - unturned(item, p).y) / l, 0), 1);
  };
  const flights = stairs.map((item): Solid => ({ holds: within(itemBox(item)), top: climb(item), bottom: p => climb(item)(p) - 0.3 }));
  const slabs = parts.filter(item => item.style === "slab").map((item): Solid => ({ holds: within(itemBox(item)), bottom: () => baseOf(item), top: () => baseOf(item) + item.height }));
  const posts = parts.filter(item => ["block", "column", "screen"].includes(item.style))
    .map((item): Solid => ({ holds: within(grow(itemBox(item), SHOULDER)), bottom: () => baseOf(item), top: () => baseOf(item) + item.height }));
  const lifts = parts.filter(item => item.style === "lift");
  const cabins = lifts.map((item): Solid => ({ holds: p => inLiftWall(item, p), bottom: () => baseOf(item), top: () => baseOf(item) + item.height }));

  const floors = bases.map((_, level) => {
    if (level === 0) return () => true;
    const inRooms = roomsOn(rooms, level).map(({ room }) => offset(footprint(room), SILL));
    // The flat roof of a room below makes a terrace
    const terraces = roomsOn(rooms, level - 1).filter(({ room }) => ["flat", undefined].includes(room.roof?.style)).map(({ room }) => footprint(room));
    const balconies = parts.filter(item => item.style === "balcony" && levelOf(item) === level).map(item => within(grow(itemBox(item), -0.12)));
    const wells = stairs.filter(item => levelOf(item) === level - 1).map(item => within(itemBox(item)));
    return (p: Point) => !wells.some(well => well(p)) && ([...inRooms, ...terraces].some(shape => contains(shape, p)) || balconies.some(balcony => balcony(p)));
  });
  return {
    rooms, bases, floors, steps: [...flights, ...slabs], solids: [...flights, ...slabs, ...posts, ...cabins],
    walls: bases.map((_, level) => wallBlocks(roomsOn(rooms, level))),
    lifts: lifts.map(item => ({ level: levelOf(item), area: grow(itemBox(item), -LIFT.wall) })),
  };
}

/** The floor someone is on. On stairs it changes as their eyes pass the floor above. */
export const levelAt = ({ bases }: World, height: number) => Math.max(0, bases.findLastIndex(base => base <= height + 1.5));

/** Height of the ground after a step to a point, or null when something is in the way. */
export function stepTo(world: World, height: number, x: number, z: number): number | null {
  const p = { x, y: z };
  const ways = [...world.bases.filter((_, level) => world.floors[level](p)), ...world.steps.filter(step => step.holds(p)).map(step => step.top(p))].filter(way => Math.abs(way - height) <= STEP);
  if (!ways.length) return null;
  const next = Math.max(...ways);
  if (world.solids.some(solid => solid.holds(p) && solid.bottom(p) < next + HEAD && solid.top(p) > next + STEP)) return null;
  // Feet, not eyes, decide which floor's walls are in the way
  const level = Math.max(0, world.bases.findLastIndex(base => base <= next + 0.6));
  return isBlocked(world.walls[level], x, z) ? null : next;
}

/** The floors the lift around someone goes to, or none when they aren't in one. */
export function liftStops({ lifts }: World, level: number, x: number, z: number): number[] {
  const p = { x, y: z };
  if (!lifts.some(lift => lift.level === level && within(lift.area)(p))) return [];
  return [...new Set(lifts.filter(lift => within(lift.area)(p)).map(lift => lift.level))].sort((a, b) => a - b);
}
