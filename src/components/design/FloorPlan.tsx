import { useEffect, useRef, useState } from 'react';
import { useDrop } from 'react-dnd';
import type { FurnitureItem, RoomData } from '../../lib/design-context';
import { shadeColor } from '../../lib/color';
import type { SpaceProblem } from '../../lib/clearance';
import { clampToRoom, isPointOnItem, snapToGrid } from '../../lib/geometry';
import { anchorOf, dragOutdoor, hitOutdoor, itemBox, turnOutdoor, type Box, type Grip, type OutdoorItem } from '../../lib/outdoor';
import { contains, innerPoint, type Point as Corner } from '../../lib/polygon';
import { footprint, outlineProblem, pushWall, roomOutline, sideIndex, wallLine } from '../../lib/shape';
import { formatLength, useMeasures } from '../../lib/units';
import { buildWalls, wallSides, type Wall } from '../../lib/walls';

import { drawOutdoor } from './draw-outdoor';

interface Point { x: number; y: number }
interface Bounds { left: number; top: number; width: number; height: number }

interface FloorPlanProps {
  rooms: RoomData[];
  /** What is in the way in the open room, marked where it is */
  warnings?: Pick<SpaceProblem, 'id' | 'level' | 'at'>[];
  /** Rooms on the floor below, shown faintly to line things up */
  under?: RoomData[];
  activeRoomId: string | null;
  onSelectRoom: (id: string) => void;
  selectedItem: string | null;
  onSelectItem: (id: string | null) => void;
  onMoveItem: (id: string, position: Point) => void;
  onRotateItem: (id: string, rotation: number) => void;
  onDropItem: (item: FurnitureItem, position: Point) => void;
  onMoveRoom: (id: string, position: { x: number; z: number }) => void;
  /** Left out when the room's shape can't be changed */
  onReshape?: (id: string, outline: Corner[], sameWalls: boolean) => void;
  onRemoveItem: (id: string) => void;
  onDuplicate: (id: string) => void;
  outdoor: OutdoorItem[];
  /** While set, the garden is edited and the rooms stay put */
  outside: boolean;
  onChangeOutdoor: (item: OutdoorItem) => void;
  onDropOutdoor: (item: FurnitureItem, position: Point) => void;
  onRemoveOutdoor: (id: string) => void;
}

type Drag =
  | { kind: 'item'; id: string; offset: Point }
  | { kind: 'rotate'; id: string }
  | { kind: 'room'; id: string; offset: Point }
  /** `corners` are where they stood on the plan when the drag began */
  | { kind: 'corner'; id: string; index: number; corners: Corner[] }
  | { kind: 'wall'; id: string; index: number; corners: Corner[] }
  | { kind: 'outdoor'; id: string; grip: Grip; offset: Point };

const MAX_SCALE = 100; // pixels per metre
const MARGIN = 1.2;
/** Labels and handles grow with the plot, so they stay readable. */
const zoomFor = (width: number) => Math.max(1, width / 11);
const HANDLE = 0.45; // distance of the rotation handle from the item
const ACCENT = '#2563eb';
const CORNER = 0.11; // radius of a corner handle

const origin = ({ room }: RoomData): Point => ({ x: room.position?.x ?? 0, y: room.position?.z ?? 0 });

/** The part of the plan to show, with space around it: every room, and the garden too while working on that. */
function planBounds(rooms: RoomData[], outdoor: OutdoorItem[]): Bounds {
  const garden = outdoor.map(itemBox);
  const left = Math.min(...garden.map(b => b.left), ...rooms.map(r => origin(r).x));
  const top = Math.min(...garden.map(b => b.top), ...rooms.map(r => origin(r).y));
  const right = Math.max(...garden.map(b => b.right), ...rooms.map(r => origin(r).x + r.room.width));
  const bottom = Math.max(...garden.map(b => b.bottom), ...rooms.map(r => origin(r).y + r.room.length));
  // Room names and sizes are written around the rooms, larger on larger plans
  const margin = Math.max(MARGIN, 0.5 + 0.6 * zoomFor((right - left + 1) * 1.13)) + (rooms.some(r => r.room.outline) ? 0.6 : 0);
  const width = Math.max(right - left, 5) + margin * 2;
  const height = Math.max(bottom - top, 4) + margin * 2;
  return { left: (left + right - width) / 2, top: (top + bottom - height) / 2, width, height };
}

