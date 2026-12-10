import { useEffect, useMemo } from "react";
import {
  BackSide, BufferAttribute, BufferGeometry, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial,
  SphereGeometry,
} from "three";
import { rng } from "../video/lib/motion";
import { atmosphere, paintNoise, type PaintUniforms } from "./paint";

const skyVertex = /* glsl */ `
  varying vec3 ray;
  void main() {
    ray = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position.z = gl_Position.w;
  }
`;

const skyFragment = /* glsl */ `
  varying vec3 ray;
  uniform vec3 skyZenith, skyMid, skyHorizon, hazeColor, sunDir, sunColor;
  uniform float starAmount, dawnAmount, sunsetAmount;
  ${paintNoise}
  void main() {
    vec3 d = normalize(ray);
    float elevation = d.y;
    vec2 az = normalize(d.xz + vec2(.00002, 0));
    float w = paintNoise(vec2(az.x * 9. + elevation * 13., az.y * 8.));
    float streak = paintNoise(vec2(az.x * 5., elevation * 89. + az.y * 9.));
    float strata = (w - .5) * .046 + (streak - .5) * .024;
    float h = elevation + strata;
    vec3 color = mix(skyHorizon, skyMid, smoothstep(-.025, .32, h));
    color = mix(color,skyZenith,smoothstep(.13,.69,h));
    color = mix(color,hazeColor,.62 * (1. - smoothstep(-.12,.025,elevation)));
    float offSun = 1. - max(dot(d, sunDir), 0.);
    float halo = .60 * exp(-offSun * 22.) + .27 * exp(-offSun * 5.5);
    float lightDisc = .92 * exp(-offSun * 1850.) + .28 * exp(-offSun * 235.);
    color += (halo + lightDisc) * sunColor * (1. - starAmount * .86);
    vec3 sunSide = normalize(cross(sunDir,vec3(0.,1.,0.)));
    vec3 sunUp = normalize(cross(sunSide,sunDir));
    vec2 rays = vec2(dot(d,sunSide),dot(d,sunUp));
    float shaftAngle = atan(rays.y,rays.x + .0001);
    float shaft = pow(.5 + .5 * sin(shaftAngle * 9. + .74 * sin(shaftAngle * 3.)),5.);
    color += sunColor * dawnAmount * .14 * shaft * exp(-offSun * 5.) * smoothstep(.006,.05,offSun);
    float sunsetHorizon = exp(-pow((elevation - .085) * 7.5,2.)) * exp(-offSun * 9.2);
    color += vec3(1.,.49,.24) * sunsetAmount * sunsetHorizon * .28;
    vec3 evening = normalize(vec3(-.48,.27,-.84));
    float offStar = 1. - dot(d,evening);
    float eveningStar = (.96 * exp(-offStar * 460000.) + .20 * exp(-offStar * 24000.));
    color += vec3(.91,.89,1.) * eveningStar * smoothstep(.21,.60,starAmount);
    color *= 1. + .033 * (streak - .5) * (1. - smoothstep(.3, .8, elevation));
    if (starAmount > .015 && elevation > .04) {
      vec2 coords = d.xz / (1. + d.y) * 118.;
      vec2 cell = floor(coords);
      vec2 center = vec2(paintHash(cell + 7.), paintHash(cell + 19.)) * .64 + .18;
      float brightness = paintHash(cell + 47.);
      float radius = mix(.026, .075, brightness);
      float pin = (1. - smoothstep(radius*.38, radius + .05, length(fract(coords) - center)));
      color += vec3(.77,.83,1.) * pin * step(.962, brightness) * starAmount * smoothstep(.04,.23,elevation);
    }
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

const cloudVertex = /* glsl */ `
  uniform float filmTime;
  varying vec3 cloudWorld, puffNormal, cloudShape;
  attribute vec3 bankCenter;
  void main() {
    vec3 p = position * (1. + .09 * sin(position.x * 9. + position.y * 4.) * cos(position.z * 7. - position.y * 8.));
    vec4 world = instanceMatrix * vec4(p, 1.);
    float drift = filmTime * (.18 + .13 * sin(bankCenter.z * .031));
    world.x += drift;
    cloudWorld = world.xyz;
    cloudShape = (world.xyz - bankCenter - vec3(drift, 0., 0.)) * vec3(.62, 1.55, 1.);
    mat3 basis = mat3(instanceMatrix);
    vec3 scaleSquared = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    puffNormal = basis * (position / scaleSquared);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const cloudFragment = /* glsl */ `
  varying vec3 cloudWorld, puffNormal, cloudShape;
  uniform vec3 sunDir, sunColor, skyMid, skyHorizon;
  uniform float starAmount;
  ${paintNoise}
  ${atmosphere}
  void main() {
    vec3 n = normalize(puffNormal);
    vec3 v = normalize(cameraPosition - cloudWorld);
    vec3 bank = normalize(cloudShape + vec3(.001, .004, 0));
    float edge = abs(dot(v, n));
    vec2 p = cloudWorld.xz * .37 + vec2(cloudWorld.y * .24,-cloudWorld.y *.42);
    float rag = paintNoise(p * 1.85);
    if (edge < .12 + rag * .17) discard;
    float wrinkle = paintNoise(p * .47);
    float facing = dot(normalize(mix(n, bank, .42)), sunDir) + (wrinkle - .5) * .26;
    float lit = smoothstep(-.02, .24, facing);
    float middle = smoothstep(-.67, -.33, facing);
    vec3 cool = mix(vec3(.30,.40,.58), skyMid * .55, starAmount * .72);
    vec3 halfTint = mix(vec3(.56,.70,.80), skyHorizon * .58, .17 + starAmount * .34);
    vec3 cream = mix(vec3(1.14,1.10,.97), sunColor * .8 + vec3(.1,.18,.32), .29 + starAmount * .44);
    vec3 color = mix(mix(cool, halfTint, middle), cream, lit);
    color *= .88 + .13 * smoothstep(-.4, .75, dot(n,bank)) + .09 * wrinkle;
    color *= mix(vec3(1.),vec3(.47,.51,.72),starAmount * .61);
    float forwardGlow = pow(max(dot(-v, sunDir), 0.), 5.);
    color += sunColor * (1. - smoothstep(.1,.72,edge)) * (.16 + .53 * forwardGlow) * (1. - starAmount * .67);
    vec3 hazed = atmospheric(color, cloudWorld);
    gl_FragColor = vec4(mix(hazed, color, .33), 1.);
    #include <colorspace_fragment>
  }
`;

const skyMountainsVertex = /* glsl */ `
  varying vec3 ridgeWorld;
  varying vec3 pigment;
  varying float peak;
  attribute vec3 ridgeColor;
  attribute float ridgePeak;
  void main() {
    ridgeWorld = position;
    pigment = ridgeColor;
    peak = ridgePeak;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
  }
`;

const skyMountainsFragment = /* glsl */ `
  varying vec3 ridgeWorld, pigment;
  varying float peak;
  uniform vec3 sunDir, sunColor;
  uniform float starAmount, sunsetAmount;
  ${paintNoise}
  ${atmosphere}
  void main() {
    vec3 n = normalize(cross(dFdx(ridgeWorld),dFdy(ridgeWorld)));
    float facet = dot(n,sunDir);
    float brush = paintNoise(ridgeWorld.xz * .14 + vec2(ridgeWorld.y * .21,ridgeWorld.y * .55));
    float light = smoothstep(-.11,.43,facet + .20 * (brush - .5));
    vec3 color = pigment * mix(vec3(.63,.75,.98),vec3(1.10,1.13,1.16),light);
    color *= (.90 + .15 * brush) * mix(vec3(1.),vec3(.45,.53,.85),starAmount * .78);
    float snow = smoothstep(.44,.91,peak + .11 * (brush - .5)) * (.51 + .42 * light);
    color = mix(color,mix(vec3(.46,.58,.73),vec3(.85,.82,.72),light),snow);
    float rim = smoothstep(.59,1.,peak) * smoothstep(-.27,.30,facet) * sunsetAmount;
    color += sunColor * rim * .19;
    float distanceFade = smoothstep(278.,980.,length(cameraPosition - ridgeWorld));
    float foot = 1. - smoothstep(3.,119.,ridgeWorld.y);
    color = mix(color,hazeColor,.14 + .62 * distanceFade + .19 * foot);
    gl_FragColor = vec4(color, 1.);
    #include <colorspace_fragment>
  }
`;

function mountainGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const peaks: number[] = [];
  const indices: number[] = [];
  const order = 176;
  const rings = [845, 680, 515, 365];
  const elevations = [234, 181, 133, 84];

  rings.forEach((radius, layer) => {
    const random = rng(922 + layer * 42);
    const phase = random() * Math.PI * 2;
    const baseIndex = positions.length / 3;
    const pigment = [[.36,.47,.67],[.23,.34,.55],[.15,.28,.48],[.10,.22,.34]][layer];
    for (let i = 0; i <= order; i++) {
      const angle = i % order / order * Math.PI * 2;
      const h = elevations[layer] * (
        .48 + .22 * Math.sin(angle * 5 + phase) + .13 * Math.cos(angle * 9 - phase)
        + .095 * Math.sin(angle * 17 + phase) + .045 * Math.sin(angle * 31 + phase)
        + .027 * Math.sin(angle * 59 + phase)
      );
      const distortion = 22 * Math.sin(7 * angle + phase) + 9 * Math.sin(19 * angle);
      for (let row = 0; row < 5; row++) {
        const gully = Math.sin(29 * angle + row * .81 + phase) * row * 1.65;
        const r = radius + distortion + [0, -25, -48, -66, -95][row] + gully;
        const height = [h,h * .86,h * .59,h * .27,-15][row] + Math.sin(angle * 23 - row) * Math.min(2.8,row * 1.2);
        positions.push(r * Math.sin(angle + row * 0.006), height, -r * Math.cos(angle + row * 0.006));
        const wash = .82 + row * .07 + .085 * Math.sin(angle * 18 + row * 1.7 + phase);
        colors.push(pigment[0] * wash, pigment[1] * wash, pigment[2] * wash);
        peaks.push(Math.max(0,Math.min(1,(height - 65) / 64)));
      }
      if (i === 0) continue;
      for (let row = 0; row < 4; row++) {
        const n = baseIndex + i * 5 + row;
        indices.push(n, n - 5, n + 1, n + 1, n - 5, n - 4);
      }
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("ridgeColor", new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute("ridgePeak", new BufferAttribute(new Float32Array(peaks), 1));
  geometry.setIndex(indices);
  return geometry;
}

type Bank = [x: number, y: number, z: number, width: number, rise: number, seed: number, tower?: boolean];

const valleyBanks: Bank[] = [
  [-123, 53, -295, 41, 18, 11], [68, 72, -306, 52, 24, 12],
  [181, 84, -253, 48, 22, 13], [-224, 91, -178, 43, 17, 14],
  [-54, 87, -492, 58, 24, 18], [-296, 76, -429, 66, 23, 16],
  [281, 93, -88, 66, 20, 17], [38, 79, -505, 54, 20, 19],
  [-153, 68, -232, 29, 14, 20], [121, 70, -239, 28, 11, 22],
  [103, 49, 210, 54, 12, 26], [228, 65, 197, 49, 18, 28],
  [43, 44, 280, 55, 12, 32],
];

const seaBanks: Bank[] = [
  [-65, 99, -38, 44, 16, 48], [55, 96, 5, 49, 16, 42],
  [-19, 91, -38, 58, 17, 43], [103, 101, -85, 51, 17, 44],
  [-106, 100, -100, 52, 20, 45], [12, 98, -124, 66, 13, 46],
  [-47, 102, -166, 52, 19, 47], [102, 96, -193, 51, 16, 49],
  [-54, 91, -225, 59, 16, 50], [-154, 105, -222, 76, 22, 51],
  [169, 105, -272, 80, 25, 52], [-76, 104, -307, 72, 17, 53],
  [54, 105, -336, 94, 18, 54], [-198, 105, -370, 93, 17, 55],
  [173, 106, -424, 84, 20, 56], [-41, 106, -457, 142, 23, 57],
  [-116, 117, -293, 47, 67, 61, true], [160, 125, -380, 58, 91, 62, true],
  [11, 121, -406, 53, 69, 66, true], [99, 116, -283, 33, 56, 68, true],
  [-80, 119, -202, 28, 38, 73, true],
];

function cloudMesh(banks: Bank[], uniforms: PaintUniforms, detail: number) {
  const transforms: Object3D[] = [];
  const centers: number[] = [];
  for (const [x, y, z, width, rise, seed, tower] of banks) {
    const random = rng(seed);
    for (let i = 0; i < 13; i++) {
      const u = i < 7 ? i / 6 - .5 : (i - 7) / 5 - .53;
      const crown = i < 7 ? 0 : Math.sin((u + .53) * Math.PI) * .5 + .12;
      const puff = new Object3D();
      const scale = (0.78 + .47 * random()) * (1 - .45 * Math.abs(u));
      puff.position.set(x + u * width * 1.9, y + rise * (crown + random() * .22), z + (random() - .5) * width * .48);
      puff.scale.set((width * .30 + random() * 6) * scale, rise * .65 * scale, width * .34 * scale);
      if (tower) {
        const u = i / 12;
        const tier = Math.floor(i / 3) / 4;
        const lobe = Math.sin(i * 2.39996);
        puff.position.set(x + lobe * width * (.45 - .28 * tier) + tier * width * .18,
          y + tier * rise * .85 + (random() - .5) * 8, z + Math.cos(i * 2.39996) * width * .34);
        const volume = width * (.45 - .21 * u) * scale;
        puff.scale.set(volume * 1.32,volume * (1.0 + .21 * u),volume * .92);
      }
      puff.rotation.y = random() * 1.4;
      puff.updateMatrix();
      transforms.push(puff);
      centers.push(x, y, z);
    }
  }
  const geometry = new IcosahedronGeometry(1, detail);
  geometry.setAttribute("bankCenter", new InstancedBufferAttribute(new Float32Array(centers), 3));
  const material = new ShaderMaterial({ uniforms, vertexShader: cloudVertex, fragmentShader: cloudFragment });
  const mesh = new InstancedMesh(geometry, material, transforms.length);
  transforms.forEach((puff, i) => mesh.setMatrixAt(i, puff.matrix));
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 24;
  return mesh;
}


const wispVertex = /* glsl */ `
  varying vec2 vaporUV;
  uniform float filmTime;
  void main() {
    vec4 view = modelViewMatrix * vec4(0.,0.,0.,1.);
    vec2 span = vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
    view.xy += position.xy * span + vec2(filmTime * 2.9,sin(filmTime * .7) * 1.3);
    vaporUV = uv;
    gl_Position = projectionMatrix * view;
  }
`;

const wispFragment = /* glsl */ `
  varying vec2 vaporUV;
  uniform float filmTime;
  uniform vec3 sunColor;
  ${paintNoise}
  void main() {
    vec2 p = vaporUV * 2. - 1.;
    float strands = paintNoise(p * vec2(3.4,6.9) + vec2(-filmTime * .16,0.));
    float billow = 1. - smoothstep(.09,1.,length(vec2(p.x,p.y - .17 * cos(p.x * 4.4))));
    float alpha = billow * smoothstep(.19,.71,strands) * .46;
    gl_FragColor = vec4(mix(vec3(.51,.61,.76),sunColor,.33 + .32 * strands),alpha);
    #include <colorspace_fragment>
  }
`;

const wisps = [
  { position: [-45,113,-72], scale: [55,13,1] },
  { position: [36,131,-126], scale: [76,17,1] },
  { position: [-66,141,-175], scale: [72,18,1] },
  { position: [3,118,-194], scale: [65,16,1] },
] as const;

const distantIslands = [
  { position: [-123,155,-416], scale: 1 },
  { position: [-62,134,-346], scale: .44 },
  { position: [209,176,-523], scale: .93 },
  { position: [178,157,-497], scale: .42 },
] as const;

export function Sky({ uniforms, aboveClouds }: { uniforms: PaintUniforms; aboveClouds: boolean }) {
  const dome = useMemo(() => new SphereGeometry(1, 32, 16), []);
  const mountains = useMemo(mountainGeometry, []);
  const wispGeometry = useMemo(() => new PlaneGeometry(), []);
  const wispMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: wispVertex, fragmentShader: wispFragment, transparent: true, depthWrite: false,
  }), [uniforms]);
  const domeMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: skyVertex, fragmentShader: skyFragment, side: BackSide, depthWrite: false,
  }), [uniforms]);
  const mountainMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: skyMountainsVertex, fragmentShader: skyMountainsFragment,
  }), [uniforms]);
  const skyClouds = useMemo(() => valleyBanks.map((bank) => cloudMesh([bank], uniforms, 3)), [uniforms]);
  const cloudSea = useMemo(() => seaBanks.map((bank) => cloudMesh([bank], uniforms, 4)), [uniforms]);
  useEffect(() => () => {
    dome.dispose();
    wispGeometry.dispose();
    wispMaterial.dispose();
    mountains.dispose();
    domeMaterial.dispose();
    mountainMaterial.dispose();
    for (const bank of [...skyClouds, ...cloudSea]) {
      bank.geometry.dispose();
      bank.material.dispose();
      bank.dispose();
    }
  }, [dome, mountains, domeMaterial, mountainMaterial, skyClouds, cloudSea, wispGeometry, wispMaterial]);

  return <>
    <mesh geometry={dome} material={domeMaterial} frustumCulled={false} renderOrder={-100} />
    <mesh geometry={mountains} material={mountainMaterial} />
    <group visible={!aboveClouds}>
      {skyClouds.map((bank) => <primitive key={bank.uuid} object={bank} />)}
    </group>
    <group visible={aboveClouds}>
      {cloudSea.map((bank) => <primitive key={bank.uuid} object={bank} />)}
      {wisps.map(({ position, scale }) => <mesh key={position[2]} position={position} scale={scale}
        geometry={wispGeometry} material={wispMaterial} frustumCulled={false} />)}
      {distantIslands.map(({ position, scale }, index) => <group key={position[2]} position={position} scale={scale} rotation-y={index * 1.4}>
        <mesh position={[0,-6,0]} scale={[9,6.5,6.2]} rotation={[.13,.72,-.18]}>
          <icosahedronGeometry args={[1,1]} /><meshStandardMaterial color="#756b89" />
        </mesh>
        <mesh position={[-2,-11,-1]} scale={[4.2,6.2,4.6]} rotation={[0,0,-.22]}>
          <icosahedronGeometry args={[1,0]} /><meshStandardMaterial color="#786a88" />
        </mesh>
        <mesh position={[0,-2,0]} scale={[8.8,2.55,6.35]}>
          <icosahedronGeometry args={[1,1]} /><meshStandardMaterial color="#698357" />
        </mesh>
        <mesh position={[-3,1,0]} scale={[2.9,2.4,2.3]}>
          <icosahedronGeometry args={[1,1]} /><meshStandardMaterial color="#416b56" />
        </mesh>
      </group>)}
    </group>
  </>;
}
