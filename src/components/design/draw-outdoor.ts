import { shadeColor } from "@/lib/color";
import { BARRIERS, barrierSpans, gripsOf, isLeafy, TURN_REACH, type OutdoorItem } from "@/lib/outdoor";

/** Draws the garden on the floor plan, in metres. `scale` keeps lines and handles readable on big plots. */
export function drawOutdoor(ctx: CanvasRenderingContext2D, items: OutdoorItem[], selectedId: string | null, accent: string, scale: number) {
  const layers = ["ground", "structure", "barrier", "model", "prop"];
  [...items].sort((a, b) => layers.indexOf(a.kind) - layers.indexOf(b.kind)).forEach(item => {
    const selected = item.id === selectedId;
    ctx.save();
    ctx.strokeStyle = selected ? accent : "#64748b";
    ctx.lineWidth = (selected ? 0.06 : 0.02) * scale;

    if (item.kind === "ground") {
      ctx.fillStyle = item.color;
      ctx.fillRect(item.x, item.z, item.width, item.length);
      ctx.strokeRect(item.x, item.z, item.width, item.length);
    } else if (item.kind === "structure") {
      ctx.translate(item.x + item.width / 2, item.z + item.length / 2);
      ctx.rotate((item.turn * Math.PI) / 2);
      const [w, l] = item.turn % 2 ? [item.length, item.width] : [item.width, item.length];
      ctx.globalAlpha = item.base ? 0.55 : 0.9;
      ctx.fillStyle = item.color;
      ctx.fillRect(-w / 2, -l / 2, w, l);
      ctx.globalAlpha = 1;
      if (item.base) ctx.setLineDash([0.15, 0.1]);
      ctx.strokeRect(-w / 2, -l / 2, w, l);
      ctx.setLineDash([]);
      const line = (...points: [number, number][]) => { ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke(); };
      if (item.style === "stairs" || item.style === "steps") {
        const count = Math.max(1, Math.round(item.height / 0.175));
        for (let i = 1; i < count; i++) line([-w / 2, -l / 2 + (l * i) / count], [w / 2, -l / 2 + (l * i) / count]);
      }
      // The arrow points up the slope
      if (["stairs", "steps", "ramp"].includes(item.style)) {
        ctx.lineWidth = 0.04 * scale;
        const tip = Math.min(w, l) * 0.2;
        line([0, l * 0.35], [0, -l * 0.35]);
        line([-tip, -l * 0.35 + tip], [0, -l * 0.35], [tip, -l * 0.35 + tip]);
      }
      if (item.style === "lift") { line([-w / 2, l / 2], [w / 2, -l / 2]); line([-w / 2, -l / 2], [w / 2, l / 2]); ctx.lineWidth = 0.09; line([-w / 2 + 0.3, -l / 2], [w / 2 - 0.3, -l / 2]); }
      if (item.style === "pergola") for (let x = -w / 2 + 0.45; x < w / 2; x += 0.45) line([x, -l / 2], [x, l / 2]);
      if (item.style === "balcony" && item.railing !== "none") {
        ctx.lineWidth = 0.08;
        line([-w / 2 + 0.04, -l / 2], [-w / 2 + 0.04, l / 2 - 0.04], [w / 2 - 0.04, l / 2 - 0.04], [w / 2 - 0.04, -l / 2]);
      }
    } else if (item.kind === "model") {
      const { width: w, depth: d } = item;
      ctx.translate(item.x, item.z);
      ctx.rotate(((item.rotation ?? 0) * Math.PI) / 180);
      ctx.fillStyle = item.color;
      ctx.globalAlpha = isLeafy(item) ? 0.65 : 0.95;
      ctx.beginPath();
      if (isLeafy(item)) ctx.ellipse(0, 0, w / 2, d / 2, 0, 0, Math.PI * 2);
      else ctx.roundRect(-w / 2, -d / 2, w, d, Math.min(w, d) * 0.15);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      if (!isLeafy(item)) {
        // A bar along the back shows which way it faces
        ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
        ctx.fillRect(-w / 2, -d / 2, w, Math.min(0.1, d / 4));
      }
      if (selected) {
        ctx.beginPath();
        ctx.moveTo(0, -d / 2);
        ctx.lineTo(0, -d / 2 - TURN_REACH);
        ctx.stroke();
      }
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
