import { lerp, MILL, smooth, terrainHeight, type Vec3 } from "../landmarks";
import { cameraAt, shotIndexAt } from "../shots";
import { ContactShadow } from "./Grounding";
import { heights, Kitten } from "./Kitten";
import { Perches } from "./Perches";
import { SootSprite } from "./SootSprite";

// Yaw in radians. Meadow marks are full-resolution pixels on the grass.
// Other marks are world positions on flat, grass-covered ledges. Scale is in model units.
export const CAST = {
  mill: {
    window: [16.9, 23.8],
    cats: [
      { coat: "michi", pose: "sit", seed: 18, x: 15.44, y: 2.6, z: 28.35, yaw: -.04, scale: 4.12, radius: 1.26 },
      { coat: "ginger", pose: "bat", seed: 32, x: 11.71, y: 1.58, z: 29.52, yaw: .55, scale: 3.62, radius: 1 },
      { coat: "grey", pose: "curled-sleep", seed: 71, x: 13.2, y: 2.56, z: 28.44, yaw: .34, scale: 4.48, radius: 1.02 },
    ],
    sprites: [
      { seed: 11, x: 11.14, y: 1.58, z: 30.19, yaw: 1.05, scale: 2.28, travel: 0, candy: undefined },
      { seed: 12, x: 9.58, y: 1.93, z: 30.06, yaw: .58, scale: 1.92, travel: .29, candy: "#ff88ac" },
      { seed: 13, x: 10.35, y: 1.62, z: 29.96, yaw: .68, scale: 1.88, travel: .28, candy: "#ffdb53" },
      { seed: 14, x: 14.94, y: 2.72, z: 30.58, yaw: .62, scale: 1.91, travel: 0, candy: undefined },
      { seed: 15, x: 14.54, y: 2.76, z: 31.25, yaw: .48, scale: 1.88, travel: 0, candy: undefined },
    ],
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
    cats: [
      { coat: "tuxedo", pose: "sit", seed: 80, x: -62.39, y: .21, z: -27.35, yaw: -2.24, scale: 2.9, radius: .89 },
      { coat: "siamese", pose: "sit", seed: 81, x: -60.87, y: .07, z: -28.49, yaw: -2.62, scale: 2.71, radius: .8 },
      { coat: "ginger", pose: "bat", seed: 82, x: -58.9, y: .16, z: -30.04, yaw: -1.98, scale: 3.12, radius: .94 },
      { coat: "greyTabby", pose: "slouchSit", seed: 376155559, x: -56.93, y: .05, z: -30.93, yaw: -.82, scale: 2.65, radius: .82 },
    ],
  },
} as const;

const perches = [...CAST.mill.cats, ...CAST.mill.sprites, ...CAST.dock.cats];
type Cat = typeof CAST[keyof typeof CAST]["cats"][number];
type Sprite = typeof CAST.mill.sprites[number];
const ground = (x: number, z: number): Vec3 => [x, terrainHeight(x, z), z];

// Follow the rising crane shot along a ray through each foreground mark.
// Solve the actual terrain intersection, retaining perspective, shadows and grass occlusion.
function meadowPlacement(cat: typeof CAST.meadow.cats[number], t: number) {
  const start = CAST.meadow.window[0], end = CAST.meadow.window[1];
  // Hold the floor marks in world space on either side of the crane shot.
  t = Math.min(end - 1e-6, Math.max(start, t));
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
  if ("z" in cat) return { position: [cat.x, cat.y, cat.z] as Vec3, scale: cat.scale };
  return meadowPlacement(cat, t);
}

export function spritePlacement(s: Sprite, t: number) {
  const step = t * (s.seed === 11 ? 1.06 : 1.49) + s.seed * .37;
  const hop = step - Math.floor(step);
  const lift = Math.max(0, 1 - ((hop - .5) / .42) ** 2);
  const distance = s.travel * smooth(16.9, 21.4, t);
  const position: Vec3 = [s.x - distance, s.y + lift * (s.seed === 11 ? .79 : .16), s.z + distance * .12];
  const stretch = .91 + .1 * lift + .1 * Math.sin(Math.PI * lift);
  return { position, scale: s.scale, stretch };
}

