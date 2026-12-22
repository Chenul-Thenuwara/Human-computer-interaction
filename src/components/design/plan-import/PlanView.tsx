"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { drawingBounds, type PlanDrawing, type PlanPicture } from "@/lib/plan-import/drawing";
import type { Point } from "@/lib/polygon";

interface View { x: number; y: number; /** Drawing units in one screen pixel */ unit: number }

/** A photo as something an SVG can show. */
function usePictureUrl(picture: PlanPicture | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!picture) return;
    const { width, height, grey } = picture, canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const pixels = new ImageData(width, height);
    for (let i = 0; i < grey.length; i++) { pixels.data.fill(grey[i], i * 4, i * 4 + 3); pixels.data[i * 4 + 3] = 255; }
    canvas.getContext("2d")!.putImageData(pixels, 0, 0);
    let made: string | null = null, gone = false;
    canvas.toBlob(blob => { if (blob && !gone) setUrl(made = URL.createObjectURL(blob)); });
    return () => { gone = true; if (made) URL.revokeObjectURL(made); setUrl(null); };
  }, [picture]);
  return url;
}

/** The drawing itself. Kept apart so moving the view doesn't build it again. */
function useInk(drawing: PlanDrawing, layers: string[]) {
  return useMemo(() => {
    const chosen = new Set(layers), n = (value: number) => Number(value.toPrecision(7));
    const path = (wanted: boolean) => drawing.lines.filter(({ layer }) => chosen.has(layer) === wanted).map(({ a, b }) => `M${n(a.x)} ${n(a.y)}L${n(b.x)} ${n(b.y)}`).join("");
    const shapes = (wanted: boolean) => drawing.areas.filter(({ layer, covers }) => !covers && chosen.has(layer) === wanted).map(({ rings }) => rings.map(ring => `M${ring.map(p => `${n(p.x)} ${n(p.y)}`).join("L")}Z`).join("")).join("");
    return (
      <>
        <path d={shapes(false)} fill="#c9cdc8" fillRule="evenodd" />
        <path d={path(false)} fill="none" stroke="#b3bab4" vectorEffect="non-scaling-stroke" strokeWidth={1} />
        <path d={shapes(true)} fill="#5d6a63" fillRule="evenodd" />
        <path d={path(true)} fill="none" stroke="#33413a" vectorEffect="non-scaling-stroke" strokeWidth={1.2} />
      </>
    );
  }, [drawing, layers]);
}

interface Props {
  drawing: PlanDrawing;
  layers: string[];
  label: string;
  /** Drawn on top. Gets the size of one screen pixel, to keep handles the same size when zooming */
  children: (unit: number) => ReactNode;
  onTap?: (point: Point, unit: number) => void;
  /** Tells where the middle of the view is */
  viewRef: React.RefObject<(() => { middle: Point; width: number; height: number }) | null>;
}

