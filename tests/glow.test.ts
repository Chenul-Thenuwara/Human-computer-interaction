import { expect, it } from "vitest";
import * as THREE from "three";
import { findGlow } from "../src/lib/glow";

const dark = new THREE.MeshStandardMaterial({ color: "#111111" });
const bright = new THREE.MeshStandardMaterial({ emissive: "#ffffff" });

it("finds the glowing underside of a hanging bar, and that it shines down", () => {
  const lamp = new THREE.Group();
  lamp.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(0, 0.05, 0), dark));
  lamp.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.1).translate(0, 0.975, 0), dark));
  lamp.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.06).rotateX(Math.PI / 2), bright));
  expect(findGlow(lamp)).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(0), spanX: expect.closeTo(1), down: true });
});

it("sends the light of a covered strip down, even when the strip is a closed box", () => {
  const lamp = new THREE.Group();
  lamp.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(0, 0.07, 0), dark));
  lamp.add(new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.02, 0.08).translate(0, 0.01, 0), bright));
  expect(findGlow(lamp)?.down).toBe(true);
});

it("finds a bulb that shines all round", () => {
  const lamp = new THREE.Group();
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8).translate(0, 0.4, 0), dark));
  lamp.add(new THREE.Mesh(new THREE.SphereGeometry(0.1).translate(0, 0.9, 0), bright));
  expect(findGlow(lamp)).toMatchObject({ y: expect.closeTo(0.9), down: false });
});

it("says nothing about models without a glowing part", () => {
  expect(findGlow(new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), dark)))).toBeNull();
});
