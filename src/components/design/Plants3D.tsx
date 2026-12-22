"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Prop } from "@/lib/outdoor";
import { sway, swayingShadow } from "./breeze";

/** A slightly folded, pointed leaf, one unit long. */
const LEAF = new THREE.BufferGeometry();
LEAF.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.24, 0.28, 0.07, 0.27, 0.58, 0.08, 0, 1, -0.04, -0.27, 0.58, 0.08, -0.24, 0.28, 0.07], 3));
LEAF.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
LEAF.computeVertexNormals();

/** The same number always grows the same plant. */
function randomizer(text: string) {
  let state = [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 2147483646, 7) + 1;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

interface Growth { leaves: THREE.InstancedMesh; branches: { from: THREE.Vector3; to: THREE.Vector3; radius: number }[] }

function grow({ id, style, height, color }: Pick<Prop, "id" | "style" | "height" | "color">): Growth {
  const random = randomizer(id);
  const spots: { at: THREE.Vector3; out: THREE.Vector3; size: number }[] = [];
  const branches: Growth["branches"] = [];

  if (style === "conifer") {
    for (let i = 0; i < 2600; i++) {
      const up = 0.1 + 0.9 * (1 - Math.sqrt(random()));
      const layer = 1 - ((up * 13) % 1) * 0.35;
      const reach = (1 - up) * 0.24 * height * layer * (0.45 + 0.55 * Math.sqrt(random()));
      const angle = random() * Math.PI * 2;
      const out = new THREE.Vector3(Math.cos(angle), -0.35, Math.sin(angle));
      spots.push({ at: new THREE.Vector3(out.x * reach, up * height, out.z * reach), out, size: height * 0.045 * (0.6 + random() * 0.6) });
    }
  } else {
    const bush = style === "bush";
    const clumps = Array.from({ length: bush ? 7 : 13 }, () => {
      const angle = random() * Math.PI * 2;
      const away = Math.sqrt(random()) * (bush ? 0.38 : 0.24);
      const up = bush ? 0.3 + random() * 0.3 : 0.5 + random() * 0.34;
      return { centre: new THREE.Vector3(Math.cos(angle) * away * height, up * height, Math.sin(angle) * away * height), radius: height * (bush ? 0.3 : 0.13 + random() * 0.06) };
    });
    if (!bush) {
      const fork = new THREE.Vector3(0, height * 0.36, 0);
      branches.push(...clumps.map(({ centre }) => ({ from: fork.clone().setY(height * (0.28 + random() * 0.12)), to: centre, radius: height * 0.009 })));
    }
    const each = bush ? 300 : 640;
    for (const { centre, radius } of clumps) {
      for (let i = 0; i < each; i++) {
        const out = new THREE.Vector3(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
        if (out.lengthSq() > 1 || out.lengthSq() < 0.01) continue;
        out.normalize();
        spots.push({ at: centre.clone().addScaledVector(out, radius * (0.55 + 0.45 * Math.sqrt(random()))), out, size: (bush ? 0.08 : 0.024) * height * (0.7 + random() * 0.6) });
      }
    }
  }

  const material = sway(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }));
  const leaves = new THREE.InstancedMesh(LEAF, material, spots.length);
  const helper = new THREE.Object3D();
  const base = new THREE.Color(color);
  const tone = new THREE.Color();
  spots.forEach(({ at, out, size }, i) => {
    helper.position.copy(at);
    helper.lookAt(at.x + out.x + random() - 0.5, at.y + out.y + random() - 0.5, at.z + out.z + random() - 0.5);
    helper.rotateX(1.1 + random() * 0.8);
    helper.scale.setScalar(size);
    helper.updateMatrix();
    leaves.setMatrixAt(i, helper.matrix);
    // Leaves deep inside the crown are darker
    const light = 0.6 + 0.45 * (at.y / height) + (random() - 0.5) * 0.3;
    leaves.setColorAt(i, tone.copy(base).multiplyScalar(light));
  });
  leaves.castShadow = leaves.receiveShadow = true;
  leaves.customDepthMaterial = swayingShadow();
  leaves.computeBoundingSphere();
  return { leaves, branches };
}

function Branch({ from, to, radius }: Growth["branches"][number]) {
  const middle = from.clone().lerp(to, 0.5);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return (
    <mesh position={middle} quaternion={turn} castShadow>
      <cylinderGeometry args={[radius * 0.5, radius, from.distanceTo(to), 6]} />
      <meshStandardMaterial color="#5b4433" roughness={1} />
    </mesh>
  );
}

function Growing({ id, style, height, color }: Pick<Prop, "id" | "style" | "height" | "color">) {
  const { leaves, branches } = useMemo(() => grow({ id, style, height, color }), [id, style, height, color]);
  useEffect(() => () => { (leaves.material as THREE.Material).dispose(); leaves.customDepthMaterial?.dispose(); leaves.dispose(); }, [leaves]);
  const trunk = style === "conifer" ? height * 0.9 : height * 0.42;
  return (
    <>
      <primitive object={leaves} />
      {style !== "bush" && (
        <mesh position={[0, trunk / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[height * (style === "conifer" ? 0.004 : 0.018), height * 0.03, trunk, 10]} />
          <meshStandardMaterial color="#5b4433" roughness={1} />
        </mesh>
      )}
      {branches.map((branch, i) => <Branch key={i} {...branch} />)}
    </>
  );
}

export const Plant3D = ({ id, style, height, color }: Prop) => <Growing id={id} style={style} height={height} color={color} />;
