"use client";

import { Component, useContext, useMemo, useState, useEffect, type ReactNode } from "react";
import * as THREE from "three";
import { useGLTF } from "@react-three/drei";
import { modelFile } from "@/lib/fine-models";
import { shadeColor } from "@/lib/color";
import type { FurnitureItem } from "@/lib/design-context";
import { storage } from "@/lib/firebase";
import { sway, swayingShadow } from "./breeze";
import { LampContext } from "./Sky3D";
import { ref, getDownloadURL } from "firebase/storage";

// Module-level cache: Firebase path -> resolved URL (or Promise of it)
const urlCache = new Map<string, string | null | Promise<string | null>>();

const LAMPS = ["table-lamp", "floor-lamp", "ceiling-light", "wall-light"];

// Hung at eye level unless the item says otherwise
const HANGING = ['clock', 'picture-frame'];

const NO_TURN: [number, number, number] = [0, 0, 0];

interface Furniture3DProps {
  item: Omit<FurnitureItem, 'id'>;
  /** Height of the ground a plant stands on. Set, its leaves move in the wind. */
  windFrom?: number;
}

export function Furniture3D({ item, windFrom }: Furniture3DProps) {
  const { type, width, depth, height, color, modelUrl, rotation = 0, elevation = HANGING.includes(type) ? 1.5 : 0, modelRotationOffset = NO_TURN, natural, originalColor, shade = 0 } = item;

  const getInitial = () => {
    if (!modelUrl) return null;
    if ((modelUrl.startsWith('http') || modelUrl.startsWith('/')) && !modelUrl.includes('firebasestorage.googleapis.com')) return modelUrl;

    const cached = urlCache.get(modelUrl);
    if (typeof cached === 'string' || cached === null) return cached;
    return undefined; // undefined = still resolving or promise pending
  };

  // undefined = resolving, null = error/no modelUrl, string = resolved
  const [resolvedUrl, setResolvedUrl] = useState<string | null | undefined>(getInitial);

  useEffect(() => {
    let isMounted = true;

    if (!modelUrl) {
      Promise.resolve().then(() => { if (isMounted) setResolvedUrl(null); });
      return () => { isMounted = false; };
    }

    // Direct URLs that are NOT firebase storage — no async needed
    if ((modelUrl.startsWith('http') || modelUrl.startsWith('/')) && !modelUrl.includes('firebasestorage.googleapis.com')) {
      Promise.resolve().then(() => { if (isMounted) setResolvedUrl(modelUrl); });
      return () => { isMounted = false; };
    }

    // Already cached or pending
    const cached = urlCache.get(modelUrl);

    if (typeof cached === 'string' || cached === null) {
      Promise.resolve().then(() => { if (isMounted) setResolvedUrl(cached); });
      return () => { isMounted = false; };
    }

    if (cached instanceof Promise) {
      THREE.DefaultLoadingManager.itemStart(modelUrl);
      cached.then(url => {
        if (isMounted) setResolvedUrl(url);
      }).finally(() => {
        THREE.DefaultLoadingManager.itemEnd(modelUrl);
      });
      return () => { isMounted = false; };
    }

    THREE.DefaultLoadingManager.itemStart(modelUrl);

    const resolveUrl = async (): Promise<string | null> => {
      try {
        let url = modelUrl;

        // If it's a relative path, get the download URL from Firebase SDK
        if (!modelUrl.startsWith('http') && !modelUrl.startsWith('/')) {
          const storageRef = ref(storage, modelUrl);
          url = await getDownloadURL(storageRef);
        }

        // Bypass proxy - CORS should allow direct Firebase Storage loading
        return url;
      } catch (err) {
        console.error(`Failed to resolve model URL: ${modelUrl}`, err);
        return null;
      }
    };

    const promise = resolveUrl();
    urlCache.set(modelUrl, promise);

    promise.then(url => {
      urlCache.set(modelUrl, url);
      if (isMounted) setResolvedUrl(url);
    }).finally(() => {
      THREE.DefaultLoadingManager.itemEnd(modelUrl);
    });

    return () => { isMounted = false; };
  }, [modelUrl]);


  // Convert material (for procedural fallback)
  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: shadeColor(color, shade),
      roughness: 0.7,
      metalness: 0.1,
    });
  }, [color, shade]);

  const fallback = () => {
    switch (type) {
      case 'chair':
        return <ChairGeometry width={width} depth={depth} height={height} material={material} />;
      case 'dining-table':
      case 'side-table':
        return <TableGeometry width={width} depth={depth} height={height} material={material} type={type} />;
      case 'sofa':
        return <SofaGeometry width={width} depth={depth} height={height} material={material} />;
      case 'cabinet':
        return <CabinetGeometry width={width} depth={depth} height={height} material={material} />;
      case 'clock':
        return <ClockGeometry radius={width / 2} depth={depth} material={material} />;
      case 'picture-frame':
        return <PictureFrameGeometry width={width} height={height} depth={depth} material={material} />;
      case 'fireplace':
        return <CabinetGeometry width={width} depth={depth} height={height} material={material} />;
      default:
        return (
          <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
            <boxGeometry args={[width, height, depth]} />
            <primitive object={material} attach="material" />
          </mesh>
        );
    }
  };

  const renderContent = () => {
    // Still resolving the URL — render nothing to avoid placeholder flash
    if (resolvedUrl === undefined) {
      return null;
    }

    // URL resolved successfully — render the 3D model
    if (resolvedUrl) {
      return (
        <ModelBoundary key={resolvedUrl} fallback={fallback()}>
        <ModelLoader
          url={resolvedUrl}
          width={width}
          height={height}
          depth={depth}
          rotationOffset={modelRotationOffset}
          color={color}
          natural={natural}
          originalColor={originalColor}
          shade={shade}
          windFrom={windFrom}
          lamp={LAMPS.includes(type)}
        />
        </ModelBoundary>
      );
    }

    // No model, or its address could not be found
    return fallback();
  };

  return (
    <group
      rotation={[0, -(rotation * Math.PI) / 180, 0]}
      position={[0, elevation, 0]}
    >
      {renderContent()}
    </group>
  );
}

