import { CylinderGeometry, SphereGeometry, Vector3 } from "three";
import { ModelBuilder, surface, tau, type Point } from "../props/model";

const skin = "#f6d2b5", orange = "#e8582c", brown = "#3d2418";
const scarlet = "#d8383a", coral = "#d45a4a", sash = "#982f30";
const { sin, cos, PI } = Math;
const sides = [-1, 1];

// Dimensions in centimetres, facing +Z. Merge by joint so only pivots move.
class Clay extends ModelBuilder {
  oval(at: Point, radii: Point, color: string, n = 8, angles?: Point) {
    this.add(new SphereGeometry(1, n, Math.ceil(n * .56)), color, at, radii, angles);
  }

  // A tapered lock swept along a quadratic curve.
  lock(start: Point, bend: Point, end: Point, width: number, color: string) {
    const a = new Vector3(...start), b = new Vector3(...bend), c = new Vector3(...end);
    const axis = c.clone().sub(a).normalize();
    const across = new Vector3(0, 0, 1).cross(axis).normalize();
    const depth = axis.cross(across);
    this.add(surface(6, 5, (u, v) => {
      const r = width * (.67 + .55 * sin(PI * v)) * (1 - v ** 2);
      return a.clone().multiplyScalar((1 - v) ** 2).addScaledVector(b, 2 * v * (1 - v))
        .addScaledVector(c, v * v).addScaledVector(across, r * cos(tau * u))
        .addScaledVector(depth, .78 * r * sin(tau * u)).toArray();
    }), color);
  }

  garment(profile: Point[], color: string, folds = 0) {
    this.add(surface(folds ? 32 : 16, profile.length - 1, (u, v) => {
      const [y, w, d] = profile[Math.round(v * (profile.length - 1))];
      const angle = tau * u, ripple = folds * cos(angle * 8);
      return [(w + ripple) * cos(angle), y + ripple * v, (d + ripple) * sin(angle)];
    }), color);
  }
}

function face(ponyo: boolean) {
  const m = new Clay(), hair = ponyo ? orange : brown;
  m.oval([0, 0, 0], [21, 20, 18], skin, 24);
  m.add(surface(26, 10, (u, v) => {
    const a = tau * u, phi = v * (2.53 - 1.55 * Math.max(0, cos(a)) ** 2);
    return [23 * sin(phi) * sin(a), 2 + 21 * cos(phi), 21 * sin(phi) * cos(a) - 2];
  }, undefined, true), hair);
  for (const s of sides) {
    m.oval([s * 20, -6, 0], [3.6, 5, 3], skin);
    m.oval([s * 12, -7, 13.3], [3.1, 1.75, .86], "#f38f77", 8, [.32, s * .58, 0]);
    m.tube([[s * 4.5, 5.5, 16.5], [s * 8, 7, 15.6], [s * 12, 5.6, 14]], .62, brown, 5);
    m.lock([s * 13, 17, 8], [s * 22, 8, 11], [s * 17, ponyo ? -5 : -18, 9], 4, hair);
    m.lock([s * 4, 20, 8], [s * 14, 15, 16], [s * 16, 3, 13], 4.7, hair);
  }
  m.lock([1, 21, 9], [-8, 16, 18], [-6, 6, 17], 4.8, hair);
  m.lock([2, 21, 9], [8, 13, 18], [10, 6, 16], 4.3, hair);
  m.lock([1, 21, 9], [4, 13, 19], [ponyo ? -1 : 3, 4, 18], 4, hair);
  m.oval([0, -5, 17.3], [1.55, 1.15, 1.18], skin);
  // Curve the lip and tongue around the lower face.
  for (const tongue of [false, true]) {
    m.add(surface(14, 4, (u, v) => {
      const x = (2 * u - 1) * (tongue ? 4 : 6.4);
      const bottom = -14 + 5.2 * (x / 6.4) ** 2;
      const top = tongue ? -11.4 - .035 * x * x : -8 + .013 * x * x;
      const y = bottom + v * (top - bottom);
      return [x, y, 18 * Math.sqrt(1 - (x / 21) ** 2 - (y / 20) ** 2) + (tongue ? .38 : .19)];
    }), tongue ? "#ff8278" : "#651e22");
  }
  return m.finish();
}

function eyes() {
  const m = new Clay();
  for (const s of sides) {
    const tilt: Point = [.08, s * .34, 0];
    m.oval([s * 8.3, 0, 16.1], [4.4, 5.25, 1.48], "#fff7ed", 12, tilt);
    m.oval([s * 8.45, -.2, 17], [3.45, 4.38, 1.18], "#552b1c", 12, tilt);
    m.oval([s * 8.62, .34, 17.56], [2.9, 3.55, 1], "#21151a", 10, tilt);
    m.oval([s * 8.8 + 1, 1.98, 18.25 - s * .35], [1.06, 1.18, .58], "#ffffff");
    m.tube([[s * 4, 1, 17.6], [s * 8, 5.1, 16], [s * 13, 2, 14]], .67, brown, 6);
  }
  return m.finish();
}

