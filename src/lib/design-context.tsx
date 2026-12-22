"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { db, auth } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { clearDraft } from "@/lib/design-draft";
import { toFirestoreData } from "@/lib/firestore-data";
import { clampToRoom } from "@/lib/geometry";
import { normalizeDesign } from "@/lib/normalize-design";
import type { OutdoorItem } from "@/lib/outdoor";
import type { Roof } from "@/lib/roofs";

export interface WallFeature {
  id: string;
  type: 'door' | 'window' | 'opening';
  wall: 'front' | 'back' | 'left' | 'right';
  position: number; // Center position along the wall
  width: number;
  height: number;
  elevation: number; // Distance from floor (0 for doors)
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
  /** Set on catalogue items only; missing means in stock */
  inStock?: boolean;
  price?: string;
  description?: string;
  imageUrl?: string;
  position?: { x: number; y: number };
  rotation?: number;
  modelUrl?: string;
  elevation?: number;
  modelRotationOffset?: [number, number, number];
}

export type WallSide = 'front' | 'back' | 'left' | 'right';

export interface Room {
  width: number;
  length: number;
  height: number;
  wallColor: string;
  wallColors?: { front?: string; back?: string; left?: string; right?: string };
  floorColor: string;
  /** Wall thickness in metres, with optional differences per wall */
  wallThickness?: number;
  wallThicknesses?: Partial<Record<WallSide, number>>;
  /** Missing means a flat roof */
  roof?: Roof;
  /** Darkens (below 0) or lightens (above 0) the walls, floor and furniture */
  shade?: number;
  position?: { x: number; z: number };
  features?: WallFeature[];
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
  requestId?: string;
  rooms: RoomData[];
  /** One roof over every room, used instead of the rooms' own roofs */
  roof?: Roof;
  outdoor?: OutdoorItem[];
  createdAt: string;
  updatedAt: string;
  // Legacy fields for backward compatibility
  room?: Room;
  furniture?: FurnitureItem[];
}

interface DesignContextType {
  currentDesign: Design | null;
  setCurrentDesign: (design: Design | null) => void;
  /** Saves to the signed-in user's account and returns the saved version. Rejects if saving fails. */
  saveDesign: (design: Design) => Promise<Design>;
  
  // Multi-room extensions
  activeRoomId: string | null;
  setActiveRoomId: (id: string) => void;
  currentRoom: RoomData | null;
  /** Whether the garden is being edited instead of a room */
  outside: boolean;
  setOutside: (outside: boolean) => void;
  updateDesign: (changes: Partial<Pick<Design, 'roof' | 'outdoor'>>) => void;
  addRoom: (name: string) => void; // Updated signature
  deleteRoom: (roomId: string) => void;
  updateDesignFurniture: (furniture: FurnitureItem[]) => void;
  updateDesignRoom: (roomData: Partial<Room>) => void;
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
  const [currentDesign, setCurrentDesignRaw] = useState<Design | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [outside, setOutside] = useState(false);

  // Never carry one account's open design over to another
  if (uid !== ownerUid) {
    setOwnerUid(uid);
    setCurrentDesignRaw(null);
    setSelectedRoomId(null);
    setOutside(false);
  }

  const setActiveRoomId = useCallback((id: string) => {
    setSelectedRoomId(id);
    setOutside(false);
  }, []);

  const setCurrentDesign = useCallback((designOrUpdater: Design | null | ((prev: Design | null) => Design | null)) => {
    if (designOrUpdater === null) clearDraft();
    setCurrentDesignRaw(prev => {
      const next = typeof designOrUpdater === 'function' ? designOrUpdater(prev) : designOrUpdater;
      return next && normalizeDesign(next);
    });
  }, []);

  const updateDesign = useCallback((changes: Partial<Pick<Design, 'roof' | 'outdoor'>>) => {
    setCurrentDesign(prev => prev && { ...prev, ...changes, updatedAt: new Date().toISOString() });
  }, [setCurrentDesign]);

  // Falls back to the first room when nothing valid is selected
  const currentRoom = useMemo(
    () => currentDesign?.rooms.find(r => r.id === selectedRoomId) ?? currentDesign?.rooms[0] ?? null,
    [currentDesign, selectedRoomId]
  );
  const activeRoomId = currentRoom?.id ?? null;

  const saveDesign = useCallback(async (design: Design) => {
    const user = auth.currentUser;
    if (!user) throw new Error("You must be signed in to save a design");

    const saved = { ...design, updatedAt: new Date().toISOString() };
    await setDoc(doc(db, "designs", saved.id), toFirestoreData({ ...saved, userId: user.uid }));
    setCurrentDesignRaw(saved);
    return saved;
  }, []);

