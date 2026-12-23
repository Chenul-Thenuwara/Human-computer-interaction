import type { Design, Room, RoomData } from "./design-context";

/** A room whose corners can't be read is shown as a rectangle. */
function withoutBrokenOutline(room: Room): Room {
  if (room.outline === undefined || (Array.isArray(room.outline) && room.outline.length >= 3 && room.outline.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.y)))) return room;
  const rectangle = { ...room };
  delete rectangle.outline;
  return rectangle;
}

/** Upgrades single-room designs and makes sure every room has a position. */
export function normalizeDesign(design: Design): Design {
  const { room, furniture, ...rest } = design;
  const rooms: RoomData[] = design.rooms?.length ? design.rooms : [{
    id: 'default',
    name: 'Main Room',
    room: room || { width: 5, length: 4, height: 2.7, wallColor: '#354840', floorColor: '#D4A574' },
    furniture: furniture || [],
  }];

  return {
    ...rest,
    rooms: rooms.map((r, index) => ({
      ...r,
      // Offset default positions so rooms don't all stack
      room: { ...withoutBrokenOutline(r.room), position: r.room.position || { x: index * 6, z: 0 } },
    })),
  };
}
