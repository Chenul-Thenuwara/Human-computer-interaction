import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useDesign, type RoomData } from '../../lib/design-context';
import type { Point } from '../../lib/polygon';
import { MAX_CORNERS, outlineProblem, PRESETS, presetOutline, roomOutline, splitWall, type Preset } from '../../lib/shape';
import { Button } from '../ui/button';

const SIZE = { width: 1, length: 1 };

/** A small drawing of a ready-made shape. */
function ShapeIcon({ preset }: { preset: Preset }) {
  const corners = PRESETS[preset].corners ?? roomOutline(SIZE).map(({ x, y }) => [x, y] as const);
  return <svg viewBox="-0.1 -0.1 1.2 1.2" className="size-8" aria-hidden><polygon points={corners.map(([x, y]) => `${x},${y}`).join(' ')} fill="#9fbda9" fillOpacity={0.35} stroke="#f3b5a1" strokeWidth={0.07} strokeLinejoin="round" /></svg>;
}

/** One coordinate. It is used when typing finishes, so half-typed numbers never move a wall. */
function Coordinate({ label, value, onCommit, disabled }: { label: string; value: number; onCommit: (value: number) => boolean; disabled?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const next = Number(text?.replace(',', '.'));
    if (text !== null && text.trim() && Number.isFinite(next) && next !== value) onCommit(Math.round(next * 100) / 100);
    setText(null);
  };
  return (
    <input
      type="text" inputMode="decimal" aria-label={label} disabled={disabled} value={text ?? value.toFixed(2)}
      onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setText(null); }}
      className="h-11 w-full min-w-0 rounded-lg border border-white/20 bg-black/20 px-2 text-sm text-white disabled:opacity-50"
    />
  );
}

/** Ready-made shapes, and the exact place of every corner. */
export function ShapeEditor({ data, disabled }: { data: RoomData; disabled?: boolean }) {
  const { updateOutline } = useDesign();
  const [problem, setProblem] = useState<string | null>(null);
  const { room } = data;
  const { outline } = room;

  const apply = (corners: Point[] | undefined, sameWalls = false) => {
    const reason = corners ? outlineProblem(corners) : null;
    setProblem(reason);
    if (!reason) updateOutline(data.id, corners, sameWalls);
    return !reason;
  };
  const move = (index: number, change: Partial<Point>) => apply(outline!.map((corner, i) => (i === index ? { ...corner, ...change } : corner)), true);

  return (
    <>
      <div role="group" aria-label="Ready-made shapes" className="grid grid-cols-3 gap-2">
        {(Object.keys(PRESETS) as Preset[]).map(preset => (
          <button
            key={preset} type="button" disabled={disabled} onClick={() => apply(presetOutline(preset, room))}
            className="flex min-h-20 flex-col items-center justify-center gap-1 rounded-lg border border-white/20 text-xs hover:bg-white/10 disabled:opacity-50"
          >
            <ShapeIcon preset={preset} /> {PRESETS[preset].label}
          </button>
        ))}
        {!outline && (
          <button type="button" disabled={disabled} onClick={() => apply(roomOutline(room))} className="min-h-11 rounded-lg border border-dashed border-white/30 px-2 text-xs hover:bg-white/10 disabled:opacity-50">
            Draw my own
          </button>
        )}
      </div>
      {problem && <p role="alert" className="text-sm text-amber-200">{problem}</p>}
      {!outline ? (
        <p className="text-sm text-white/70">Pick a shape, then drag its corners and walls on the plan.</p>
      ) : (
        <>
          <p className="text-sm text-white/70">Corners go clockwise, measured in metres from the top left. Wall 1 starts at corner 1.</p>
          <ol className="space-y-2">
            {outline.map((corner, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <span className="w-5 shrink-0 text-white/75" aria-hidden>{i + 1}</span>
                <Coordinate label={`Corner ${i + 1}, across`} value={corner.x} disabled={disabled} onCommit={x => move(i, { x })} />
                <Coordinate label={`Corner ${i + 1}, down`} value={corner.y} disabled={disabled} onCommit={y => move(i, { y })} />
                <Button type="button" variant="ghost" size="icon" disabled={disabled || outline.length >= MAX_CORNERS} aria-label={`Add a corner to wall ${i + 1}`} title={`Add a corner to wall ${i + 1}`} onClick={() => apply(splitWall(outline, i))} className="size-11 shrink-0"><Plus /></Button>
                <Button type="button" variant="ghost" size="icon" disabled={disabled || outline.length <= 3} aria-label={`Remove corner ${i + 1}`} title={`Remove corner ${i + 1}`} onClick={() => apply(outline.filter((_, other) => other !== i))} className="size-11 shrink-0 text-red-300 hover:bg-red-500/10 hover:text-red-200"><Trash2 /></Button>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
