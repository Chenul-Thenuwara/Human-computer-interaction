"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileUp, Loader2, PencilRuler, Ruler, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, fieldClass } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useDesign } from "@/lib/design-context";
import { levelCount, levelName, MAX_LEVELS, roomsOn } from "@/lib/levels";
import { startPlanReader, type PlanReader } from "@/lib/plan-import/client";
import { layersOf, wallLayers, type PlanDrawing } from "@/lib/plan-import/drawing";
import { slant, type FoundPlan, type FoundRoom, type WallStyle } from "@/lib/plan-import/find-rooms";
import { MAX_PLAN_FILE, PLAN_FILES, type OpenedPlan } from "@/lib/plan-import/open-plan";
import { inMetres, toRooms } from "@/lib/plan-import/to-rooms";
import { area, bounds, isSimple, type Point } from "@/lib/polygon";
import { outlineProblem } from "@/lib/shape";
import { useMeasures } from "@/lib/units";
import { Handle, PlanView } from "./PlanView";
import { snapCorner, snapEnd } from "./snap";

const UNITS = [["Millimetres", 0.001], ["Centimetres", 0.01], ["Metres", 1], ["Inches", 0.0254], ["Feet", 0.3048]] as const;
const SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 500];
const STYLES: [WallStyle | "auto", string][] = [["auto", "Work it out"], ["filled", "Filled in"], ["double", "Two lines"], ["single", "One line"]];
const POINT = 0.0254 / 72;
const near = (a: number, b: number) => Math.abs(a / b - 1) < 1e-6;

type Tool = "measure" | "corners" | "draw" | null;
interface Edits { names: Record<number, string>; off: number[] }
const NO_EDITS: Edits = { names: {}, off: [] };