/** Shows the fallback when a model file is missing or broken, instead of losing the whole view. */
export class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('A 3D model could not be shown:', error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Whether a model says which of its parts glow. */
function glowingParts(scene: THREE.Object3D): boolean {
  let marked = false;
  scene.traverse(object => {
    const { material } = object as THREE.Mesh;
    for (const { emissive } of material ? ([material].flat() as THREE.MeshStandardMaterial[]) : []) if (emissive && emissive.r + emissive.g + emissive.b > 0) marked = true;
  });
  return marked;
}

interface ModelLoaderProps {
  url: string;
  width: number;
  height: number;
  depth: number;
  rotationOffset?: [number, number, number];
  color: string;
  /** Keep the model's own materials */
  natural?: boolean;
  /** The model's average colour, when known, so a new colour keeps its grain */
  originalColor?: string;
  shade: number;
  windFrom?: number;
  /** Glows only while the lights are on */
  lamp?: boolean;
}

function ModelLoader({ url, width, height, depth, rotationOffset = NO_TURN, color, natural, originalColor, shade, windFrom, lamp }: ModelLoaderProps) {
  const { scene } = useGLTF(modelFile(url));
  const on = useContext(LampContext);

  const clonedScene = useMemo(() => {
    const copy = scene.clone(true);
    const wanted = new THREE.Color(shadeColor(color, shade));
    const average = originalColor ? new THREE.Color(originalColor) : null;
    const part = (channel: 'r' | 'g' | 'b') => (average ? Math.min(wanted[channel] / Math.max(average[channel], 0.03), 5) : 1);
    const repaint = (material: THREE.Material) => {
      // Cloned, so the cached model keeps its own look
      const own = material.clone() as THREE.MeshStandardMaterial;
      if (!own.color) return own;
      // Keeps table tops and floors sharp when seen at an angle
      for (const map of [own.map, own.normalMap]) if (map) map.anisotropy = 8;
      if (natural) own.color.multiplyScalar(1 + shade);
      else if (average) own.color.setRGB(own.color.r * part('r'), own.color.g * part('g'), own.color.b * part('b'));
      else own.color.copy(wanted);
      return own;
    };
    copy.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(repaint) : repaint(mesh.material);
      if (windFrom === undefined || Array.isArray(mesh.material)) return;
      sway(mesh.material, windFrom);
      mesh.customDepthMaterial = swayingShadow(mesh.material as THREE.MeshStandardMaterial, windFrom);
    });
    return copy;
  }, [scene, color, natural, originalColor, shade, windFrom]);

  useEffect(() => {
    if (!lamp) return;
    const marked = glowingParts(scene);
    clonedScene.traverse(object => {
      const { material } = object as THREE.Mesh;
      for (const part of material ? ([material].flat() as THREE.MeshStandardMaterial[]) : []) {
        if (!part.emissive) continue;
        if (marked) { part.emissiveIntensity = (part.userData.glow ??= part.emissiveIntensity) * (0.06 + on * 1.4); continue; }
        // Models that mark no bulb: their pale parts, such as shades, glow a little
        if (!part.emissiveMap) { part.emissive.set("#ffdcb0"); part.emissiveMap = part.map; part.needsUpdate = true; }
        part.emissiveIntensity = on * 0.3;
      }
    });
  }, [clonedScene, scene, lamp, on]);

  // Auto-scaling logic
  const { scale, centerOffset } = useMemo(() => {
    const box = new THREE.Box3();

    // Traverse and expand box only for meshes to avoid including lights/cameras
    clonedScene.traverse((obj: THREE.Object3D) => {
      if ((obj as THREE.Mesh).isMesh) {
        box.expandByObject(obj);
      }
    });

    // Fallback if no meshes found
    if (box.isEmpty()) {
      box.setFromObject(clonedScene);
    }

    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    // If size is 0 (empty model), fallback
    if (size.x === 0 || size.y === 0 || size.z === 0) return { scale: 1, centerOffset: [0, 0, 0] as [number, number, number] };

    // Check if rotated 90 degrees around X-axis (approx)
    const isRotatedX = Math.abs(rotationOffset[0] - Math.PI / 2) < 0.1;

    const scaleX = width / size.x;
    const scaleY = (isRotatedX ? depth : height) / size.y;
    const scaleZ = (isRotatedX ? height : depth) / size.z;
    const scaleFactor = Math.min(scaleX, scaleY, scaleZ);

    return {
      scale: scaleFactor,
      centerOffset: [-center.x * scaleFactor, -box.min.y * scaleFactor, -center.z * scaleFactor] as [number, number, number]
    };
  }, [clonedScene, width, height, depth, rotationOffset]);

  return (
    <primitive
      object={clonedScene}
      scale={[scale, scale, scale]}
      position={centerOffset}
      rotation={rotationOffset}
    />
  );
}

