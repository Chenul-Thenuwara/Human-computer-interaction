import type { RoomData } from "@/lib/design-context";
import { drawingScale, labelSpot, spreadMarks } from "@/lib/plan-scale";
import { roomOutline } from "@/lib/shape";
import { useMeasures } from "@/lib/units";
import { buildWalls, planLine, wallSides, type Wall } from "@/lib/walls";

/** Room for the measurements around the plan, in metres */
const MARGIN = 0.9;
const INK = "#1b2a24";

/** Doors that don't swing into the room */
const SLIDES = ["sliding", "garage"];

const points = (corners: { x: number; y: number }[]) => corners.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" ");

/** Drawn along the wall: x follows it, y goes from its outside face to its inside face. */
function PlanWall({ wall }: { wall: Wall }) {
  const outer = wall.shared ? 0 : -wall.depth;
  const inner = outer + wall.depth;
  const { start, end } = wall.mitre ?? { start: { outer: -wall.extendStart, inner: -wall.extendStart }, end: { outer: wall.extendEnd, inner: wall.extendEnd } };
  return (
    <>
      <polygon points={points([{ x: start.outer, y: outer }, { x: wall.length + end.outer, y: outer }, { x: wall.length + end.inner, y: inner }, { x: start.inner, y: inner }])} fill={INK} />
      {wall.openings.map(({ start, end, feature }, i) => (
        <g key={i} fill="none" stroke={INK} strokeWidth={0.015}>
          <rect x={start} y={outer - 0.005} width={end - start} height={wall.depth + 0.01} fill="#fff" stroke="none" />
          {feature?.type === "door" && !SLIDES.includes(feature.style ?? "") && <path d={`M${start} 0V${end - start}A${end - start} ${end - start} 0 0 0 ${end} 0`} />}
          {feature?.style === "sliding" && <path d={`M${start} ${outer + wall.depth * 0.35}H${(start + end) / 2 + 0.05}M${(start + end) / 2 - 0.05} ${outer + wall.depth * 0.65}H${end}`} strokeWidth={0.035} />}
          {feature?.style === "garage" && <path d={`M${start} ${(outer + inner) / 2}H${end}`} strokeDasharray="0.12 0.06" strokeWidth={0.03} />}
          {feature?.type === "window" && <path d={`M${start} ${outer}H${end}V${inner}H${start}ZM${start} ${(outer + inner) / 2}H${end}`} />}
        </g>
      ))}
    </>
  );
}

/** A measured line with ticks at its ends. */
function Measure({ from, to, at, upright, size }: { from: number; to: number; at: number; upright?: boolean; size: number }) {
  const text = useMeasures().length(to - from);
  return (
    <g transform={upright ? `translate(${at} ${to}) rotate(-90)` : `translate(${from} ${at})`} stroke={INK} strokeWidth={0.012}>
      <path d={`M0 0H${to - from}M0 -0.08V0.08M${to - from} -0.08V0.08`} />
      <text x={(to - from) / 2} y={-0.07} textAnchor="middle" fontSize={size} fill={INK} stroke="none">{text}</text>
    </g>
  );
}

/** One floor on paper, to scale. Numbers match the cost estimate. */
export function PlanSheet({ rooms, numbers, title }: { rooms: RoomData[]; numbers: Map<string, number>; title: string }) {
  const { length } = useMeasures();
  const boxes = rooms.map(({ room }) => ({ x: room.position?.x ?? 0, y: room.position?.z ?? 0, w: room.width, l: room.length }));
  const [left, top] = [Math.min(...boxes.map(b => b.x)), Math.min(...boxes.map(b => b.y))];
  const [right, bottom] = [Math.max(...boxes.map(b => b.x + b.w)), Math.max(...boxes.map(b => b.y + b.l))];
  const [width, height] = [right - left + MARGIN * 2, bottom - top + MARGIN * 2];
  const scale = drawingScale(width, height);
  // Letters stay the same size on paper at every scale
  const letter = (mm: number) => (mm * scale) / 1000;

  return (
    <figure className="plan-sheet">
      <figcaption><strong>{title}</strong> <span>Scale 1:{scale} on A4, printed at 100%</span></figcaption>
      <svg viewBox={`${left - MARGIN} ${top - MARGIN} ${width} ${height}`} style={{ width: `${(width * 1000) / scale}mm`, height: `${(height * 1000) / scale}mm` }} role="img" aria-label={`Plan of ${title}`}>
        {rooms.map((data, i) => (
          <g key={data.id} transform={`translate(${boxes[i].x} ${boxes[i].y})`}>
            <polygon points={points(roomOutline(data.room))} fill="#fbfaf7" />
            {data.furniture.map(item => item.position && (
              <g key={item.id} transform={`translate(${item.position.x} ${item.position.y})`}>
                <rect x={-item.width / 2} y={-item.depth / 2} width={item.width} height={item.depth} rx={0.04} transform={`rotate(${item.rotation ?? 0})`} fill={item.type === "rug" ? "none" : "#e8e3d8"} stroke="#6b6f69" strokeWidth={0.012} strokeDasharray={item.type === "rug" || item.mount === "ceiling" ? "0.08 0.06" : undefined} />
              </g>
            ))}
          </g>
        ))}
        {rooms.flatMap(data => {
          const walls = buildWalls(data, rooms);
          return wallSides(data.room).map(side => {
            const { x, y, dir, normal } = planLine(data.room, side);
            return <g key={data.id + side} transform={`matrix(${dir.x} ${dir.y} ${normal.x} ${normal.y} ${x} ${y})`}><PlanWall wall={walls[side]} /></g>;
          });
        })}
        {rooms.map(({ id, name, room, furniture }, i) => {
          const marks = spreadMarks(furniture.flatMap(item => (item.position && numbers.has(item.id) ? [{ ...item.position, id: item.id }] : [])), letter(3.6));
          const size = `${length(room.width)} × ${length(room.length)}`;
          const spot = labelSpot(roomOutline(room), marks, { x: letter(Math.max(name.length * 0.95, size.length * 0.7) + 2), y: letter(5) });
          return (
            <g key={id} transform={`translate(${boxes[i].x} ${boxes[i].y})`} textAnchor="middle" fill={INK}>
              <g stroke="#fbfaf7" strokeWidth={letter(0.9)} paintOrder="stroke" strokeLinejoin="round">
                <text x={spot.x} y={spot.y} fontSize={letter(3.2)} fontWeight="700">{name}</text>
                <text x={spot.x} y={spot.y + letter(3.4)} fontSize={letter(2.5)}>{size}</text>
              </g>
              {marks.map(({ id: item, x, y }) => (
                <g key={item} transform={`translate(${x} ${y})`}>
                  <circle r={letter(1.7)} fill="#fff" stroke={INK} strokeWidth={letter(0.15)} />
                  <text y={letter(0.75)} fontSize={letter(2)} fontWeight="700">{numbers.get(item)}</text>
                </g>
              ))}
            </g>
          );
        })}
        <Measure from={left} to={right} at={top - 0.5} size={letter(2.8)} />
        <Measure from={top} to={bottom} at={left - 0.5} upright size={letter(2.8)} />
      </svg>
    </figure>
  );
}
