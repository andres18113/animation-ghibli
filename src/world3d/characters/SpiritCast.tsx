import { Vector3 } from "three";
import { clamp, GREAT_TREE, lerp, smooth, terrainHeight, type Vec3 } from "../landmarks";
import { cameraAt, FILM_HEIGHT, FILM_WIDTH, SHOT_BOUNDARIES } from "../shots";
import { Haku } from "./Haku";
import { Catbus, Totoro } from "./ForestSpirits";
import { ContactShadow, GrassTufts } from "./Grounding";
import { Riders, Turnip } from "./Travelers";

// The featured beats sit inside longer approaches and departures.
export const SPIRITS = {
  haku: { window: [1, 6.4], from: [-90, 687, 151], to: [2660, 690, 106], yaw: 0, scale: 1 },
  run: { window: [8, 15.5], from: [41.5, 18], to: [29.5, 16], yaw: 2.976, scale: .94 },
  riders: { window: [24.2, 29.5], from: [660, 170, 34], to: [1985, 170, 32], yaw: .07, scale: .8 },
  peek: { window: [24.3, 27.6], at: [64.55, 18.14], height: 9.28, yaw: -.295, scale: 3.53 },
  wait: { window: [56.8, 60], at: [-14, -55.35], yaw: 3.18, scale: 1.32 },
  turnip: { window: [56.8, 57.95], from: [42, -60], to: [46, -69], yaw: -1.76, scale: 1 },
  sit: { window: [57.95, 60], at: [GREAT_TREE.x - 5.6, GREAT_TREE.z - 2.5], yaw: -2.13, scale: 1.95 },
} as const;

type Cue = keyof typeof SPIRITS;

export function active(cue: Cue, time: number) {
  const [start, end] = SPIRITS[cue].window;
  return time >= start && (time < end || (end === 60 && time === end));
}

// Every finite endpoint parks a full silhouette beyond an edge of the camera.
export const SPIRIT_VISIBILITY = {
  haku: [1, 6.4],
  run: [6.87, 17.35],
  wait: [50.05, Infinity],
  riders: [23.85, 29.85],
  turnip: [55.65, 58.4],
} as const;

type MovingCue = keyof typeof SPIRIT_VISIBILITY;
const shown = (cue: MovingCue, time: number) => {
  const [start, end] = SPIRIT_VISIBILITY[cue];
  return time >= start && time < end;
};

type Route = readonly (readonly [time: number, x: number, z: number])[];
const fetchRoute: Route = [
  [6.87, 104, -34], [7.38, 68, -13], [7.75, 47, 14], [8, ...SPIRITS.run.from],
  [10.5, 37.5, 17.3333], [13, 33.5, 16.6667], [15.5, ...SPIRITS.run.to],
  [16.1, 26, 13.7], [16.75, 23.5, 8], [17.35, 22.5, 2],
];
const homeRoute: Route = [
  [50.05, 64, -84], [51.15, 46, -73], [52, 33, -69], [53.1, 20, -69.4],
  [54.3, 9, -69], [55.38, -2, -67], [56.2, -8, -62.5], [56.8, -11.8, -56.8],
  [57.35, -14.34, -55.36], [57.95, ...SPIRITS.wait.at],
];

function routePoint(route: Route, time: number): [number, number] {
  if (time <= route[0][0]) return [route[0][1], route[0][2]];
  const next = route.findIndex(([t]) => t > time);
  if (next < 0) {
    const [, x, z] = route[route.length - 1];
    return [x, z];
  }
  const a = route[next - 1], b = route[next];
  const previous = route[next - 2], following = route[next + 1];
  const duration = b[0] - a[0], u = (time - a[0]) / duration;
  const sample = (axis: 1 | 2) => {
    const m0 = previous ? (b[axis] - previous[axis]) / (b[0] - previous[0]) : 0;
    const m1 = following ? (following[axis] - a[axis]) / (following[0] - a[0]) : 0;
    return lerp(a[axis], b[axis], u * u * (3 - 2 * u))
      + duration * u * (1 - u) * ((1 - u) * m0 - u * m1);
  };
  return [sample(1), sample(2)];
}

