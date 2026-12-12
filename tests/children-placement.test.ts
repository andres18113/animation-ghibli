import { createRoot, extend, flushSync } from "@react-three/fiber";
import { createElement, Fragment } from "react";
import { Box2, Group, Mesh, MeshStandardMaterial, Scene, SphereGeometry, Vector2, Vector3 } from "three";
import { expect, it } from "vitest";
import { CHILDREN, ChildrenCast } from "../src/world3d/characters/ChildrenCast";
import { KittenCast } from "../src/world3d/characters/KittenCast";
import { projectToScreen } from "../src/world3d/shots";

function measure(scene: Scene, name: string, time: number) {
  const box = new Box2(), point = new Vector3(), pixel = new Vector2();
  let count = 0;
  scene.getObjectByName(name)!.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const vertices = mesh.geometry.attributes.position;
    count += (mesh.geometry.index?.count ?? vertices.count) / 3;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      const { x, y } = projectToScreen(point.toArray(), time);
      box.expandByPoint(pixel.set(x, y));
    }
  });
  return { box, count };
}

for (const [name, times, limits, neighbors] of [
  ["chihiro", [16.9, 17.3, 17.6, 18, 18.7, 19, 19.55, 20, 20.35, 20.6], [1180, 1560, 600, 930, 150, 210], ["michi"]],
  ["ponyo", [39.7, 40, 40.4, 40.8, 41.2, 41.7, 42, 42.4, 42.8], [1150, 1800, 560, 930, 170, 240], ["tuxedo", "siamese", "ginger"]],
] as const) {
  it(`keeps the full animated ${name} inside the clear area`, async () => {
    extend({ Group, Mesh, MeshStandardMaterial, SphereGeometry });
    const scene = new Scene(), root = createRoot(new EventTarget());
    const gl = { render() {}, setSize() {}, setPixelRatio() {} };
    await root.configure({ scene, gl, frameloop: "never", size: { width: 1920, height: 1080, top: 0, left: 0 } });
    const [left, right, top, bottom, min, max] = limits;
    const region = new Box2(new Vector2(left, top), new Vector2(right, bottom));
    const mark = CHILDREN[name];
    try {
      for (const time of times) {
        flushSync(() => root.render(createElement(Fragment, null,
          createElement(ChildrenCast, { time }), createElement(KittenCast, { time }))));
        scene.updateMatrixWorld();
        const { box, count } = measure(scene, name, time);
        const height = box.max.y - box.min.y;
        const base = projectToScreen([mark.x, mark.y, mark.z], time);
        const tip = projectToScreen([mark.x, mark.y + mark.scale * .97, mark.z], time);
        for (const neighbor of neighbors) {
          expect(box.intersectsBox(measure(scene, neighbor, time).box), `${neighbor} at ${time}s`).toBe(false);
        }
        expect(region.containsBox(box)).toBe(true);
        expect(height).toBeGreaterThanOrEqual(min);
        expect(height).toBeLessThanOrEqual(max);
        expect(count).toBeLessThan(7000);
        for (const p of [base, tip]) expect(region.containsPoint(new Vector2(p.x, p.y))).toBe(true);
      }
    } finally {
      root.unmount();
    }
  });
}
