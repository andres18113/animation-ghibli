import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, PlaneGeometry, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, type Texture } from "three";
import {
  BRIDGE, LAKE, MEADOW, WATER_LEVEL,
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
  const groundDetail = new Float32Array(xs.length * zs.length * 3);
  const indices: number[] = [];
  zs.forEach((z, row) => xs.forEach((x, column) => {
    const index = row * xs.length + column;
    positions.set([x, terrainHeight(x, z), z], index * 3);
    const path = Math.min(footpathDistance(x, z), 9);
    const shore = Math.min(Math.abs(lakeDistance(x, z) - 1) * 18, Math.abs(riverDistance(x, z) - riverWidth(z)));
    const meadow = Math.exp(-(((x - MEADOW.x) / 40) ** 2 + ((z - MEADOW.z) / 38) ** 2));
    groundDetail.set([path, shore, meadow], index * 3);
    if (column > 0 && row > 0) {
      const a = index - xs.length - 1;
      indices.push(a, index - 1, a + 1, a + 1, index - 1, index);
    }
  }));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("groundDetail", new BufferAttribute(groundDetail, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const groundVertex = /* glsl */ `
  #include <common>
  #include <shadowmap_pars_vertex>
  attribute vec3 groundDetail;
  varying vec3 world, slope, detail;
  void main() {
    world = position;
    slope = normal;
    detail = groundDetail;
    vec4 worldPosition = vec4(position, 1.);
    vec4 mvPosition = viewMatrix * worldPosition;
    vec3 transformedNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * mvPosition;
    #include <shadowmap_vertex>
  }
`;

const groundFragment = /* glsl */ `
  #include <common>
  #include <packing>
  uniform bool receiveShadow;
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  varying vec3 world, slope, detail;
  uniform vec3 lampPosition;
  uniform float lampAmount, contactSpan, millShot;
  uniform sampler2D contactMap;
  ${paintNoise}
  ${paintLighting}
  ${atmosphere}
  float bankNoise(vec3 position, vec3 weights, float scale) {
    return paintNoise(position.yz * scale) * weights.x
         + paintNoise(position.xz * scale) * weights.y
         + paintNoise(position.xy * scale) * weights.z;
  }
  void main() {
    vec2 p = world.xz;
    vec3 n = normalize(slope);
    float eyeDistance = length(cameraPosition - world);
    float closeBank = millShot * (1. - smoothstep(26.,42.,eyeDistance));
    float broad = paintNoise(p * .077);
    float patchTone = paintNoise(p * .24 + vec2(broad * 2.4,world.y * .09));
    float dapple = paintNoise(p * .71 + vec2(patchTone * .83,broad * .65));
    vec2 brushUV = vec2(.76*p.x+.65*p.y,.65*p.x-.76*p.y);
    float brush = paintNoise(brushUV * vec2(2.3,4.25) + n.xz * .36);
    if (closeBank > 0.) {
      vec3 weights = pow(abs(n),vec3(4.));
      weights /= max(.0001,dot(weights,vec3(1.)));
      dapple = mix(dapple,bankNoise(world,weights,.92),closeBank);
      brush = mix(brush,bankNoise(world,weights,3.3),closeBank);
    }
    float mottled = .42 * broad + .43 * patchTone + .15 * dapple;
    vec3 emerald = vec3(.073,.202,.069);
    vec3 meadow = vec3(.153,.330,.075);
    vec3 straw = vec3(.389,.453,.101);
    vec3 grass = mix(emerald,meadow,smoothstep(.22,.61,mottled));
    grass = mix(grass,straw,smoothstep(.53,.80,mottled + .068 * detail.z));
    grass *= (.94 + .12 * brush) * mix(vec3(1.),vec3(.85,.94,1.10),closeBank);
    float bank = (1. - smoothstep(.12,2.3,detail.y)) * (.57 + .43 * patchTone);
    grass = mix(grass,mix(vec3(.27,.22,.125),vec3(.45,.39,.22),dapple),bank * .56);
    float brokenEdge = detail.x + .64 * (dapple - .5) + .32 * (brush - .5);
    float verge = 1. - smoothstep(1.08,2.65,brokenEdge);
    float path = 1. - smoothstep(.53,1.37,brokenEdge);
    grass = mix(grass,grass * vec3(1.27,1.14,.64),verge * .64);
    vec3 clay = mix(vec3(.36,.23,.108),vec3(.52,.39,.202),.28 * broad + .72 * dapple);
    grass = mix(grass,clay,path * .93);
    if (eyeDistance < 119. && detail.z > .10) {
      vec2 cells = p * 2.57;
      vec2 id = floor(cells);
      float chance = paintHash(id);
      vec2 offset = vec2(paintHash(id + 7.),paintHash(id - 9.)) * .64 + .18;
      float bloomDot = 1. - smoothstep(.08,.21,length(fract(cells) - offset));
      float patchWeight = smoothstep(.47,.70,paintNoise(p * .39 + vec2(4.6,0.)));
      float flowers = bloomDot * step(.54,chance) * patchWeight * (1. - path)
                    * detail.z * (1. - smoothstep(70.,119.,eyeDistance));
      float hue = paintNoise(p * .14 + vec2(8.,23.));
      vec3 petals = mix(vec3(.81,.46,.60),vec3(.96,.77,.23),smoothstep(.31,.49,hue));
      petals = mix(petals,vec3(.94,.92,.75),smoothstep(.56,.68,hue));
      grass = mix(grass,petals,flowers * .89);
    }
    vec2 aoUV = p / contactSpan + .5;
    float contact = 0.;
    if (max(abs(aoUV.x-.5),abs(aoUV.y-.5)) < .5) contact = texture2D(contactMap,aoUV).r;
    float lee = dot(n,sunDir) + .18 * (dapple - .5);
    float visibility = getShadowMask();
    grass *= mix(vec3(1.),vec3(.47,.55,.67),contact);
    vec3 color = celSurface(grass,celBand(lee),visibility);
    color += grass * vec3(.31,.077,.019) * sunsetAmount * visibility * (.44 + .56 * max(0.,lee));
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
  uniform vec3 sunDir, sunColor, skyZenith, skyMid, skyHorizon;
  uniform vec3 lakeLamps[4];
  uniform sampler2D lakeMirror;
  uniform float mirrorRiseSpan;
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
    if (lake > .5) {
      vec2 drift = vec2(filmTime * .11,-filmTime * .08);
      float ripple = paintNoise(p * vec2(.77,1.53) - drift);
      float ribbon = sin(p.y * 1.45 + .49 * p.x + 2.7 * ripple - filmTime * .89);
      vec3 n = normalize(vec3(.006 * curl,.999,.009 * ribbon));
      vec3 reflectedRay = reflect(-v,n);
      float elevation = max(0.,reflectedRay.y);
      vec3 skyMirror = mix(skyHorizon,skyMid,smoothstep(.018,.36,elevation));
      skyMirror = mix(skyMirror,skyZenith,smoothstep(.30,.82,elevation));
      if (starAmount > .12) {
        float azimuth = atan(reflectedRay.x,-reflectedRay.z) / 6.2831853 + .5;
        float rise = elevation / max(.10,length(reflectedRay.xz)) / mirrorRiseSpan;
        vec2 mirrored = texture2D(lakeMirror,vec2(azimuth,clamp(rise,0.,1.))).rg;
        float forest = mirrored.r * (1. - smoothstep(.95,1.02,rise));
        vec3 silhouette = mix(vec3(.019,.026,.055),vec3(.058,.071,.124),mirrored.g);
        vec3 reflectedSky = skyMirror * (.88 + .10 * ripple);
        color = mix(reflectedSky,silhouette,forest * .94);
        float rippleGlint = smoothstep(.32,.96,ribbon) * smoothstep(.33,.70,ripple);
        color += vec3(.116,.090,.152) * rippleGlint * (.16 + .17 * (1. - forest));
        color *= .97 + .036 * bands;
      } else {
        color = mix(color,skyMirror,.60 * reflected);
      }
      for (int i = 0; i < 4; i++) {
        vec2 lampRay = lakeLamps[i].xz - cameraPosition.xz;
        vec2 along = normalize(lampRay + vec2(.0001,0.));
        vec2 delta = p - lakeLamps[i].xz;
        float longitudinal = dot(delta,along);
        float trail = 1. - smoothstep(-17.,-.5,longitudinal);
        float lateral = dot(delta,vec2(-along.y,along.x)) + .22 * ribbon + .32 * (ripple - .5);
        float envelope = smoothstep(-15.,-7.,longitudinal) * (1. - smoothstep(.3,2.3,longitudinal));
        float body = exp(-pow(lateral * mix(2.9,1.28,trail),2.));
        float center = exp(-pow(lateral * mix(7.4,3.3,trail),2.));
        float breaks = .32 + .68 * smoothstep(-.60,.82,ribbon);
        color += (vec3(1.1,.35,.070) * body * .52 + vec3(1.45,.77,.22) * center * .72)
          * envelope * breaks * lampAmount;
      }
    }
    gl_FragColor = vec4(atmospheric(color,pos), 1.);
    #include <colorspace_fragment>
  }
`;

const mistVertex = /* glsl */ `
  varying vec3 mistWorld;
  varying float rim;
  void main() {
    mistWorld = position + vec3(0.,.36,0.);
    rim = uv.x;
    gl_Position = projectionMatrix * viewMatrix * vec4(mistWorld,1.);
  }
`;

const mistFragment = /* glsl */ `
  varying vec3 mistWorld;
  varying float rim;
  uniform float filmTime, starAmount;
  uniform vec3 skyMid;
  ${paintNoise}
  void main() {
    vec2 p = mistWorld.xz;
    float ribbons = paintNoise(p * vec2(.18,.50) - vec2(filmTime * .13,.0));
    float billows = paintNoise(p * vec2(.072,.19) + vec2(0.,filmTime * .055));
    float distanceToEye = distance(cameraPosition,mistWorld);
    float fade = smoothstep(14.,31.,distanceToEye) * (1. - smoothstep(.94,1.06,rim));
    float alpha = smoothstep(.28,.74,ribbons * .62 + billows * .38) * fade * .27;
    gl_FragColor = vec4(mix(skyMid,vec3(.53,.60,.72),.41),alpha * smoothstep(.14,.56,starAmount));
    #include <colorspace_fragment>
  }
`;

const shoreMistVertex = /* glsl */ `
  varying vec2 mistUV;
  void main() {
    mistUV = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

const shoreMistFragment = /* glsl */ `
  varying vec2 mistUV;
  uniform float filmTime, starAmount;
  uniform vec3 skyMid, skyHorizon;
  ${paintNoise}
  void main() {
    vec2 p = mistUV;
    float body = paintNoise(p * vec2(5.3,3.1) - vec2(filmTime*.057,0.));
    float streak = paintNoise(vec2(p.x * 10.6 - filmTime*.13,p.y * 4.9));
    float y = p.y + .11 * (body - .5);
    float vertical = smoothstep(.025,.31,y) * (1. - smoothstep(.28,.88,y));
    float ends = smoothstep(0.,.15,p.x) * (1. - smoothstep(.86,1.,p.x));
    float alpha = vertical * ends * smoothstep(.15,.74,.64 * body + .36 * streak);
    vec3 color = mix(skyMid,skyHorizon,.39) * .67 + vec3(.15,.14,.20);
    gl_FragColor = vec4(color,alpha * smoothstep(.12,.58,starAmount) * .25);
    #include <colorspace_fragment>
  }
`;

export function Ground({ uniforms, contactMap, contactSpan, lakeMirror, mirrorRiseSpan }: {
  uniforms: PaintUniforms; contactMap: Texture; contactSpan: number; lakeMirror: Texture; mirrorRiseSpan: number;
}) {
  const ground = useMemo(groundGeometry, []);
  const water = useMemo(() => [waterGeometry("lake"), waterGeometry("river"), waterGeometry("race")], []);
  const groundMaterial = useMemo(() => new ShaderMaterial({
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), ...uniforms,
      contactMap: { value: contactMap }, contactSpan: { value: contactSpan } },
    lights: true, vertexShader: groundVertex, fragmentShader: groundFragment,
  }), [uniforms, contactMap, contactSpan]);
  const waterMaterials = useMemo(() => water.map((_, i) => new ShaderMaterial({
    uniforms: { ...uniforms, waterKind: { value: i }, lakeMirror: { value: lakeMirror }, mirrorRiseSpan: { value: mirrorRiseSpan } },
    vertexShader: waterVertex, fragmentShader: waterFragment,
  })), [uniforms, water, lakeMirror, mirrorRiseSpan]);
  const mist = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: mistVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false,
  }), [uniforms]);
  const curtainGeometry = useMemo(() => new PlaneGeometry(44,2.6), []);
  const curtainMaterial = useMemo(() => new ShaderMaterial({
    uniforms, vertexShader: shoreMistVertex, fragmentShader: shoreMistFragment, transparent: true, depthWrite: false,
  }), [uniforms]);
  useEffect(() => () => {
    ground.dispose();
    water.forEach((geometry) => geometry.dispose());
    groundMaterial.dispose();
    mist.dispose();
    curtainGeometry.dispose();
    curtainMaterial.dispose();
    waterMaterials.forEach((material) => material.dispose());
  }, [ground, groundMaterial, mist, curtainGeometry, curtainMaterial, water, waterMaterials]);

  return <>
    <mesh geometry={ground} material={groundMaterial} receiveShadow />
    <mesh geometry={water[0]} material={mist} renderOrder={7} />
    <mesh geometry={curtainGeometry} material={curtainMaterial} position={[-76,.91,-54.2]} rotation-y={.37} renderOrder={8} />
    {water.map((geometry, i) => <mesh key={i} geometry={geometry} material={waterMaterials[i]} renderOrder={4} />)}
  </>;
}

export function groundPoint(x: number, z: number, lift = 0) {
  return new Vector3(x, terrainHeight(x, z) + lift, z);
}