/** Turns a point into the item's own unrotated space. */
function toItemSpace(point: Point, centre: Point, rotation = 0): Point {
  const angle = (-rotation * Math.PI) / 180;
  const dx = point.x - centre.x;
  const dy = point.y - centre.y;
  return { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
}

function tracePath(ctx: CanvasRenderingContext2D, corners: Point[]) {
  ctx.beginPath();
  corners.forEach(({ x, y }, i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

const middleOf = (corners: Corner[], i: number): Point => { const [a, b] = [corners[i], corners[(i + 1) % corners.length]]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };

/** Draws in the wall's own space: x along the wall, y from its outside face to its inside face. */
function drawWall(ctx: CanvasRenderingContext2D, wall: Wall, color: string, floor: string) {
  const outer = wall.shared ? 0 : -wall.depth;
  ctx.fillStyle = color;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.02;
  const { start, end } = wall.mitre ?? { start: { outer: -wall.extendStart, inner: -wall.extendStart }, end: { outer: wall.extendEnd, inner: wall.extendEnd } };
  tracePath(ctx, [
    { x: start.outer, y: outer }, { x: wall.length + end.outer, y: outer },
    { x: wall.length + end.inner, y: outer + wall.depth }, { x: start.inner, y: outer + wall.depth },
  ]);
  ctx.fill();
  ctx.stroke();

  wall.openings.forEach(({ start, end, feature }) => {
    ctx.fillStyle = floor;
    ctx.fillRect(start, outer - 0.015, end - start, wall.depth + 0.03);
    if (!feature) return;
    ctx.strokeStyle = '#1e293b';
    if (feature.type === 'door' && feature.style === 'sliding') {
      // Two panes that pass each other
      const middle = (start + end) / 2;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(start, outer + wall.depth * 0.35);
      ctx.lineTo(middle + 0.05, outer + wall.depth * 0.35);
      ctx.moveTo(middle - 0.05, outer + wall.depth * 0.65);
      ctx.lineTo(end, outer + wall.depth * 0.65);
      ctx.stroke();
    } else if (feature.type === 'door' && feature.style === 'garage') {
      // Rolls up, so nothing swings into the room
      ctx.lineWidth = 0.04;
      ctx.setLineDash([0.12, 0.06]);
      ctx.beginPath();
      ctx.moveTo(start, outer + wall.depth / 2);
      ctx.lineTo(end, outer + wall.depth / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (feature.type === 'door') {
      const width = end - start;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(start, 0);
      ctx.lineTo(start, width);
      ctx.stroke();
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.arc(start, 0, width, 0, Math.PI / 2);
      ctx.stroke();
    } else if (feature.type === 'window') {
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(start, outer, end - start, wall.depth);
      ctx.lineWidth = 0.025;
      ctx.strokeRect(start, outer, end - start, wall.depth);
      ctx.beginPath();
      ctx.moveTo(start, outer + wall.depth / 2);
      ctx.lineTo(end, outer + wall.depth / 2);
      ctx.stroke();
    }
  });
}

const LABEL_FONT = '600 0.2px system-ui, sans-serif';
/** "Rustic Oak Dining Table with Bench, brown" is too much for a plan. */
const shortName = (name: string) => { const first = name.split(',')[0]; return first.length > 26 ? `${first.slice(0, 24).trimEnd()}…` : first; };

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, background: string, scale = 1, upright = false) {
  ctx.save();
  ctx.translate(x, y);
  if (upright) ctx.rotate(-Math.PI / 2);
  ctx.scale(scale, scale);
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width + 0.16;
  ctx.fillStyle = background;
  ctx.fillRect(-width / 2, -0.15, width, 0.3);
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0.01);
  ctx.restore();
}

const NO_ROOMS: RoomData[] = [];
const NO_WARNINGS: NonNullable<FloorPlanProps['warnings']> = [];
/** Rugs lie under everything, lamps and pictures go on top. */
const stacking = (item: FurnitureItem) => (item.type === 'rug' ? -1 : item.mount === 'ceiling' ? 9 : item.elevation ?? 0);
const stacked = (items: FurnitureItem[]) => [...items].sort((a, b) => stacking(a) - stacking(b));
/** Small things need finer steps than sofas do. */
const stepFor = (item: Pick<FurnitureItem, 'mount'>) => (item.mount && item.mount !== 'floor' ? 0.1 : 0.5);

export function FloorPlan({ rooms, warnings = NO_WARNINGS, under = NO_ROOMS, activeRoomId, onSelectRoom, selectedItem, onSelectItem, onMoveItem, onRotateItem, onDropItem, onMoveRoom, onReshape, onRemoveItem, onDuplicate, outdoor, outside, onChangeOutdoor, onDropOutdoor, onRemoveOutdoor }: FloorPlanProps) {
  const { units } = useMeasures();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** The furniture under the pointer, which shows its name */
  const [hovered, setHovered] = useState<string | null>(null);
  // Held still while dragging, so the plan doesn't slide around under the pointer
  const [heldBounds, setHeldBounds] = useState<Bounds | null>(null);
  const bounds = heldBounds ?? planBounds([...rooms, ...under], outside ? outdoor : []);
  const { left, top, width, height } = bounds;
  const zoom = zoomFor(width);
  const selectedOutdoor = outside ? outdoor.find(item => item.id === selectedItem) : undefined;

  const activeRoom = rooms.find(r => r.id === activeRoomId) ?? rooms[0];
  const selected = outside ? undefined : activeRoom.furniture.find(item => item.id === selectedItem);

  const toPlan = (clientX: number, clientY: number): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: left + ((clientX - rect.left) / rect.width) * width, y: top + ((clientY - rect.top) / rect.height) * height };
  };

  const [{ isOver }, drop] = useDrop({
    accept: 'furniture',
    drop: (item: FurnitureItem, monitor) => {
      const pointer = monitor.getClientOffset();
      if (!pointer || !canvasRef.current) return;
      const point = toPlan(pointer.x, pointer.y);
      if (outside) return onDropOutdoor(item, snapToGrid(point, stepFor(item)));
      const start = origin(activeRoom);
      onDropItem(item, clampToRoom(snapToGrid({ x: point.x - start.x, y: point.y - start.y }, stepFor(item)), item, activeRoom.room));
    },
    collect: monitor => ({ isOver: monitor.isOver() }),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = Math.min(MAX_SCALE, 1400 / Math.max(width, height)) * Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    // Everything below is drawn in metres
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(left, top, width, height);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.015;
    ctx.beginPath();
    for (let x = Math.ceil(left); x < left + width; x++) { ctx.moveTo(x, top); ctx.lineTo(x, top + height); }
    for (let y = Math.ceil(top); y < top + height; y++) { ctx.moveTo(left, y); ctx.lineTo(left + width, y); }
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.05;
    ctx.setLineDash([0.25, 0.15]);
    under.forEach(data => { tracePath(ctx, footprint(data.room)); ctx.stroke(); });
    ctx.setLineDash([]);
    const parts = outdoor.filter(item => item.kind === 'structure');
    drawOutdoor(ctx, outdoor.filter(item => item.kind !== 'structure'), outside ? selectedItem : null, ACCENT, zoom);

    rooms.forEach(data => {
      const { room } = data;
      const start = origin(data);
      const floor = shadeColor(room.floorColor, room.shade);
      const walls = buildWalls(data, rooms);

      ctx.save();
      ctx.translate(start.x, start.y);
      ctx.fillStyle = floor;
      tracePath(ctx, roomOutline(room));
      ctx.fill();

      wallSides(room).forEach(side => {
        ctx.save();
        // Turn the axes so each wall can be drawn the same way
        const { x, y, dir, normal } = wallLine(room, side);
        ctx.transform(dir.x, dir.y, normal.x, normal.y, x, y);
        drawWall(ctx, walls[side], shadeColor(room.wallColors?.[side] ?? room.wallColor, room.shade), floor);
        ctx.restore();
      });

      stacked(data.furniture).forEach(item => {
        if (!item.position) return;
        const isSelected = item.id === selectedItem;
        ctx.save();
        ctx.translate(item.position.x, item.position.y);
        ctx.rotate(((item.rotation ?? 0) * Math.PI) / 180);
        ctx.fillStyle = shadeColor(item.color, (room.shade ?? 0) + (item.shade ?? 0));
        ctx.fillRect(-item.width / 2, -item.depth / 2, item.width, item.depth);
        ctx.strokeStyle = isSelected ? ACCENT : '#475569';
        ctx.lineWidth = isSelected ? 0.06 : 0.025;
        ctx.strokeRect(-item.width / 2, -item.depth / 2, item.width, item.depth);
        // A bar along the back shows which way it faces
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.fillRect(-item.width / 2, -item.depth / 2, item.width, Math.min(0.1, item.depth / 4));
        if (isSelected) {
          ctx.lineWidth = 0.03;
          ctx.beginPath();
          ctx.moveTo(0, -item.depth / 2);
          ctx.lineTo(0, -item.depth / 2 - HANDLE);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -item.depth / 2 - HANDLE, 0.12, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      });
      ctx.restore();
    });

    // Stairs and other building parts can stand inside rooms
    drawOutdoor(ctx, parts, outside ? selectedItem : null, ACCENT, zoom);

    const open = rooms.find(({ id }) => id === activeRoom.id);
    if (open && !outside) for (const { level, at } of warnings) {
      const { x, y } = origin(open), size = 0.17 * zoom;
      ctx.beginPath();
      ctx.arc(x + at.x, y + at.y, size, 0, Math.PI * 2);
      ctx.fillStyle = level === 'stop' ? '#f59e0b' : '#cfe3d2';
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.02 * zoom;
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + at.x - 0.02 * zoom, y + at.y - 0.09 * zoom, 0.04 * zoom, 0.11 * zoom);
      ctx.fillRect(x + at.x - 0.02 * zoom, y + at.y + 0.05 * zoom, 0.04 * zoom, 0.04 * zoom);
    }

    // Labels go last so nothing covers them
    rooms.forEach(data => {
      const start = origin(data);
      const active = !outside && data.id === activeRoom.id;
      if (active) {
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 0.03;
        const corners = footprint(data.room);
        tracePath(ctx, corners);
        ctx.stroke();
        if (data.room.outline) {
          wallSides(data.room).forEach(side => {
            const { dir, normal, length } = wallLine(data.room, side);
            const { x, y } = middleOf(corners, sideIndex(side));
            ctx.save();
            const away = 0.2 + 0.22 * zoom;
            ctx.translate(x - normal.x * away, y - normal.y * away);
            // Keep the writing the right way up
            const angle = Math.atan2(dir.y, dir.x);
            ctx.rotate(angle > Math.PI / 2 + 0.01 || angle < -Math.PI / 2 + 0.01 ? angle + Math.PI : angle);
            drawLabel(ctx, `${sideIndex(side) + 1}: ${formatLength(length, units)}`, 0, 0, '#334155', '#f8fafc', Math.min(zoom, Math.max(0.6, length / 1.2)));
            ctx.restore();
          });
          if (onReshape) {
            ctx.lineWidth = 0.035;
            corners.forEach((corner, i) => {
              ctx.beginPath();
              ctx.arc(corner.x, corner.y, CORNER * zoom, 0, Math.PI * 2);
              ctx.fillStyle = '#ffffff';
              ctx.fill();
              ctx.stroke();
              const { x, y } = middleOf(corners, i);
              ctx.fillStyle = ACCENT;
              ctx.fillRect(x - 0.08 * zoom, y - 0.08 * zoom, 0.16 * zoom, 0.16 * zoom);
            });
          }
        } else {
        drawLabel(ctx, formatLength(data.room.width, units), start.x + data.room.width / 2, start.y + data.room.length + 0.35 + 0.4 * zoom, '#334155', '#f8fafc', zoom);
        ctx.save();
        ctx.translate(start.x - 0.35 - 0.4 * zoom, start.y + data.room.length / 2);
        ctx.rotate(-Math.PI / 2);
        drawLabel(ctx, formatLength(data.room.length, units), 0, 0, '#334155', '#f8fafc', zoom);
        ctx.restore();
        }
      }
      // Seen with the garden, rooms are small and close together: their name goes in the middle and their furniture speaks for itself
      const middle = outside && data.room.outline ? innerPoint(data.room.outline) : { x: data.room.width / 2, y: data.room.length / 2 };
      // With several rooms the name sits inside, as the space above belongs to the next room
      const nameSize = outside ? Math.min(zoom, data.room.width / 1.6) : rooms.length > 1 ? Math.min(zoom, data.room.width / 1.6) : zoom;
      const nameX = start.x + middle.x;
      const nameY = outside ? start.y + middle.y : rooms.length > 1 && !data.room.outline ? start.y + 0.12 + 0.15 * nameSize : start.y - (data.room.outline ? 0.65 : 0.35) - (data.room.outline ? 0.6 : 0.4) * zoom;
      ctx.font = LABEL_FONT;
      const nameHalf = (ctx.measureText(data.name).width / 2 + 0.08) * nameSize;
      const taken: Box[] = [{ left: nameX - nameHalf, right: nameX + nameHalf, top: nameY - 0.16 * nameSize, bottom: nameY + 0.16 * nameSize }];
      const nameRoom = () => drawLabel(ctx, data.name, nameX, nameY, '#ffffff', active ? ACCENT : '#475569', nameSize);
      if (outside) return nameRoom();
      const size = Math.min(zoom, 1.4);
      const wanted = (item: FurnitureItem) => (item.id === selectedItem ? 2 : item.id === hovered ? 1 : 0);
      [...data.furniture].sort((a, b) => wanted(b) - wanted(a)).forEach(item => {
        // Naming every cushion would hide the plan
        if (!item.position || (!wanted(item) && (!active || item.type === 'rug' || (item.mount && item.mount !== 'floor')))) return;
        const text = shortName(item.name), x = start.x + item.position.x, y = start.y + item.position.y;
        const turn = ((item.rotation ?? 0) * Math.PI) / 180, cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn));
        const across = item.width * cos + item.depth * sin, down = item.width * sin + item.depth * cos;
        // A name runs along its furniture and stays on it. One that would get too small to read only shows on request.
        const upright = !wanted(item) && down > across, full = (ctx.measureText(text).width + 0.16) * size;
        const fit = wanted(item) ? 1 : Math.min(1, Math.max(across, down) / full);
        if (fit < 0.7) return;
        const half = (full * fit) / 2, thin = 0.16 * size * fit;
        const box = upright ? { left: x - thin, right: x + thin, top: y - half, bottom: y + half } : { left: x - half, right: x + half, top: y - thin, bottom: y + thin };
        if (!wanted(item) && taken.some(other => other.left < box.right && other.right > box.left && other.top < box.bottom && other.bottom > box.top)) return;
        taken.push(box);
        drawLabel(ctx, text, x, y, '#0f172a', 'rgba(255, 255, 255, 0.85)', size * fit, upright);
      });
      nameRoom();
    });
  }, [rooms, under, outdoor, outside, zoom, activeRoom.id, selectedItem, hovered, left, top, width, height, onReshape, units, warnings]);

  const startDrag = (e: React.PointerEvent<HTMLCanvasElement>, next: Drag) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeldBounds(bounds);
    setDrag(next);
  };

  /** The topmost furniture at a point, and where on it the point is. */
  const furnitureAt = (point: Point) => {
    for (const data of [...rooms].reverse()) {
      const start = origin(data);
      for (const item of stacked(data.furniture).reverse()) {
        if (!item.position) continue;
        const offset = { x: point.x - start.x - item.position.x, y: point.y - start.y - item.position.y };
        if (isPointOnItem(offset, item, item.rotation)) return { data, item, offset };
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    const point = toPlan(e.clientX, e.clientY);

    if (outside) {
      const hit = hitOutdoor(outdoor, point, selectedItem, 0.2 * zoom);
      onSelectItem(hit?.item.id ?? null);
      if (hit) {
        const anchor = hit.grip === 'move' ? anchorOf(hit.item) : point;
        startDrag(e, { kind: 'outdoor', id: hit.item.id, grip: hit.grip, offset: { x: point.x - anchor.x, y: point.y - anchor.y } });
      }
      return;
    }

    if (selected?.position) {
      const start = origin(activeRoom);
      const local = toItemSpace(point, { x: start.x + selected.position.x, y: start.y + selected.position.y }, selected.rotation);
      if (Math.hypot(local.x, local.y + selected.depth / 2 + HANDLE) < 0.35) return startDrag(e, { kind: 'rotate', id: selected.id });
    }

    if (onReshape && activeRoom.room.outline) {
      const corners = footprint(activeRoom.room);
      const near = (p: Point) => Math.hypot(p.x - point.x, p.y - point.y) < Math.max(0.2, CORNER * 1.8 * zoom);
      const corner = corners.findIndex(near);
      const index = corner >= 0 ? corner : corners.findIndex((_, i) => near(middleOf(corners, i)));
      if (index >= 0) return startDrag(e, { kind: corner >= 0 ? 'corner' : 'wall', id: activeRoom.id, index, corners });
    }

    const found = furnitureAt(point);
    if (found) {
      const { data, item, offset } = found;
      if (data.id !== activeRoom.id) onSelectRoom(data.id);
      onSelectItem(item.id);
      return startDrag(e, { kind: 'item', id: item.id, offset });
    }

    onSelectItem(null);
    const hit = [...rooms].reverse().find(data => contains(footprint(data.room), point));
    if (hit) {
      onSelectRoom(hit.id);
      const start = origin(hit);
      // One room has nothing to line up with, so only plans with several rooms can be rearranged
      if (rooms.length > 1) startDrag(e, { kind: 'room', id: hit.id, offset: { x: point.x - start.x, y: point.y - start.y } });
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag) {
      if (e.pointerType === 'mouse') setHovered(outside ? null : furnitureAt(toPlan(e.clientX, e.clientY))?.item.id ?? null);
      return;
    }
    const point = toPlan(e.clientX, e.clientY);
    const start = origin(activeRoom);

    if (drag.kind === 'outdoor') {
      const item = outdoor.find(o => o.id === drag.id);
      const next = { x: point.x - drag.offset.x, y: point.y - drag.offset.y };
      if (item) onChangeOutdoor(dragOutdoor(item, drag.grip, e.shiftKey || drag.grip === 'turn' ? next : snapToGrid(next, item.kind === 'model' ? stepFor(item) : 0.5)));
      return;
    }
    if (drag.kind === 'corner' || drag.kind === 'wall') {
      const { corners, index } = drag;
      const cm = (value: number) => Math.round(value * 100) / 100;
      let next: Corner[];
      if (drag.kind === 'corner') {
        const target = e.shiftKey ? { x: cm(point.x), y: cm(point.y) } : snapToGrid(point, 0.25);
        next = corners.map((corner, i) => (i === index ? target : corner));
      } else {
        const [a, b] = [corners[index], corners[(index + 1) % corners.length]];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const out = ((b.y - a.y) * (point.x - a.x) - (b.x - a.x) * (point.y - a.y)) / length;
        const step = e.shiftKey ? 0.01 : 0.25;
        next = pushWall(corners, index, Math.round(out / step) * step);
      }
      const local = next.map(corner => ({ x: corner.x - start.x, y: corner.y - start.y }));
      // Shapes that can't be built are skipped until the pointer moves somewhere that works
      if (!outlineProblem(local)) onReshape?.(drag.id, local, local.length === activeRoom.room.outline?.length);
      return;
    }
    if (drag.kind === 'room') {
      const next = { x: point.x - drag.offset.x, y: point.y - drag.offset.y };
      const { x, y } = e.shiftKey ? next : snapToGrid(next);
      onMoveRoom(drag.id, { x, z: y });
      return;
    }
    const item = activeRoom.furniture.find(f => f.id === drag.id);
    if (!item?.position) return;
    if (drag.kind === 'rotate') {
      const angle = (Math.atan2(point.y - start.y - item.position.y, point.x - start.x - item.position.x) * 180) / Math.PI + 90;
      const step = e.shiftKey ? 1 : 15;
      onRotateItem(item.id, ((Math.round(angle / step) * step) + 360) % 360);
      return;
    }
    const next = { x: point.x - start.x - drag.offset.x, y: point.y - start.y - drag.offset.y };
    onMoveItem(item.id, clampToRoom(e.shiftKey ? next : snapToGrid(next, stepFor(item)), item, activeRoom.room));
  };

  const endDrag = () => {
    setDrag(null);
    setHeldBounds(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!selected?.position && !selectedOutdoor) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      onDuplicate((selected ?? selectedOutdoor)!.id);
      e.preventDefault();
      return;
    }
    const step = e.shiftKey ? 0.1 : selected ? stepFor(selected) : 0.5;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step },
    };
    const move = moves[e.key];
    if (selectedOutdoor) {
      const anchor = anchorOf(selectedOutdoor);
      if (move) onChangeOutdoor(dragOutdoor(selectedOutdoor, 'move', { x: anchor.x + move.x, y: anchor.y + move.y }));
      else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) onChangeOutdoor(turnOutdoor(selectedOutdoor));
      else if (e.key === 'Delete' || e.key === 'Backspace') onRemoveOutdoor(selectedOutdoor.id);
      else if (e.key === 'Escape') onSelectItem(null);
      else return;
      e.preventDefault();
      return;
    }
    if (!selected?.position) return;
    if (move) onMoveItem(selected.id, clampToRoom({ x: selected.position.x + move.x, y: selected.position.y + move.y }, selected, activeRoom.room));
    else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) onRotateItem(selected.id, ((selected.rotation ?? 0) + 90) % 360);
    else if (e.key === 'Delete' || e.key === 'Backspace') onRemoveItem(selected.id);
    else if (e.key === 'Escape') onSelectItem(null);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={node => { drop(node); }} className="h-full min-h-0 w-full p-3 sm:p-5">
      <div className="flex size-full items-center justify-center [container-type:size]">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={`Floor plan of ${outside ? 'the garden' : activeRoom.name}. ${selected || selectedOutdoor ? `${(selected ?? selectedOutdoor)?.name} is selected. Use the arrow keys to move it, R to turn it, Control and D to duplicate it, and Delete to remove it.` : 'Choose something from the settings panel to move it with the keyboard.'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={() => setHovered(null)}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        style={{ width: `min(100cqw, ${(100 * width) / height}cqh)`, aspectRatio: `${width} / ${height}` }}
        className={`touch-none rounded-lg shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-peach ${drag ? 'cursor-grabbing' : hovered ? 'cursor-grab' : 'cursor-pointer'} ${isOver ? 'ring-4 ring-peach' : ''}`}
      />
      </div>
    </div>
  );
}
