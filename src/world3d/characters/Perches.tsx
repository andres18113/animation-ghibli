import { useCallback } from "react";
import { Color, ConeGeometry } from "three";
import { rng } from "../../video/lib/motion";
import { terrainHeight } from "../landmarks";
import { ModelBuilder, ModelMeshes, surface, tau, useModel } from "../props/model";

type Perch = { x: number; y: number; z: number; radius?: number; seed: number };

// Low ledges with a flat turf cap, a broken moss edge and a stone foot down to the bed.
function ledges(actors: readonly Perch[]) {
  const model = new ModelBuilder();
  for (const { x, y, z, radius = .49, seed } of actors) {
    const bed = terrainHeight(x, z);
    const lake = z < 0;
    const rings = [0, .86, 1, 1.09, 1.16, 1.42];
    const levels = [y, y, y - .025, y - .14, y - .39, bed - .16];
    const colors = lake ? ["#939449", "#778843", "#556638", "#655b52", "#85796f", "#484651"]
      : ["#a9c849", "#91b640", "#739334", "#79654a", "#988570", "#554948"];
    const rock = surface(18, 5, (u, v) => {
      const a = u * tau, i = Math.round(v * 5);
      const chip = Math.sin(5 * a + seed) + .55 * Math.sin(8 * a - seed);
      const r = radius * rings[i] * (1 + .065 * chip);
      return [r * Math.cos(a), levels[i] + (i > 2 ? .064 * chip : 0), r * Math.sin(a)];
    }, (u, v) => new Color(colors[Math.round(v * 5)]).multiplyScalar(1 + .09 * Math.cos(u * tau * 6 + seed)));
    model.add(rock, colors[0], [x, 0, z]);

    // Break up the exposed stone face with smaller shelves and patches of grass.
    const random = rng(seed + 215);
    for (let i = 0; i < 8; i++) {
      const a = tau * (i + random() * .55) / 8;
      const dx = Math.cos(a), dz = Math.sin(a);
      const size = radius * (.24 + .26 * random());
      model.stone([x + dx * radius, y - .27 - .31 * random(), z + dz * radius],
        [size, size * .67, size * .84], colors[3 + i % 2], seed + i);
      for (let blade = -1; blade <= 1; blade++) {
        const h = (.055 + .075 * random()) * radius;
        model.add(new ConeGeometry(.016 * radius, h, 3),
          colors[blade + 1], [x + dx * radius * .93 + blade * .028, y + h * .24, z + dz * radius * .93],
          [1, 1, 1], [.32 * dz, a, .38 * blade]);
      }
    }
  }
  return model.finish();
}

export function Perches({ actors }: { actors: readonly Perch[] }) {
  const model = useModel(useCallback(() => ledges(actors), [actors]));
  return <group name="ledges"><ModelMeshes model={model} /></group>;
}