/** Turns a home plan from a file into rooms: open it, set its size, check the rooms, add them. */
export function ImportPlan({ onClose }: { onClose: () => void }) {
  const { currentDesign, currentRoom, level, importRooms } = useDesign();
  const { units, length: metresText, parse } = useMeasures();
  const read = (text: string) => { const value = parse(text); return value && value > 0 ? value : null; };
  const reader = useRef<PlanReader | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [page, setPage] = useState(0);
  const [plan, setPlan] = useState<OpenedPlan | null>(null);
  const [straight, setStraight] = useState<PlanDrawing | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const [metres, setMetres] = useState<number | null>(null);
  const [layers, setLayers] = useState<string[]>([]);
  const [style, setStyle] = useState<WallStyle | "auto">("auto");
  const [found, setFound] = useState<{ plan: FoundPlan; metres: number } | null>(null);
  const [looking, setLooking] = useState(false);
  const [edits, setEdits] = useState(NO_EDITS);
  const [drawn, setDrawn] = useState<Point[][]>([]);
  const [path, setPath] = useState<Point[]>([]);

  const [tool, setTool] = useState<Tool>(null);
  const [ends, setEnds] = useState<[Point, Point] | null>(null);
  const [corners, setCorners] = useState<Point[] | null>(null);
  const [known, setKnown] = useState("");
  const [sides, setSides] = useState({ width: "", length: "" });
  const [replace, setReplace] = useState(true);
  const viewRef = useRef<(() => { middle: Point; width: number; height: number }) | null>(null);

  useEffect(() => {
    const started = startPlanReader();
    reader.current = started;
    return () => { started.stop(); reader.current = null; };
  }, []);

  /** Turned upright, still in the drawing's own units. */
  const drawing = useMemo(() => {
    const from = straight ?? plan?.drawing;
    if (!from) return null;
    const walls = wallLayers(from);
    return inMetres(from, 1, from.picture ? 0 : slant(from.lines.filter(({ layer }) => walls.includes(layer))));
  }, [plan, straight]);
  const allLayers = useMemo(() => (drawing ? layersOf(drawing) : []), [drawing]);

  // Look for rooms again whenever the size, the layers or the kind of walls changes
  useEffect(() => {
    if (!drawing || !metres) return;
    let stale = false;
    const wait = setTimeout(async () => {
      setLooking(true);
      try {
        const next = await reader.current!.run("find", { drawing: inMetres(drawing, metres), layers, style });
        if (stale) return;
        setFound({ plan: next, metres });
        setEdits(NO_EDITS);
      } catch (error) { if (!stale) setProblem((error as Error).message); }
      if (!stale) setLooking(false);
    }, 150);
    return () => { stale = true; clearTimeout(wait); };
  }, [drawing, metres, layers, style]);

  const reset = () => { setStraight(null); setFound(null); setEdits(NO_EDITS); setDrawn([]); setPath([]); setTool(null); setEnds(null); setCorners(null); setKnown(""); setStyle("auto"); };
  const open = async (next: File, nextPage = 0) => {
    setProblem(null);
    if (next.size > MAX_PLAN_FILE) { setProblem("This file is larger than 50 MB. Export only the floor you need, or take a screenshot of it."); return; }
    setOpening(true);
    try {
      const opened = await reader.current!.run("open", { bytes: new Uint8Array(await next.arrayBuffer()), name: next.name, page: nextPage });
      reset();
      setFile(next); setPage(nextPage); setPlan(opened);
      setMetres(opened.drawing.metres);
      setLayers(wallLayers(opened.drawing));
      if (!opened.drawing.metres && opened.kind === "photo") setTool("measure");
    } catch (error) { setProblem((error as Error).message); }
    setOpening(false);
  };

  // The tools start in the middle of what is on screen
  const start = (next: Tool) => {
    setTool(next);
    const seen = viewRef.current?.();
    if (!seen) return;
    const { middle: { x, y }, width, height } = seen;
    if (next === "measure" && !ends) setEnds([{ x: x - width / 5, y }, { x: x + width / 5, y }]);
    if (next === "corners" && !corners) setCorners([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => ({ x: x + (i * width) / 4, y: y + (j * height) / 4 })));
  };
  const line = ends ?? (drawing?.picture && tool === "measure" ? firstLine(drawing) : null);
  const span = line ? Math.hypot(line[1].x - line[0].x, line[1].y - line[0].y) : 0;

  const applyLength = () => {
    const real = read(known);
    if (!real || !span) return;
    setMetres(real / span);
    setTool(null);
    setKnown("");
  };
  const applyCorners = async () => {
    const [width, length] = [read(sides.width), read(sides.length)], picture = plan?.drawing.picture;
    if (!width || !length || !corners || !picture) return;
    if (width > 100 || length > 100) { setProblem("The rectangle can be at most 100 m long."); return; }
    setProblem(null);
    if (!isSimple(corners)) { setProblem("The four corners cross each other. Put corner 1 at the top left and go round clockwise."); return; }
    setLooking(true);
    const next = await reader.current!.run("straighten", { picture, corners, width, length }).catch(() => null);
    setLooking(false);
    if (!next) { setProblem("Those four corners don't make a rectangle. Move them and try again."); return; }
    reset();
    setStraight(next);
    setMetres(next.metres);
  };

  const share = found && metres ? found.metres / metres : 1;
  const rooms: { id: number; corners: Point[]; room: FoundRoom; own: boolean }[] = metres ? [
    ...(found?.plan.rooms ?? []).map((room, id) => ({ id, room, own: false, corners: room.corners.map(p => ({ x: p.x / found!.metres, y: p.y / found!.metres })) })),
    ...drawn.map((shape, i) => ({ id: 1000 + i, own: true, corners: shape, room: { corners: shape.map(p => ({ x: p.x * metres, y: p.y * metres })), thick: shape.map(() => null) } })),
  ] : [];
  const listed = rooms.map((room, i) => {
    const { left, top, right, bottom } = bounds(room.room.corners);
    return { ...room, name: edits.names[room.id] ?? room.room.name ?? `Room ${i + 1}`, on: !edits.off.includes(room.id), wide: right - left, long: bottom - top, reason: outlineProblem(room.room.corners.map(p => ({ x: p.x - left, y: p.y - top }))) };
  });
  const chosen = listed.filter(({ on, reason }) => on && !reason);
  const whole = chosen.length ? bounds(chosen.flatMap(({ room }) => room.corners)) : null;
  const canAddFloor = !!currentDesign && levelCount(currentDesign.rooms) < MAX_LEVELS;

  const add = () => {
    if (!currentDesign || !currentRoom) return;
    const top = levelCount(currentDesign.rooms), beside = roomsOn(currentDesign.rooms, replace ? level : top - 1);
    const at = { x: Math.min(...beside.map(({ room }) => room.position?.x ?? 0)), z: Math.min(...beside.map(({ room }) => room.position?.z ?? 0)) };
    const built = toRooms(chosen.map(({ room, name }) => ({ ...room, name: name.trim() || undefined })), found?.plan.openings ?? [], { height: currentRoom.room.height, level: replace ? level : top, at, newId: () => crypto.randomUUID() });
    importRooms(built, replace);
    toast.success(`${built.length === 1 ? "1 room" : `${built.length} rooms`} added from your plan. Undo takes ${built.length === 1 ? "it" : "them"} out again.`);
    onClose();
  };

  const tap = (point: Point, unit: number) => {
    if (path.length > 2 && Math.hypot(point.x - path[0].x, point.y - path[0].y) < 16 * unit) return finish();
    setPath(before => [...before, snapCorner(point, before, rooms.flatMap(room => room.corners), unit)]);
  };
  const finish = () => {
    if (path.length < 3 || !isSimple(path) || area(path) * metres! ** 2 < 1) { setProblem("Walls of a room can't cross, and it needs at least 1 m² of floor."); return; }
    setProblem(null);
    setDrawn(before => [...before, path]);
    setPath([]);
    setTool(null);
  };

  if (!plan || !drawing) {
    return (
      <Modal title="Import a home plan" description="Your plan becomes rooms with walls, doors and windows, to size. The file stays on this device." onClose={onClose} busy={opening} className="max-w-xl">
        <label
          onDragOver={event => event.preventDefault()}
          onDrop={event => { event.preventDefault(); const dropped = event.dataTransfer.files[0]; if (dropped && !opening) void open(dropped); }}
          className="mt-6 flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-white/25 px-6 py-10 text-center transition-colors hover:border-peach has-focus-visible:border-peach has-focus-visible:ring-2 has-focus-visible:ring-peach/50"
        >
          {opening ? <Loader2 className="size-9 animate-spin text-peach" aria-hidden /> : <FileUp className="size-9 text-peach" aria-hidden />}
          <span className="text-lg">{opening ? "Reading your plan…" : "Choose a file or drop it here"}</span>
          <span className="text-sm text-white/70">DXF, PDF, JPG, PNG or WebP, up to 50 MB</span>
          <input type="file" accept={PLAN_FILES} disabled={opening} className="sr-only" onChange={event => { const picked = event.target.files?.[0]; event.target.value = ""; if (picked) void open(picked); }} />
        </label>
        {problem && <p role="alert" className="mt-4 text-sm text-amber-200">{problem}</p>}
        <dl className="mt-6 space-y-3 text-sm text-white/75">
          <div><dt className="font-medium text-white">CAD drawing (DXF)</dt><dd>The most exact. From AutoCAD, Revit or ArchiCAD, use Save as or Export and pick DXF.</dd></div>
          <div><dt className="font-medium text-white">PDF</dt><dd>Exact when it came straight from a drawing program. You need its scale, such as 1:100, or one known length.</dd></div>
          <div><dt className="font-medium text-white">Photo or scan</dt><dd>Good to a few centimetres. You need one length you know, such as an outside wall.</dd></div>
        </dl>
        <div className="mt-6 flex justify-end"><Button type="button" variant="ghost" size="lg" onClick={onClose} disabled={opening}>Cancel</Button></div>
      </Modal>
    );
  }

  const { kind, pages } = plan;
  const photo = !!drawing.picture;
  const scale = metres && kind === "pdf" ? SCALES.find(one => near(one * POINT, metres)) : undefined;
  const unitIndex = metres ? UNITS.findIndex(([, size]) => near(size, metres)) : -1;

  return (
    <Modal title="Import a home plan" onClose={onClose} busy className="max-w-6xl">
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-3">
          <PlanView key={`${page}${straight ? "s" : ""}`} drawing={drawing} layers={layers} label={`Plan from ${file?.name ?? "your file"}`} onTap={tool === "draw" ? tap : undefined} viewRef={viewRef}>
            {unit => (
              <>
                {listed.map(({ id, corners: shape, name, on, reason }) => {
                  const { left, right, top, bottom } = bounds(shape);
                  return (
                    <g key={id} pointerEvents="none">
                      <polygon points={shape.map(p => `${p.x},${p.y}`).join(" ")} fill={on && !reason ? "#9fbda9" : "#999"} fillOpacity={on && !reason ? 0.45 : 0.15} stroke={reason ? "#a35a00" : "#2f6a4d"} strokeWidth={(on ? 2.5 : 1) * unit} strokeDasharray={on && !reason ? undefined : `${6 * unit}`} />
                      {on && (right - left) / unit > 60 && <text x={(left + right) / 2} y={(top + bottom) / 2} textAnchor="middle" fontSize={13 * unit} fill="#10251f" stroke="#f6f4ee" strokeWidth={3 * unit} paintOrder="stroke" className="font-medium">{name}</text>}
                    </g>
                  );
                })}
                {found && found.plan.openings.map(({ kind: type, from, to }, i) => <line key={i} pointerEvents="none" x1={from.x / found.metres} y1={from.y / found.metres} x2={to.x / found.metres} y2={to.y / found.metres} stroke={type === "window" ? "#2d7fa3" : "#c4552f"} strokeWidth={6 * unit} strokeOpacity={0.85} />)}
                {path.length > 0 && <g pointerEvents="none"><polyline points={path.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#b4412a" strokeWidth={2.5 * unit} />{path.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={(i ? 5 : 8) * unit} fill="#f3b5a1" stroke="#b4412a" strokeWidth={2 * unit} />)}</g>}
                {tool === "measure" && line && (
                  <>
                    <line x1={line[0].x} y1={line[0].y} x2={line[1].x} y2={line[1].y} stroke="#b4412a" strokeWidth={2 * unit} pointerEvents="none" />
                    {line.map((at, i) => <Handle key={i} at={at} unit={unit} label={i ? "End of the measured line" : "Start of the measured line"} onMove={(to, room) => setEnds(i ? [line[0], snapEnd(to, line[0], drawing, room)] : [snapEnd(to, line[1], drawing, room), line[1]])} />)}
                  </>
                )}
                {tool === "corners" && corners && (
                  <>
                    <polygon points={corners.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#b4412a" strokeWidth={2 * unit} pointerEvents="none" />
                    {corners.map((at, i) => <g key={i}><Handle at={at} unit={unit} label={`Corner ${i + 1}`} onMove={to => setCorners(corners.map((corner, k) => (k === i ? to : corner)))} /><text x={at.x} y={at.y - 18 * unit} textAnchor="middle" fontSize={14 * unit} fill="#b4412a" stroke="#f6f4ee" strokeWidth={3 * unit} paintOrder="stroke" pointerEvents="none">{i + 1}</text></g>)}
                  </>
                )}
              </>
            )}
          </PlanView>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
            <span><span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-sm bg-sage" />Rooms</span>
            <span><span aria-hidden className="mr-1.5 inline-block h-1.5 w-4 rounded-sm bg-[#c4552f]" />Doors and openings</span>
            <span><span aria-hidden className="mr-1.5 inline-block h-1.5 w-4 rounded-sm bg-[#2d7fa3]" />Windows</span>
            <span>Drag to move, scroll or pinch to zoom.</span>
          </p>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm text-white/80" title={file?.name}>{file?.name}</p>
            <Button type="button" variant="ghost" className="min-h-11 shrink-0" onClick={() => { reset(); setPlan(null); setMetres(null); setProblem(null); }}>Another file</Button>
          </div>
          {pages > 1 && (
            <Field label={`Page of ${pages}`}>
              <select className={fieldClass} value={page} disabled={opening} onChange={event => file && void open(file, Number(event.target.value))}>
                {Array.from({ length: pages }, (_, i) => <option key={i} value={i}>Page {i + 1}</option>)}
              </select>
            </Field>
          )}
          {problem && <p role="alert" className="rounded-lg border border-amber-300/40 bg-amber-300/10 p-3 text-sm text-amber-100">{problem}</p>}

          <section aria-label="Size" className="flex flex-col gap-3">
            <h3 className="text-lg font-medium">1. Size</h3>
            {kind === "cad" && (
              <Field label="One unit in the drawing is">
                <select className={fieldClass} value={unitIndex} onChange={event => setMetres(UNITS[Number(event.target.value)][1])}>
                  {unitIndex < 0 && <option value={-1}>Measured by you</option>}
                  {UNITS.map(([name], i) => <option key={name} value={i}>{name}</option>)}
                </select>
              </Field>
            )}
            {kind === "pdf" && !straight && (
              <Field label="Scale written on the plan">
                <select className={fieldClass} value={scale ?? ""} onChange={event => { if (event.target.value) { setMetres(Number(event.target.value) * POINT); setTool(null); } }}>
                  <option value="" disabled>{metres ? "Measured by you" : "Choose the scale"}</option>
                  {SCALES.map(one => <option key={one} value={one}>1:{one}</option>)}
                </select>
              </Field>
            )}
            {tool === "measure" ? (
              <div className="space-y-3 rounded-xl border border-white/15 p-4">
                <p className="text-sm text-white/80">Drag the two ends onto a wall you know the length of. A long one gives the best result.</p>
                {metres && <p aria-live="polite">It measures <strong className="text-peach">{metresText(span * metres)}</strong> now.</p>}
                <Field label={units === "metric" ? "Its real length, in metres" : "Its real length, in feet and inches"}>
                  <input type="text" className={fieldClass} value={known} placeholder={units === "metric" ? "8.40" : "27' 6\""} onChange={event => setKnown(event.target.value)} onKeyDown={event => { if (event.key === "Enter") applyLength(); }} />
                </Field>
                {metres && read(known) && <p className="text-sm text-white/75">That differs by {(Math.abs(read(known)! / (span * metres) - 1) * 100).toFixed(1)}% from the size set now.</p>}
                <div className="flex gap-2">
                  <Button type="button" size="lg" disabled={!read(known)} onClick={applyLength}>Use this length</Button>
                  {metres && <Button type="button" variant="ghost" size="lg" onClick={() => setTool(null)}>Done</Button>}
                </div>
              </div>
            ) : <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => start("measure")}><Ruler /> {metres ? "Check a length" : "Measure a known length"}</Button>}
            {photo && !straight && (tool === "corners" ? (
              <div className="space-y-3 rounded-xl border border-white/15 p-4">
                <p className="text-sm text-white/80">Drag the four corners onto a rectangle on the plan, such as the outside walls. Corner 1 is the top left. Then type how big it really is.</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Top side"><input type="text" className={fieldClass} value={sides.width} placeholder={metresText(12)} onChange={event => setSides({ ...sides, width: event.target.value })} /></Field>
                  <Field label="Left side"><input type="text" className={fieldClass} value={sides.length} placeholder={metresText(9)} onChange={event => setSides({ ...sides, length: event.target.value })} /></Field>
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="lg" disabled={!read(sides.width) || !read(sides.length) || looking} onClick={applyCorners}>Straighten</Button>
                  <Button type="button" variant="ghost" size="lg" onClick={() => setTool(null)}>Cancel</Button>
                </div>
              </div>
            ) : <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => start("corners")}>Straighten a slanted photo</Button>)}
            {straight && <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => { reset(); setMetres(null); }}><Undo2 /> Back to the original photo</Button>}
            {metres && whole && <p className="text-sm text-white/80">These rooms take up <strong className="text-white">{metresText(whole.right - whole.left)} by {metresText(whole.bottom - whole.top)}</strong>. {photo ? `One dot in the picture is ${metresText(metres * drawing.picture!.place[0], { small: true })}, so check a second length.` : "Check one wall against the numbers on your plan."}</p>}
          </section>

          <section aria-label="Rooms" className="flex flex-col gap-3">
            <h3 className="flex items-center gap-2 text-lg font-medium">2. Rooms {looking && <Loader2 className="size-4 animate-spin text-peach" aria-label="Looking for rooms" />}</h3>
            {!metres ? <p className="text-sm text-white/75">Set the size first. The rooms then appear here.</p> : (
              <>
                {!looking && found && !listed.length && <p className="text-sm text-amber-100">No closed rooms were found. Try another way of drawing walls below, or draw the rooms yourself.</p>}
                <ul className="space-y-2">
                  {listed.map(({ id, name, on, own, wide, long, reason }, i) => (
                    <li key={id} className="rounded-xl border border-white/15 p-2">
                      <div className="flex items-center gap-1">
                        <label className="grid size-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" className="size-5 accent-sage" checked={on} aria-label={`Add ${name || `room ${i + 1}`}`} onChange={() => setEdits(before => ({ ...before, off: on ? [...before.off, id] : before.off.filter(other => other !== id) }))} /></label>
                        <input aria-label={`Name of room ${i + 1}`} maxLength={40} value={name} onChange={event => setEdits(before => ({ ...before, names: { ...before.names, [id]: event.target.value } }))} className="min-h-11 w-full min-w-0 rounded-lg bg-transparent px-2 hover:bg-white/5 focus:bg-black/20" />
                        <span className="shrink-0 pr-2 text-xs tabular-nums text-white/75">{metresText(wide * share)} × {metresText(long * share)}</span>
                        {own && <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-red-300 hover:bg-red-500/10 hover:text-red-200" aria-label={`Remove ${name}`} onClick={() => setDrawn(before => before.filter((_, k) => k !== id - 1000))}><Trash2 /></Button>}
                      </div>
                      {reason && <p className="px-2 pb-1 text-xs text-amber-200">Left out: {reason}</p>}
                    </li>
                  ))}
                </ul>
                {tool === "draw" ? (
                  <div className="space-y-3 rounded-xl border border-white/15 p-4">
                    <p className="text-sm text-white/80">Tap the corners of the room along the inside of its walls. Tap the first corner again to finish.</p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" disabled={path.length < 3} className="min-h-11" onClick={finish}>Finish room</Button>
                      <Button type="button" variant="ghost" disabled={!path.length} className="min-h-11" onClick={() => setPath(before => before.slice(0, -1))}><Undo2 /> Last corner</Button>
                      <Button type="button" variant="ghost" className="min-h-11" onClick={() => { setPath([]); setTool(null); }}>Cancel</Button>
                    </div>
                  </div>
                ) : <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setTool("draw")}><PencilRuler /> Draw a missing room</Button>}
                <details className="rounded-xl border border-white/15 px-4 py-2">
                  <summary className="flex min-h-11 cursor-pointer items-center text-sm">Rooms not right? Change how walls are found</summary>
                  <div className="space-y-4 pb-3 pt-2">
                    <Field label="Walls are drawn as"><select className={fieldClass} value={style} onChange={event => setStyle(event.target.value as WallStyle)}>{STYLES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></Field>
                    {allLayers.length > 1 && (
                      <fieldset className="space-y-1">
                        <legend className="mb-1 text-sm text-white/80">Layers with walls</legend>
                        <div className="max-h-56 overflow-y-auto">
                          {allLayers.map(layer => (
                            <label key={layer} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                              <input type="checkbox" className="size-5 shrink-0 accent-sage" checked={layers.includes(layer)} onChange={() => setLayers(before => (before.includes(layer) ? before.filter(other => other !== layer) : [...before, layer]))} />
                              <span className="min-w-0 break-words">{layer}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                  </div>
                </details>
              </>
            )}
          </section>

          <fieldset className="space-y-1">
            <legend className="mb-1 text-lg font-medium">3. Where to</legend>
            {[[true, `Replace the rooms on ${levelName(level).toLowerCase()}`], [false, "Add as a new floor on top"]].map(([value, text]) => (
              <label key={String(value)} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="radio" name="import-place" className="size-5 accent-sage" checked={replace === value} disabled={!value && !canAddFloor} onChange={() => setReplace(value as boolean)} /> {text}
              </label>
            ))}
          </fieldset>
        </div>
      </div>
      <div className="sticky bottom-0 -mx-6 -mb-6 mt-6 flex justify-end gap-3 border-t border-white/10 bg-forest px-6 py-4 sm:-mx-8 sm:-mb-8 sm:px-8">
        <Button type="button" variant="ghost" size="lg" onClick={onClose}>Cancel</Button>
        <Button type="button" size="lg" disabled={!chosen.length || looking || opening} onClick={add}>{chosen.length ? `Add ${chosen.length === 1 ? "1 room" : `${chosen.length} rooms`}` : "Add rooms"}</Button>
      </div>
    </Modal>
  );
}

/** Where the measuring line starts on a photo that was just opened. */
function firstLine({ picture }: PlanDrawing): [Point, Point] {
  const { width, height, place: [a, , , d, e, f] } = picture!;
  return [{ x: e + width * a * 0.25, y: f + height * d * 0.5 }, { x: e + width * a * 0.75, y: f + height * d * 0.5 }];
}