export function busPose(cue: "run" | "wait", time: number) {
  const home = cue === "wait";
  const route = home ? homeRoute : fetchRoute;
  const [x, z] = routePoint(route, time);
  const [beforeX, beforeZ] = routePoint(route, time - .025);
  const [afterX, afterZ] = routePoint(route, time + .025);
  const speed = Math.hypot(afterX - beforeX, afterZ - beforeZ) / .05;
  const stride = home ? 1 - smooth(56.5, 57.18, time) : smooth(6.87, 7.15, time);
  const phase = time * (home ? 1.75 : 1.94);
  const step = phase - Math.floor(phase);
  const arc = Math.sin(Math.PI * step);
  const lift = stride * arc ** 1.2 * (home ? 1.25 : .44 + .82 * smooth(2, 18, speed));
  const compression = stride * Math.cos(Math.PI * step) ** 22;
  const rebound = home ? Math.sin(17 * (time - 57.18)) * Math.exp(-6 * Math.max(0, time - 57.18))
    * smooth(57.18, 57.3, time) * (1 - smooth(57.58, 57.95, time)) : 0;
  const ground = terrainHeight(x, z);
  const yaw = Math.atan2(beforeZ - afterZ, afterX - beforeX);
  const stop = smooth(56.35, 56.8, time);
  const approachYaw = Math.PI + Math.atan2(afterZ - beforeZ, Math.abs(afterX - beforeX));
  const heading = home ? lerp(approachYaw, SPIRITS.wait.yaw, stop) : (speed > .01 ? yaw : 2.976);
  const grade = home ? smooth(56.25, 56.8, time) : 0;
  return {
    position: [x, ground + lift, z] as Vec3,
    rotation: [-.38 * grade, heading, .19 * grade] as Vec3,
    scale: SPIRITS[cue].scale,
    visible: shown(cue, time),
    ground: [x, ground, z] as Vec3,
    lift,
    stride,
    phase,
    bodyScale: 1 + .065 * stride * arc - .108 * compression + .027 * rebound,
  };
}

function flightPose(cue: "haku" | "riders", time: number) {
  const { window: [start, end], from, to, yaw, scale } = SPIRITS[cue];
  const dragon = cue === "haku";
  const u = clamp((time - start) / (end - start));
  const { position: eye, target, fov } = cameraAt(time);
  const forward = new Vector3(...target).sub(new Vector3(...eye)).normalize();
  const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(forward);
  const depth = lerp(from[2], to[2], u) - (dragon ? 11 * Math.sin(Math.PI * u) : 0);
  const unit = depth * Math.tan(fov * Math.PI / 360) * 2 / FILM_HEIGHT;
  const dive = dragon ? 1 : smooth(SPIRIT_VISIBILITY.riders[0] + .05, start, time);
  const x = lerp(from[0], to[0], dragon ? u : u * (.62 + .38 * u))
    - 110 * (1 - dive)
    + (dragon ? -155 * (1 - smooth(start, 2.4, time)) : 325 * Math.max(0, time - end));
  const bob = dragon ? 64 * Math.cos(u * 9) : 1.6 * Math.sin(2.5 * time);
  const y = lerp(from[1], to[1], u) + bob - 310 * (1 - dive);
  const position = new Vector3(...eye).addScaledVector(forward, depth)
    .addScaledVector(right, (x - FILM_WIDTH / 2) * unit)
    .addScaledVector(up, (FILM_HEIGHT / 2 - y) * unit).toArray();
  return { position, rotation: [0, Math.atan2(-right.z, right.x) + yaw, 0] as Vec3, scale, visible: shown(cue, time) };
}

export function turnipPose(time: number) {
  const { window: [start, end], from, to, yaw, scale } = SPIRITS.turnip;
  const [first, last] = SPIRIT_VISIBILITY.turnip;
  const u = clamp((time - start) / (end - start));
  const progress = (Math.floor(u * 2) + smooth(0, 1, u * 2 % 1)) / 2;
  const approach = 1 - smooth(first, start, time), exit = smooth(end, last, time);
  const x = lerp(from[0], to[0], progress) + 13 * approach + 6 * exit;
  const z = lerp(from[1], to[1], progress) - 15 * approach - 7 * exit;
  const hop = time < start ? (time - start) / (start - first) * 1.5 :
    time > end ? 1 + (time - end) / (last - end) * .5 : u;
  const ground: Vec3 = [x, terrainHeight(x, z), z];
  const lift = 1.25 * Math.abs(Math.sin(hop * Math.PI * 2));
  const position: Vec3 = [x, ground[1] + lift, z];
  return { position, rotation: [0, yaw, 0] as Vec3, scale, visible: shown("turnip", time), hop, ground, lift };
}