  const updateDesignFurniture = useCallback((furniture: FurnitureItem[]) => {
    setCurrentDesign(prev => {
      if (!prev || !activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => 
        r.id === activeRoomId ? { ...r, furniture } : r
      );
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
  }, [activeRoomId, setCurrentDesign]);

  const updateDesignRoom = useCallback((roomData: Partial<Room>) => {
    setCurrentDesign(prev => {
      if (!prev || !activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => 
        r.id === activeRoomId ? fitFurniture({ ...r, room: { ...r.room, ...roomData } }) : r
      );
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
  }, [activeRoomId, setCurrentDesign]);

  const addRoom = useCallback((name: string) => {
    // Made here because React may run the update function below twice
    const id = crypto.randomUUID();
    setCurrentDesign(prev => {
      if (!prev) return prev;
      
      // Calculate a default position slightly offset from the last room, or 0,0
      let nextX = 0;
      let nextZ = 0;
      if (prev.rooms && prev.rooms.length > 0) {
          const lastRoom = prev.rooms[prev.rooms.length - 1];
          nextX = (lastRoom.room.position?.x || 0) + (lastRoom.room.width || 5); // Sharing a wall
          nextZ = lastRoom.room.position?.z || 0;
      }

      const newRoom: RoomData = {
          id,
          name,
          room: { width: 5, length: 4, height: 2.7, wallColor: '#EDE8DF', floorColor: '#D4A574', position: { x: nextX, z: nextZ } },
          furniture: []
      };

      const updatedRooms = [...(prev.rooms || []), newRoom];
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
    setActiveRoomId(id);
  }, [setCurrentDesign, setActiveRoomId]);

  const deleteRoom = useCallback((roomId: string) => {
    setCurrentDesign(prev => {
      if (!prev || !prev.rooms) return prev;
      if (prev.rooms.length <= 1) return prev; // Don't delete last room
      
      const updatedRooms = prev.rooms.filter(r => r.id !== roomId);
      
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
  }, [setCurrentDesign]);

  const updateRoomPosition = useCallback((roomId: string, position: { x: number, z: number }) => {
    setCurrentDesign(prev => {
      if (!prev || !prev.rooms) return prev;
      return {
        ...prev,
        rooms: prev.rooms.map(r => 
          r.id === roomId 
            ? { ...r, room: { ...r.room, position } }
            : r
        ),
        updatedAt: new Date().toISOString()
      };
    });
  }, [setCurrentDesign]);

  const updateFurnitureColor = useCallback((id: string, color: string) => {
    setCurrentDesign(prev => {
      if (!prev || !activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r =>
        r.id === activeRoomId
          ? { ...r, furniture: r.furniture.map(f => f.id === id ? { ...f, color } : f) }
          : r
      );
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
  }, [activeRoomId, setCurrentDesign]);

  const updateWallColor = useCallback((wall: WallSide | 'all', color: string) => {
    setCurrentDesign(prev => {
      if (!prev || !activeRoomId) return prev;
      const updatedRooms = prev.rooms.map(r => {
        if (r.id !== activeRoomId) return r;
        if (wall === 'all') {
          // Reset per-wall overrides and set global
          const room = { ...r.room, wallColor: color };
          delete room.wallColors;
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
      return { ...prev, rooms: updatedRooms, updatedAt: new Date().toISOString() };
    });
  }, [activeRoomId, setCurrentDesign]);

  const addWallFeature = useCallback((featureData: Omit<WallFeature, 'id'>) => {
    if (!activeRoomId) return;
    const newFeature: WallFeature = { ...featureData, id: crypto.randomUUID() };
    setCurrentDesign(prev => {
      if (!prev || !prev.rooms) return prev;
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
        }),
        updatedAt: new Date().toISOString()
      };
    });
  }, [activeRoomId, setCurrentDesign]);

  const updateWallFeature = useCallback((id: string, featureData: Partial<WallFeature>) => {
    if (!activeRoomId) return;
    setCurrentDesign(prev => {
      if (!prev || !prev.rooms) return prev;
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
        }),
        updatedAt: new Date().toISOString()
      };
    });
  }, [activeRoomId, setCurrentDesign]);

  const removeWallFeature = useCallback((id: string) => {
    if (!activeRoomId) return;
    setCurrentDesign(prev => {
      if (!prev || !prev.rooms) return prev;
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
        }),
        updatedAt: new Date().toISOString()
      };
    });
  }, [activeRoomId, setCurrentDesign]);

  const value = useMemo(() => ({
    currentDesign,
    setCurrentDesign,
    saveDesign,
    activeRoomId,
    setActiveRoomId,
    outside,
    setOutside,
    updateDesign,
    currentRoom,
    addRoom,
    deleteRoom,
    updateDesignFurniture,
    updateDesignRoom,
    updateRoomPosition,
    addWallFeature,
    updateWallFeature,
    removeWallFeature,
    updateFurnitureColor,
    updateWallColor,
  }), [
    currentDesign,
    setCurrentDesign,
    saveDesign,
    activeRoomId,
    setActiveRoomId,
    outside,
    updateDesign,
    currentRoom,
    addRoom,
    deleteRoom,
    updateDesignFurniture,
    updateDesignRoom,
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
