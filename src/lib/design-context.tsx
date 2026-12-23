"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { db, auth } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { clearDraft } from "@/lib/design-draft";
import { DesignTooBigError, MAX_STORED_SIZE, storedSize, toFirestoreData } from "@/lib/firestore-data";
import { clampToRoom } from "@/lib/geometry";
import { currentGesture, newHistory, record, redo as stepForward, undo as stepBack, type History } from "@/lib/history";
import { addEmptyFloor, copyFloor, levelCount, levelOf, removeFloor, roomsOn } from "@/lib/levels";
import { normalizeDesign } from "@/lib/normalize-design";
import type { Mount } from "@/lib/library";
import { MATERIALS, type MaterialId } from "@/lib/materials";
import type { OutdoorItem } from "@/lib/outdoor";
import type { Point } from "@/lib/polygon";
import type { Roof } from "@/lib/roofs";
import { reshape, stretch } from "@/lib/shape";

export interface WallFeature {
  id: string;
  type: 'door' | 'window' | 'opening';
  wall: WallSide;
  position: number; // Center position along the wall
  width: number;
  height: number;
  elevation: number; // Distance from floor (0 for doors)
  /** A key of FEATURE_STYLES; missing means the usual look */
  style?: string;
  color?: string;
}

export interface Ceiling {
  /** A tray ceiling has a lowered edge that hides a strip of light */
  style: 'flat' | 'tray';
  color?: string;
  material?: MaterialId;
  /** Colour of the hidden light; missing means no light */
  glow?: string;
}

export interface FurnitureItem {
  id: string;
  /** The catalogue item this was placed from */
  catalogId?: string;
  /** A category ID from the admin's site content */
  type: string;
  name: string;
  width: number;
  depth: number;
  height: number;
  color: string;
  /** -1 (black) to 1 (white), on top of the room's shade */
  shade?: number;
  /** Set on catalogue items only: an admin is still working on it */
  hidden?: boolean;
  /** An admin's own idea of what it costs, in the site's currency. Missing means a typical price is used. */
  estimate?: number;
  description?: string;
  imageUrl?: string;
  position?: { x: number; y: number };
  rotation?: number;
  modelUrl?: string;
  elevation?: number;
  modelRotationOffset?: [number, number, number];
  /** Missing means it stands on the floor */
  mount?: Mount;
  /** Keeps the model's own photographed materials instead of painting it one colour */
  natural?: boolean;
  /** The model's own average colour */
  originalColor?: string;
}

/** Rectangles have four named walls. In a room with an outline, `w0` runs from its first corner to its second, and so on. */
export type WallSide = 'front' | 'back' | 'left' | 'right' | `w${number}`;

export interface Room {
  /** For a room with an outline, the size of the rectangle around it */
  width: number;
  length: number;
  /** Corners clockwise from the top left, in metres. Missing means a rectangle. */
  outline?: Point[];
  height: number;
  wallColor: string;
  wallColors?: Partial<Record<WallSide, string>>;
  floorColor: string;
  /** Photographed surfaces, tinted with the colours above. Missing means plain paint. */
  floorMaterial?: MaterialId;
  wallMaterial?: MaterialId;
  /** Walls that differ from the rest */
  wallMaterials?: Partial<Record<WallSide, MaterialId>>;
  ceiling?: Ceiling;
  /** Outside face of the walls. Missing means the same as inside. */
  facadeMaterial?: MaterialId;
  facadeColor?: string;
  /** Wall thickness in metres, with optional differences per wall */
  wallThickness?: number;
  wallThicknesses?: Partial<Record<WallSide, number>>;
  /** Missing means a flat roof */
  roof?: Roof;
  /** Darkens (below 0) or lightens (above 0) the walls, floor and furniture */
  shade?: number;
  position?: { x: number; z: number };
  features?: WallFeature[];
  /** Floor of the building; missing means the ground floor */
  level?: number;
}

export interface RoomData {
  id: string;
  name: string;
  room: Room;
  furniture: FurnitureItem[];
}

export interface Design {
  id: string;
  name: string;
  customerName: string;
  specialNotes?: string;
  isLocked?: boolean;
  /** The rooms that came with the customer's request */
  customerRooms?: string[];
  requestId?: string;
  rooms: RoomData[];
  /** One roof over every room, used instead of the rooms' own roofs */
  roof?: Roof;
  outdoor?: OutdoorItem[];
  /** A small picture of the 3D view, see cover.ts */
  cover?: string;
  createdAt: string;
  updatedAt: string;
  // Legacy fields for backward compatibility
  room?: Room;
  furniture?: FurnitureItem[];
}