// Aim in the kitten's local axes so both head and reaching paw share a world target.
function aim(from: Vec3, to: Vec3, yaw: number): Vec3 {
  const x = to[0] - from[0], z = to[2] - from[2];
  return [x * Math.cos(yaw) - z * Math.sin(yaw), to[1] - from[1], z * Math.cos(yaw) + x * Math.sin(yaw)];
}

function Actor({ cat, time }: { cat: Cat; time: number }) {
  const { position, scale } = placement(cat, time);
  const [x, y, z] = position;
  const head: Vec3 = [x, y + scale * (heights[cat.pose] - 15.7) / 100, z];
  const camera = cameraAt(time).position;
  const lake = "z" in cat && cat.z < 0;
  const shot = shotIndexAt(time);
  const name = cat.coat === "ginger" && shot !== (lake ? 4 : 2)
    ? (lake ? "dock-ginger" : "mill-ginger") : cat.coat;
  let target: Vec3 | undefined;
  if (cat.coat === "michi") {
    const wheel: Vec3 = [MILL.x + 6.15 * Math.cos(.24) + 1.77 * Math.sin(.24), 2.04,
    MILL.z + 1.77 * Math.cos(.24) - 6.15 * Math.sin(.24)];
    // Let the gaze lead the turn, keeping both blue eyes in view on the return.
    const glance = smooth(17.06, 17.94, time) - smooth(19.58, 20.65, time);
    const front = Math.atan2(camera[0] - x, camera[2] - z);
    const wheelBearing = Math.atan2(wheel[0] - x, wheel[2] - z);
    const bearing = lerp(Math.max(front - 1.04, wheelBearing), front - .08, glance);
    target = [x + Math.sin(bearing), head[1] + lerp(-.12, .26, glance), z + Math.cos(bearing)];
  } else if (cat.pose === "slouchSit") {
    // Follow the fireflies over the water between this rock and the dock.
    target = [x - 3.2 + .28 * Math.sin(time * 1.5), y + .86 + .17 * Math.cos(time * 2), z + 3.1];
  } else if (lake) {
    target = cat.pose === "bat" ? [x - .54 + .09 * Math.sin(time * 4), y + 1.08 + .16 * Math.cos(time * 6), z + .13 * Math.sin(time * 3)] :
      [x - 1.9 + .66 * Math.sin(time * 1.6), y + .7 + .3 * Math.sin(time * 2), z - 2.5];
  } else if (cat.pose === "bat") {
    const sprite = spritePlacement(CAST.mill.sprites[0], time);
    target = sprite.position;
    target[2] += .6;
    target[1] += .113 * sprite.scale * sprite.stretch;
  } else if (cat.coat === "black") {
    target = [x + lerp(-4, 4, smooth(24, 39, time)), head[1] + 1.4, z + 5];
  } else target = camera;
  return <group name={`kitten-${cat.seed}`}>
    <ContactShadow at={position} width={"radius" in cat ? cat.radius * .81 : scale * .22}
      depth={scale * .25} yaw={cat.yaw} surface={"radius" in cat ? undefined : terrainHeight} />
    <group position={position} scale={cat.pose === "slouchSit" ? [scale * .72, scale, scale * .76] : scale} rotation-y={cat.yaw} name={name}>
      <Kitten {...cat} time={time}
        lookAt={target && aim(head, target, cat.yaw)} />
    </group>
    {lake && cat.pose === "bat" && <mesh position={target} scale={.039 + .008 * Math.sin(time * 9)}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshStandardMaterial color="#fffbc0" emissive="#ffe967" emissiveIntensity={2} />
    </mesh>}
  </group>;
}

export function KittenCast({ time }: { time: number }) {
  return <>
    <Perches actors={perches} />
    {Object.values(CAST).flatMap(group => [...group.cats]).map(cat =>
      <Actor key={cat.seed} cat={cat} time={time} />)}
    {CAST.mill.sprites.map(s => {
      const { position, scale, stretch } = spritePlacement(s, time);
      return <group key={s.seed}>
        <ContactShadow at={[position[0], s.y, position[2]]} width={scale * .14}
          opacity={.31 / (1 + (position[1] - s.y) * 2)} />
        <group name={`soot-${s.seed}`} position={position} rotation-y={s.yaw} scale={scale}>
          <SootSprite {...s} stretch={stretch} />
        </group>
      </group>;
    })}
  </>;
}
