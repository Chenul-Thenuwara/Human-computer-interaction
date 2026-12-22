import type { Design, RoomData } from "./design-context";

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
      room: { ...r.room, position: r.room.position || { x: index * 6, z: 0 } },
    })),
  };
}
