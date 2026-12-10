import { COTTAGE, COTTAGE_YAW, OBSERVATORY, clamp, lerp, smooth, terrainHeight, type Vec3 } from "./landmarks";

export const FILM_WIDTH = 1920;
export const FILM_HEIGHT = 1080;
export const CAMERA_NEAR = 0.22;
export const CAMERA_FAR = 1100;
export const SHOT_BOUNDARIES = [0, 6.7, 16.8, 23.8, 39.6, 49.9, 60] as const;

export type CameraPose = { position: Vec3; target: Vec3; fov: number };
type Key = [time: number, position: Vec3, target: Vec3, fov: number];

const cameras: readonly Key[][] = [
  [
    [0, [-16, 111, -27], [-23, 168, -233], 46],
    [2.3, [-18, 132, -68], [-14, 171, -234], 45],
    [5.5, [-13, 146, -114], [6.5, 157, -230], 46],
    [6.7, [-8, 105, -158], [15, 77, -238], 53],
  ],
  [
    [6.7, [-14, 34, 101], [-12, 10, -26], 43],
    [11.4, [-4, 37, 105], [-10, 11, -25], 43],
    [16.8, [5, 37, 102], [-8, 12, -26], 43],
  ],
  [
    [16.8, [22, 8, 42.2], [-10, 3.75, 17.5], 44.5],
    [20.4, [20.5, 7.45, 41.7], [-10, 3.35, 17.1], 45],
    [23.8, [19.7, 6.5, 40.3], [-10.4, 2.7, 16.65], 46],
  ],
  [
    [23.8, [51, 2.65, 62], [34, 7.9, -10], 49],
    [30.9, [54, 3.55, 60], [33, 8.4, -12], 48],
    [39.6, [56, 6.9, 58], [31, 8.8, -13], 46],
  ],
  [
    [39.6, [-60.2, 2.73, -15.8], [-80, 7.0, -60], 55],
    [44.5, [-60.6, 2.48, -16.9], [-82, 7.5, -62], 54],
    [49.9, [-61.4, 2.24, -18.2], [-83, 7.4, -64], 54],
  ],
  [
    [49.9, [-57, 31, -91], [-9, 30, -18], 55],
    [54.3, [-61, 33.5, -86], [-10, 30.5, -17], 56],
    [57.6, [-65, 35.6, -82], [-10, 31, -13], 56],
    [60.0, [-67, 36.1, -77], [-11, 31, -11], 57],
  ],
];

export function shotIndexAt(t: number) {
  const cut = SHOT_BOUNDARIES.findIndex((boundary) => t < boundary);
  return cut < 0 ? cameras.length - 1 : Math.max(0, cut - 1);
}

const hermite = (a: number, b: number, m0: number, m1: number, u: number) =>
  lerp(a, b, u * u * (3 - 2 * u)) + u * (1 - u) * (m0 * (1 - u) - m1 * u);

