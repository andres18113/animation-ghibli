import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ModelMeshes, surface, useModel, type Point } from "../props/model";
import { blinkTrack, ink, ivory, sides, SpiritModel } from "./spiritModel";

const fur = "#82796b";
const shadow = "#554e49";
const belly = "#ffe3a2";

function forestBody() {
  const m = new SpiritModel();
  m.oval([0, 1.19, 0], [1.04, 1.24, .87], fur, 18);
  m.oval([0, 1.05, .43], [.89, .97, .55], belly, 16);
  for (const s of sides) {
    m.oval([s * .94, 1.2, .09], [.26, .72, .32], fur, 10, [0, 0, s * .23]);
    m.oval([s * .53, .26, .47], [.39, .29, .49], fur, 10);
    for (const d of [-1, 0, 1]) {
      m.tip([s * .53 + d * .135, .28, .89], [s * .53 + d * .15, .21, 1.05], .055, ivory);
      m.tip([s * 1.06 + d * .08, .63, .22], [s * 1.07 + d * .09, .46, .27], .04, ivory);
    }
  }
  for (const count of [3, 4]) {
    const y = count === 3 ? 1.74 : 1.5;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * .34;
      const z = (a: number, b: number) => .434 + .55 * Math.sqrt(1 - (a / .89) ** 2 - ((b - 1.05) / .97) ** 2);
      m.tube([[-.11, -.04], [0, .035], [.11, -.04]].map(([dx, dy]) =>
        [x + dx, y + dy, z(x + dx, y + dy)]), .037, shadow, 5, 5);
    }
  }
  return m.finish({ grounded: true });
}

function forestHead() {
  const m = new SpiritModel();
  m.oval([0, .12, 0], [.774, .613, .69], fur, 16);
  m.oval([0, .25, .682], [.118, .063, .064], ink);
  m.oval([-.025, .28, .738], [.047, .012, .01], "#beaaa1", 5);
  m.tube([[-.058, .074, .69], [0, .087, .694], [.058, .074, .69]], .012, ink, 4);
  for (const s of sides) {
    for (const i of [-1, 0, 1]) {
      m.tube([[s * .5, .13 + .066 * i, .485], [s * .84, .14 + .11 * i, .51],
        [s * (1.13 - .05 * Math.abs(i)), .12 + .18 * i, .48]], .013, ink, 5, 4);
    }
  }
  m.oval([0, .744, .04], [.266, .048, .17], "#73aa42", 9, [.12, -.22, .08]);
  m.tube([[0, .74, 0], [.06, .816, -.02], [.16, .843, -.06]], .015, "#547234", 4);
  return m.finish();
}

function forestEyes() {
  const m = new SpiritModel();
  for (const s of sides) {
    m.oval([s * .365, 0, .578], [.114, .114, .078], ivory, 10);
    m.pupil([s * .354, 0, .65], .051);
  }
  return m.finish();
}

function ear() {
  const m = new SpiritModel();
  m.oval([0, .155, 0], [.134, .207, .116], fur);
  m.tip([0, .19, 0], [0, .52, 0], .137, fur);
  return m.finish();
}

// A leafy mantle hides the torso against the right-hand treetops.
function leafMantle() {
  const m = new SpiritModel();
  for (let i = -3; i <= 3; i++) {
    const x = i * .37;
    const y = 1.27 - .04 * Math.abs(i) + .065 * Math.sin(4 * i);
    m.stone([x, y - .42, .81], [.63, .76, .54], "#305846", i, 1);
    m.stone([x, y, .95], [.48, .43, .4], i % 2 ? "#507841" : "#426c40", 13 + i, 1);
    m.stone([x + .12, y + .23, 1.06], [.29, .18, .26], i % 2 ? "#799342" : "#63823e", 27 + i, 1);
  }
  return m.finish();
}

const slowBlink = blinkTrack(518, .21);

export function totoroPose(time: number, peeking: boolean) {
  // Compensate for perspective at the far right before tilting the head.
  const tilt = peeking ? -.235 + .068 * Math.sin((time - 25.88) * 1.86) : .24 * Math.sin(time * 1.71);
  const rotation: Point = [peeking ? .29 : -.12, .14 * Math.cos(time * 1.5), tilt];
  return {
    rotation,
    breath: 1 + .009 * Math.sin(3.6 * time),
    eyeHeight: peeking ? .342 : .265,
    blink: peeking ? Math.min(1, Math.max(.05, Math.abs(time - 25.62) / .11)) : slowBlink(time),
    earScale: peeking ? .82 : 1,
    earAngle(side: number) {
      const twitch = Math.sin(27 * time) * Math.max(0, Math.cos(3 * time + side)) ** 16;
      return -side * (.17 + .2 * twitch);
    },
  };
}

export function Totoro({ time, peeking }: { time: number; peeking: boolean }) {
  const body = useModel(forestBody);
  const head = useModel(forestHead);
  const eyes = useModel(forestEyes);
  const ears = useModel(ear);
  const leaves = useModel(leafMantle);
  const pose = totoroPose(time, peeking);
  return <group scale-y={pose.breath}>
    <group visible={!peeking}><ModelMeshes model={body} /></group>
    <group visible={peeking} scale={[.8, 1, 1]}><ModelMeshes model={leaves} /></group>
    <group position-y={2.08} rotation={pose.rotation}>
      <ModelMeshes model={head} />
      <group position-y={pose.eyeHeight} scale-y={pose.blink}><ModelMeshes model={eyes} /></group>
      {sides.map(s => {
        return <group key={s} position={[s * .409, .59, 0]} scale-y={pose.earScale}
          rotation-z={pose.earAngle(s)}>
          <ModelMeshes model={ears} />
        </group>;
      })}
    </group>
  </group>;
}

