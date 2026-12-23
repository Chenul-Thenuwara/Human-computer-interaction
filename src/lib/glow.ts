import * as THREE from "three";

/** Where a lamp shines from, as shares of its size: across from its middle, and up from its base. */
export interface Glow { x: number; y: number; z: number; /** Length of the glowing part, as shares of the lamp's width and depth */ spanX: number; spanZ: number; /** Only lights what is below it */ down: boolean; /** The model shows no glowing part of its own */ bulb?: boolean }

const PARTS = /lamp|light|bulb|flame|globe/i;
const SIDE = 128;
/** A shade or housing this close above a bulb, in metres, sends its light down. */
const SHADE = 0.4;
const SAMPLES = 24;

/** Reads how bright an emissive picture is. Returns null where pictures can't be read. */
function brightness(map: THREE.Texture): ((u: number, v: number) => number) | null {
  if (typeof document === "undefined" || !map.image) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  try {
    context.drawImage(map.image as CanvasImageSource, 0, 0, SIDE, SIDE);
    const { data } = context.getImageData(0, 0, SIDE, SIDE);
    const wrap = (value: number) => Math.min(SIDE - 1, Math.floor((value - Math.floor(value)) * SIDE));
    return (u, v) => { const i = (wrap(map.flipY ? 1 - v : v) * SIDE + wrap(u)) * 4; return (data[i] + data[i + 1] + data[i + 2]) / 765; };
  } catch { return null; }
}

/** Runs a check that sees surfaces from behind too, such as the inside of a shade. */
function bothSides<T>(lamp: THREE.Object3D, check: () => T): T {
  const before = new Map<THREE.Material, THREE.Side>();
  lamp.traverse(object => {
    const { material } = object as THREE.Mesh;
    for (const one of material ? [material].flat() : []) if (!before.has(one)) { before.set(one, one.side); one.side = THREE.DoubleSide; }
  });
  try { return check(); } finally { before.forEach((side, material) => { material.side = side; }); }
}

/** A likely place for the bulb in a model that doesn't mark one: up inside a hanging shade, or in the top part of a standing lamp. */
export function guessGlow(lamp: THREE.Object3D, mount?: string): Glow {
  lamp.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(lamp);
  const size = box.getSize(new THREE.Vector3()).max(new THREE.Vector3(1e-4, 1e-4, 1e-4));
  const middle = box.getCenter(new THREE.Vector3());
  const glow = { x: 0, z: 0, spanX: 0, spanZ: 0, bulb: true };
  if (mount === "wall") return { ...glow, y: 0.5, down: false };
  if (mount === "ceiling") {
    return bothSides(lamp, () => {
      const ray = new THREE.Raycaster();
      const from = new THREE.Vector3(middle.x, box.min.y - 0.01, middle.z);
      ray.set(from, new THREE.Vector3(0, 1, 0));
      const [hit] = ray.intersectObject(lamp, true);
      const up = hit && hit.distance < size.y * 0.7 ? Math.max(hit.distance - 0.05, 0) : 0;
      const spot = from.clone().setY(from.y + up);
      const around = Array.from({ length: 8 }, (_, i) => {
        ray.set(spot, new THREE.Vector3(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)));
        return ray.intersectObject(lamp, true).length > 0;
      });
      return { ...glow, y: (spot.y - box.min.y) / size.y, down: up > 0.03 && around.filter(Boolean).length >= 6 };
    });
  }
  // The shade isn't always above the foot, as with arc lamps
  const centre = new THREE.Vector3();
  const point = new THREE.Vector3();
  let count = 0;
  lamp.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const share = (point.y - box.min.y) / size.y;
      if (share > 0.6 && share < 0.95) { centre.add(point); count++; }
    }
  });
  if (count) centre.divideScalar(count); else centre.copy(middle);
  return { ...glow, x: (centre.x - middle.x) / size.x, z: (centre.z - middle.z) / size.z, y: 0.8, down: false };
}

