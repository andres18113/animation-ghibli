import { DOCK, lerp, MILL, smooth, terrainHeight, type Vec3 } from "../landmarks";
import { cameraAt } from "../shots";
import { heights, Kitten } from "./Kitten";
import { SootSprite } from "./SootSprite";

// Yaw in radians. Meadow marks are full-resolution pixels on the grass.
// Dock X is a world-axis offset from the pier centre, plank indices follow Dock.tsx.
export const CAST = {
  mill: {
    window: [16.9, 23.8],
    cats: [
      { coat: "michi", pose: "sit", seed: 18, x: 14.35, z: 23.55, yaw: -.46, scale: 1.08, magnification: 5.25 },
      { coat: "ginger", pose: "bat", seed: 32, x: 11.12, z: 20.45, yaw: -.23, scale: .98, magnification: 3.55 },
      { coat: "grey", pose: "curled-sleep", seed: 71, x: 8.06, z: 28.64, yaw: 1.54, scale: .94, magnification: 2.85 },
    ],
    sprites: [
      { seed: 11, x: 10.17, z: 20.91, yaw: .99, scale: 1.05, travel: 0, candy: undefined },
      { seed: 12, x: 9.86, z: 25.96, yaw: .86, scale: 1, travel: .38, candy: "#ff88ac" },
      { seed: 13, x: 9.74, z: 25.25, yaw: .54, scale: .92, travel: .44, candy: "#ffdb53" },
      { seed: 14, x: 9.6, z: 24.55, yaw: 1.38, scale: .97, travel: 0, candy: undefined },
      { seed: 15, x: 8.8, z: 19.75, yaw: .48, scale: .9, travel: 0, candy: undefined },
    ],
    spriteMagnification: 1.85,
  },
  meadow: {
    window: [23.8, 39.6],
    cats: [
      { coat: "calico", pose: "loaf", seed: 745363464, x: 163, y: 1071, yaw: .91, scale: 1.04 },
      { coat: "white", pose: "play-bow", seed: 42, x: 394, y: 1067, yaw: .33, scale: .94 },
      { coat: "black", pose: "sit", seed: 57, x: 1519, y: 1077, yaw: -.16, scale: 1.06 },
      { coat: "brown", pose: "groom", seed: 68, x: 1748, y: 1071, yaw: -.52, scale: .99 },
    ],
  },
  dock: {
    window: [39.6, 49.9],
    magnification: 1.65,
    cats: [
      { coat: "tuxedo", pose: "sit", seed: 80, x: -.42, plank: 30, yaw: 2.84, scale: 1.06 },
      { coat: "siamese", pose: "sit", seed: 81, x: .39, plank: 31, yaw: 2.36, scale: .94 },
      { coat: "ginger", pose: "bat", seed: 82, x: 1.62, plank: 30, yaw: 1.71, scale: 1 },
    ],
  },
} as const;

type Cat = typeof CAST[keyof typeof CAST]["cats"][number];
type Sprite = typeof CAST.mill.sprites[number];
const ground = (x: number, z: number): Vec3 => [x, terrainHeight(x, z), z];
const active = ([start, end]: readonly number[], t: number) => t >= start && t < end;

// Follow the rising crane shot along a ray through each foreground mark.
// Solve the actual terrain intersection, retaining perspective, shadows and grass occlusion.
function meadowPlacement(cat: typeof CAST.meadow.cats[number], t: number) {
  const { position: [x, y, z], target, fov } = cameraAt(t);
  const angle = Math.atan2(x - target[0], z - target[2]);
  const pitch = Math.atan2(target[1] - y, Math.hypot(x - target[0], z - target[2]));
  const unit = Math.tan(fov * Math.PI / 360) / 540;
  const progress = smooth(...CAST.meadow.window, t);
  const drift = lerp(12, -16, progress);
  const across = (cat.x + drift - 960) * unit, down = (cat.y - 540 - 7 * progress) * unit;
  const forward = Math.cos(pitch) + down * Math.sin(pitch);
  const dx = across * Math.cos(angle) - forward * Math.sin(angle);
  const dz = -across * Math.sin(angle) - forward * Math.cos(angle);
  const dy = Math.sin(pitch) - down * Math.cos(pitch);
  let near = 1, far = 32;
  for (let i = 0; i < 20; i++) {
    const d = (near + far) / 2;
    if (y + dy * d > terrainHeight(x + dx * d, z + dz * d)) near = d;
    else far = d;
  }
  const position = ground(x + dx * far, z + dz * far);
  const pixels = (134 - 5 * progress) * cat.scale;
  const height = pixels * far * unit / (Math.cos(pitch) + (down - pixels * unit) * Math.sin(pitch));
  return { position, scale: height * 100 / heights[cat.pose] };
}

