import { CylinderGeometry } from "three";
import { ModelMeshes, solid, useModel } from "../props/model";
import { blinkTrack, ink, ivory, sides, SpiritModel } from "./spiritModel";

const dress = "#202643";
const hair = "#462724";
const skin = "#ffbf86";
const bow = "#ed3226";
const black = "#191928";
const wood = "#99552a";

function broom() {
  const m = new SpiritModel();
  m.tube([[-1.13, .084, 0], [-.183, 0, 0], [1.426, .05, 0]], .042, wood, 5, 7);
  m.oval([-1.284, .105, 0], [.565, .2, .211], "#d79537");
  for (let i = -3; i <= 3; i++) {
    m.tip([-1.016, .099, 0], [-1.87 + .036 * i * i, .17 + .097 * i, .063 * (i % 3)], .126,
      i % 2 ? "#eab747" : "#fdce67");
  }
  m.round([-.964, .081, 0], [.174, .08, .178], "#83442d", 8, [0, 0, 1.51]);
  m.oval([-.414, .051, .193], [.276, .299, .176], "#ee6824", 10);
  m.oval([-.424, .181, .256], [.254, .13, .132], "#ff9244");
  m.oval([-.398, .107, .383], [.043, .041, .026], wood);
  return m.finish();
}

function witch() {
  const m = new SpiritModel();
  m.oval([.032, .373, 0], [.285, .433, .272], dress, 11, [0, 0, -.32]);
  m.oval([-.082, .109, 0], [.464, .259, .337], dress, 11, [0, 0, .125]);
  m.oval([.203, .916, 0], [.358, .349, .338], hair, 12);
  m.oval([.353, .871, .097], [.267, .276, .268], skin, 12);
  m.oval([.152, 1.107, 0], [.449, .185, .339], hair, 11, [0, 0, -.13]);
  m.oval([.089, .878, .208], [.17, .291, .161], hair, 9, [0, 0, -.36]);
  m.pupil([.449, .901, .344], .041);
  m.oval([.514, .777, .278], [.041, .027, .025], "#ab4637");
  m.oval([.343, .824, .362], [.056, .023, .014], "#f08566");
  for (const s of sides) {
    m.oval([.128 + .195 * s, 1.37, 0], [.236, .192, .108], bow, 10, [0, 0, s * .54]);
    m.oval([.165, .396, s * .218], [.152, .276, .129], dress, 8, [0, 0, .643]);
    m.tube([[.26, .264, s * .221], [.462, .038, s * .044]], .066, skin, 3);
    m.oval([.208, -.017, s * .197], [.205, .216, .164], dress, 9);
    m.tube([[.238, -.098, s * .194], [.167 + s * .115, -.484, s * .123]], .074, skin, 3);
    m.oval([.208 + s * .115, -.521, s * .127], [.144, .082, .091], "#b44923", 8, [0, 0, -.26]);
  }
  m.oval([.121, 1.302, 0], [.083, .104, .134], "#c32428");
  return m.finish();
}

function familiar() {
  const m = new SpiritModel();
  m.oval([0, .196, 0], [.145, .25, .143], black);
  m.oval([.034, .452, 0], [.188, .173, .173], black, 10);
  for (const s of sides) {
    m.tip([.031 + s * .102, .548, 0], [.041 + s * .157, .796, 0], .087, black);
    m.oval([.057 + s * .071, .455, .153], [.05, .06, .027], ivory);
    m.pupil([.066 + s * .071, .454, .18], .026);
  }
  return m.finish();
}

function curl() {
  const m = new SpiritModel();
  m.tube([[0, 0, 0], [-.165, .054, 0], [-.263, .333, 0], [-.392, .366, 0]], .038, black, 10);
  return m.finish();
}

export function Riders({ time }: { time: number }) {
  const stick = useModel(broom);
  const rider = useModel(witch);
  const cat = useModel(familiar);
  const tail = useModel(curl);
  return <group position-y={-.395} scale-y={.82} rotation={[.148 * Math.sin(time * 2), 0, -.069 * Math.cos(2.5 * time)]}>
    <ModelMeshes model={stick} />
    <group rotation-z={.05 * Math.sin(4 * time)}><ModelMeshes model={rider} /></group>
    <group position={[-.688, .111, 0]} rotation-y={.19 * Math.sin(3 * time)}>
      <ModelMeshes model={cat} />
      <group position={[-.088, .075, 0]} rotation-z={.39 * Math.sin(4 * time)}><ModelMeshes model={tail} /></group>
    </group>
  </group>;
}

const coat = "#2a2738";
function scarecrow() {
  const m = new SpiritModel();
  m.round([0, 1.5, 0], [.066, 3, .066], wood);
  m.tip([0, .793, 0], [.196, 1.167, 0], .061, wood);
  m.oval([0, 2.211, 0], [.307, .525, .214], coat, 10);
  m.oval([0, 2.341, .147], [.164, .263, .087], "#5395b7");
  m.oval([0, 2.971, 0], [.337, .305, .318], ivory, 12);
  m.oval([0, 2.83, .284], [.223, .064, .027], ink);
  for (const i of [-1, 0, 1]) m.oval([i * .111, 2.832 + .013 * i * i, .304], [.052, .048, .016], ivory, 6);
  m.round([0, 3.203, 0], [.532, .057, .467], black, 16);
  m.add(new CylinderGeometry(.313, .249, .547, 14), black, [0, 3.479, 0]);
  m.round([0, 3.307, 0], [.276, .122, .276], "#c47575", 14);
  m.oval([.324, 3.781, 0], [.061, .235, .046], black, 8, [0, 0, -.394]);
  for (const s of sides) {
    m.oval([s * .12, 2.526, .232], [.129, .092, .061], "#7479af", 8, [0, 0, .324 * s]);
    m.tube([[0, 2.441, 0], [s * 1.241, 2.412, 0]], .043, wood, 3);
    m.oval([s * .658, 2.43, 0], [.588, .115, .126], coat);
    m.oval([s * 1.273, 2.352, 0], [.083, .159, .075], ivory, 8, [0, 0, .457 * s]);
  }
  m.tube([[1.18, 1.044, .076], [1.18, 2.451, .076], [1.268, 2.526, .076], [1.326, 2.435, .076]], .028, wood, 15);
  return m.finish();
}

function buttons() {
  const m = new SpiritModel();
  for (const s of sides) m.pupil([s * .132, 0, .287], .04);
  return m.finish();
}

function coattail() {
  const m = new SpiritModel();
  m.add(solid([[-.18, .11], [.18, .11], [.214, -.497], [.115, -1.185], [0, -1.022],
    [-.085, -1.229], [-.237, -.734]], .073), coat);
  return m.finish();
}

const blink = blinkTrack(15);
export function Turnip({ time, hop }: { time: number; hop: number }) {
  const body = useModel(scarecrow);
  const eyes = useModel(buttons);
  const tails = useModel(coattail);
  const squash = Math.cos(hop * Math.PI * 2) ** 12;
  return <group scale-y={1 - .117 * squash} rotation-z={.112 * Math.sin(hop * Math.PI * 4)}>
    <ModelMeshes model={body} />
    <group position-y={3.012} scale-y={blink(time)}><ModelMeshes model={eyes} /></group>
    {sides.map(s => <group key={s} position={[s * .101, 1.984, -.091]}
      rotation={[.419, 0, -.59 + .34 * s + .259 * Math.sin(time * 12 + s)]}>
      <ModelMeshes model={tails} />
    </group>)}
  </group>;
}