/** Whether most of the glowing parts have something solid just above them. */
function shaded(lamp: THREE.Object3D, spots: THREE.Vector3[], glowing: Map<THREE.Object3D, ReturnType<typeof brightness>>): boolean {
  const ray = new THREE.Raycaster();
  ray.far = SHADE;
  const up = new THREE.Vector3(0, 1, 0);
  const picked = spots.filter((_, i) => i % Math.ceil(spots.length / SAMPLES) === 0);
  const covered = bothSides(lamp, () => picked.filter(spot => {
    ray.set(spot, up);
    return ray.intersectObject(lamp, true).some(({ object, uv }) => {
      if (!glowing.has(object)) return true;
      const read = glowing.get(object);
      return !!read && !!uv && read(uv.x, uv.y) < 0.25;
    });
  }));
  return picked.length > 0 && covered.length > picked.length * 0.6;
}

/** Finds the parts of a lamp that glow, and which way they face. Null when the model doesn't say. */
export function findGlow(lamp: THREE.Object3D): Glow | null {
  lamp.updateMatrixWorld(true);
  const whole = new THREE.Box3();
  const lit = new THREE.Box3();
  const centre = new THREE.Vector3();
  const spots: THREE.Vector3[] = [];
  const glowing = new Map<THREE.Object3D, ReturnType<typeof brightness>>();
  const facing = new THREE.Vector3();
  let total = 0;
  const [a, b, c, cross, middle] = Array.from({ length: 5 }, () => new THREE.Vector3());
  lamp.traverse(object => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    whole.expandByObject(mesh);
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const emits = !!material.emissive && material.emissive.r + material.emissive.g + material.emissive.b > 0;
    // Parts of a model often repeat its name, so a name alone only counts for separate, plainly named pieces
    if (!emits && !/(_|\b)(bulb|flame|globe)/i.test(material.name) && !(PARTS.test(material.name) && /glass|_light$/i.test(material.name))) return;
    const read = emits && material.emissiveMap ? brightness(material.emissiveMap) : null;
    if (emits && material.emissiveMap && !read) return;
    glowing.set(mesh, read);
    const { position, uv } = mesh.geometry.attributes;
    const { index } = mesh.geometry;
    const count = index ? index.count : position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const [i1, i2, i3] = [0, 1, 2].map(k => (index ? index.getX(i + k) : i + k));
      if (read) {
        if (!uv || read((uv.getX(i1) + uv.getX(i2) + uv.getX(i3)) / 3, (uv.getY(i1) + uv.getY(i2) + uv.getY(i3)) / 3) < 0.25) continue;
      }
      a.fromBufferAttribute(position, i1).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, i2).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, i3).applyMatrix4(mesh.matrixWorld);
      cross.crossVectors(middle.copy(b).sub(a), c.clone().sub(a));
      const area = cross.length() / 2;
      if (area <= 0) continue;
      lit.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      centre.addScaledVector(middle.copy(a).add(b).add(c).divideScalar(3), area);
      // Tops of a closed strip sit inside its housing, so they say nothing about what covers it
      if (cross.y <= area * 0.2) spots.push(middle.clone());
      facing.addScaledVector(cross, 0.5);
      total += area;
    }
  });
  if (total === 0) return null;
  const size = whole.getSize(new THREE.Vector3()).max(new THREE.Vector3(1e-4, 1e-4, 1e-4));
  const base = whole.getCenter(new THREE.Vector3());
  const span = lit.getSize(new THREE.Vector3());
  centre.divideScalar(total);
  return {
    x: (centre.x - base.x) / size.x, y: (centre.y - whole.min.y) / size.y, z: (centre.z - base.z) / size.z,
    spanX: span.x / size.x, spanZ: span.z / size.z,
    down: facing.y / total < -0.5 || shaded(lamp, spots, glowing),
  };
}