export function cameraAt(t: number): CameraPose {
  const keys = cameras[shotIndexAt(t)];
  const next = keys.findIndex(([time]) => time > t);
  const i = next < 0 ? keys.length - 2 : Math.max(0, next - 1);
  const a = keys[i];
  const b = keys[i + 1];
  const previous = keys[i - 1];
  const following = keys[i + 2];
  const seconds = b[0] - a[0];
  const u = clamp((t - a[0]) / seconds);
  const sample = (value: (key: Key) => number) => hermite(
    value(a), value(b),
    previous ? seconds * (value(b) - value(previous)) / (b[0] - previous[0]) : 0,
    following ? seconds * (value(following) - value(a)) / (following[0] - a[0]) : 0,
    u,
  );
  const vector = (column: 1 | 2): Vec3 => [
    sample((key) => key[column][0]), sample((key) => key[column][1]), sample((key) => key[column][2]),
  ];
  return { position: vector(1), target: vector(2), fov: sample((key) => key[3]) };
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalized = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

export function projectToScreen(worldPos: Vec3 | readonly [number, number, number], t: number) {
  const { position, target, fov } = cameraAt(t);
  const forward = normalized(sub(target, position));
  const right = normalized(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const relative = sub([...worldPos], position);
  const depth = dot(relative, forward);
  const safeDepth = depth < 0 ? Math.min(-1e-8, depth) : Math.max(1e-8, depth);
  const scale = safeDepth * Math.tan(fov * Math.PI / 360);
  const x = FILM_WIDTH / 2 + (dot(relative, right) / scale) * FILM_HEIGHT / 2;
  const y = FILM_HEIGHT / 2 - (dot(relative, up) / scale) * FILM_HEIGHT / 2;
  return { x, y, visible: depth >= CAMERA_NEAR && depth <= CAMERA_FAR && x >= 0 && x <= FILM_WIDTH && y >= 0 && y <= FILM_HEIGHT };
}

type Palette = {
  sunDir: Vec3; sunColor: Vec3; zenith: Vec3; mid: Vec3; horizon: Vec3; fog: Vec3;
  ambient: number; sunlight: number; fogDensity: number; exposure: number;
  stars: number; fireflies: number; windowGlow: number;
};

const rgb = (hex: number): Vec3 => {
  const decode = (value: number) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return [decode(hex >> 16), decode((hex >> 8) & 255), decode(hex & 255)];
};

const dawn: Palette = {
  sunDir: normalized([-0.46, 0.26, -0.85]), sunColor: rgb(0xffbf84), zenith: rgb(0x4d86bd),
  mid: rgb(0x94bbd8), horizon: rgb(0xffdfad), fog: rgb(0xf3d0b6),
  ambient: 0.73, sunlight: 1.04, fogDensity: 0.0019, exposure: 1.04, stars: 0, fireflies: 0, windowGlow: 0.12,
};
const morning: Palette = {
  sunDir: normalized([-0.58, 0.57, 0.53]), sunColor: rgb(0xffdfaa), zenith: rgb(0x235eb3),
  mid: rgb(0x6aaadd), horizon: rgb(0xffe6b6), fog: rgb(0xa3c1da),
  ambient: 0.66, sunlight: 1.17, fogDensity: 0.0036, exposure: 1.02, stars: 0, fireflies: 0, windowGlow: 0.04,
};
const lateMorning: Palette = {
  ...morning, sunDir: normalized([-0.63, 0.73, 0.24]), sunColor: rgb(0xffe3b2),
  sunlight: 1.14, fogDensity: 0.0038, exposure: 1.04,
};
const afternoon: Palette = {
  ...morning, sunDir: normalized([-0.75, 0.32, -0.59]), sunColor: rgb(0xffd18a),
  zenith: rgb(0x346db8), mid: rgb(0x77abd4), horizon: rgb(0xffe1a3), fog: rgb(0xb2c2d6),
  ambient: 0.68, sunlight: 1.22, fogDensity: 0.00355, exposure: 1.04,
};
const dusk: Palette = {
  sunDir: normalized([-0.6, 0.12, -0.79]), sunColor: rgb(0xffaf71),
  zenith: rgb(0x243c82), mid: rgb(0x5768a8), horizon: rgb(0xe0a697), fog: rgb(0x7989aa),
  ambient: 0.46, sunlight: 0.46, fogDensity: 0.0035, exposure: 0.92, stars: 0.16, fireflies: 0.58, windowGlow: 0.91,
};
const blueHour: Palette = {
  ...dusk, sunDir: normalized([-0.56, 0.045, -0.82]), sunColor: rgb(0xeab7b5),
  zenith: rgb(0x162551), mid: rgb(0x6463a7), horizon: rgb(0xeba993), fog: rgb(0x617393),
  ambient: 0.41, sunlight: 0.26, exposure: 0.97, stars: 0.95, fireflies: 1.0, windowGlow: 1.0,
};
const sunset: Palette = {
  ...dusk, sunDir: normalized([0.22, 0.15, 0.96]), sunColor: rgb(0xffb578),
  zenith: rgb(0x445d96), mid: rgb(0xaf7684), horizon: rgb(0xffb679), fog: rgb(0x93a3ba),
  ambient: 0.58, sunlight: 1.24, fogDensity: 0.00345, exposure: 1.08, stars: 0, fireflies: 0.24, windowGlow: 1,
};

function blendPalette(a: Palette, b: Palette, u: number): Palette {
  const color = (x: Vec3, y: Vec3): Vec3 => [lerp(x[0], y[0], u), lerp(x[1], y[1], u), lerp(x[2], y[2], u)];
  return {
    sunDir: normalized(color(a.sunDir, b.sunDir)), sunColor: color(a.sunColor, b.sunColor),
    zenith: color(a.zenith, b.zenith), mid: color(a.mid, b.mid), horizon: color(a.horizon, b.horizon), fog: color(a.fog, b.fog),
    ambient: lerp(a.ambient, b.ambient, u), sunlight: lerp(a.sunlight, b.sunlight, u),
    fogDensity: lerp(a.fogDensity, b.fogDensity, u), exposure: lerp(a.exposure, b.exposure, u),
    stars: lerp(a.stars, b.stars, u), fireflies: lerp(a.fireflies, b.fireflies, u), windowGlow: lerp(a.windowGlow, b.windowGlow, u),
  };
}

export function lightingAt(t: number): Palette {
  switch (shotIndexAt(t)) {
    case 0: return blendPalette(dawn, morning, 0.24 * smooth(4.8, 6.7, t));
    case 1: return blendPalette(morning, lateMorning, 0.32 * smooth(9, 16.8, t));
    case 2: return blendPalette(lateMorning, afternoon, 0.25 * smooth(19.5, 23.8, t));
    case 3: return blendPalette(afternoon, sunset, 0.22 * smooth(30, 39.6, t));
    case 4: return blendPalette(dusk, blueHour, smooth(40.1, 49.9, t));
    default: return { ...blendPalette(sunset, dusk, 0.075 * smooth(54, 60, t)), windowGlow: 1 };
  }
}

const cottageDoor: Vec3 = [
  COTTAGE.x + Math.sin(COTTAGE_YAW) * 2.87 + Math.cos(COTTAGE_YAW) * 0.35,
  terrainHeight(COTTAGE.x, COTTAGE.z) + 1.58,
  COTTAGE.z + Math.cos(COTTAGE_YAW) * 2.87 - Math.sin(COTTAGE_YAW) * 0.35,
];
const observatoryArrival: Vec3 = [OBSERVATORY.x - .28, terrainHeight(OBSERVATORY.x, OBSERVATORY.z) + 10.84, OBSERVATORY.z + 4.13];
export const OUTBOUND: readonly [number, number] = [7.85, 9.4];
export const RETURN: readonly [number, number] = [10.8, 11.9];

export const planeFlyingAt = (t: number) =>
  (t >= OUTBOUND[0] && t <= OUTBOUND[1]) || (t >= RETURN[0] && t <= RETURN[1]);

export function planePositionAt(t: number): Vec3 {
  const back = t >= RETURN[0];
  const [start, end] = back ? RETURN : OUTBOUND;
  const a = back ? observatoryArrival : cottageDoor;
  const b = back ? cottageDoor : observatoryArrival;
  const elapsed = clamp((t - start) / (end - start));
  if (elapsed === 0) return [...a];
  if (elapsed === 1) return [...b];
  const u = lerp(elapsed, smooth(0, 1, elapsed), 0.36);
  const arc = Math.sin(Math.PI * u);
  return [
    lerp(a[0], b[0], u) + (back ? 5 : -4) * arc,
    lerp(a[1], b[1], u) + (back ? 18 : 25) * arc,
    lerp(a[2], b[2], u) + (back ? 12 : 4) * arc,
  ];
}
