import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, ShaderMaterial, Vector3 } from "three";
import {
  BRIDGE, COTTAGE, GREAT_TREE, LAKE, MEADOW, MILL, OBSERVATORY, WATER_LEVEL,
  clamp, lakeDistance, lakeRadius, lerp, raceX, riverCrossScale, riverDistance, riverWidth, riverX, smooth, terrainHeight,
} from "./landmarks";
import { atmosphere, paintLighting, paintNoise, type PaintUniforms } from "./paint";

const paths = [
  [[-38, 21], [-31, 22], [-24, 18], [-21, 7], [-14, -4], [BRIDGE.x, BRIDGE.z], [1, -10],
    [15, -16], [23, -29], [35, -39], [47, -47], [43, -54], [49, -62], [57, -68]],
  [[-34, 22], [-24, 29], [-18, 33], [-11, 36], [-6, 32], [-2, 27]],
  [[-42, 25], [-50, 31], [-57, 23], [-60, 10], [-66, 0], [-67, -12], [-68, -20]],
  [[13, 30], [20, 40], [30, 46], [42, 46], [53, 39], [65, 29], [77, 23], [91, 19]],
];

export function footpathDistance(x: number, z: number) {
  let nearest = Infinity;
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const [bx, bz] = path[i];
      const dx = bx - ax;
      const dz = bz - az;
      const u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
      nearest = Math.min(nearest, (x - ax - dx * u) ** 2 + (z - az - dz * u) ** 2);
    }
  }
  return Math.sqrt(nearest);
}

function axis(fineStart: number, fineEnd: number) {
  const points = [-337, -288, -249, -217, -190, -170, -151, -137];
  for (let v = fineStart; v <= fineEnd; v += 1.55) points.push(v);
  return points.concat([128, 142, 154, 167, 181, 197, 222, 248, 286, 337]);
}

