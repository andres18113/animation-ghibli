export type Vec3 = [number, number, number];

export const COTTAGE = { x: -42, z: 18 };
export const OBSERVATORY = { x: 58, z: -72 };
export const MILL = { x: 6, z: 26 };
export const BRIDGE = { x: -6, z: -8 };
export const MEADOW = { x: 40, z: 40 };
export const LAKE = { x: -70, z: -40 };
export const DOCK = { x: -68, z: -21.25 };
export const GREAT_TREE = { x: -18, z: -46 };
export const ISLAND: Vec3 = [30, 150, -230];
export const COTTAGE_YAW = Math.PI * 0.24;
export const WATER_LEVEL = -0.48;

export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const clamp = (u: number) => Math.max(0, Math.min(1, u));
export const smooth = (a: number, b: number, value: number) => {
  const u = clamp((value - a) / (b - a));
  return u * u * (3 - 2 * u);
};

const river: readonly [z: number, x: number][] = [
  [-240, -126], [-160, -90], [-129, -62], [-106, -50], [-82, -56],
  [-59, -45], [-35, -30], [-8, -6], [10, -7], [26, 6], [46, 16],
  [72, 10], [100, 24], [136, 49], [180, 60], [250, 106],
];

export function riverX(z: number) {
  const i = river.findIndex(([end]) => z <= end);
  if (i === 0) return river[0][1] + (z - river[0][0]) * 0.45;
  if (i < 0) return river[river.length - 1][1] + (z - 250) * 0.65;
  const [a, x] = river[i - 1];
  const [b, y] = river[i];
  const [p, xp] = river[Math.max(0, i - 2)];
  const [n, xn] = river[Math.min(river.length - 1, i + 1)];
  const t = (z - a) / (b - a);
  const m0 = (y - xp) / (b - p) * (b - a);
  const m1 = (xn - x) / (n - a) * (b - a);
  return lerp(x, y, t * t * (3 - 2 * t)) + t * (1 - t) * (m0 * (1 - t) - m1 * t);
}

export const riverWidth = (z: number) => 4.0 + 0.52 * Math.sin(z * 0.042) + 0.27 * Math.cos(z * 0.136)
  + 1.5 * Math.exp(-(((z - MILL.z) / 7.5) ** 2));
export const riverCrossScale = (z: number) => Math.hypot(1, (riverX(z + 0.5) - riverX(z - 0.5)));
export const riverDistance = (x: number, z: number) => Math.abs(x - riverX(z)) / riverCrossScale(z);

export function lakeRadius(angle: number) {
  return 1 + 0.055 * Math.sin(3 * angle + 0.9) + 0.065 * Math.cos(5 * angle - 0.3);
}

export function lakeDistance(x: number, z: number) {
  const dx = (x - LAKE.x) / 29;
  const dz = (z - LAKE.z) / 19.5;
  return Math.hypot(dx, dz) / lakeRadius(Math.atan2(dz, dx));
}

export const raceX = (z: number) => riverX(z) + 6.6 * Math.sin(Math.PI * clamp((z - 9) / 37));

const hill = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) =>
  Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));

export function terrainHeight(x: number, z: number): number {
  const { x: treeX, z: treeZ } = GREAT_TREE;
  const base = 1.35 + 1.25 * Math.sin(x * 0.057 + z * 0.035) + 0.85 * Math.sin(z * 0.112 - x * 0.026)
    + 0.38 * Math.cos(x * 0.151 + z * 0.113);
  let height = base
    + 16.7 * hill(x, z, treeX, treeZ, 23, 22)
    + 19.7 * hill(x, z, OBSERVATORY.x, OBSERVATORY.z, 34, 33)
    + 4.4 * hill(x, z, COTTAGE.x, COTTAGE.z, 18, 17)
    + 17.5 * hill(x, z, -113, -84, 50, 55)
    + 23 * hill(x, z, 102, -137, 63, 45)
    + 28 * hill(x, z, -118, -158, 70, 63)
    + 12 * hill(x, z, 103, 96, 46, 42)
    + 9 * hill(x, z, -88, 76, 37, 32)
    + 18 * hill(x, z, 8, -165, 57, 41);
  height = lerp(5.8, height, smooth(5, 14, Math.hypot(x - COTTAGE.x, z - COTTAGE.z)));
  height = lerp(21.4, height, smooth(5, 15, Math.hypot(x - OBSERVATORY.x, z - OBSERVATORY.z)));

  const riverEdge = riverDistance(x, z) - riverWidth(z);
  const bareBank = lerp(-2.65, 0.42, smooth(-2.2, 1.4, riverEdge));
  height = lerp(bareBank, height, smooth(1.0, 8.1, riverEdge));

  const lake = lakeDistance(x, z);
  const basin = lerp(-3.2, 0.45, smooth(0.80, 1.085, lake));
  height = lerp(basin, height, smooth(1.075, 1.42, lake));

  const bridgeBed = 1 - smooth(1.2, 4.2, Math.hypot(x - BRIDGE.x, z - BRIDGE.z));
  height = lerp(height, -0.65, bridgeBed);

  const race = 1 - smooth(0.85, 2.9, Math.abs(x - raceX(z)));
  height = lerp(height, Math.min(height, -1.27), race * smooth(9, 15, z) * (1 - smooth(40, 46, z)));

  // The mill's footings occupy a small dry bar on the outside of the race.
  const footing = 1 - smooth(.84, 1.18, Math.hypot((x - MILL.x) / 4.4, (z - MILL.z) / 4.0));
  return lerp(height, 0.04, footing);
}

// Dock lantern paper centers. The dock faces north, so its local X and Z are reversed.
export function dockLights(): Vec3[] {
  const base = terrainHeight(DOCK.x, DOCK.z);
  return [
    [DOCK.x + .68, base + 2.64, DOCK.z + 3.19],
    [DOCK.x - .66, base + 2.78, DOCK.z - .10],
    [DOCK.x + 1.43, base + 2.72, DOCK.z - 4.46],
    [DOCK.x - 2.7, terrainHeight(DOCK.x - 2.7, DOCK.z + 5.3) + .76, DOCK.z + 5.3],
  ];
}
