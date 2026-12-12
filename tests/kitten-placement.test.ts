import { createRoot, extend, flushSync } from "@react-three/fiber";
import { createElement } from "react";
import * as THREE from "three";
import { expect, it } from "vitest";
import { ChildrenCast } from "../src/world3d/characters/ChildrenCast";
import { CAST, KittenCast, placement } from "../src/world3d/characters/KittenCast";
import { heights, kittenParts } from "../src/world3d/characters/Kitten";
import { spriteModel } from "../src/world3d/characters/SootSprite";
import { MILL, WATER_LEVEL, terrainHeight, type Vec3 } from "../src/world3d/landmarks";
import { projectToScreen } from "../src/world3d/shots";

function within(value: number, min: number, max: number) {
  expect(value).toBeGreaterThanOrEqual(min);
  expect(value).toBeLessThanOrEqual(max);
}

type Region = [left: number, right: number, top: number, bottom: number];
function check([x, y, z]: Vec3, height: number, t: number, [left, right, top, bottom]: Region, min: number, max: number) {
  const base = projectToScreen([x, y, z], t);
  const tip = projectToScreen([x, y + height, z], t);
  for (const p of [base, tip]) {
    expect(p.visible).toBe(true);
    within(p.x, left, right);
    within(p.y, top, bottom);
  }
  within(base.y - tip.y, min, max);
}

// Mount the real animated hierarchy with a no-op renderer. No browser or WebGL required.
async function withCast(times: number[], inspect: (scene: THREE.Scene, time: number) => void) {
  const { Group, Mesh, MeshStandardMaterial, SphereGeometry } = THREE;
  extend({ Group, Mesh, MeshStandardMaterial, SphereGeometry });
  const scene = new THREE.Scene();
  const root = createRoot(new EventTarget());
  const gl = { render() {}, setSize() {}, setPixelRatio() {} };
  await root.configure({ scene, gl, frameloop: "never", size: { width: 1920, height: 1080, top: 0, left: 0 } });
  try {
    for (const time of times) {
      flushSync(() => root.render(createElement("group", null,
        createElement(KittenCast, { time }),
        time >= CAST.dock.window[0] && createElement(ChildrenCast, { time }),
      )));
      scene.updateMatrixWorld();
      inspect(scene, time);
    }
  } finally {
    root.unmount();
  }
}

function bounds(scene: THREE.Scene, name: string, t: number, zone: Region, min: number, max: number) {
  const actor = scene.getObjectByName(name);
  if (!actor) throw new Error(`Missing ${name} at ${t}`);
  const point = new THREE.Vector3();
  const screen = new THREE.Box2();
  let clearance = Infinity, bottom = Infinity;
  actor.traverseVisible(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const vertices = mesh.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const projected = projectToScreen(point.toArray(), t);
      screen.expandByPoint(new THREE.Vector2(projected.x, projected.y));
      bottom = Math.min(bottom, point.y);
      // Inverse mill yaw. The axle is at local z=1.77, its front cap reaches +.96.
      const localZ = (point.x - MILL.x) * Math.sin(.24) + (point.z - MILL.z) * Math.cos(.24);
      clearance = Math.min(clearance, localZ - 1.77 - .96);
    }
  });
  within(screen.min.x, zone[0], zone[1]);
  within(screen.max.x, zone[0], zone[1]);
  within(screen.min.y, zone[2], zone[3]);
  within(screen.max.y, zone[2], zone[3]);
  within(screen.max.y - screen.min.y, min, max);
  if (t < CAST.mill.window[1]) expect(clearance).toBeGreaterThan(0);
  else expect(bottom).toBeGreaterThan(WATER_LEVEL);
  return screen;
}

it("keeps the full mill silhouettes in front of the wheel and clear of Michi", async () => {
  const mill: Region = [1080, 1880, 640, 960];
  await withCast([16.9, 17.25, 17.8, 18, 18.4, 19, 19.6, 20.3, 20.6], (scene, t) => {
    const hero = bounds(scene, "michi", t, [1380, 1820, 700, 960], 180, 220);
    for (const cat of ["ginger", "grey"]) {
      expect(hero.intersectsBox(bounds(scene, cat, t, mill, 110, 170))).toBe(false);
    }
    for (const sprite of CAST.mill.sprites) {
      expect(hero.intersectsBox(bounds(scene, `soot-${sprite.seed}`, t, mill, 35, 60))).toBe(false);
    }
  });
});

it("keeps the four meadow silhouettes grounded in the two grass corners", () => {
  expect(CAST.meadow.cats.map(cat => cat.coat)).toEqual(["calico", "white", "black", "brown"]);
  for (const t of [23.8, 25, 27, 29, 30.9, 32, 34, 36, 38, 39.59]) {
    for (const cat of CAST.meadow.cats) {
      const { position, scale } = placement(cat, t);
      const [x, y, z] = position;
      expect(y).toBeCloseTo(terrainHeight(x, z));
      check(position, scale * heights[cat.pose] / 100, t, cat.x < 960 ? [40, 520, 920, 1080] : [1400, 1880, 920, 1080], 120, 170);
    }
  }
});

it("grounds all four dusk kittens on rock above water and clear of the search panel", async () => {
  // The second search panel covers this side of the lake after 42.8 s.
  await withCast([39.6, 39.7, 40.5, 41, 41.4, 42, 42.5, 42.8], (scene, t) => {
    const tabby = bounds(scene, "greyTabby", t, [1690, 1870, 720, 930], 120, 150);
    const ginger = bounds(scene, "ginger", t, [1050, 1800, 650, 930], 90, 150);
    const ponyo = bounds(scene, "ponyo", t, [0, 1920, 0, 1080], 0, 1080);
    expect(tabby.min.x - ginger.max.x).toBeGreaterThanOrEqual(12);
    expect(tabby.intersectsBox(ponyo)).toBe(false);
    for (const cat of CAST.dock.cats) {
      if (cat.coat !== "greyTabby" && cat.coat !== "ginger") {
        bounds(scene, cat.coat, t, [1050, 1800, 650, 930], 90, 150);
      }
      const ray = new THREE.Raycaster(new THREE.Vector3(cat.x, cat.y + .1, cat.z), new THREE.Vector3(0, -1, 0));
      const support = scene.getObjectByName("ledges")!;
      expect(ray.intersectObject(support)[0].point.y).toBeCloseTo(cat.y);
    }
  });
});

it("keeps the merged character models below 6000 triangles each", () => {
  const actors = Object.values(CAST).flatMap(group => [...group.cats].map(cat => kittenParts(cat.coat, cat.pose).models));
  for (const s of CAST.mill.sprites) actors.push([spriteModel(s.seed, s.candy)]);
  for (const models of actors) {
    let triangles = 0;
    for (const model of models) {
      if (!model.matte) continue;
      triangles += model.matte.attributes.position.count / 3;
      model.matte.dispose();
    }
    within(triangles, 1000, 6000);
  }
});
