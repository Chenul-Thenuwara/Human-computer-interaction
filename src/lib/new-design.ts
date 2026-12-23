import { toPlacedItem } from "./catalog";
import type { Design, FurnitureItem, RoomData } from "./design-context";
import { MATERIALS } from "./materials";
import { normalizeDesign } from "./normalize-design";
import { createModel } from "./outdoor";
import { settle } from "./placement";

/** The room every design starts with. */
export const emptyRoom = (): RoomData => ({
  id: "default",
  name: "Main Room",
  room: { width: 5, length: 4, height: 2.7, wallColor: "#EDE8DF", floorColor: MATERIALS.laminate_floor_02.color, floorMaterial: "laminate_floor_02" },
  furniture: [],
});

export const UNTITLED = "Untitled Design";

/** Both dates are the same until a design is saved, which is how the editor tells them apart. */
export function newDesign(content: Pick<Design, "rooms"> & Partial<Design>): Design {
  const now = new Date().toISOString();
  return { name: UNTITLED, customerName: "", ...content, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
}

/** The same home as a new design. It isn't tied to the customer or the request it was made for. */
export function copyDesign(design: Design): Design {
  const { name, rooms, roof, outdoor, cover } = normalizeDesign(design);
  return newDesign({ rooms, roof, outdoor, cover, name: `${(name || UNTITLED).slice(0, 73)} (copy)` });
}

/** An empty room to try one piece in, big enough to walk around it. Garden pieces stand in front of the room. */
export function tryPiece(item: FurnitureItem, outside: boolean): Pick<Design, "rooms" | "outdoor" | "name"> {
  const data = emptyRoom();
  const { room } = data;
  room.width = Math.max(room.width, Math.ceil(item.width + 2));
  room.length = Math.max(room.length, Math.ceil(item.depth + 2));
  const name = item.name.slice(0, 80);
  if (outside) return { name, rooms: [data], outdoor: [createModel(item, crypto.randomUUID(), { x: room.width / 2, y: room.length + 1.5 + item.depth / 2 })] };
  const placed = toPlacedItem(item, crypto.randomUUID(), { x: room.width / 2, y: room.length / 2 });
  return { name, rooms: [{ ...data, furniture: [{ ...placed, ...settle(placed, item.mount === "wall" ? { x: room.width / 2, y: 0 } : placed.position!, room, []) }] }] };
}
