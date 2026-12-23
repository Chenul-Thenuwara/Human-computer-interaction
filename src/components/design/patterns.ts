import * as THREE from "three";
import type { Surface } from "@/lib/outdoor";
import type { Point } from "@/lib/polygon";
import type { RoofMaterial } from "@/lib/roofs";

export type Pattern = Exclude<RoofMaterial, "smooth"> | Surface | "leaves";

/** How many metres one repeat of the pattern covers. */
const METRES: Record<Pattern, number> = {
  tile: 1.2, slate: 1.2, shingle: 1, metal: 1.6, thatch: 1.5, grass: 3, paving: 1.2, brick: 0.96,
  cobble: 1.2, gravel: 1.5, concrete: 4, asphalt: 2, decking: 1.2, water: 4, soil: 2, leaves: 1.2,
};

const SIZE = 256;
const cache = new Map<Pattern, THREE.CanvasTexture>();

/** Repeatable "random" numbers, so the same surface always looks the same. */
function randomizer(seed = 7) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const grey = (level: number) => `rgb(${level}, ${level}, ${level})`;

function draw(ctx: CanvasRenderingContext2D, pattern: Pattern) {
  const random = randomizer();
  const fill = (level: number) => { ctx.fillStyle = grey(level); ctx.fillRect(0, 0, SIZE, SIZE); };
  /** Rows of blocks, with every other row shifted */
  const blocks = (columns: number, rows: number, gap: number, joint: number, offset: number, vary = 26) => {
    fill(joint);
    const width = SIZE / columns;
    const height = SIZE / rows;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = column * width + (row % 2) * offset * width;
        ctx.fillStyle = grey(255 - random() * vary);
        for (const wrap of [0, -SIZE]) ctx.fillRect(x + wrap + gap / 2, row * height + gap / 2, width - gap, height - gap);
      }
    }
  };
  const specks = (count: number, size: number, low: number, high: number) => {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = grey(low + random() * (high - low));
      ctx.beginPath();
      ctx.ellipse(random() * SIZE, random() * SIZE, size * (0.5 + random()), size * (0.5 + random()), random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  switch (pattern) {
    case "tile": {
      const columns = 6, rows = 4, width = SIZE / columns, height = SIZE / rows;
      for (let column = 0; column < columns; column++) {
        const curve = ctx.createLinearGradient(column * width, 0, (column + 1) * width, 0);
        curve.addColorStop(0, grey(120)); curve.addColorStop(0.45, grey(255)); curve.addColorStop(1, grey(140));
        ctx.fillStyle = curve;
        ctx.fillRect(column * width, 0, width + 1, SIZE);
      }
      for (let row = 0; row < rows; row++) {
        const edge = ctx.createLinearGradient(0, row * height, 0, row * height + 14);
        edge.addColorStop(0, "rgba(0, 0, 0, 0.6)"); edge.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = edge;
        ctx.fillRect(0, row * height, SIZE, 14);
      }
      break;
    }
    case "slate": blocks(4, 6, 4, 110, 0.5, 60); break;
    case "shingle": blocks(6, 8, 3, 130, 0.5, 80); break;
    case "paving": blocks(2, 2, 6, 150, 0, 22); break;
    case "brick": blocks(4, 8, 6, 175, 0.5, 60); break;
    case "decking": blocks(1, 8, 5, 90, 0, 45); break;
    case "metal":
      fill(235);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = grey(150); ctx.fillRect(i * 64, 0, 5, SIZE);
        ctx.fillStyle = grey(255); ctx.fillRect(i * 64 + 5, 0, 5, SIZE);
      }
      break;
    case "thatch":
      fill(190);
      for (let i = 0; i < 2200; i++) { ctx.fillStyle = grey(130 + random() * 125); ctx.fillRect(random() * SIZE, random() * SIZE, 2, 12 + random() * 26); }
      break;
    case "cobble": fill(120); blocks(6, 6, 9, 115, 0.5, 70); specks(400, 1.5, 120, 220); break;
    case "gravel": fill(170); specks(2600, 4, 130, 255); break;
    case "asphalt": fill(215); specks(3000, 1.4, 150, 255); break;
    case "concrete": fill(245); specks(900, 2, 225, 255); ctx.strokeStyle = grey(180); ctx.lineWidth = 2; ctx.strokeRect(0, 0, SIZE, SIZE); break;
    case "soil": fill(190); specks(1800, 4, 120, 235); break;
    case "leaves": fill(150); specks(2400, 7, 110, 255); break;
    case "water":
      fill(235);
      ctx.lineWidth = 3;
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.3 + random() * 0.6})`;
        const x = random() * SIZE, y = random() * SIZE;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 25, y - 9, x + 50, y); ctx.stroke();
      }
      break;
    default: // grass
      fill(205);
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = grey(160 + random() * 95); ctx.fillRect(random() * SIZE, random() * SIZE, 1.5, 3 + random() * 6); }
  }
}

/** A greyscale texture that takes on the colour of the material it is used in. Texture coordinates are in metres. */
export function patternTexture(pattern: Pattern): THREE.CanvasTexture {
  let texture = cache.get(pattern);
  if (!texture) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    draw(canvas.getContext("2d")!, pattern);
    texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(1 / METRES[pattern]);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    cache.set(pattern, texture);
  }
  return texture;
}

/** Texture coordinates in metres for a box, so patterns keep their real size on it. */
export function boxGeometry(width: number, height: number, depth: number, x = 0, y = 0, z = 0) {
  const geometry = new THREE.BoxGeometry(width, height, depth).translate(x, y, z);
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, px, pz);
    else if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, pz, py);
    else uv.setXY(i, px, py);
  }
  return geometry;
}

/** A flat, convex plate with its corners on the plan, textured in metres like `boxGeometry`. */
export function plateGeometry(corners: Point[], bottom: number, top: number) {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], index: number[] = [];
  const face = (points: [number, number, number][], normal: [number, number, number], uv: (p: [number, number, number]) => [number, number]) => {
    const start = positions.length / 3;
    for (const point of points) { positions.push(...point); normals.push(...normal); uvs.push(...uv(point)); }
    for (let i = 1; i < points.length - 1; i++) index.push(start, start + i, start + i + 1);
  };
  const clockwise = corners.reduce((sum, a, i) => { const b = corners[(i + 1) % corners.length]; return sum + a.x * b.y - b.x * a.y; }, 0) > 0;
  const ring = clockwise ? corners : [...corners].reverse();
  face([...ring].reverse().map(p => [p.x, top, p.y]), [0, 1, 0], ([x, , z]) => [x, z]);
  face(ring.map(p => [p.x, bottom, p.y]), [0, -1, 0], ([x, , z]) => [x, z]);
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    face([[a.x, bottom, a.y], [a.x, top, a.y], [b.x, top, b.y], [b.x, bottom, b.y]], [(b.y - a.y) / length, 0, -(b.x - a.x) / length], ([x, y, z]) => [((x - a.x) * (b.x - a.x) + (z - a.y) * (b.y - a.y)) / length, y]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}
