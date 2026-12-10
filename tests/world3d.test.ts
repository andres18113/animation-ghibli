import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { COTTAGE, GREAT_TREE, ISLAND, LAKE, OBSERVATORY, dockLights, riverDistance, terrainHeight, WATER_LEVEL } from "../src/world3d/landmarks";
import { cameraAt, CAMERA_FAR, lightingAt, OUTBOUND, planePositionAt, projectToScreen, RETURN, SHOT_BOUNDARIES } from "../src/world3d/shots";

describe("painted valley", () => {
  it("projects each camera target to the pixel center and rejects points outside its frustum", () => {
    for (const t of [2, 11, 20, 35, 44, 57]) {
      const { position, target } = cameraAt(t);
      const center = projectToScreen(target, t);
      expect(center.x).toBeCloseTo(960);
      expect(center.y).toBeCloseTo(540);
      expect(center.visible).toBe(true);
      const [dx, dy, dz] = target.map((value, index) => value - position[index]);
      expect(projectToScreen([position[0] - dx, position[1] - dy, position[2] - dz], t).visible).toBe(false);
      expect(projectToScreen([position[0] - dz * 4 + dx, target[1], position[2] + dx * 4 + dz], t).visible).toBe(false);
      const scale = CAMERA_FAR / Math.hypot(dx, dy, dz) + 0.1;
      expect(projectToScreen([position[0] + dx * scale, position[1] + dy * scale, position[2] + dz * scale], t).visible).toBe(false);
    }
  });

  it("agrees with Three.js projection for off-center world points", () => {
    for (const t of [2, 11, 20, 35, 44, 57]) {
      const pose = cameraAt(t);
      const camera = new PerspectiveCamera(pose.fov, 1920 / 1080);
      camera.position.set(...pose.position);
      camera.lookAt(new Vector3(...pose.target));
      camera.updateMatrixWorld();
      const point = new Vector3(...pose.target).add(new Vector3(6.1, -3.7, 8.2));
      const projected = projectToScreen(point.toArray(), t);
      const ndc = point.project(camera);
      expect(projected.x).toBeCloseTo((ndc.x + 1) * 960);
      expect(projected.y).toBeCloseTo((1 - ndc.y) * 540);
    }
  });

  it("frames the fetch landmarks on either side of the overlay", () => {
    for (const t of [6.7, 11.4, 16.79]) {
      const cottage = projectToScreen([COTTAGE.x, terrainHeight(COTTAGE.x, COTTAGE.z) + 5, COTTAGE.z], t);
      const tower = projectToScreen([OBSERVATORY.x, terrainHeight(OBSERVATORY.x, OBSERVATORY.z) + 17, OBSERVATORY.z], t);
      expect(cottage.visible).toBe(true);
      expect(cottage.x).toBeLessThan(560);
      expect(tower.visible).toBe(true);
      expect(tower.x).toBeGreaterThan(1360);
    }
  });

  it("frames the island, rock tip and waterfall near the right third at frame 330", () => {
    const [x, y, z] = ISLAND;
    const t = 330 / 60;
    const leftRim = projectToScreen([x - 27, y + 25, z - 8], t);
    const rightRim = projectToScreen([x + 28, y + 25, z + 12], t);
    const crown = projectToScreen([x + 8, y + 40, z], t);
    const rockTip = projectToScreen([x - 10, y - 32, z - 3], t);
    const waterfallBase = projectToScreen([x + 13, y - 24, z + 24], t);
    expect([leftRim, rightRim, crown, rockTip, waterfallBase].every(({ visible }) => visible)).toBe(true);
    expect(rightRim.x - leftRim.x).toBeGreaterThan(1920 * .28);
    expect(rightRim.x - leftRim.x).toBeLessThan(1920 * .35);
    expect((leftRim.x + rightRim.x) / (2 * 1920)).toBeCloseTo(.62, 1);
    expect((crown.y + rockTip.y) / (2 * 1080)).toBeCloseTo(.55, 1);
  });

  it("keeps the dusk camera clear of the shore with the dock in the foreground", () => {
    for (let t = 39.6; t < 49.9; t += .10) {
      const [x, y, z] = cameraAt(t).position;
      expect(y - terrainHeight(x, z)).toBeGreaterThan(.32);
    }
    const visibleDockLights = dockLights().slice(0, 3).map((point) => projectToScreen(point, 2800 / 60));
    expect(visibleDockLights.filter((light) => light.visible && light.x < 960 && light.y > 540)).toHaveLength(2);
  });

  it("keeps the full height of the Great Tree in the finale", () => {
    const { x, z } = GREAT_TREE;
    const y = terrainHeight(x, z);
    for (const t of [49.9, 55, 3550 / 60]) {
      const top = projectToScreen([x, y + 34, z], t);
      const roots = projectToScreen([x, y, z], t);
      expect(top.visible && roots.visible).toBe(true);
      expect(top.x).toBeLessThan(960);
      expect(top.y).toBeLessThan(roots.y - 360);
    }
  });

  it("keeps the finale window lights at full brightness", () => {
    for (const t of [49.9,55,3550 / 60,60]) expect(lightingAt(t).windowGlow).toBe(1);
  });

  it("keeps the camera and target continuous within each shot", () => {
    const epsilon = 0.0001;
    for (let i = 1; i < SHOT_BOUNDARIES.length; i++) {
      for (let t = SHOT_BOUNDARIES[i - 1] + 0.001; t < SHOT_BOUNDARIES[i] - epsilon; t += 0.02) {
        const a = cameraAt(t - epsilon);
        const b = cameraAt(t + epsilon);
        for (const key of ["position", "target"] as const) {
          expect(Math.hypot(...a[key].map((value, axis) => value - b[key][axis]))).toBeLessThan(0.025);
        }
        expect(Math.abs(a.fov - b.fov)).toBeLessThan(0.01);
      }
    }
  });

  it("keeps terrain finite across the map and carves the water basins", () => {
    for (let x = -360; x <= 360; x += 11) {
      for (let z = -360; z <= 360; z += 13) expect(Number.isFinite(terrainHeight(x, z))).toBe(true);
    }
    expect(Math.abs(terrainHeight(GREAT_TREE.x, GREAT_TREE.z) - 18)).toBeLessThan(1.5);
    expect(terrainHeight(LAKE.x, LAKE.z)).toBeLessThan(WATER_LEVEL);
    for (const [x, z] of [[-90, -160], [-6, -8], [6, 26], [60, 180]]) expect(riverDistance(x, z)).toBe(0);
  });

  it("joins both paper-plane legs at the same landmarks", () => {
    expect(planePositionAt(OUTBOUND[0])).toEqual(planePositionAt(RETURN[1]));
    expect(planePositionAt(OUTBOUND[1])).toEqual(planePositionAt(RETURN[0]));
    const peak = planePositionAt((OUTBOUND[0] + OUTBOUND[1]) / 2);
    expect(peak[1]).toBeGreaterThan(planePositionAt(OUTBOUND[1])[1]);
    for (const [start, end] of [OUTBOUND, RETURN]) {
      for (let t = start; t <= end; t += 1 / 60) {
        const [x, y, z] = planePositionAt(t);
        expect(y).toBeGreaterThan(terrainHeight(x, z));
      }
    }
  });
});
