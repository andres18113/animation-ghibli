import { useEffect, useMemo } from "react";
import { Color, Float32BufferAttribute, SphereGeometry } from "three";
import { rng } from "../../video/lib/motion";
import { clamp, type Vec3 } from "../landmarks";
import { ModelBuilder, ModelMeshes, solid, type Model } from "../props/model";

const milk = "#fff6e6", ink = "#24202c", seal = "#4a2c22", blue = "#5b8fd4";
// Base, markings, iris.
const coats = {
  michi: ["#efe3cf", seal, blue],
  calico: ["#f4efe4", "#e08c3c", "#000000"],
  ginger: ["#f5a449", "#ad4725", "#85bc83"],
  greyTabby: ["#dfe1e4", "#8f959d", "#000000"],
  grey: ["#93a7bc", "#586880", "#83cfc2"],
  black: [ink, "#433948", "#ffce42"],
  tuxedo: [ink, milk, "#91ce93"],
  white: [milk, milk, blue],
  brown: ["#b68055", "#553129", "#bcd865"],
  siamese: ["#edd2af", "#513537", "#7dc6ed"],
};

export type Coat = keyof typeof coats;
export const heights = { slouchSit: 51, sit: 42, loaf: 31, "lie-side": 27, "play-bow": 30, groom: 42, bat: 42, "curled-sleep": 25, "stand-tail-up": 39 };
export type Pose = keyof typeof heights;
type Props = { coat: Coat; pose: Pose; time: number; seed: number; lookAt?: Vec3; bank?: Vec3 };

export function ball(m: ModelBuilder, at: Vec3, size: Vec3, color: string, n = 10, angles?: Vec3) {
  m.add(new SphereGeometry(1, n, Math.ceil(n / 2)), color, at, size, angles);
}

