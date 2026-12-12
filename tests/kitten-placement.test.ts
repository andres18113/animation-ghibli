import { expect, it } from "vitest";
import { CAST, placement, spritePlacement } from "../src/world3d/characters/KittenCast";
import { heights, kittenParts } from "../src/world3d/characters/Kitten";
import { spriteModel } from "../src/world3d/characters/SootSprite";
import { DOCK, terrainHeight, type Vec3 } from "../src/world3d/landmarks";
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

const mill: Region = [1080, 1880, 640, 960];
it("stages the mill cats and hopping workers before the card grid", () => {
  for (const t of [16.9, 17.25, 17.8, 18.4, 19, 19.6, 20.3, 20.6]) {
    for (const cat of CAST.mill.cats) {
      const { position, scale } = placement(cat, t);
      const [min, max] = cat.coat === "michi" ? [150, 200] : cat.coat === "grey" ? [40, 55] : [80, 95];
      check(position, scale * heights[cat.pose] / 100, t, mill, min, max);
    }
    for (const s of CAST.mill.sprites) {
      const { position, scale, stretch } = spritePlacement(s, t);
      check(position, (s.candy ? .35 : .22) * scale * stretch, t, mill, s.candy ? 27 : 14, s.candy ? 54 : 32);
    }
  }
});

it("keeps the four meadow silhouettes grounded in the two grass corners", () => {
  for (const t of [23.8, 25, 27, 29, 30.9, 32, 34, 36, 38, 39.59]) {
    for (const cat of CAST.meadow.cats) {
      const { position, scale } = placement(cat, t);
      const [x, y, z] = position;
      expect(y).toBeCloseTo(terrainHeight(x, z));
      check(position, scale * heights[cat.pose] / 100, t, cat.x < 960 ? [40, 520, 920, 1080] : [1400, 1880, 920, 1080], 120, 170);
    }
  }
});

it("keeps the lake trio on the end planks and measures their achievable screen bounds", () => {
  for (const t of [39.6, 39.7, 40.5, 41.4, 42.8]) {
    // Even the far right corner of the last plank falls left of the requested x=1000.
    const deck = terrainHeight(DOCK.x, DOCK.z) + .975;
    expect(projectToScreen([DOCK.x + 2.51, deck, DOCK.z - 5.2], t).x).toBeLessThan(1000);
    for (const cat of CAST.dock.cats) {
      const { position, scale } = placement(cat, t);
      within(position[0], DOCK.x - 2.3, DOCK.x + 2.3);
      within(position[1], deck - .05, deck + .05);
      within(position[2], DOCK.z - 5.18, DOCK.z - 4);
      check(position, scale * heights[cat.pose] / 100, t, [650, 855, 120, 900], 54, 72);
    }
  }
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
