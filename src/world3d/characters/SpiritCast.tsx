import { createPortal, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { clamp, lerp, smooth, terrainHeight, type Vec3 } from "../landmarks";
import { cameraAt, FILM_HEIGHT, FILM_WIDTH } from "../shots";
import { Haku } from "./Haku";
import { Catbus, Totoro } from "./ForestSpirits";
import { Riders, Turnip } from "./Travelers";

// Ground coordinates are XZ in metres. Flight endpoints specify film pixels
// and camera depth in metres. Yaw is in radians, relative to the shot for fliers.
export const SPIRITS = {
  haku: { window: [1, 6.4], from: [-90, 687, 151], to: [2660, 690, 106], yaw: 0, scale: 1 },
  run: { window: [8, 15.5], from: [41.5, 18], to: [29.5, 16], yaw: 2.976, scale: .94 },
  riders: { window: [24.2, 29.5], from: [660, 170, 34], to: [1985, 170, 32], yaw: .07, scale: .8 },
  peek: { window: [24.3, 27.6], at: [64.55, 18.14], height: 9.28, yaw: -.295, scale: 3.53 },
  wait: { window: [56.8, 60], at: [-14, -55.35], yaw: 3.18, scale: 1.32 },
  turnip: { window: [56.8, 57.95], from: [42, -60], to: [46, -69], yaw: -1.76, scale: 1 },
  sit: { window: [57.95, 60], at: [-23.6, -48.5], yaw: -2.13, scale: 1.66 },
} as const;

type Cue = keyof typeof SPIRITS;
export function active(cue: Cue, time: number) {
  const [start, end] = SPIRITS[cue].window;
  return time >= start && (time < end || (end === 60 && time === end));
}

export function spiritPose(cue: Cue, time: number) {
  const spec = SPIRITS[cue];
  const [start, end] = spec.window;
  const t = Math.max(start, Math.min(end, time));
  const u = (t - start) / (end - start);
  let scale: number = spec.scale;
  let position: Vec3;
  let rotation: Vec3 = [0, spec.yaw, 0];
  if (cue === "haku" || cue === "riders") {
    const { from, to } = SPIRITS[cue];
    const dragon = cue === "haku";
    const { position: eye, target, fov } = cameraAt(t);
    const forward = new Vector3(...target).sub(new Vector3(...eye)).normalize();
    const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();
    const up = right.clone().cross(forward);
    const depth = lerp(from[2], to[2], u) - (dragon ? 11 * Math.sin(Math.PI * u) : 0);
    const unit = depth * Math.tan(fov * Math.PI / 360) * 2 / FILM_HEIGHT;
    // Delay the broom's arrival at the right treeline until the ears have dipped.
    const x = lerp(from[0], to[0], dragon ? u : u * (.62 + .38 * u));
    const bob = dragon ? 64 * Math.cos(u * 9) : 1.6 * Math.sin(2.5 * t);
    const y = lerp(from[1], to[1], u) + bob;
    position = new Vector3(...eye).addScaledVector(forward, depth)
      .addScaledVector(right, (x - FILM_WIDTH / 2) * unit)
      .addScaledVector(up, (FILM_HEIGHT / 2 - y) * unit).toArray();
    rotation = [0, Math.atan2(-right.z, right.x) + spec.yaw, 0];
  } else {
    const ground = SPIRITS[cue];
    const progress = cue === "turnip" ? (Math.floor(u * 2) + smooth(0, 1, u * 2 % 1)) / 2 : u;
    const [x, z] = "at" in ground ? ground.at :
      ground.from.map((v, i) => lerp(v, ground.to[i], progress));
    let y = terrainHeight(x, z);
    if (cue === "run") y += .17 * (1 + Math.sin(t * 12));
    // Follow the grade at the stop so the downhill paws reach the grass.
    if (cue === "wait") rotation = [-.38, spec.yaw, .19];
    if (cue === "turnip") y += 1.25 * Math.abs(Math.sin(u * Math.PI * 2));
    if (cue === "sit") scale *= smooth(0, .32, t - start);
    if (cue === "peek") {
      const rise = smooth(0, .68, t - start) * smooth(0, .64, end - t);
      y = SPIRITS.peek.height - 11 * (1 - rise);
      // Tuck the outer leaves behind the last card during entry and exit.
      scale *= .54 + .46 * smooth(0, .74, rise);
    }
    position = [x, y, z];
  }
  return { position, rotation, scale, visible: active(cue, time) };
}

export function SpiritCast({ time }: { time: number }) {
  const scene = useThree(state => state.scene);
  const running = active("run", time);
  const peeking = active("peek", time);
  const hop = clamp((time - SPIRITS.turnip.window[0]) / (SPIRITS.turnip.window[1] - SPIRITS.turnip.window[0]));
  // World3D mounts this cast under the valley, which is hidden at dawn.
  return <>
    {createPortal(<group {...spiritPose("haku", time)}><Haku time={time} /></group>, scene)}
    <group {...spiritPose(running ? "run" : "wait", time)}>
      <Catbus time={time} running={running} />
    </group>
    <group {...spiritPose(peeking ? "peek" : "sit", time)}>
      <Totoro time={time} peeking={peeking} />
    </group>
    <group {...spiritPose("riders", time)}><Riders time={time} /></group>
    <group {...spiritPose("turnip", time)}><Turnip time={time} hop={hop} /></group>
  </>;
}
