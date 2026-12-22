import { shadeColor } from "@/lib/color";
import type { RoomData } from "@/lib/design-context";
import { roomsOn } from "@/lib/levels";
import { roomOutline } from "@/lib/shape";

/** Small top-down drawing of a design's ground floor. */
export function RoomPlanPreview({ rooms: all, className }: { rooms: RoomData[]; className?: string }) {
  const rooms = roomsOn(all, 0).length ? roomsOn(all, 0) : all;
  const boxes = rooms.map(({ room }) => ({ x: room.position?.x ?? 0, y: room.position?.z ?? 0, w: room.width, h: room.length }));
  const left = Math.min(...boxes.map(b => b.x));
  const top = Math.min(...boxes.map(b => b.y));
  const width = Math.max(...boxes.map(b => b.x + b.w)) - left;
  const height = Math.max(...boxes.map(b => b.y + b.h)) - top;
  const margin = 0.3;

  return (
    <svg
      viewBox={`${left - margin} ${top - margin} ${width + margin * 2} ${height + margin * 2}`}
      className={className}
      aria-hidden="true"
    >
      {rooms.map(({ id, room, furniture }, index) => (
        <g key={id} transform={`translate(${boxes[index].x} ${boxes[index].y})`}>
          <polygon
            points={roomOutline(room).map(p => `${p.x},${p.y}`).join(" ")}
            fill={shadeColor(room.floorColor, room.shade)}
            stroke={shadeColor(room.wallColor, room.shade)}
            strokeWidth={0.12}
          />
          {furniture.map(item => item.position && (
            <rect
              key={item.id}
              x={-item.width / 2}
              y={-item.depth / 2}
              width={item.width}
              height={item.depth}
              rx={0.06}
              fill={shadeColor(item.color, (room.shade ?? 0) + (item.shade ?? 0))}
              stroke="#00000055"
              strokeWidth={0.03}
              transform={`translate(${item.position.x} ${item.position.y}) rotate(${item.rotation ?? 0})`}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
