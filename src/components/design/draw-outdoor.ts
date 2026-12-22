import { shadeColor } from "@/lib/color";
import { BARRIERS, barrierSpans, gripsOf, type OutdoorItem } from "@/lib/outdoor";

/** Draws the garden on the floor plan, in metres. `scale` keeps lines and handles readable on big plots. */
export function drawOutdoor(ctx: CanvasRenderingContext2D, items: OutdoorItem[], selectedId: string | null, accent: string, scale: number) {
  const layers = ["ground", "barrier", "prop"];
  [...items].sort((a, b) => layers.indexOf(a.kind) - layers.indexOf(b.kind)).forEach(item => {
    const selected = item.id === selectedId;
    ctx.save();
    ctx.strokeStyle = selected ? accent : "#64748b";
    ctx.lineWidth = (selected ? 0.06 : 0.02) * scale;

    if (item.kind === "ground") {
      ctx.fillStyle = item.color;
      ctx.fillRect(item.x, item.z, item.width, item.length);
      ctx.strokeRect(item.x, item.z, item.width, item.length);
    } else if (item.kind === "prop") {
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(item.x, item.z, item.style === "lamp" ? 0.2 : item.style === "bush" ? 0.45 : 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shadeColor(item.color, -0.4);
      ctx.beginPath();
      ctx.arc(item.x, item.z, 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const thickness = Math.max(BARRIERS[item.style].thickness, 0.08 * scale);
      ctx.translate(item.x1, item.z1);
      ctx.rotate(Math.atan2(item.z2 - item.z1, item.x2 - item.x1));
      const { solid, gates } = barrierSpans(item);
      ctx.fillStyle = item.color;
      solid.forEach(({ start, end }) => {
        ctx.fillRect(start, -thickness / 2, end - start, thickness);
        ctx.strokeRect(start, -thickness / 2, end - start, thickness);
      });
      ctx.strokeStyle = selected ? accent : "#1e293b";
      ctx.lineWidth = 0.03 * scale;
      gates.forEach(({ gate, start, end }) => {
        const leaf = (hinge: number, width: number, direction: 1 | -1) => {
          ctx.beginPath();
          ctx.moveTo(hinge, 0);
          ctx.lineTo(hinge, width);
          ctx.arc(hinge, 0, width, Math.PI / 2, direction === 1 ? 0 : Math.PI, direction === 1);
          ctx.stroke();
        };
        if (gate.style === "single") leaf(start, end - start, 1);
        else if (gate.style === "double") { leaf(start, (end - start) / 2, 1); leaf(end, (end - start) / 2, -1); }
        else { ctx.setLineDash([0.2, 0.12]); ctx.beginPath(); ctx.moveTo(start, 0); ctx.lineTo(end, 0); ctx.stroke(); }
      });
    }
    ctx.restore();
  });

  const selected = items.find(item => item.id === selectedId);
  if (!selected) return;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = accent;
  ctx.lineWidth = 0.04 * scale;
  gripsOf(selected).forEach(({ x, y }) => {
    ctx.beginPath();
    ctx.arc(x, y, 0.13 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}
