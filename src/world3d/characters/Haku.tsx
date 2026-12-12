import { Color, DoubleSide, FrontSide } from "three";
import { ModelMeshes, surface, tau, useModel, type Point } from "../props/model";
import { blinkTrack, ink, ivory, sides, SpiritModel } from "./spiritModel";

const pearl = "#f3faff";
const jade = "#26af99";
const rose = "#dea2ac";
const length = 56;
const frequency = .166;
const radius = (u: number) => (1.53 + .28 * Math.sin(4 * u)) * (1 - u ** 3);
const lift = (x: number, phase: number) => 5.1 * Math.sin(frequency * x + phase);
const drift = (x: number, phase: number) => 2.65 * Math.cos(frequency * x + phase);

function spine() {
  const m = new SpiritModel();
  const white = new Color(pearl);
  const pink = new Color(rose);
  const blue = new Color("#b3dbe3");
  m.add(surface(120, 12, (u, v) => [-length * u, radius(u) * Math.cos(tau * v),
    radius(u) * Math.sin(tau * v)], (u, v) => Math.abs(v - .5) < .095 ?
    (Math.round(120 * u) % 4 ? pink : white) : Math.abs(v - .5) < .2 ? blue : white), pearl);
  for (const s of sides) {
    m.add(surface(96, 2, (u, v) => {
      const r = radius(u);
      const tuft = (Math.round(96 * u) % 3 === 0 ? 1.52 : .82) * (1 - .65 * u);
      return [-length * u - 1.75 * v, .71 * r + v * (tuft + .48 * r), s * r * (.37 - .29 * v)];
    }), s < 0 ? "#178f88" : jade, undefined, undefined, undefined, "twoSided");
  }
  for (const i of [-1, 0, 1]) {
    m.oval([-55.42, i * .57, 0], [3.62, .72, .49], jade, 8, [0, 0, -.22 * i]);
    m.tip([-57, i * .88, 0], [-60 + Math.abs(i), i * 1.96, .22], .63, jade);
  }
  const body = m.finish();
  // Two quadrature shapes span every phase of the travelling wave. Their
  // normals use the inverse transpose of the local shear along the spine.
  for (const geometry of Object.values(body)) {
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = [];
    geometry.morphAttributes.normal = [];
    for (const phase of [0, Math.PI / 2]) {
      const p = geometry.getAttribute("position").clone();
      const n = geometry.getAttribute("normal").clone();
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const angle = frequency * x + phase;
        p.setXYZ(i, 0, lift(x, phase), drift(x, phase));
        n.setXYZ(i, frequency * (-5.1 * Math.cos(angle) * n.getY(i) + 2.65 * Math.sin(angle) * n.getZ(i)), 0, 0);
      }
      geometry.morphAttributes.position.push(p);
      geometry.morphAttributes.normal.push(n);
    }
  }
  return body;
}

function muzzle() {
  const m = new SpiritModel();
  m.oval([.62, .19, 0], [2.28, 1.92, 1.81], pearl, 12);
  m.oval([2.65, -.29, 0], [2.43, .85, 1.037], pearl, 10, [0, 0, -.19]);
  m.oval([2.76, -1.12, 0], [2.01, .44, .858], "#944658", 8);
  m.oval([2.59, -1.48, 0], [2.08, .292, .85], pearl);
  m.oval([4.876, -.656, 0], [.433, .375, .78], "#506379");
  for (const s of sides) {
    m.tip([-.2, 1.52, s * .8], [-2.47, 5, s * 1.42], .384, "#ba9a72");
    m.tip([-.55, .87, s * 1.13], [-2.65, 2.64, s * 2.41], .66, pearl);
    m.tip([-.55, .86, s * 1.36], [-2.56, 2.52, s * 2.41], .41, rose);
    m.tip([-.91, .42, s * 1.27], [-3.54, 2.02, s * 1.61], .83, jade);
    m.tip([2.18, -.804, s * .857], [2.42, -1.46, s * .862], .22, ivory);
    const trail: Point[] = [[4.25, -.64, s * .74], [4.95, -1.43, s * 2.2],
      [1.5, -3.35, s * 3.63], [-5, -2.59, s * 3.65], [-9, .14, s * 3.71], [-14, -.54, s * 4]];
    m.tube(trail, .087, "#bee7e7", 22, 4);
  }
  return m.finish();
}

function gaze() {
  const m = new SpiritModel();
  for (const s of sides) {
    m.oval([1.82, 0, s * 1.454], [.594, .324, .168], ink, 7, [0, s * .42, -.39]);
    m.oval([1.9, 0, s * 1.561], [.25, .235, .129], "#46c49c", 6);
    m.oval([1.957, 0, s * 1.66], [.096, .205, .051], ink, 5);
    m.oval([2, .104, s * 1.719], [.077, .074, .038], ivory, 5);
  }
  return m.finish();
}

function talon() {
  const m = new SpiritModel();
  m.oval([-.48, -.64, 0], [.432, 1.165, .44], pearl, 7, [0, 0, -.65]);
  m.tube([[-.99, -1.24, 0], [-1.69, -2.15, 0], [-.58, -2.77, 0]], .231, rose, 5);
  for (const i of [-1, 0, 1]) m.tip([-.68, -2.77, 0], [.28, -2.89 + .35 * i, .31 * i], .172, ivory);
  return m.finish();
}

const blink = blinkTrack(43);
export function Haku({ time }: { time: number }) {
  const body = useModel(spine);
  const head = useModel(muzzle);
  const eyes = useModel(gaze);
  const foot = useModel(talon);
  const phase = 3.24 * time;
  const along = (x: number): Point => [x, lift(x, phase), drift(x, phase)];
  return <>
    {Object.entries(body).map(([finish, geometry]) =>
      <mesh key={finish} geometry={geometry} castShadow receiveShadow
        morphTargetInfluences={[Math.cos(phase), Math.sin(phase)]}>
        <meshStandardMaterial vertexColors roughness={.93} side={finish === "twoSided" ? DoubleSide : FrontSide} />
      </mesh>)}
    <group position={along(0)} rotation={[.14 * Math.sin(phase), -.25, .42 * Math.cos(phase)]}>
      <ModelMeshes model={head} />
      <group position-y={.446} scale-y={blink(time)}><ModelMeshes model={eyes} /></group>
    </group>
    {[-8, -36].flatMap(x => sides.map(s =>
      <group key={s * x} position={along(x)} rotation={[-s * .51, 0, .29 * Math.cos(phase + frequency * x)]}>
        <group position={[0, -.86, s * .46]}><ModelMeshes model={foot} /></group>
      </group>))}
  </>;
}
