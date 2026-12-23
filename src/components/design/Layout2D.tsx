"use client";

import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { SlidersHorizontal, Sofa, TriangleAlert, X } from 'lucide-react';
import { toast } from 'sonner';
import { UndoButtons } from './UndoButtons';
import { toPlacedItem } from '../../lib/catalog';
import { useDesign, type FurnitureItem } from '../../lib/design-context';
import { fetchFurnitureFromDB } from '../../lib/furniture';
import { arrangeRoom, findPlace } from '../../lib/arrange';
import { replaceItem, resettle } from '../../lib/budget-plan';
import { checkRoom } from '../../lib/clearance';
import { formatLength, useMeasures } from '../../lib/units';
import { clampToRoom } from '../../lib/geometry';
import { levelOf, roomsOn, storeyHeight } from '../../lib/levels';
import { loadLibrary, type BuiltInLibrary } from '../../lib/library';
import { moveItem, settle } from '../../lib/placement';
import { innerPoint } from '../../lib/polygon';
import { anchorOf, createModel, createOutdoor, dragOutdoor, encloseWith, itemBox, joinBoxes, type OutdoorItem } from '../../lib/outdoor';
import { useSiteContent } from '../../lib/site-content-context';
import { Button } from '../ui/button';
import { FloorPlan } from './FloorPlan';
import { FurnitureLibrary } from './FurnitureLibrary';
import { ItemPanel } from './ItemPanel';
import { OutdoorLibrary, OutdoorPanel } from './OutdoorPanel';
import { RoomHelper } from './RoomHelper';
import { RoomPanel } from './RoomPanel';
import { RoomSets } from './RoomSets';

type Panel = 'library' | 'room';