// Procedural Geometries Fallback

function ChairGeometry({ width, depth, height, material }: { width: number, depth: number, height: number, material: THREE.Material }) {
  const seatHeight = height * 0.45;
  const legThickness = Math.min(width, depth) * 0.1;
  const backHeight = height - seatHeight;
  const backThickness = depth * 0.1;

  return (
    <group position={[0, height / 2, 0]}>
      {/* Seat */}
      <mesh position={[0, seatHeight - height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, legThickness, depth]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Backrest */}
      <mesh position={[0, (seatHeight + backHeight / 2) - height / 2, -depth / 2 + backThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, backHeight, backThickness]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Legs (4) */}
      <mesh position={[-width / 2 + legThickness / 2, (seatHeight / 2) - height / 2, -depth / 2 + legThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, seatHeight, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[width / 2 - legThickness / 2, (seatHeight / 2) - height / 2, -depth / 2 + legThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, seatHeight, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[-width / 2 + legThickness / 2, (seatHeight / 2) - height / 2, depth / 2 - legThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, seatHeight, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[width / 2 - legThickness / 2, (seatHeight / 2) - height / 2, depth / 2 - legThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, seatHeight, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}

function TableGeometry({ width, depth, height, material }: { width: number, depth: number, height: number, material: THREE.Material, type: string }) {
  const topThickness = height * 0.05;
  const legThickness = Math.min(width, depth) * 0.08;

  return (
    <group position={[0, height / 2, 0]}>
      {/* Table Top */}
      <mesh position={[0, height / 2 - topThickness / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, topThickness, depth]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Legs (4) */}
      <mesh position={[-width / 2 + legThickness, 0, -depth / 2 + legThickness]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, height, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[width / 2 - legThickness, 0, -depth / 2 + legThickness]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, height, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[-width / 2 + legThickness, 0, depth / 2 - legThickness]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, height, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[width / 2 - legThickness, 0, depth / 2 - legThickness]} castShadow receiveShadow>
        <boxGeometry args={[legThickness, height, legThickness]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}

function SofaGeometry({ width, depth, height, material }: { width: number, depth: number, height: number, material: THREE.Material }) {
  const seatHeight = height * 0.4;
  const backHeight = height;
  const backThickness = depth * 0.2;
  const armWidth = width * 0.1;
  const armHeight = height * 0.6;

  return (
    <group position={[0, height / 2, 0]}>
      {/* Seat Base */}
      <mesh position={[0, seatHeight / 2 - height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, seatHeight, depth]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Backrest */}
      <mesh position={[0, backHeight / 2 - height / 2, -depth / 2 + backThickness / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, backHeight, backThickness]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Arms */}
      <mesh position={[-width / 2 + armWidth / 2, armHeight / 2 - height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[armWidth, armHeight, depth]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[width / 2 - armWidth / 2, armHeight / 2 - height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[armWidth, armHeight, depth]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}

function CabinetGeometry({ width, depth, height, material }: { width: number, depth: number, height: number, material: THREE.Material }) {
  return (
    <group position={[0, height / 2, 0]}>
      {/* Main Body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <primitive object={material} attach="material" />
      </mesh>
    </group>
  );
}

function ClockGeometry({ radius, depth, material }: { radius: number, depth: number, material: THREE.Material }) {
  return (
    <group rotation={[Math.PI / 2, 0, 0]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, depth, 32]} />
        <primitive object={material} attach="material" />
      </mesh>
      {/* Clock Face Details (simplified) */}
      <mesh position={[0, depth / 2 + 0.001, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[radius * 0.9, radius * 0.9, 0.001, 32]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Hands */}
      <mesh position={[0, depth / 2 + 0.002, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[radius * 0.05, 0.001, radius * 0.8]} />
        <meshStandardMaterial color="#000000" />
      </mesh>
      <mesh position={[0, depth / 2 + 0.002, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[radius * 0.05, 0.001, radius * 0.5]} />
        <meshStandardMaterial color="#000000" />
      </mesh>
    </group>
  );
}

function PictureFrameGeometry({ width, height, depth, material }: { width: number, height: number, depth: number, material: THREE.Material }) {
  const frameThickness = Math.min(width, height) * 0.1;

  return (
    <group>
      {/* Frame Background/Backing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <primitive object={material} attach="material" />
      </mesh>

      {/* Picture Area (White Canvas) */}
      <mesh position={[0, 0, depth / 2 + 0.001]}>
        <planeGeometry args={[width - frameThickness * 2, height - frameThickness * 2]} />
        <meshStandardMaterial color="#f0f0f0" />
      </mesh>

      {/* Frame Borders (Visual only, handled by backing mesh texture/color mainly but let's add depth if needed) */}
      {/* For simplicity, the backing mesh acts as the frame, and we just put a "canvas" on top */}
    </group>
  );
}