function groundGeometry() {
  const xs = axis(-126, 114);
  const zs = axis(-129, 115);
  const positions = new Float32Array(xs.length * zs.length * 3);
  const groundDetail = new Float32Array(xs.length * zs.length * 4);
  const indices: number[] = [];
  const shadows = [
    [COTTAGE.x + 2.5, COTTAGE.z - 1.5, 6.5, 4.0],
    [OBSERVATORY.x + 3, OBSERVATORY.z - 2, 7.2, 5.5],
    [GREAT_TREE.x + 1, GREAT_TREE.z - 1, 10, 7.5],
    [MILL.x, MILL.z + 2, 4.0, 4.5],
  ];
  zs.forEach((z, row) => xs.forEach((x, column) => {
    const index = row * xs.length + column;
    positions.set([x, terrainHeight(x, z), z], index * 3);
    const path = Math.min(footpathDistance(x, z), 9);
    const shore = Math.min(Math.abs(lakeDistance(x, z) - 1) * 18, Math.abs(riverDistance(x, z) - riverWidth(z)));
    const meadow = Math.exp(-(((x - MEADOW.x) / 40) ** 2 + ((z - MEADOW.z) / 38) ** 2));
    const shadow = shadows.reduce((value, [cx, cz, rx, rz]) => Math.max(value,
      Math.exp(-2.8 * (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2))), 0);
    groundDetail.set([path, shore, meadow, shadow], index * 4);
    if (column > 0 && row > 0) {
      const a = index - xs.length - 1;
      indices.push(a, index - 1, a + 1, a + 1, index - 1, index);
    }
  }));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("groundDetail", new BufferAttribute(groundDetail, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const groundVertex = /* glsl */ `
  attribute vec4 groundDetail;
  varying vec3 world, slope;
  varying vec4 detail;
  void main() {
    world = position;
    slope = normal;
    detail = groundDetail;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  }
`;

const groundFragment = /* glsl */ `
  varying vec3 world, slope;
  varying vec4 detail;
  uniform vec3 lampPosition;
  uniform float lampAmount;
  ${paintNoise}
  ${paintLighting}
  ${atmosphere}
  void main() {
    vec2 p = world.xz;
    vec3 n = normalize(slope);
    float wide = paintNoise(p * .063 + world.y * .034);
    float pigmentPatch = paintNoise(p * .167 + world.y * .066);
    vec2 contour = vec2(p.x + .23 * p.y, .4 * p.x - p.y + world.y * 2.42);
    float brush = paintNoise(contour * vec2(.71, 2.9));
    float overall = .38 * wide + .42 * pigmentPatch + .20 * brush;
    vec3 moss = vec3(.104,.25,.078);
    vec3 spring = vec3(.35,.48,.112);
    vec3 grass = mix(moss, spring, smoothstep(.24,.73,overall));
    grass = mix(grass, grass * vec3(1.11,1.04,.73), .43 * detail.z);
    float bank = (1. - smoothstep(.2,2.6,detail.y)) * (.62 + .38 * pigmentPatch);
    grass = mix(grass, mix(vec3(.33,.25,.14),vec3(.43,.38,.21),brush), bank * .48);
    float path = 1. - smoothstep(.61, 1.43 + .52 * pigmentPatch, detail.x + (brush - .5) * .72);
    vec3 clay = mix(vec3(.36,.25,.118),vec3(.55,.43,.24), overall);
    grass = mix(grass, clay, path * (.79 + .18 * brush));
    float distanceToEye = length(cameraPosition - world);
    if (distanceToEye < 105. && detail.z > .08) {
      vec2 dotUV = p * vec2(2.8,2.25) + vec2(brush*.4);
      vec2 dotCell = floor(dotUV);
      float chance = paintHash(dotCell);
      vec2 offset = vec2(paintHash(dotCell + 7.), paintHash(dotCell - 9.)) * .55 + .225;
      float dotMask = 1. - smoothstep(.05,.15,length(fract(dotUV) - offset));
      float flower = dotMask * step(.79,chance) * smoothstep(.22,.64,pigmentPatch) * (1. - path)
                    * detail.z * (1. - smoothstep(58.,105.,distanceToEye));
      grass = mix(grass, mix(vec3(.62,.34,.41),vec3(.93,.74,.29),step(.91,chance)), flower * .62);
    }
    float lee = dot(n, sunDir) + .17 * (wide - .5);
    vec3 color = celLight(grass * (1. - .46 * detail.w), celBand(lee));
    color += .67 * lampAmount * (1. - smoothstep(.9,7.5,distance(lampPosition,world))) * grass * vec3(1.32,.58,.15);
    gl_FragColor = vec4(atmospheric(color,world), 1.);
    #include <colorspace_fragment>
  }
`;

function waterGeometry(kind: "river" | "lake" | "race") {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  if (kind === "lake") {
    const rings = 14;
    const slices = 104;
    for (let row = 0; row <= rings; row++) {
      const radius = row / rings * 1.115;
      for (let i = 0; i <= slices; i++) {
        const angle = i / slices * Math.PI * 2;
        const edge = radius * lakeRadius(angle);
        const x = LAKE.x + Math.cos(angle) * 29 * edge;
        const z = LAKE.z + Math.sin(angle) * 19.5 * edge;
        verts.push(x, WATER_LEVEL, z);
        uvs.push(radius, z * .08);
        if (!row || !i) continue;
        const a = row * (slices + 1) + i;
        indices.push(a, a - 1, a - slices - 1, a - 1, a - slices - 2, a - slices - 1);
      }
    }
  } else {
    const race = kind === "race";
    const start = race ? 9 : -243;
    const end = race ? 46 : 253;
    const segments = race ? 42 : 300;
    for (let row = 0; row <= segments; row++) {
      const z = lerp(start, end, row / segments);
      const center = race ? raceX(z) : riverX(z);
      const width = race ? 2.8 : riverCrossScale(z) * (riverWidth(z) + 2.7);
      for (let column = 0; column <= 8; column++) {
        const u = column / 4 - 1;
        const lift = race ? .49 * smooth(10, 22, z) * (1 - smooth(29, 44, z)) - .008 : 0;
        verts.push(center + u * width, WATER_LEVEL + lift, z);
        uvs.push(Math.abs(u), z * .14);
        if (!row || !column) continue;
        const a = row * 9 + column;
        indices.push(a - 10, a - 1, a - 9, a - 9, a - 1, a);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(verts), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}

const waterVertex = /* glsl */ `
  varying vec3 waterPosition;
  varying vec2 streamUV;
  void main() {
    waterPosition = position;
    streamUV = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  }
`;

const waterFragment = /* glsl */ `
  varying vec3 waterPosition;
  varying vec2 streamUV;
  uniform float filmTime, starAmount, lampAmount, waterKind;
  uniform vec3 sunDir, sunColor, skyZenith, skyHorizon, lampPosition;
  ${paintNoise}
  ${atmosphere}
  void main() {
    vec3 pos = waterPosition;
    vec2 p = pos.xz;
    vec3 v = normalize(cameraPosition - pos);
    float lake = 1. - step(.5, waterKind);
    vec2 flow = p * vec2(.53,.38) - vec2(filmTime * .12, filmTime * mix(.61,.16,lake));
    float bands = paintNoise(flow * vec2(.72,2.7));
    float chop = paintNoise(flow * vec2(.75,4.2) + vec2(12.7,0.));
    float curl = sin(p.x * .33 + p.y * .47 - filmTime * 1.6);
    float wave = sin(p.y * mix(1.9,2.9,lake) + curl * .75 - filmTime * 1.05 + chop);
    float angle = max(v.y, 0.);
    float reflected = pow(1. - angle, 2.4);
    vec3 deep = mix(vec3(.037,.23,.24),vec3(.055,.086,.171),starAmount * .92);
    vec3 shallows = mix(vec3(.15,.40,.36),vec3(.14,.16,.26),starAmount);
    float shore = mix(.68, .987, lake);
    if (waterKind > 1.5) shore = .57;
    vec3 color = mix(deep, shallows, .57 * smoothstep(.30,.71,bands) + .42 * smoothstep(.33,shore,streamUV.x));
    vec3 reflection = mix(skyZenith,skyHorizon, .73 + .19 * wave);
    color = mix(color, reflection, reflected * mix(.44,.75,lake));
    float brokenLine = smoothstep(.62,.89,chop) * smoothstep(.67,.98,wave);
    color += mix(vec3(.18,.23,.18),vec3(.11,.11,.22),starAmount) * brokenLine * (.6 + .58 * reflected);
    vec3 mirror = normalize(vec3(v.x, -v.y, v.z));
    float glitter = pow(max(dot(-mirror, sunDir), 0.), 11.) * smoothstep(.63,.98,wave) * smoothstep(.46,.73,bands);
    color += sunColor * glitter * .51;
    float foam = exp(-pow((streamUV.x - shore + .018 * sin(streamUV.y * 4. + filmTime * .9)) * mix(18.,32.,lake),2.));
    color = mix(color, mix(vec3(.63,.72,.49),vec3(.32,.30,.43),starAmount), foam * (.19 + .22 * brokenLine));
    float lampDistance = length((p - lampPosition.xz + vec2(.0,.5)) * vec2(1.56,.55));
    color += vec3(1.22,.46,.105) * lampAmount * (1. - smoothstep(.3,5.7,lampDistance))
             * (.20 + .69 * smoothstep(.49,.94,wave)) * mix(.18,1.,lake);
    gl_FragColor = vec4(atmospheric(color,pos), 1.);
    #include <colorspace_fragment>
  }
`;

export function Ground({ uniforms }: { uniforms: PaintUniforms }) {
  const ground = useMemo(groundGeometry, []);
  const water = useMemo(() => [waterGeometry("lake"), waterGeometry("river"), waterGeometry("race")], []);
  const groundMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: groundVertex, fragmentShader: groundFragment,
  }), [uniforms]);
  const waterMaterials = useMemo(() => water.map((_, i) => new ShaderMaterial({
    uniforms: { ...uniforms, waterKind: { value: i } }, vertexShader: waterVertex, fragmentShader: waterFragment,
  })), [uniforms, water]);
  useEffect(() => () => {
    ground.dispose();
    water.forEach((geometry) => geometry.dispose());
    groundMaterial.dispose();
    waterMaterials.forEach((material) => material.dispose());
  }, [ground, groundMaterial, water, waterMaterials]);

  return <>
    <mesh geometry={ground} material={groundMaterial} />
    {water.map((geometry, i) => <mesh key={i} geometry={geometry} material={waterMaterials[i]} renderOrder={4} />)}
  </>;
}

export function groundPoint(x: number, z: number, lift = 0) {
  return new Vector3(x, terrainHeight(x, z) + lift, z);
}
