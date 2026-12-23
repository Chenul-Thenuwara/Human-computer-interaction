import { useRef, useState, type PointerEvent, type RefObject } from "react";

/** How far the stick is pushed, from -1 to 1: `x` to the right, `y` forwards. */
export type Push = RefObject<{ x: number; y: number }>;

/** A stick for the thumb. The further it is pushed, the faster you walk. */
export function WalkStick({ pushRef }: { pushRef: Push }) {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const move = (e: PointerEvent) => {
    if (!base.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const { left, top, width } = base.current.getBoundingClientRect(), reach = width / 2;
    const [x, y] = [(e.clientX - left) / reach - 1, (e.clientY - top) / reach - 1], size = Math.max(1, Math.hypot(x, y));
    setKnob({ x: x / size, y: y / size });
    pushRef.current = { x: x / size, y: -y / size };
  };
  const stop = () => { setKnob({ x: 0, y: 0 }); pushRef.current = { x: 0, y: 0 }; };
  return (
    <div ref={base} aria-hidden
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      className="relative size-28 touch-none select-none rounded-full border border-white/30 bg-forest/60 shadow-lg backdrop-blur-sm">
      <span className="absolute left-1/2 top-1/2 size-12 rounded-full bg-sage shadow-md" style={{ transform: `translate(calc(-50% + ${knob.x * 32}px), calc(-50% + ${knob.y * 32}px))` }} />
    </div>
  );
}