interface DesignContextType {
  currentDesign: Design | null;
  /**
   * Opens a design, or closes it with null. Its undo steps start again.
   * `savedAt` is given when the design has changes that aren't saved yet.
   */
  setCurrentDesign: (design: Design | null, savedAt?: string | null) => void;
  /** `updatedAt` of the version that is safely stored */
  savedAt: string | null;
  isDirty: boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Saves to the signed-in user's account and returns the saved version. Rejects if saving fails. */
  saveDesign: (design: Design) => Promise<Design>;
  
  // Multi-room extensions
  activeRoomId: string | null;
  setActiveRoomId: (id: string) => void;
  currentRoom: RoomData | null;
  /** Whether the garden is being edited instead of a room */
  outside: boolean;
  setOutside: (outside: boolean) => void;
  /** The piece of furniture or outdoor item whose settings are open */
  selectedItem: string | null;
  setSelectedItem: (id: string | null) => void;
  updateDesign: (changes: Partial<Pick<Design, 'roof' | 'outdoor' | 'rooms' | 'cover'>>) => void;
  /** The floor being edited */
  level: number;
  setLevel: (level: number) => void;
  /** Copies the floor being edited, or adds an empty one on top, and opens it */
  addFloor: (copies: number | 'empty') => void;
  deleteFloor: () => void;
  addRoom: (name: string) => void; // Updated signature
  /** Adds rooms read from a plan. They take the place of this floor's rooms when `replace` is set */
  importRooms: (rooms: RoomData[], replace: boolean) => void;
  deleteRoom: (roomId: string) => void;
  renameRoom: (roomId: string, name: string) => void;
  updateDesignFurniture: (furniture: FurnitureItem[]) => void;
  updateDesignRoom: (roomData: Partial<Room>) => void;
  /** Changes a room's corners. `sameWalls` keeps each wall's doors on it, as when a corner is dragged. */
  updateOutline: (roomId: string, outline: Point[] | undefined, sameWalls?: boolean) => void;
  updateRoomPosition: (roomId: string, position: { x: number, z: number }) => void;
  addWallFeature: (feature: Omit<WallFeature, 'id'>) => void;
  updateWallFeature: (id: string, featureData: Partial<WallFeature>) => void;
  removeWallFeature: (id: string) => void;
  updateFurnitureColor: (id: string, color: string) => void;
  updateWallColor: (wall: WallSide | 'all', color: string) => void;
}

const DesignContext = createContext<DesignContextType | undefined>(undefined);

/** Moves furniture back inside after the room's size changes. */
function fitFurniture(roomData: RoomData): RoomData {
  return {
    ...roomData,
    furniture: roomData.furniture.map(item =>
      item.position ? { ...item, position: clampToRoom(item.position, item, roomData.room) } : item
    ),
  };
}

