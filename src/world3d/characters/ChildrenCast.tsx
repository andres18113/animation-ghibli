import { useEffect, useMemo } from "react";
import { rng } from "../../video/lib/motion";
import { WATER_LEVEL } from "../landmarks";
import { ModelMeshes, tau, type Point } from "../props/model";
import { childParts } from "./childModel";
import { ContactShadow } from "./Grounding";
import { Perches } from "./Perches";

// The actual stairs project left of the clear area. Continue the kittens' grassy
// landings in front of the wheel and behind the gap in the lakeside trio.
export const CHILDREN = {
  chihiro: { x: 11.12, y: 2.88, z: 28.55, yaw: .37, scale: 2.04, window: [16.9, 23.8], radius: .63, seed: 418 },
  ponyo: { x: -60.15, y: WATER_LEVEL + .62, z: -41, yaw: -.29, scale: 3.78, window: [39.6, 49.9], radius: 1.12, seed: 735 },
} as const;

type Name = keyof typeof CHILDREN;

function blinkAt(seed: number, elapsed: number) {
  const random = rng(seed);
  let next = 1 + random() * 1.6;
  while (next < elapsed - .06) next += 2 + random() * 3;
  return Math.max(.07, Math.min(1, Math.abs(next - elapsed) / .06));
}

function Child({ name, time }: { name: Name; time: number }) {
  const mark = CHILDREN[name], ponyo = name === "ponyo";
  const parts = useMemo(() => childParts(ponyo), [ponyo]);
  const support = useMemo(() => [mark], [mark]);
  useEffect(() => () => {
    for (const part of Object.values(parts)) {
      if (part) Object.values(part).forEach(g => g.dispose());
    }
  }, [parts]);

  const t = time - mark.window[0];
  const beat = tau * t * (ponyo ? 1.26 : .72);
  const bounce = (1 - Math.cos(beat)) / 2;
  const hop = Math.max(0, 1 - ((bounce - 1) / .27) ** 2);
  const lift = ponyo ? .94 * bounce : 5 * hop;
  const breath = 1 + .009 * Math.sin(tau * .62 * t);
  const spread = -.22 + .51 * bounce;
  const carry = .76 + .065 * Math.sin(beat - .35);
  const wave = .48 + .24 * Math.sin(beat * 1.5) - .37 * Math.cos(beat * .5);
  const tie: Point = ponyo ? [0, 0, 0] : [8, 15, -12];

  return <group>
    <Perches actors={support} />
    <ContactShadow at={[mark.x, mark.y, mark.z]} width={mark.radius * .78}
      depth={mark.radius * .7} opacity={.35 - .013 * lift} />
    <group name={name} position={[mark.x, mark.y, mark.z]} rotation-y={mark.yaw} scale={mark.scale / 100}>
      <group position-y={lift} scale-y={ponyo ? 1 + .012 * bounce : 1 - .018 * Math.sin(beat) ** 2}>
        <group rotation-x={ponyo ? .14 * bounce : 0}>
          <ModelMeshes model={parts.legs} />
        </group>
        <group position-y={36 * (1 - breath)} scale-y={breath}>
          <ModelMeshes model={parts.outfit} />
          <group position={[-12, 50, 0]} rotation={[0, ponyo ? .67 : .22, ponyo ? carry : -spread]}>
            <ModelMeshes model={parts.left} />
            {parts.bucket && <group position={[-21, 0, 0]}
              rotation={[.26 * Math.sin(beat - .8), 0, -carry - .28 + .13 * Math.sin(beat - .65)]}>
              <ModelMeshes model={parts.bucket} />
            </group>}
          </group>
          <group position={[12, 50, 0]} rotation={[0, ponyo ? -.49 : -.28, ponyo ? wave : spread, "ZXY"]}>
            <ModelMeshes model={parts.right} />
          </group>
          <group position={[0, 74, 0]} rotation={[
            (ponyo ? -.13 : .06) + .04 * Math.sin(beat), .14 * Math.sin(2.7 * t), .105 * Math.sin(3.5 * t + .65),
          ]}>
            <ModelMeshes model={parts.face} />
            <group position-y={-1.6} scale-y={blinkAt(mark.seed, t)}>
              <ModelMeshes model={parts.eyes} />
            </group>
            <group position={tie} rotation={[
              (ponyo ? .04 : .24) * Math.sin(beat - .67), 0,
              ponyo ? .054 * Math.sin(beat - .84) : .22 + .3 * Math.sin(beat - .88),
            ]}>
              <ModelMeshes model={parts.hair} />
            </group>
          </group>
        </group>
      </group>
    </group>
  </group>;
}

export function ChildrenCast({ time }: { time: number }) {
  return <>
    <Child name="chihiro" time={time} />
    <Child name="ponyo" time={time} />
  </>;
}
