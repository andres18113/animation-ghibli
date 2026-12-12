import { useCallback } from "react";
import { ConeGeometry, Quaternion, Vector3 } from "three";
import { rng } from "../../video/lib/motion";
import { ModelBuilder, ModelMeshes, solid, tau, useModel } from "../props/model";
import { ball } from "./Kitten";

export function spriteModel(seed: number, candy?: string) {
  const m = new ModelBuilder(), random = rng(seed), soot = "#1b1716";
  ball(m, [0, 0, 0], [.078, .078, .078], soot, 16);
  for (let i = 0; i < 260; i++) {
    const normal = new Vector3().setFromSphericalCoords(1, Math.acos(2 * random() - 1), tau * random());
    if (normal.z > .56 && Math.abs(normal.y) < .52) continue;
    const thorn = new ConeGeometry(.009, .023 + .033 * random(), 3, 1, true);
    thorn.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), normal));
    m.add(thorn, random() < .22 ? "#392728" : soot, normal.multiplyScalar(.084).toArray());
  }
  for (const s of [-1, 1]) {
    ball(m, [s * .031, .005, .073], [.026, .028, .014], "#fffdf6", 12);
    ball(m, [s * .028, .007, .086], [.011, .012, .005], "#100f17", 8);
    m.tube([[s * .027, -.05, 0], [s * .043, -.107, 0], [s * .066, -.109, .013]], .0045, soot, 5);
    if (candy) m.tube([[s * .06, .02, 0], [s * .081, .116, 0], [s * .045, .159, 0]], .0045, soot, 7);
  }
  if (candy) {
    const star = Array.from({ length: 10 }, (_, i): [number, number] => {
      const a = tau * i / 10, r = i % 2 ? .031 : .064;
      return [Math.sin(a) * r, Math.cos(a) * r];
    });
    m.add(solid(star, .03, .005), candy, [0, .17, 0], [1, 1, 1], [.1, .12, .27]);
  }
  return m.finish();
}

export function SootSprite({ seed, candy, stretch }: { seed: number; candy?: string; stretch: number }) {
  const model = useModel(useCallback(() => spriteModel(seed, candy), [seed, candy]));
  const width = 1 / Math.sqrt(stretch);
  return <group scale={[width, stretch, width]} position-y={.113 * stretch}>
    <ModelMeshes model={model} />
  </group>;
}