export function DesignProvider({ children }: { children: React.ReactNode }) {
  const uid = useAuth().user?.uid ?? null;
  const [ownerUid, setOwnerUid] = useState(uid);
  const [history, setHistory] = useState<History>(() => newHistory(null));
  const currentDesign = history.present;
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const isDirty = !!currentDesign && currentDesign.updatedAt !== savedAt;
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [outside, setOutside] = useState(false);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);

  // Never carry one account's open design over to another
  if (uid !== ownerUid) {
    setOwnerUid(uid);
    setHistory(newHistory(null));
    setSelectedRoomId(null);
    setSelectedItem(null);
    setOutside(false);
  }

  const setActiveRoomId = useCallback((id: string) => {
    setSelectedRoomId(id);
    setOutside(false);
  }, []);

  const setCurrentDesign = useCallback((design: Design | null, savedVersion = design?.updatedAt ?? null) => {
    if (design === null) clearDraft();
    setSavedAt(savedVersion);
    setHistory(newHistory(design && normalizeDesign(design)));
  }, []);

  /** Changes the open design in a way that can be undone. Returning the same design changes nothing. */
  const edit = useCallback((change: (design: Design) => Design) => {
    const gesture = currentGesture();
    const updatedAt = new Date().toISOString();
    setHistory(before => {
      if (!before.present) return before;
      const next = change(before.present);
      return next === before.present ? before : record(before, normalizeDesign({ ...next, updatedAt }), gesture);
    });
  }, []);

  const undo = useCallback(() => setHistory(stepBack), []);
  const redo = useCallback(() => setHistory(stepForward), []);

  const updateDesign = useCallback((changes: Partial<Pick<Design, 'roof' | 'outdoor' | 'rooms' | 'cover'>>) => {
    edit(design => ({ ...design, ...changes }));
  }, [edit]);

  // Falls back to the first room when nothing valid is selected
  const currentRoom = useMemo(
    () => currentDesign?.rooms.find(r => r.id === selectedRoomId) ?? currentDesign?.rooms[0] ?? null,
    [currentDesign, selectedRoomId]
  );
  const activeRoomId = currentRoom?.id ?? null;
  const level = currentRoom ? levelOf(currentRoom.room) : 0;

  const setLevel = useCallback((next: number) => {
    const first = currentDesign && roomsOn(currentDesign.rooms, next)[0];
    if (first) setSelectedRoomId(first.id);
  }, [currentDesign]);

  const addFloor = useCallback((copies: number | 'empty') => {
    if (!currentDesign) return;
    const newId = () => crypto.randomUUID();
    const next = copies === 'empty' ? addEmptyFloor(currentDesign, 'Main Room', newId) : copyFloor(currentDesign, level, copies, newId);
    edit(() => next);
    const opened = roomsOn(next.rooms, copies === 'empty' ? levelCount(next.rooms) - 1 : level + 1)[0];
    if (opened) setSelectedRoomId(opened.id);
  }, [currentDesign, level, edit]);

  const deleteFloor = useCallback(() => {
    if (!currentDesign) return;
    const next = removeFloor(currentDesign, level);
    edit(() => next);
    setSelectedRoomId(roomsOn(next.rooms, Math.max(0, level - 1))[0].id);
  }, [currentDesign, level, edit]);

  const saveDesign = useCallback(async (design: Design) => {
    const user = auth.currentUser;
    if (!user) throw new Error("You must be signed in to save a design");

    const saved = { ...design, updatedAt: new Date().toISOString() };
    const data = toFirestoreData({ ...saved, userId: user.uid });
    if (storedSize(data) > MAX_STORED_SIZE) throw new DesignTooBigError();
    await setDoc(doc(db, "designs", saved.id), data);
    // Changes made while it was being saved stay, and still count as unsaved
    setHistory(before => ({
      ...before,
      present: before.present && before.present.updatedAt !== design.updatedAt ? { ...before.present, name: saved.name, customerName: saved.customerName } : saved,
      gesture: null,
    }));
    setSavedAt(saved.updatedAt);
    return saved;
  }, []);

  const updateDesignFurniture = useCallback((furniture: FurnitureItem[]) => {
    edit(prev => {
      if (!activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => 
        r.id === activeRoomId ? { ...r, furniture } : r
      );
      return { ...prev, rooms: updatedRooms };
    });
  }, [activeRoomId, edit]);

  const updateDesignRoom = useCallback((roomData: Partial<Room>) => {
    edit(prev => {
      if (!activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => 
        r.id === activeRoomId ? fitFurniture({ ...r, room: stretch({ ...r.room, ...roomData, width: r.room.width, length: r.room.length }, roomData.width ?? r.room.width, roomData.length ?? r.room.length) }) : r
      );
      return { ...prev, rooms: updatedRooms };
    });
  }, [activeRoomId, edit]);

  const updateOutline = useCallback((roomId: string, outline: Point[] | undefined, sameWalls = false) => {
    edit(prev => ({ ...prev, rooms: prev.rooms.map(r => (r.id === roomId ? fitFurniture(reshape(r, outline, sameWalls)) : r)) }));
  }, [edit]);

  const addRoom = useCallback((name: string) => {
    // Made here because React may run the update function below twice
    const id = crypto.randomUUID();
    edit(prev => {
      // Calculate a default position slightly offset from the last room, or 0,0
      let nextX = 0;
      let nextZ = 0;
      const beside = roomsOn(prev.rooms, level);
      if (beside.length > 0) {
          const lastRoom = beside[beside.length - 1];
          nextX = (lastRoom.room.position?.x || 0) + (lastRoom.room.width || 5); // Sharing a wall
          nextZ = lastRoom.room.position?.z || 0;
      }

      const newRoom: RoomData = {
          id,
          name,
          room: { width: 5, length: 4, height: 2.7, wallColor: '#EDE8DF', floorColor: MATERIALS.laminate_floor_02.color, floorMaterial: 'laminate_floor_02', position: { x: nextX, z: nextZ }, level },
          furniture: []
      };

      const updatedRooms = [...(prev.rooms || []), newRoom];
      return { ...prev, rooms: updatedRooms };
    });
    setActiveRoomId(id);
  }, [edit, setActiveRoomId, level]);

  const importRooms = useCallback((added: RoomData[], replace: boolean) => {
    if (!added.length) return;
    edit(prev => ({ ...prev, rooms: [...(replace ? prev.rooms.filter(r => levelOf(r.room) !== level) : prev.rooms), ...added] }));
    setActiveRoomId(added[0].id);
  }, [edit, setActiveRoomId, level]);

  const deleteRoom = useCallback((roomId: string) => {
    edit(prev => {
      const doomed = prev.rooms.find(r => r.id === roomId);
      if (!doomed || roomsOn(prev.rooms, levelOf(doomed.room)).length <= 1) return prev; // Every floor keeps a room
      
      const updatedRooms = prev.rooms.filter(r => r.id !== roomId);
      
      return { ...prev, rooms: updatedRooms };
    });
  }, [edit]);

  const renameRoom = useCallback((roomId: string, name: string) => {
    edit(prev => ({ ...prev, rooms: prev.rooms.map(r => (r.id === roomId ? { ...r, name } : r)) }));
  }, [edit]);

  const updateRoomPosition = useCallback((roomId: string, position: { x: number, z: number }) => {
    edit(prev => {
      return {
        ...prev,
        rooms: prev.rooms.map(r => 
          r.id === roomId 
            ? { ...r, room: { ...r.room, position } }
            : r
        )
      };
    });
  }, [edit]);

  const updateFurnitureColor = useCallback((id: string, color: string) => {
    edit(prev => {
      if (!activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r =>
        r.id === activeRoomId
          ? { ...r, furniture: r.furniture.map(f => f.id === id ? { ...f, color } : f) }
          : r
      );
      return { ...prev, rooms: updatedRooms };
    });
  }, [activeRoomId, edit]);

  const updateWallColor = useCallback((wall: WallSide | 'all', color: string) => {
    edit(prev => {
      if (!activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => {
        if (r.id !== activeRoomId) return r;
        if (wall === 'all') {
          // Reset per-wall overrides and set global
          const room = { ...r.room, wallColor: color };
          delete room.wallColors;
          delete room.wallMaterials;
          return { ...r, room };
        }
        return {
          ...r,
          room: {
            ...r.room,
            wallColors: { ...r.room.wallColors, [wall]: color },
          },
        };
      });
      return { ...prev, rooms: updatedRooms };
    });
  }, [activeRoomId, edit]);

  const addWallFeature = useCallback((featureData: Omit<WallFeature, 'id'>) => {
    if (!activeRoomId) return;
    const newFeature: WallFeature = { ...featureData, id: crypto.randomUUID() };
    edit(prev => {
      return {
        ...prev,
        rooms: prev.rooms.map(r => {
          if (r.id === activeRoomId) {
            const existingFeatures = r.room.features || [];
            return {
              ...r,
              room: { ...r.room, features: [...existingFeatures, newFeature] }
            };
          }
          return r;
        })
      };
    });
  }, [activeRoomId, edit]);

  const updateWallFeature = useCallback((id: string, featureData: Partial<WallFeature>) => {
    if (!activeRoomId) return;
    edit(prev => {
      return {
        ...prev,
        rooms: prev.rooms.map(r => {
          if (r.id === activeRoomId) {
            const features = r.room.features || [];
            return {
              ...r,
              room: {
                ...r.room,
                features: features.map(f => f.id === id ? { ...f, ...featureData } : f)
              }
            };
          }
          return r;
        })
      };
    });
  }, [activeRoomId, edit]);

  const removeWallFeature = useCallback((id: string) => {
    if (!activeRoomId) return;
    edit(prev => {
      return {
        ...prev,
        rooms: prev.rooms.map(r => {
          if (r.id === activeRoomId) {
            const features = r.room.features || [];
            return {
              ...r,
              room: {
                ...r.room,
                features: features.filter(f => f.id !== id)
              }
            };
          }
          return r;
        })
      };
    });
  }, [activeRoomId, edit]);

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const value = useMemo(() => ({
    currentDesign,
    setCurrentDesign,
    savedAt,
    isDirty,
    undo,
    redo,
    canUndo,
    canRedo,
    saveDesign,
    activeRoomId,
    setActiveRoomId,
    outside,
    setOutside,
    selectedItem,
    setSelectedItem,
    updateDesign,
    currentRoom,
    level,
    setLevel,
    addFloor,
    deleteFloor,
    addRoom,
    importRooms,
    deleteRoom,
    renameRoom,
    updateDesignFurniture,
    updateDesignRoom,
    updateOutline,
    updateRoomPosition,
    addWallFeature,
    updateWallFeature,
    removeWallFeature,
    updateFurnitureColor,
    updateWallColor,
  }), [
    currentDesign,
    setCurrentDesign,
    savedAt,
    isDirty,
    undo,
    redo,
    canUndo,
    canRedo,
    saveDesign,
    activeRoomId,
    setActiveRoomId,
    outside,
    selectedItem,
    updateDesign,
    currentRoom,
    level,
    setLevel,
    addFloor,
    deleteFloor,
    addRoom,
    importRooms,
    deleteRoom,
    renameRoom,
    updateDesignFurniture,
    updateDesignRoom,
    updateOutline,
    updateRoomPosition,
    addWallFeature,
    updateWallFeature,
    removeWallFeature,
    updateFurnitureColor,
    updateWallColor,
  ]);

  return (
    <DesignContext.Provider value={value}>
      {children}
    </DesignContext.Provider>
  );
}

export function useDesign() {
  const context = useContext(DesignContext);
  if (context === undefined) {
    throw new Error('useDesign must be used within a DesignProvider');
  }
  return context;
}