// Model space is centimetres, facing +Z. Paint on the sphere before scaling it.
export function kittenParts(coat: Coat, pose: Pose) {
  const [base, mark, iris] = coats[coat];
  const slouch = pose === "slouchSit";
  const tabby = coat === "brown" || coat === "ginger";
  const point = coat === "michi" || coat === "siamese";
  const socks = point || coat === "tuxedo" ? mark : tabby ? "#ffe0b9" : base;
  const sleep = pose === "curled-sleep", bow = pose === "play-bow", side = pose === "lie-side";
  const upright = heights[pose] === 42, standing = pose === "stand-tail-up";
  const raised = pose === "groom" || pose === "bat";
  const body = new ModelBuilder(), head = new ModelBuilder(), feet = new ModelBuilder();
  const arm = new ModelBuilder(), tail = new ModelBuilder(), tip = new ModelBuilder();
  const ears = [], eyes = [];
  function fur(m: ModelBuilder, at: Vec3, size: Vec3, face = false) {
    const sphere = new SphereGeometry(1, face ? 32 : 20, face ? 18 : 12);
    const p = sphere.attributes.position, colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.abs(x);
      let c = base;
      if (coat === "greyTabby") {
        const stripe = face ? 21 * x + .52 * Math.sin(5 * y) : 10.4 * y + .66 * Math.sin(4 * z);
        const brow = y > .3 && a < .56;
        const cheek = a > .62 && y > -.48 && y < .26;
        if (face ? brow || cheek || z < 0 : z < .58) {
          const band = Math.cos(face && cheek ? 18 * y - 6 * a : stripe);
          if (band > -.28) c = band > .68 ? "#50565f" : mark;
        }
      }
      if (coat === "calico") {
        if (face ? x < -.12 && y > .22 + x * .72 : x < -.46 || z < -.64) c = mark;
        if (face ? x > .24 && y > .59 - x : x > .5 && z < .44) c = "#35333a";
      }
      if (face && z > 0) {
        if (coat === "michi" && ((a - .38) ** 2 + (y + .08) ** 2 * .74 < .295 || (y < 0 && a < .78 + .6 * y))) c = seal;
        if (coat === "siamese" && x * x + (y + .22) ** 2 < .7) c = mark;
        if (coat === "tuxedo" && a < .18 - .49 * y) c = milk;
        if (tabby && ((y > .3 && a < .49 && Math.cos(19 * x) > .35) ||
          (a > .68 && y < .24 && y > -.48 && Math.cos(16 * y - 5 * a) > .28))) c = mark;
      }
      if (!face && tabby && y > -.25 && Math.cos(14 * z + 3 * y) > .4) c = mark;
      new Color(c).toArray(colors, colors.length);
    }
    sphere.setAttribute("color", new Float32BufferAttribute(colors, 3));
    m.add(sphere, base, at, size, bow ? [face ? 0 : .36, 0, 0] : undefined);
  }

  fur(head, [0, 0, 0], [13, 10.9, 10.4], true);
  const smile = point || coat === "black" ? "#efad9d" : "#593637";
  for (const s of [-1, 1]) {
    const ear = new ModelBuilder(), eye = new ModelBuilder();
    const earColor = coat === "siamese" ? mark : coat === "calico" ? (s < 0 ? mark : "#35333a") : base;
    ear.add(solid([[-5, 0], [2.9, 9.5], [3.8, 9.3], [4.6, -1]], 3, .9), earColor);
    ear.add(solid([[-2, 1], [2.8, 7], [3, 1]], .35, .32), "#f09e9e", [0, 0, 2.43]);
    ears.push(ear.finish());
    if (sleep) {
      head.tube([[s * 2.5, -1, 10.3], [s * 5, -1.9, 9.7], [s * 7.6, -1, 8.6]], .38, ink, 6);
    } else {
      ball(eye, [0, 0, 0], [3.36, 4.08, 1.58], "#211922", 14);
      ball(eye, [0, -.12, .62], [3, 3.55, 1.23], coat === "white" && s > 0 ? "#f5ae40" : iris, 14);
      ball(eye, [0, .5, 1.32], [2.04, 2.53, .69], "#151626", 12);
      ball(eye, [-.94, 1.66, 1.94], [.9, .95, .35], "#ffffff", 8);
      ball(eye, [1, -1, 1.91], [.42, .42, .22], "#ffffff", 6);
      eyes.push(eye.finish());
    }
    ball(head, [s * 1.52, -4.15, 9.45], [2.25, 1.72, 1.25], point ? mark : coat === "black" ? base : milk);
    head.tube([[0, -4.17, 10.85], [s * 1, -4.8, 10.81], [s * 2, -4.35, 10.72]], .19, smile, 4);
    if (slouch) {
      // Splayed heels with the soles tipped up, forepaws riding the breathing belly.
      ball(feet, [s * 10, 6, 7], [5.6, 5.7, 10 * .85], mark, 12, [.22, s * .18, 0]);
      ball(feet, [s * 11, 4.6, 15], [4.6, 4.8, 4.3], base, 12, [-.3, 0, 0]);
      ball(feet, [s * 11, 5.6, 18.8], [2.3, 2.2, .8], "#e7a6a0", 8, [-.3, 0, 0]);
      ball(body, [s * 10.2, 19.4, 12], [3.6, 7.5, 3.6], mark, 12, [-.72, 0, -s * .53]);
      ball(body, [s * 6.8, 16, 17.2], [3.9, 3.4, 3.6], base, 12);
    } else if (!sleep) {
      ball(feet, [s * 7.2, upright ? 7 : bow || standing ? 9 : 5, -7], [5.7, upright ? 7.4 : bow || standing ? 9.6 : 5.4, 7], base, 12);
      if (raised && s === -1) continue;
      const reach = bow ? 14 : side && s === 1 ? 16 : pose === "loaf" ? 4 : 9;
      ball(feet, [s * 4.8, upright || standing ? 10 : 4, reach - 2], [3.3, upright || standing ? 10 : 3.6, 4], base);
      ball(feet, [s * 4.8, 2.6, reach], [3.65, 2.82, 4.42], socks);
    }
  }
  head.add(solid([[-1.03, .44], [1.03, .44], [0, -.6]], .48, .32), "#f29299", [0, -3.49, 10.95]);
  if (slouch) {
    fur(body, [0, 14.8, 2], [11.9 * 1.53, 15, 15.6]);
    ball(body, [0, 13, 10.3], [12.7, 11.4, 8.4], "#f5f2ec", 16);
  } else fur(body, sleep ? [0, 8, -4] : [0, upright ? 13 : standing ? 16 : bow ? 12 : 8, -4],
    sleep ? [17, 8.6, 13] : [coat === "calico" ? 13.8 : 11.9, upright ? 14 : 9, upright ? 11 : 15]);
  if (coat === "tuxedo") ball(body, [0, 14, 5], [7, 10, 4], milk, 12);
  if (raised) {
    ball(arm, [0, 0, 0], [3.28, 3.28, 7.5], base);
    ball(arm, [0, 0, 6.6], [3.55, 3.55, 3.9], socks);
    ball(arm, [0, 0, 10.23], [1.8, 1.48, .52], "#e69691", 8);
  }
  const up = bow || standing;
  const path: Vec3[] = slouch ? [[0, 0, 0], [11, 0, -3], [15, 1, 4], [14, 1, 12], [10, 1, 17]] :
    up ? [[0, 0, 0], [1, 5, -5], [3, bow ? 9 : 14, -6], [7, bow ? 11 : 18, -4]] :
    sleep ? [[0, 0, 0], [15, 0, 3], [18, 0, 17], [13, 1, 28], [5, 2, 31]] :
      [[0, 0, 0], [12, 0, 2], [16, 0, 13], [13, 0, 22], [8, 0, 26]];
  const end = path[path.length - 1];
  tail.tube(path, 3.25, point ? mark : base, 16, 8);
  const finish: Vec3 = up ? [5, -3, 2] : [-10, sleep ? 3 : 0, 1];
  const tipColor = coat === "greyTabby" ? "#50565f" : tabby || point ? mark : coat === "calico" ? "#35333a" : base;
  tip.tube([[0, 0, 0], up ? [3, 0, 1] : [-5, 1, 1], finish], 3.23, tipColor, 7, 8);
  ball(tip, finish, [3.22, 3.22, 3.22], tipColor);
  const parts = {
    head: head.finish(), body: body.finish(), feet: feet.finish(), arm: arm.finish(),
    ears, eyes, tail: tail.finish(), tip: tip.finish()
  };
  const models: Model[] = Object.values(parts).flat();
  return { ...parts, end, models };
}