function hair(ponyo: boolean) {
  const m = new Clay();
  if (ponyo) {
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const y = 14 - 6 * i, x = 21 - .036 * y * y;
        m.lock([s * (x - 5), y + 5, -3], [s * x, y - 3, -3],
          [s * (x + 8.4 - i % 2 * 2), y + 3 - i * .6, -1], 5, orange);
      }
      m.lock([2, 19, 0], [2 + s * 2, 26, 0], [2 + s * 7, 24, 1], 2.6, orange);
    }
  } else {
    m.oval([0, 0, 0], [6, 5, 5], "#b84455");
    m.oval([5, -5, -7], [11, 14, 10], brown, 14, [.52, 0, .35]);
    for (let i = -1; i <= 1; i++) {
      m.lock([5 + i * 5, -6, -7], [13 + i * 9, -16, -14], [8 + i * 9, -31 + i * 3, -12], 6, brown);
    }
  }
  return m.finish();
}

function legs(ponyo: boolean) {
  const m = new Clay();
  for (const s of sides) {
    const x = 9.2 * s;
    m.oval([x, 15, 0], [4.9, 14, 5.3], skin, 10, [0, 0, s * .08]);
    m.oval([x + s, 4, 2.4], [5.7, 4.1, 8.1], ponyo ? skin : "#db955b", 10, [0, s * .19, 0]);
    if (ponyo) {
      for (let i = 0; i < 3; i++) m.oval([x + s * i * 2.4, 2.6, 9 - i * .5], [1.7, 1.85, 2], skin, 6);
    } else {
      m.oval([x + s, 1.6, 2.5], [5.9, 1.65, 8.3], "#995635", 10, [0, s * .19, 0]);
      m.oval([x * .85, 26, 0], [8.6, 10, 10], "#b84238", 12);
    }
  }
  return m.finish({ grounded: true });
}

function outfit(ponyo: boolean) {
  const m = new Clay();
  m.oval([0, 55, 0], [6, 6, 6], skin);
  m.garment([[55, 5, 5], [53, 13, 9], [46, 14, 11], [38, 14, 11], [34, 12, 9]], ponyo ? scarlet : coral);
  if (ponyo) {
    m.garment([[41, 13, 10], [37, 17, 13], [26, 24, 19], [23, 24, 19], [22, 20, 16]], scarlet, .85);
    m.garment([[26, 21, 16], [22, 22, 17], [18.5, 20, 15], [20, 1, 1]], "#fff3db", 1.85);
    m.tube([[-10, 53, 4], [-6, 48, 10], [5, 38, 12], [11, 34, 14]], 1.55, "#794126", 8);
    m.round([12, 30, 15], [5.4, 18, 5.4], "#7a2a2a", 14, [0, 0, .19]);
    m.round([10.7, 37, 15], [5.75, 4, 5.75], "#923831", 14, [0, 0, .19]);
  } else {
    for (const s of sides) {
      m.tube([[s * 11, 48, -7], [s * 11, 54, 0], [s * 10, 51, 7], [s * 11, 42, 7], [s * 11, 38, 5]], 1.42, "#ffe6c6", 8);
    }
    m.garment([[37, 14, 11], [34, 15, 11.5], [28, 17, 12]], coral);
    m.round([0, 36, 0], [14.4, 4, 11.6], sash, 16);
    for (const s of sides) m.oval([16, 34 + s * 3, 8], [3, 6.5, 2.8], "#be4032", 8, [0, 0, -.65 - s * .61]);
    m.oval([14, 36, 9], [3, 3, 3], sash);
  }
  return m.finish();
}

function arm(s: number, ponyo: boolean) {
  const m = new Clay();
  m.oval([s * 12, 0, 0], [10, 4.4, 4.3], skin, 10);
  m.oval([s * 4, 0, 0], [7.5, 7, 7.4], ponyo ? scarlet : coral, 10);
  m.round([s * 9, 0, 0], [6.2, 2.8, 6.2], ponyo ? "#bf2833" : "#c44739", 10, [0, 0, PI / 2]);
  m.oval([s * 21, .6, 0], [4.8, 4.7, 3.4], skin);
  m.oval([s * 20, 4.2, 1], [2.1, 3, 2], skin, 6);
  if (!ponyo || s > 0) {
    for (let i = -1; i <= 1; i++) {
      m.oval([s * 25, .5 + i * 2.9, 0], [3.5, 1.46, 1.6], skin, 6, [0, 0, i * s * .31]);
    }
  }
  return m.finish();
}

function bucket() {
  const m = new Clay();
  m.add(new CylinderGeometry(8.7, 6.7, 13, 16, 1, true), "#3f8f3a", [0, -15, 0],
    undefined, undefined, "twoSided");
  m.round([0, -20, 0], [6.8, 3, 6.8], "#25522b", 16);
  m.tube(Array.from({ length: 17 }, (_, i): Point => [8.7 * cos(i * PI / 8), -8.5, 8.7 * sin(i * PI / 8)]),
    .95, "#66ac42", 16);
  m.tube([[-9, -10, 0], [-7, -3, 0], [0, 0, 0], [7, -3, 0], [9, -10, 0]], .92, "#39762d", 12);
  return m.finish();
}

export function childParts(ponyo: boolean) {
  return { face: face(ponyo), eyes: eyes(), hair: hair(ponyo), legs: legs(ponyo), outfit: outfit(ponyo),
    left: arm(-1, ponyo), right: arm(1, ponyo), bucket: ponyo ? bucket() : undefined };
}