const coat = "#ec9b46";
const stripe = "#87442a";

function busBody() {
  const m = new SpiritModel();
  m.add(new RoundedBoxGeometry(5.74, 3.19, 3.14, 2, 1.16), coat, [-.21, 2.24, 0]);
  m.oval([-.22, 3.68, 0], [2.31, .237, 1.19], stripe, 12);
  for (const s of sides) {
    m.oval([-.23, 1.92, s * 1.512], [2.44, .188, .12], stripe);
    for (let i = 0; i < 4; i++) {
      const x = -1.94 + 1.085 * i;
      const z = s * (i === 0 ? 1.44 : 1.5);
      m.add(new RoundedBoxGeometry(.94, 1.29, .42, 1, .21), "#ffe1a0", [x, 2.774, z]);
      m.add(new RoundedBoxGeometry(.704, 1.025, .24, 1, .12), "#253650", [x, 2.774, z + s * .136]);
      m.box([x, 2.43, z + s * .26], [.63, .09, .026], "#93604a");
    }
  }
  return m.finish();
}

function busFace() {
  const m = new SpiritModel();
  m.oval([0, 0, 0], [1.69, 1.43, 1.065], coat, 16);
  m.oval([0, .938, .672], [.451, .525, .24], stripe, 9);
  for (const s of sides) {
    m.tip([s * 1.03, .814, .12], [s * 1.45, 1.85, .21], .514, stripe);
    m.tip([s * 1.08, .882, .365], [s * 1.413, 1.681, .31], .309, "#ffae80");
    for (const i of [-1, 1]) {
      m.tube([[s * 1.19, .05 + i * .1, .701], [s * 1.96, .14 + i * .24, .82]], .031, ink, 2, 5);
    }
  }
  m.oval([0, .15, 1.061], [.227, .117, .104], stripe);
  const grin = (x: number, v: number): [number, number, number] => {
    const f = 1 - (x / 1.26) ** 2;
    const y = -.07 - f * (.23 + .634 * v);
    return [x, y, 1.09 * Math.sqrt(1 - (x / 1.69) ** 2 - (y / 1.43) ** 2) + .043];
  };
  m.add(surface(18, 5, (u, v) => grin(2.48 * u - 1.24, v), undefined, true), ivory);
  for (const v of [0, 1]) m.tube(Array.from({ length: 9 }, (_, i) => grin(.31 * (i - 4), v)), .038, stripe, 16, 4);
  for (const x of [-.9, -.45, 0, .45, .9]) {
    m.tube([grin(x, 0), grin(.96 * x, .5), grin(.92 * x, 1)], .021, stripe, 5, 4);
  }
  return m.finish();
}

function busEyes() {
  const m = new SpiritModel();
  for (const s of sides) {
    m.oval([s * .726, 0, .91], [.387, .4, .157], "#ffdf46", 9);
    m.oval([s * .718, 0, 1.067], [.081, .253, .049], ink, 7);
    m.oval([s * .718 - .04, .127, 1.104], [.046, .053, .03], ivory, 5);
  }
  return m.finish();
}

function paw() {
  const m = new SpiritModel();
  m.oval([.064, -.386, 0], [.302, .604, .299], coat, 6, [0, 0, .23]);
  m.oval([.245, -.797, 0], [.386, .222, .315], coat, 6);
  m.round([.09, -.438, 0], [.314, .158, .308], stripe, 6, [0, 0, .23]);
  return m.finish();
}

function plume() {
  const m = new SpiritModel();
  for (let i = 0; i < 5; i++) {
    const r = .36 + .12 * Math.sin(i * .82);
    m.oval([-.42 * i, .126 * i, 0], [.474, r, r], i % 2 ? coat : stripe, 7);
  }
  return m.finish();
}

const catBlink = blinkTrack(776);
export function Catbus({ time, running }: { time: number; running: boolean }) {
  const body = useModel(busBody);
  const face = useModel(busFace);
  const eyes = useModel(busEyes);
  const leg = useModel(paw);
  const tail = useModel(plume);
  return <group scale-y={1 + .014 * Math.sin(time * 4)}>
    <ModelMeshes model={body} />
    <group position={[2.59, 2.182, 0]} rotation-y={Math.PI / 2 + (running ? .5 : -.69) + .07 * Math.sin(3 * time)}>
      <ModelMeshes model={face} />
      <group position-y={.396} scale-y={catBlink(time)}><ModelMeshes model={eyes} /></group>
    </group>
    <group position={[-2.85, 1.88, 0]} rotation={[0, .28 * Math.sin(3 * time), -.25 + .18 * Math.sin(time * 4)]}>
      <ModelMeshes model={tail} />
    </group>
    {sides.flatMap(s => Array.from({ length: 6 }, (_, i) => {
      const phase = time * 12 - .69 * i + s * .79;
      return <group key={s * (i + 1)} position={[i * .9 - 2.33, 1.005, s * 1.05]}
        rotation-z={running ? .76 * Math.sin(phase) : 0}>
        <ModelMeshes model={leg} />
      </group>;
    }))}
  </group>;
}