export function Kitten({ coat, pose, time, seed, lookAt, bank }: Props) {
  const parts = useMemo(() => kittenParts(coat, pose), [coat, pose]);
  useEffect(() => () => parts.models.forEach(m => m.matte?.dispose()), [parts]);
  const sleep = pose === "curled-sleep", groom = pose === "groom", bow = pose === "play-bow";
  const up = bow || pose === "stand-tail-up";
  const slouch = pose === "slouchSit";
  const headSize = coat === "greyTabby" ? 1.39 : coat === "calico" ? 1.08 : 1;
  const eyeSize = coat === "greyTabby" ? .87 : 1;
  const spacing = coat === "greyTabby" ? .93 : 1;
  const phase = time * 3.8 + seed, breathe = Math.sin(sleep ? phase * .64 : slouch ? phase * .84 : phase);
  const random = rng(seed);
  let blink = random() * 3;
  const halfBlink = slouch ? .29 : .06;
  while (blink < time - halfBlink) blink += 2 + 3 * random();
  const eyelid = clamp(Math.abs(time - blink) / halfBlink);
  const open = Math.max(.04, slouch ? eyelid * eyelid * (3 - 2 * eyelid) : eyelid);
  const [x, y, z] = lookAt ?? [0, 0, 1];
  const yaw = Math.atan2(x, z), pitch = Math.atan2(y, Math.hypot(x, z));
  const nod = Math.sin(phase * 1.8);
  const swipe = Math.max(0, Math.cos(phase * 1.65)) ** 6;
  const roll = sleep ? .39 : groom ? .32 + .12 * nod : pose === "lie-side" ? -.72 : .065 * Math.sin(phase * .53);
  return <group scale={.01}>
    <group rotation={bank}>
      <ModelMeshes model={parts.feet} />
      <group scale-y={1 + .023 * breathe}><ModelMeshes model={parts.body} /></group>
      <group position={[0, up ? 16 : 3.4, -12]} rotation-y={Math.sin(phase * .42) * (up ? .26 : sleep ? .012 : .05)}>
        <ModelMeshes model={parts.tail} />
        <group position={parts.end} rotation-y={.14 * Math.sin(phase * .42 - .85)}><ModelMeshes model={parts.tip} /></group>
      </group>
    </group>
    <group name={slouch ? "slouchHead" : undefined} scale={slouch ? [headSize, headSize * .81, headSize] : headSize}
      position={[sleep ? -5 : 0, (slouch ? 33 : heights[pose] - 15.7) + .28 * breathe, slouch ? -3 : sleep ? 8 : pose === "lie-side" ? 7 : 3]}
      rotation={[sleep ? .22 : groom ? .21 + .12 * nod : -Math.max(-.35, Math.min(.55, pitch)) + .04 * breathe,
      sleep ? .35 : groom ? -.32 : Math.max(-1.24, Math.min(1.24, yaw)) + .07 * Math.sin(phase * .48), roll, "YXZ"]}>
      <ModelMeshes model={parts.head} />
      {parts.ears.map((model, i) => <group key={i} position={[i ? 8 : -8, 5.6, 1]} scale-x={i ? 1 : -1}
        rotation-z={(i ? 1 : -1) * .21 * Math.max(0, Math.cos(phase * .69 + i * 3)) ** 18}>
        <ModelMeshes model={model} />
      </group>)}
      {parts.eyes.map((model, i) => <group key={i} position={[(i ? 5 : -5) * spacing, -.75, 9.42]} rotation-y={i ? .33 : -.33} scale={[eyeSize, eyeSize * open, 1]}>
        <ModelMeshes model={model} />
      </group>)}
    </group>
    {(groom || pose === "bat") && <group position={[-5, 14, 5]}
      rotation={[groom ? -.75 - .18 * nod : -.33 - .48 * swipe - .42 * pitch, groom ? -.19 : Math.max(-1, Math.min(1, yaw)) + .32 * swipe, 0, "YXZ"]}>
      <group position-z={6.6}><ModelMeshes model={parts.arm} /></group>
    </group>}
  </group>;
}
