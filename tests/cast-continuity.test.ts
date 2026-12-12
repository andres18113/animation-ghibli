import { createRoot, extend, flushSync } from "@react-three/fiber";
import { createElement } from "react";
import * as THREE from "three";
import { expect, it } from "vitest";
import { ChildrenCast } from "../src/world3d/characters/ChildrenCast";
import { CAST, KittenCast } from "../src/world3d/characters/KittenCast";
import { islandResidents, ResidentKittens, valleyResidents } from "../src/world3d/characters/ResidentKittens";
import { SPIRIT_VISIBILITY, SpiritCast } from "../src/world3d/characters/SpiritCast";
import { ISLAND } from "../src/world3d/landmarks";
import { FloatingIsland, islandYaw } from "../src/world3d/props/FloatingIsland";
import { cameraAt, CAMERA_NEAR, FILM_HEIGHT, FILM_WIDTH, projectToScreen, SHOT_BOUNDARIES } from "../src/world3d/shots";

const register = () => {
  const { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, ShaderMaterial, PlaneGeometry } = THREE;
  extend({ Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, ShaderMaterial, PlaneGeometry });
};
const framesNear = (time: number) => Array.from({ length: 5 }, (_, i) => Math.ceil(time * 60) + i - 2);

async function withScene(check: (render: (element: React.ReactElement) => void, scene: THREE.Scene) => void) {
  register();
  const scene = new THREE.Scene(), root = createRoot(new EventTarget());
  const gl = { render() {}, setSize() {}, setPixelRatio() {} };
  await root.configure({ scene, gl, frameloop: "never", size: { width: FILM_WIDTH, height: FILM_HEIGHT, top: 0, left: 0 } });
  try {
    check(element => {
      flushSync(() => root.render(element));
      scene.updateMatrixWorld(true);
    }, scene);
  } finally {
    root.unmount();
  }
}

function offFrame(actor: THREE.Object3D, time: number, margin = 16) {
  const { position, target } = cameraAt(time);
  const eye = new THREE.Vector3(...position);
  const forward = new THREE.Vector3(...target).sub(eye).normalize();
  const box = new THREE.Box3().setFromObject(actor, true);
  expect(box.isEmpty()).toBe(false);
  const points = [box.min.x, box.max.x].flatMap(x => [box.min.y, box.max.y].flatMap(y =>
    [box.min.z, box.max.z].map(z => new THREE.Vector3(x, y, z))));
  if (points.every(point => forward.dot(point.clone().sub(eye)) < CAMERA_NEAR)) return true;
  if (points.some(point => forward.dot(point.clone().sub(eye)) < CAMERA_NEAR)) return false;
  const projected = points.map(point => projectToScreen(point.toArray(), time));
  return projected.every(point => point.x <= -margin)
    || projected.every(point => point.x >= FILM_WIDTH + margin)
    || projected.every(point => point.y <= -margin)
    || projected.every(point => point.y >= FILM_HEIGHT + margin);
}

const castNames = { haku: "Haku", run: "Catbus", wait: "Catbus", riders: "Riders", turnip: "Turnip" } as const;

it("changes moving cast visibility outside the frame, including two frames on either side", async () => {
  await withScene((render, scene) => {
    for (const cue of Object.keys(SPIRIT_VISIBILITY) as (keyof typeof SPIRIT_VISIBILITY)[]) {
      const [start, end] = SPIRIT_VISIBILITY[cue];
      for (const boundary of [start, end].filter(Number.isFinite)) {
        for (const frame of framesNear(boundary)) {
          const time = frame / 60;
          render(createElement(SpiritCast, { time }));
          const actor = scene.getObjectByName(castNames[cue])!;
          const shown = actor.visible && actor.parent!.visible;
          expect(shown, `${cue} visibility at frame ${frame}`).toBe(time >= start && time < end);
          expect(offFrame(actor, time), `${cue} silhouette at frame ${frame}`).toBe(true);
        }
      }
    }
  });
});

it("carries the island residents out of frame before hiding the island", async () => {
  await withScene((render, scene) => {
    const boundary = SHOT_BOUNDARIES[1];
    for (const frame of framesNear(boundary)) {
      const time = frame / 60;
      render(createElement("group", { position: ISLAND, rotation: [0, islandYaw(time), 0], visible: time < boundary },
        createElement(FloatingIsland, { time, residents: true })));
      for (const { seed } of islandResidents) {
        const actor = scene.getObjectByName(`resident-${seed}`)!;
        expect(offFrame(actor, time), `island resident ${seed} at frame ${frame}`).toBe(true);
      }
    }
  });
});

it("keeps all valley residents, children, and soot sprites mounted through the old shot windows", async () => {
  await withScene((render, scene) => {
    const roster = [
      ...valleyResidents.map(({ seed }) => `resident-${seed}`),
      ...Object.values(CAST).flatMap(group => [...group.cats]).map(({ seed }) => `kitten-${seed}`),
      ...CAST.mill.sprites.map(({ seed }) => `soot-${seed}`),
      "chihiro", "ponyo",
    ];
    const original = new Map<string, THREE.Object3D>();
    for (const boundary of [0, 6.7, 16.8, 16.9, 23.8, 39.6, 49.9]) {
      for (const frame of framesNear(boundary).filter(frame => frame >= 0)) {
        const time = frame / 60;
        render(createElement("group", null,
          createElement(ResidentKittens, { marks: valleyResidents, time }),
          createElement(KittenCast, { time }), createElement(ChildrenCast, { time })));
        for (const name of roster) {
          const actor = scene.getObjectByName(name)!;
          if (!original.has(name)) original.set(name, actor);
          expect(actor, `${name} at frame ${frame}`).toBe(original.get(name));
          for (let parent: THREE.Object3D | null = actor; parent; parent = parent.parent) {
            expect(parent.visible, `${name} at frame ${frame}`).toBe(true);
          }
        }
      }
    }
  });
});

