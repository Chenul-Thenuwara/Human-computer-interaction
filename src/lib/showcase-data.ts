import { isCover } from "./cover";
import type { Design, RoomData } from "./design-context";
import { toFirestoreData } from "./firestore-data";
import { normalizeDesign } from "./normalize-design";

/** The public copy of a design. It must never hold client details. */
export interface ShowcaseEntry {
  id: string;
  title: string;
  designerName: string;
  /** Missing in copies shared before designers had a page */
  designerId?: string;
  rooms: RoomData[];
  roof?: Design["roof"];
  outdoor?: Design["outdoor"];
  cover?: string;
  sharedAt: string;
}

/** A public copy as the 3D view wants it. */
export const entryToDesign = ({ id, title, rooms, roof, outdoor, sharedAt }: ShowcaseEntry): Design =>
  ({ id, name: title, customerName: "", rooms, roof, outdoor, createdAt: sharedAt, updatedAt: sharedAt });

/** Image hosts the site is allowed to load from. Keep in step with next.config.ts */
export const isTrustedImageUrl = (url: string) =>
  /^https:\/\/(firebasestorage\.googleapis\.com|images\.unsplash\.com)\//.test(url);

/** Only the store's own files may load on public pages, never links added to a design by hand. */
function isStoreAsset(url: string) {
  if (isTrustedImageUrl(url)) return true;
  return !url.startsWith("//") && !/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.includes("\\");
}

export function publicRooms(rooms: RoomData[]): RoomData[] {
  return rooms.map(({ id, name, room, furniture }) => ({
    id,
    name,
    room,
    furniture: furniture.map(item => {
      const copy = { ...item };
      if (copy.modelUrl && !isStoreAsset(copy.modelUrl)) delete copy.modelUrl;
      if (copy.imageUrl && !isStoreAsset(copy.imageUrl)) delete copy.imageUrl;
      return copy;
    }),
  }));
}

export function toShowcaseData(design: Design, title: string, designerName: string): Omit<ShowcaseEntry, "id"> {
  const { rooms, roof, outdoor, cover } = normalizeDesign(design);
  return toFirestoreData({
    title: title.trim().slice(0, 80),
    designerName: designerName.trim().slice(0, 80),
    rooms: publicRooms(rooms),
    roof,
    outdoor,
    cover: isCover(cover) ? cover : undefined,
    sharedAt: new Date().toISOString(),
  });
}