/** Shows a plan that can be moved and zoomed with a mouse, fingers or the buttons. */
export function PlanView({ drawing, layers, label, children, onTap, viewRef }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 600, height: 400 });
  const [view, setView] = useState<View | null>(null);
  const url = usePictureUrl(drawing.picture);
  const ink = useInk(drawing, layers);
  const box = useMemo(() => drawingBounds(drawing), [drawing]);

  const whole = useMemo<View>(() => {
    const unit = Math.max((box.right - box.left) / Math.max(50, size.width - 40), (box.bottom - box.top) / Math.max(50, size.height - 40)) || 1;
    return { unit, x: (box.left + box.right - size.width * unit) / 2, y: (box.top + box.bottom - size.height * unit) / 2 };
  }, [box, size]);
  const now = view ?? whole;

  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const watch = new ResizeObserver(([{ contentRect }]) => { if (contentRect.width) setSize({ width: contentRect.width, height: contentRect.height }); });
    watch.observe(svg);
    return () => watch.disconnect();
  }, []);
  useEffect(() => { viewRef.current = () => ({ middle: { x: now.x + (size.width * now.unit) / 2, y: now.y + (size.height * now.unit) / 2 }, width: size.width * now.unit, height: size.height * now.unit }); });

  /** Zooms around a spot on the screen, given from the view's top left. */
  const zoom = (by: number, spot = { x: size.width / 2, y: size.height / 2 }) => setView(before => {
    const from = before ?? whole, unit = Math.min(whole.unit * 2, Math.max(whole.unit / 60, from.unit / by));
    return { unit, x: from.x + spot.x * (from.unit - unit), y: from.y + spot.y * (from.unit - unit) };
  });
  const spotOf = (event: { clientX: number; clientY: number }) => { const { left, top } = svgRef.current!.getBoundingClientRect(); return { x: event.clientX - left, y: event.clientY - top }; };

  // React's own wheel listener can't stop the page from scrolling
  const onWheel = useEffectEvent((event: WheelEvent) => { event.preventDefault(); zoom(Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0016)), spotOf(event)); });
  useEffect(() => {
    const svg = svgRef.current!, turn = (event: WheelEvent) => onWheel(event);
    svg.addEventListener("wheel", turn, { passive: false });
    return () => svg.removeEventListener("wheel", turn);
  }, []);

  const fingers = useRef(new Map<number, Point>()), moved = useRef(0);
  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button) return;
    if (!fingers.current.size) moved.current = 0;
    fingers.current.set(event.pointerId, spotOf(event));
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const spot = spotOf(event), other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, spot);
    moved.current += Math.hypot(spot.x - before.x, spot.y - before.y);
    if (other) {
      zoom(Math.hypot(spot.x - other.x, spot.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)), { x: (spot.x + other.x) / 2, y: (spot.y + other.y) / 2 });
    } else if (moved.current > 4) setView(from => { const { x, y, unit } = from ?? whole; return { unit, x: x - (spot.x - before.x) * unit, y: y - (spot.y - before.y) * unit }; });
  };
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    if (!fingers.current.delete(event.pointerId) || event.type === "pointercancel" || fingers.current.size || moved.current > 4) return;
    const spot = spotOf(event);
    onTap?.({ x: now.x + spot.x * now.unit, y: now.y + spot.y * now.unit }, now.unit);
  };

  return (
    <div className="relative h-[42dvh] overflow-hidden rounded-xl border border-white/15 bg-[#f6f4ee] lg:h-[62dvh]">
      <svg
        ref={svgRef} role="group" aria-label={label} className={`size-full touch-none select-none ${onTap ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
        viewBox={`${now.x} ${now.y} ${size.width * now.unit} ${size.height * now.unit}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      >
        {drawing.picture && url && <image href={url} width={drawing.picture.width} height={drawing.picture.height} transform={`matrix(${drawing.picture.place.join(" ")})`} preserveAspectRatio="none" />}
        {ink}
        {children(now.unit)}
      </svg>
      <div className="absolute bottom-2 right-2 flex gap-1 rounded-lg bg-forest/90 p-1">
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Zoom out" title="Zoom out" onClick={() => zoom(1 / 1.5)}><Minus /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Zoom in" title="Zoom in" onClick={() => zoom(1.5)}><Plus /></Button>
        <Button type="button" variant="ghost" size="icon" className="size-11" aria-label="Show the whole plan" title="Show the whole plan" onClick={() => setView(null)}><Maximize2 /></Button>
      </div>
    </div>
  );
}

const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** A point that can be dragged, or moved with the arrow keys. Its middle stays see-through. */
export function Handle({ at, unit, label, onMove }: { at: Point; unit: number; label: string; onMove: (to: Point, unit: number) => void }) {
  const from = useRef<{ x: number; y: number; at: Point } | null>(null);
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const far = event.shiftKey ? 10 : 1;
    onMove({ x: at.x + step[0] * unit * far, y: at.y + step[1] * unit * far }, 0);
  };
  return (
    <g
      tabIndex={0} role="button" aria-label={`${label}. Drag it, or use the arrow keys`} className="cursor-move outline-none [&:focus-visible>circle:last-of-type]:stroke-[#10251f]" onKeyDown={onKeyDown}
      onPointerDown={event => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); from.current = { x: event.clientX, y: event.clientY, at }; }}
      onPointerMove={event => { const start = from.current; if (start) onMove({ x: start.at.x + (event.clientX - start.x) * unit, y: start.at.y + (event.clientY - start.y) * unit }, unit); }}
      onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
    >
      <circle cx={at.x} cy={at.y} r={24 * unit} fill="transparent" />
      <path d={`M${at.x - 7 * unit} ${at.y}H${at.x + 7 * unit}M${at.x} ${at.y - 7 * unit}V${at.y + 7 * unit}`} stroke="#b4412a" strokeWidth={1.2 * unit} />
      <circle cx={at.x} cy={at.y} r={13 * unit} fill="#f3b5a1" fillOpacity={0.25} stroke="#b4412a" strokeWidth={2.5 * unit} />
    </g>
  );
}