export function spiritPose(cue: Cue, time: number) {
  if (cue === "run" || cue === "wait") return busPose(cue, time);
  if (cue === "haku" || cue === "riders") return flightPose(cue, time);
  if (cue === "turnip") return turnipPose(time);
  const { at: [x, z], yaw, scale } = SPIRITS[cue];
  if (cue === "peek") {
    const [start, end] = SPIRITS.peek.window;
    const lean = smooth(start, start + .70, time) * (1 - smooth(end - .63, end, time));
    return {
      position: [x + 2 * (1 - lean), SPIRITS.peek.height - 11.4 * (1 - lean), z - 1.8 * (1 - lean)] as Vec3,
      rotation: [-.14 * (1 - lean), yaw, .22 * (1 - lean)] as Vec3,
      scale,
      visible: true,
    };
  }
  const turn = smooth(50.4, 57, time);
  const heading = time < 39.6 ? .62 : lerp(-2.45, yaw, turn);
  return { position: [x, terrainHeight(x, z), z] as Vec3, rotation: [0, heading, 0] as Vec3, scale, visible: true };
}

export function SpiritCast({ time }: { time: number }) {
  // Totoro keeps one home under the Great Tree for the whole film; the meadow peek was cut as a gimmick.
  const peeking = false;
  const totoro = spiritPose("sit", time);
  const haku = flightPose("haku", time), riders = flightPose("riders", time);
  const turnip = turnipPose(time);
  // Park on the off-frame finale approach before its visibility window opens.
  const bus = busPose(time < SHOT_BOUNDARIES[4] ? "run" : "wait", time);
  const [riderX, , riderZ] = riders.position;
  const riderShadow = .11 * smooth(24, 24.55, time) * (1 - smooth(29.3, 29.8, time));
  const home = spiritPose("sit", time).position;
  const busHome: Vec3 = [SPIRITS.wait.at[0], terrainHeight(...SPIRITS.wait.at), SPIRITS.wait.at[1]];

  return <>
    <GrassTufts at={home} seed={518} radius={1.55} height={.66} />
    <GrassTufts at={busHome} seed={776} radius={2.4} height={.66} />
    <group name="Haku" {...haku}><Haku time={time} /></group>
    <group name="Catbus staging" visible={bus.visible}>
      <ContactShadow at={bus.ground} width={bus.scale * 3.48} depth={bus.scale * 1.95}
        yaw={bus.rotation[1]} surface={terrainHeight} opacity={.42 / (1 + bus.lift * .75)} />
      <group name="Catbus" position={bus.position} rotation={bus.rotation} scale={bus.scale}>
        <Catbus time={time} run={bus.stride} phase={bus.phase} stretch={bus.bodyScale} />
      </group>
    </group>
    <ContactShadow at={peeking ? [64.55, 9.45, 18.14] : home} width={totoro.scale * .91}
      depth={totoro.scale * .79} yaw={totoro.rotation[1]} surface={peeking ? undefined : terrainHeight} />
    <group name="Totoro" {...totoro}><Totoro time={time} peeking={peeking} /></group>
    <group name="Riders staging" visible={riders.visible}>
      <ContactShadow at={[riderX, terrainHeight(riderX, riderZ), riderZ]}
        width={2.7} depth={1.6} opacity={riderShadow} surface={terrainHeight} />
      <group name="Riders" position={riders.position} rotation={riders.rotation} scale={riders.scale}>
        <Riders time={time} />
      </group>
    </group>
    <group name="Turnip staging" visible={turnip.visible}>
      <ContactShadow at={turnip.ground} width={.84} surface={terrainHeight} opacity={.36 / (1 + turnip.lift)} />
      <group name="Turnip" position={turnip.position} rotation={turnip.rotation} scale={turnip.scale}>
        <Turnip time={time} hop={turnip.hop} />
      </group>
    </group>
  </>;
}