/** `builder` leaves out the furniture, for customers describing their rooms. */
export function Layout2D({ mode = 'full' }: { mode?: 'full' | 'builder' }) {
  const { currentDesign, currentRoom, activeRoomId, setActiveRoomId, level, outside: outsideOpen, selectedItem, setSelectedItem, updateDesign, updateDesignFurniture, updateOutline, updateRoomPosition } = useDesign();
  const { content } = useSiteContent();
  const [library, setLibrary] = useState<FurnitureItem[]>([]);
  const [builtIn, setBuiltIn] = useState<BuiltInLibrary | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  // Small screens show one panel at a time, over the lower part of the plan
  const [openPanel, setOpenPanel] = useState<Panel | null>(null);
  /** Whole rooms of furniture instead of single pieces */
  const [sets, setSets] = useState(false);
  const showLibrary = mode === 'full';
  const outside = outsideOpen && showLibrary;

  useEffect(() => {
    if (!showLibrary) return;
    let cancelled = false;
    fetchFurnitureFromDB()
      .then(items => { if (!cancelled) { setLibrary(items); setStatus('ready'); } })
      .catch(error => {
        console.error('Error fetching furniture:', error);
        if (!cancelled) setStatus('error');
      });
    loadLibrary()
      .then(loaded => { if (!cancelled) setBuiltIn(loaded); })
      .catch(error => {
        console.error('Error loading the built-in library:', error);
        if (!cancelled) toast.error("The built-in furniture couldn't be loaded. Check your connection and reopen the design.");
      });
    return () => { cancelled = true; };
  }, [showLibrary, attempt]);

  const everything = useMemo(() => [...library, ...(builtIn?.items ?? [])], [library, builtIn]);
  // The admin's names win over the built-in ones
  const categories = useMemo(() => {
    const own = new Set(content.categories.map(category => category.id));
    const outsideIds = new Set(builtIn?.categories.filter(category => category.outside).map(category => category.id));
    return [
      ...content.categories.map(category => ({ ...category, outside: outsideIds.has(category.id) })),
      ...(builtIn?.categories ?? []).filter(category => !own.has(category.id)),
    ];
  }, [content.categories, builtIn]);

  const { units } = useMeasures();
  // Checked a moment later, so dragging stays smooth
  const checked = useDeferredValue(currentRoom), allRooms = useDeferredValue(currentDesign?.rooms);
  const problems = useMemo(() => (checked && allRooms && showLibrary ? checkRoom(checked, allRooms, metres => formatLength(metres, units, { small: true })) : []), [checked, allRooms, showLibrary, units]);
  const [arrangement, setArrangement] = useState(0);

  if (!currentDesign || !currentRoom) return null;
  const { furniture, room } = currentRoom;
  const middle = room.outline ? innerPoint(room.outline) : { x: room.width / 2, y: room.length / 2 };

  /** Without a position it goes where it fits best */
  const place = (item: FurnitureItem, position?: { x: number; y: number }) => {
    const added = toPlacedItem(item, crypto.randomUUID(), position ?? middle);
    const placed = { ...added, ...(position ? settle(added, position, room, furniture) : findPlace(added, currentRoom, currentDesign.rooms)) };
    updateDesignFurniture([...furniture, placed]);
    setSelectedItem(placed.id);
    setOpenPanel(null);
    toast.success(`${item.name} added to ${currentRoom.name}`);
  };

  /** Every press gives another arrangement */
  const arrange = () => {
    const arranged = arrangeRoom(currentRoom, currentDesign.rooms, arrangement + 1);
    setArrangement(arrangement + 1);
    setSelectedItem(null);
    if (arranged.every((item, i) => item === furniture[i])) return void toast.info('There is nothing to move here. Built-in pieces stay where they are.');
    updateDesignFurniture(arranged);
    toast.success(`${currentRoom.name} was arranged. Press again for another idea, or undo.`);
  };

  const placeSet = (items: FurnitureItem[], name: string) => {
    updateDesignFurniture(items);
    setSelectedItem(null);
    setOpenPanel(null);
    toast.success(`${name} added to ${currentRoom.name}. Undo takes it away.`);
  };

  const updateItem = (id: string, changes: Partial<FurnitureItem>) =>
    updateDesignFurniture(furniture.map(item => (item.id === id ? { ...item, ...changes } : item)));

  /** Turning an item next to a wall pushes it back into the room. */
  const rotateItem = (id: string, rotation: number) =>
    updateDesignFurniture(furniture.map(item => {
      if (item.id !== id) return item;
      const rotated = { ...item, rotation };
      return item.position ? { ...rotated, position: clampToRoom(item.position, rotated, room) } : rotated;
    }));

  /** Puts a copy half a metre away, or on whichever side has room for it. */
  const duplicateItem = (id: string) => {
    const item = furniture.find(other => other.id === id);
    if (!item) return;
    const from = item.position ?? middle;
    const copy = { ...item, id: crypto.randomUUID() };
    const spots = [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(([x, y]) => settle(copy, { x: from.x + x, y: from.y + y }, room, furniture));
    const moved = (spot: Partial<FurnitureItem>) => Math.hypot(spot.position!.x - from.x, spot.position!.y - from.y);
    updateDesignFurniture([...furniture, { ...copy, ...spots.reduce((best, spot) => (moved(spot) > moved(best) + 0.01 ? spot : best)) }]);
    setSelectedItem(copy.id);
    toast.success(`${item.name} duplicated`);
  };

  const removeItem = (id: string) => {
    updateDesignFurniture(furniture.filter(item => item.id !== id));
    setSelectedItem(null);
    toast.success('Item removed. Undo brings it back.');
  };

  /** Puts another catalogue item in the same place, facing the same way. */
  const swapItem = (current: FurnitureItem, replacement: FurnitureItem) => {
    updateDesignFurniture(resettle(furniture.map(item => (item.id === current.id ? replaceItem(current, replacement, room) : item)), furniture));
    toast.success(`Swapped for ${replacement.name}`);
  };

  // Everything here works on the floor being edited and leaves the others alone
  const elsewhere = (currentDesign.outdoor ?? []).filter(item => levelOf(item) !== level);
  const outdoor = (currentDesign.outdoor ?? []).filter(item => levelOf(item) === level);
  const setOutdoor = (items: OutdoorItem[]) => updateDesign({ outdoor: [...elsewhere, ...items] });
  const rooms = roomsOn(currentDesign.rooms, level);
  const house = joinBoxes(rooms.map(({ room: { position, width, length } }) => ({
    left: position?.x ?? 0, top: position?.z ?? 0, right: (position?.x ?? 0) + width, bottom: (position?.z ?? 0) + length,
  })));
  const addOutdoor = (items: OutdoorItem[], selectId: string) => {
    setOutdoor([...outdoor, ...items.map(item => (level ? { ...item, level } : item))]);
    setSelectedItem(selectId);
    setOpenPanel(null);
  };
  const placeOutside = (item: FurnitureItem, position: { x: number; y: number }) => {
    const id = crypto.randomUUID();
    addOutdoor([createModel(item, id, position)], id);
    toast.success(`${item.name} added outside`);
  };
  const duplicateOutdoor = (id: string) => {
    const item = outdoor.find(other => other.id === id);
    if (!item) return;
    const anchor = anchorOf(item);
    const copy = { ...item, id: crypto.randomUUID(), ...(item.kind === 'barrier' && { gates: item.gates.map(gate => ({ ...gate, id: crypto.randomUUID() })) }) } as OutdoorItem;
    addOutdoor([dragOutdoor(copy, 'move', { x: anchor.x + 1, y: anchor.y + 1 })], copy.id);
    toast.success(`${item.name} duplicated`);
  };
  const removeOutdoor = (id: string) => {
    setOutdoor(outdoor.filter(item => item.id !== id));
    setSelectedItem(null);
    toast.success('Item removed. Undo brings it back.');
  };

  const selected = outside ? undefined : furniture.find(item => item.id === selectedItem);

  const panelClass = (panel: Panel) =>
    `${openPanel === panel ? 'flex' : 'hidden'} absolute inset-x-0 bottom-14 z-20 max-h-[65%] flex-col rounded-t-2xl border-t border-white/20 bg-forest shadow-2xl lg:static lg:z-auto lg:flex lg:max-h-none lg:w-80 lg:shrink-0 lg:rounded-none lg:border-t-0 lg:shadow-none`;
  const panelHeader = (title: string) => (
    <div className="flex min-h-14 shrink-0 items-center justify-between border-b border-white/15 px-4">
      <h2 className="text-lg">{title}</h2>
      <Button type="button" variant="ghost" size="icon" aria-label={`Close ${title.toLowerCase()}`} onClick={() => setOpenPanel(null)} className="size-11 lg:hidden"><X /></Button>
    </div>
  );

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="relative flex h-full min-h-0 flex-col text-white lg:flex-row">
        {showLibrary && (
          <aside data-tour="library" aria-label="Furniture library" className={`${panelClass('library')} lg:border-r`}>
            {panelHeader(outside ? 'Structure and garden' : 'Furniture')}
            {!outside && (
              <div role="group" aria-label="What to add" className="grid shrink-0 grid-cols-2 gap-1 border-b border-white/15 p-2 text-sm">
                {[{ on: false, label: 'Single pieces' }, { on: true, label: 'Whole rooms' }].map(({ on, label }) => (
                  <button key={label} type="button" aria-pressed={sets === on} onClick={() => setSets(on)} className={`min-h-10 rounded-lg ${sets === on ? 'bg-white/15 font-medium' : 'text-white/80 hover:bg-white/10'}`}>{label}</button>
                ))}
              </div>
            )}
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
              {outside ? (
                <OutdoorLibrary
                  upstairs={level > 0}
                  onAdd={item => { const id = crypto.randomUUID(); addOutdoor([createOutdoor(item, id, house, storeyHeight(currentDesign.rooms, level))], id); }}
                  onEnclose={style => {
                    // Around everything already there, with room to walk
                    const box = joinBoxes([house, ...outdoor.map(itemBox)]);
                    const sides = encloseWith(style, { left: Math.floor(box.left - 2), top: Math.floor(box.top - 2), right: Math.ceil(box.right + 2), bottom: Math.ceil(box.bottom + 2) }, () => crypto.randomUUID());
                    addOutdoor(sides, sides[sides.length - 1].id);
                  }}
                >
                  <FurnitureLibrary outside items={everything} categories={categories} onAdd={item => placeOutside(item, { x: Math.round((house.left + house.right) / 2), y: Math.ceil(house.bottom + 1 + item.depth / 2) })} />
                </OutdoorLibrary>
              ) : <>
              {status === 'loading' && everything.length === 0 && <p role="status" className="text-sm text-white/80">Loading furniture…</p>}
              {status === 'error' && (
                <div role="alert" className="space-y-3 text-sm">
                  <p>Some of the furniture couldn&apos;t be loaded.</p>
                  <Button type="button" variant="outline" onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}>Try again</Button>
                </div>
              )}
              {everything.length > 0 && !sets && (
                <FurnitureLibrary items={everything} categories={categories} onAdd={item => place(item)} />
              )}
              {sets && <RoomSets data={currentRoom} onPlace={placeSet} />}
              </>}
            </div>
          </aside>
        )}

        <div className={`flex min-h-0 min-w-0 flex-1 flex-col bg-black/20 ${openPanel ? 'max-lg:h-[calc(35%-3.5rem)] max-lg:flex-none' : ''}`}>
          <div data-tour="plan" className="relative min-h-0 flex-1">
            {problems.length > 0 && !outside && !openPanel && (
              <button type="button" onClick={() => { setSelectedItem(null); setOpenPanel('room'); }} className="absolute left-3 top-3 z-10 flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-forest px-4 text-sm shadow-lg hover:bg-pine lg:hidden">
                <TriangleAlert className="size-4 text-amber-300" aria-hidden /> {problems.length} {problems.length === 1 ? 'thing' : 'things'} to check
              </button>
            )}
            <FloorPlan
              warnings={outside ? undefined : problems}
              rooms={rooms}
              under={level > 0 ? roomsOn(currentDesign.rooms, level - 1) : undefined}
              activeRoomId={activeRoomId}
              onSelectRoom={setActiveRoomId}
              selectedItem={selectedItem}
              onSelectItem={setSelectedItem}
              onMoveItem={(id, position) => updateDesignFurniture(moveItem(furniture, id, position, room))}
              onRotateItem={rotateItem}
              onDropItem={place}
              onMoveRoom={updateRoomPosition}
              onReshape={currentDesign.isLocked || outside ? undefined : updateOutline}
              onRemoveItem={removeItem}
              onDuplicate={outside ? duplicateOutdoor : duplicateItem}
              outdoor={outdoor}
              outside={outside}
              onChangeOutdoor={changed => setOutdoor(outdoor.map(item => (item.id === changed.id ? changed : item)))}
              onDropOutdoor={placeOutside}
              onRemoveOutdoor={removeOutdoor}
            />
          </div>
          <p className="hidden shrink-0 pb-3 text-center text-sm text-white/75 lg:block">
            {outside ? 'Drag items to move them, or drag their round handles to resize. Hold Shift to move freely.' : room.outline && !currentDesign.isLocked ? 'Drag a round corner to move it, or a blue square to push a whole wall. Hold Shift for exact placing.' : showLibrary ? 'Point at furniture to see its name, and drag to move it. It snaps every 0.5 m; hold Shift to move freely.' : 'Set each room’s size, doors and windows in the panel. Drag rooms to arrange them.'}
          </p>
        </div>

        <aside data-tour="settings" aria-label="Room settings" className={`${panelClass('room')} lg:border-l`}>
          {panelHeader(outside ? 'Structure and garden' : currentRoom.name)}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {outside && (
              <OutdoorPanel
                items={outdoor}
                selected={outdoor.find(item => item.id === selectedItem)}
                onSelect={setSelectedItem}
                onChange={changed => setOutdoor(outdoor.map(item => (item.id === changed.id ? changed : item)))}
                onDuplicate={duplicateOutdoor}
                onRemove={removeOutdoor}
              />
            )}
            {selected && (
              <ItemPanel
                key={selected.id}
                item={selected}
                catalog={everything}
                maxElevation={Math.max(0, room.height - selected.height)}
                onChange={changes => updateItem(selected.id, changes)}
                onRotate={() => rotateItem(selected.id, ((selected.rotation ?? 0) + 90) % 360)}
                onDuplicate={() => duplicateItem(selected.id)}
                onRemove={() => removeItem(selected.id)}
                onSwap={replacement => swapItem(selected, replacement)}
                onClose={() => setSelectedItem(null)}
              />
            )}
            {!outside && !selected && showLibrary && <RoomHelper data={currentRoom} problems={problems} catalog={everything} onArrange={arrange} onAdd={item => place(item)} onShow={({ items }) => { if (items[0]) setSelectedItem(items[0]); setOpenPanel(null); }} />}
            {!outside && <RoomPanel key={currentRoom.id} data={currentRoom} locked={currentDesign.isLocked} onSelectItem={showLibrary ? setSelectedItem : undefined} />}
          </div>
        </aside>

        <div className="z-30 mt-auto flex h-14 shrink-0 border-t border-white/15 bg-forest lg:hidden">
          {showLibrary && <UndoButtons keys={false} className="items-center border-r border-white/15 px-1 sm:hidden" />}
          {([['library', outside ? 'Add parts' : 'Add furniture', Sofa], ['room', selected || (outside && outdoor.some(item => item.id === selectedItem)) ? 'Edit item' : outside ? 'Item list' : 'Room settings', SlidersHorizontal]] as const)
            .filter(([panel]) => panel === 'room' || showLibrary)
            .map(([panel, label, Icon]) => (
              <button
                key={panel}
                type="button"
                data-tour={panel === 'library' ? 'library' : 'settings'}
                aria-expanded={openPanel === panel}
                onClick={() => setOpenPanel(openPanel === panel ? null : panel)}
                className={`flex flex-1 items-center justify-center gap-2 text-sm ${openPanel === panel ? 'bg-white/10 text-mist' : 'text-white/90'}`}
              >
                <Icon className="size-5" aria-hidden /> {label}
              </button>
            ))}
        </div>
      </div>
    </DndProvider>
  );
}
