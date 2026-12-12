import { ConeGeometry, Quaternion, SphereGeometry, Vector3 } from "three";
import { rng } from "../../video/lib/motion";
import { ModelBuilder, type Point } from "../props/model";

export const ink = "#30212a";
export const ivory = "#fff6dc";
export const sides = [-1, 1];

export class SpiritModel extends ModelBuilder {
  oval(at: Point, radii: Point, color: string, segments = 8, rotation?: Point) {
    this.add(new SphereGeometry(1, segments, Math.ceil(segments * .65)), color, at, radii, rotation);
  }

  tip(base: Point, end: Point, radius: number, color: string) {
    const a = new Vector3(...base);
    const axis = new Vector3(...end).sub(a);
    const cone = new ConeGeometry(radius, axis.length(), 7);
    cone.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.clone().normalize()));
    this.add(cone, color, a.addScaledVector(axis, .5).toArray());
  }

  pupil([x, y, z]: Point, radius: number) {
    this.oval([x, y, z], [radius, radius * 1.14, radius * .5], ink, 7);
    this.oval([x - radius * .28, y + radius * .36, z + radius * .46],
      [radius * .31, radius * .31, radius * .16], "#ffffff", 5);
  }
}

export function blinkTrack(seed: number, duration = .12) {
  const random = rng(seed);
  const beats: number[] = [];
  for (let t = 2 + random() * 3; t < 61; t += 2 + random() * 3) beats.push(t);
  return (time: number) => Math.min(1, ...beats.map(t => Math.max(.05, Math.abs(time - t) * 2 / duration)));
}