export function placement(cat: Cat, t: number) {
  if ("plank" in cat) {
    const i = cat.plank;
    const y = terrainHeight(DOCK.x, DOCK.z) + .975 + .026 * Math.cos(i * 2.1) - cat.x * .008 * Math.sin(i * 3);
    const position: Vec3 = [DOCK.x + cat.x, y, DOCK.z + 5.02 - i * .324];
    return { position, scale: cat.scale * CAST.dock.magnification };
  }
  if ("z" in cat) return { position: ground(cat.x, cat.z), scale: cat.scale * cat.magnification };
  return meadowPlacement(cat, t);
}

export function spritePlacement(s: Sprite, t: number) {
  const step = t * (s.seed === 11 ? 1.06 : 1.49) + s.seed * .37;
  const hop = step - Math.floor(step);
  const lift = Math.max(0, 1 - ((hop - .5) / .42) ** 2);
  const distance = s.travel * smooth(16.9, 23.8, t);
  const position = ground(s.x - distance * .23, s.z - distance);
  const scale = s.scale * CAST.mill.spriteMagnification;
  const stretch = .79 + .25 * lift + .24 * Math.sin(Math.PI * lift);
  position[1] += lift * (s.seed === 11 ? .98 : .22);
  return { position, scale, stretch };
}

// Aim in the kitten's local axes so both head and reaching paw share a world target.
function aim(from: Vec3, to: Vec3, yaw: number): Vec3 {
  const x = to[0] - from[0], z = to[2] - from[2];
  return [x * Math.cos(yaw) - z * Math.sin(yaw), to[1] - from[1], z * Math.cos(yaw) + x * Math.sin(yaw)];
}

// Sample the bank along the paws' local axes. Keep the head upright for tracking.
function bankTilt(x: number, z: number, yaw: number, scale: number): Vec3 {
  const r = .085 * scale;
  const dx = r * Math.cos(yaw), dz = r * Math.sin(yaw);
  const across = terrainHeight(x + dx, z - dz) - terrainHeight(x - dx, z + dz);
  const forward = terrainHeight(x + dz, z + dx) - terrainHeight(x - dz, z - dx);
  return [-Math.atan2(forward, 2 * r), 0, Math.atan2(across, 2 * r)];
}

function Actor({ cat, time }: { cat: Cat; time: number }) {
  const { position, scale } = placement(cat, time);
  const [x, y, z] = position;
  const head: Vec3 = [x, y + scale * (heights[cat.pose] - 15.7) / 100, z];
  const camera = cameraAt(time).position;
  let target: Vec3 | undefined;
  if (cat.coat === "michi") {
    const wheel: Vec3 = [MILL.x + 6.15 * Math.cos(.24) + 1.77 * Math.sin(.24), 2.04,
    MILL.z + 1.77 * Math.cos(.24) - 6.15 * Math.sin(.24)];
    const glance = smooth(17.2, 18.25, time) - smooth(19.84, 20.96, time);
    // Interpolate bearings across the front, avoiding a sweep through the head.
    const bearing = lerp(Math.atan2(wheel[0] - x, wheel[2] - z), Math.atan2(camera[0] - x, camera[2] - z), glance);
    target = [x + Math.sin(bearing), head[1] + lerp(.18, .29, glance), z + Math.cos(bearing)];
  } else if ("plank" in cat) {
    target = cat.pose === "bat" ? [x + .33 + .085 * Math.sin(time * 4), y + .51 + .12 * Math.cos(time * 6), z + .12 * Math.sin(time * 3)] :
      [x + 1.3 + Math.sin(time * 1.6), y + .93 + .5 * Math.sin(time * 2), z - 3];
  } else if (cat.pose === "bat") {
    const sprite = spritePlacement(CAST.mill.sprites[0], time);
    target = sprite.position;
    target[1] += .113 * sprite.scale * sprite.stretch;
  } else if (cat.coat === "black") {
    target = [x + lerp(-4, 4, smooth(24, 39, time)), head[1] + 1.4, z + 5];
  } else if ("y" in cat) target = camera;
  return <>
    <group position={position} scale={scale} rotation-y={cat.yaw} name={cat.coat}>
      <Kitten {...cat} time={time} bank={"z" in cat ? bankTilt(x, z, cat.yaw, scale) : undefined}
        lookAt={target && aim(head, target, cat.yaw)} />
    </group>
    {"plank" in cat && cat.pose === "bat" && <mesh position={target} scale={.039 + .008 * Math.sin(time * 9)}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#fffbc0" emissive="#ffe967" emissiveIntensity={2} />
    </mesh>}
  </>;
}

export function KittenCast({ time }: { time: number }) {
  return <>{Object.entries(CAST).map(([name, group]) => {
    const visible = active(group.window, time);
    return <group key={name} visible={visible}>
      {visible && group.cats.map(cat => <Actor key={cat.seed} cat={cat} time={time} />)}
      {visible && name === "mill" && CAST.mill.sprites.map(s => {
        const { position, scale, stretch } = spritePlacement(s, time);
        return <group key={s.seed} position={position} rotation-y={s.yaw} scale={scale}>
          <SootSprite {...s} stretch={stretch} />
        </group>;
      })}
    </group>;
  })}</>;
}
