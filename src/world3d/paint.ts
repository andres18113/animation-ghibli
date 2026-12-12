import { Color, MeshDepthMaterial, MeshStandardMaterial, ShaderChunk, Vector3, type Mesh, type Object3D } from "three";
import type { lightingAt } from "./shots";

// Material constructors and the compile hook keep these uniform slots shared across the scene.
export const createPaintUniforms = () => ({
  filmTime: { value: 0 },
  sunDir: { value: new Vector3() },
  sunColor: { value: new Color() },
  skyZenith: { value: new Color() },
  skyMid: { value: new Color() },
  skyHorizon: { value: new Color() },
  hazeColor: { value: new Color() },
  hazeDensity: { value: 0 },
  ambientLevel: { value: 0 },
  sunLevel: { value: 0 },
  starAmount: { value: 0 },
  fireflyAmount: { value: 0 },
  lampAmount: { value: 0 },
  lampPosition: { value: new Vector3() },
  lakeLamps: { value: Array.from({ length: 4 }, () => new Vector3()) },
  dawnAmount: { value: 0 },
  sunsetAmount: { value: 0 },
  millShot: { value: 0 },
});

export type PaintUniforms = ReturnType<typeof createPaintUniforms>;

export function setPaintLighting(uniforms: PaintUniforms, light: ReturnType<typeof lightingAt>, time: number) {
  uniforms.filmTime.value = time;
  uniforms.sunDir.value.set(...light.sunDir);
  uniforms.sunColor.value.setRGB(...light.sunColor);
  uniforms.skyZenith.value.setRGB(...light.zenith);
  uniforms.skyMid.value.setRGB(...light.mid);
  uniforms.skyHorizon.value.setRGB(...light.horizon);
  uniforms.hazeColor.value.setRGB(...light.fog);
  uniforms.hazeDensity.value = light.fogDensity;
  uniforms.ambientLevel.value = light.ambient;
  uniforms.sunLevel.value = light.sunlight;
  uniforms.starAmount.value = light.stars;
  uniforms.fireflyAmount.value = light.fireflies;
  uniforms.lampAmount.value = light.windowGlow;
  uniforms.dawnAmount.value = Number(time < 6.7);
  uniforms.sunsetAmount.value = Number(time >= 49.9);
}

export const paintNoise = /* glsl */ `
  float paintHash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .11369, .13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float paintNoise(vec2 p) {
    vec2 i = floor(p), u = fract(p);
    u = u * u * (3. - 2. * u);
    return mix(mix(paintHash(i), paintHash(i + vec2(1,0)), u.x),
               mix(paintHash(i + vec2(0,1)), paintHash(i + vec2(1,1)), u.x), u.y);
  }
`;

export const atmosphere = /* glsl */ `
  uniform vec3 hazeColor;
  uniform float hazeDensity;
  vec3 atmospheric(vec3 color, vec3 p) {
    float height = mix(1.15, .48, smoothstep(1., 115., max(p.y, 0.)));
    float eyeDistance = length(cameraPosition - p);
    float distanceHaze = max(0., eyeDistance - 64.) * hazeDensity;
    float aerial = mix(.19,1.,smoothstep(132.,285.,eyeDistance));
    float amount = (1. - exp(-distanceHaze * distanceHaze * height)) * aerial;
    return mix(color, hazeColor, min(amount, .975));
  }
`;

export const paintLighting = /* glsl */ `
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform vec3 skyMid;
  uniform float sunLevel;
  uniform float ambientLevel, sunsetAmount;
  float celBand(float n) {
    float halfLambert = .5 + .5 * n;
    return .16 + .34 * smoothstep(.45, .58, halfLambert)
               + .50 * smoothstep(.69, .81, halfLambert);
  }
  vec3 celSurface(vec3 color, float band, float visibility) {
    float lit = band * visibility;
    vec3 fill = mix(vec3(.56,.67,1.05),vec3(.94,.94,1.06),lit);
    fill = mix(fill,mix(vec3(.69,.53,1.10),vec3(1.05,.91,.97),lit),sunsetAmount * .82);
    vec3 lavenderBounce = mix(vec3(.015,.013,.037),vec3(.029,.016,.064),sunsetAmount);
    vec3 warmBounce = vec3(.26,.102,.029) * sunsetAmount * (.39 + lit * .61);
    return color * (ambientLevel * fill + sunColor * (sunLevel * .76 * lit) + warmBounce)
      + lavenderBounce * ((1. - visibility) * ambientLevel);
  }
`;

const paintVertexShader = (source: string, mode: number) =>
  source.replace("#include <common>", /* glsl */ `
      #include <common>
      varying vec3 paintPosition;
      varying vec3 paintOrigin;
      uniform float filmTime;
    `).replace("#include <project_vertex>", /* glsl */ `
      ${ShaderChunk.project_vertex}
      vec4 paintVertex = vec4(transformed, 1.);
      vec4 origin = vec4(0, 0, 0, 1);
      #ifdef USE_BATCHING
        paintVertex = batchingMatrix * paintVertex;
        origin = batchingMatrix * origin;
      #endif
      #ifdef USE_INSTANCING
        paintVertex = instanceMatrix * paintVertex;
        origin = instanceMatrix * origin;
      #endif
      paintPosition = (modelMatrix * paintVertex).xyz;
      paintOrigin = (modelMatrix * origin).xyz;
      #if ${mode}
        float gust = sin(filmTime * 1.82 - paintOrigin.x * .19 + paintOrigin.z * .13);
        float sway = .19 * gust + .08 * sin(filmTime * .88 + paintOrigin.z * .07);
        vec3 wind = vec3(sway,.14 * sway,.41 * sway);
        paintPosition += wind;
        mvPosition.xyz += mat3(viewMatrix) * wind;
        gl_Position = projectionMatrix * mvPosition;
      #endif
    `).replace("#include <worldpos_vertex>", "vec4 worldPosition = vec4(paintPosition, 1.);");

export function makeCanopyDepth(uniforms: PaintUniforms) {
  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.filmTime = uniforms.filmTime;
    shader.vertexShader = paintVertexShader(shader.vertexShader, 1);
  };
  depth.customProgramCacheKey = () => "valley-canopy-depth";
  return depth;
}

const painted = new WeakMap<MeshStandardMaterial, PaintUniforms>();

function paintMaterial(material: MeshStandardMaterial, uniforms: PaintUniforms, castLighting: boolean) {
  if (painted.get(material) === uniforms) return;
  const mode = material.userData.paintCanopy ? 1 : 0;
  const originalCompile = material.onBeforeCompile;
  const originalKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    originalCompile.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = paintVertexShader(shader.vertexShader, mode);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", /* glsl */ `
      #include <common>
      varying vec3 paintPosition;
      varying vec3 paintOrigin;
      uniform float lampAmount;
      uniform vec3 lampPosition;
      ${paintNoise}
      ${paintLighting}
      ${atmosphere}
    `).replace("#include <shadowmap_pars_fragment>", `
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
    `).replace("#include <opaque_fragment>", /* glsl */ `
      vec3 paintSun = normalize(mat3(viewMatrix) * sunDir);
      vec3 paintView = normalize(vViewPosition);
      float ndl = dot(normal, paintSun);
      float band = celBand(ndl);
      vec2 brushUV = vec2(paintPosition.x + .38 * paintPosition.z, paintPosition.y + .72 * paintPosition.z);
      brushUV += paintOrigin.xz * .013;
      float broad = paintNoise(brushUV * vec2(.88, 1.76));
      float stroke = paintNoise(brushUV * vec2(2.0, 7.2));
      float mottle = mix(broad, stroke, .22);
      float rim = pow(1. - min(abs(dot(normal, paintView)), 1.), 2.4);
      vec3 pigment = diffuseColor.rgb * (.88 + .24 * mottle);
      #if ${mode}
        vec2 leafUV = (paintPosition.xz + paintPosition.y * vec2(.32,.73)) * 4.6;
        float foliage = .62 * paintNoise(leafUV) + .38 * paintNoise(leafUV * 1.7);
        if (rim > .42 + .56 * foliage) discard;
        pigment *= mix(vec3(.74,.83,.72), vec3(1.16,1.14,.94), smoothstep(.22,.79,foliage));
        vec3 worldNormal = transformNormalByInverseViewMatrix(normal, viewMatrix);
        float canopyTop = smoothstep(-.39,.72,worldNormal.y);
        pigment *= mix(.67,1.15,canopyTop);
        pigment += pigment * vec3(.36,.30,.08) * canopyTop * rim * sunLevel;
      #endif
      float edge = rim * (.04 + .24 * max(0., dot(-paintView, paintSun))) * sunLevel;
      float lampDistance = distance(paintPosition, lampPosition);
      float lamp = lampAmount * .82 * (1. - smoothstep(.6, 8., lampDistance));
      float paintShadow = getShadowMask();
      outgoingLight = celSurface(pigment, band, paintShadow) + pigment * (edge * paintShadow * vec3(1.,.69,.25) + lamp * vec3(1.25,.55,.14)) + totalEmissiveRadiance;
      #if ${Number(castLighting)}
        vec3 skyTint = skyMid / max(dot(skyMid, vec3(.2126,.7152,.0722)), .07);
        outgoingLight *= mix(vec3(1.), skyTint, ambientLevel * (.27 - .17 * band * paintShadow));
      #endif
      outgoingLight = atmospheric(outgoingLight, paintPosition);
      #include <opaque_fragment>
    `).replace("#include <fog_fragment>", "");
  };
  material.customProgramCacheKey = () => `${originalKey}/painted-valley/${mode}/${Number(castLighting)}`;
  material.needsUpdate = true;
  painted.set(material, uniforms);
}

export function paintStandardMaterials(scene: Object3D, uniforms: PaintUniforms, canopyDepth: MeshDepthMaterial) {
  scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    let castLighting = false;
    for (let node: Object3D | null = mesh; node && !castLighting; node = node.parent) {
      castLighting = node.userData.castLighting === true;
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!(material instanceof MeshStandardMaterial)) continue;
      paintMaterial(material, uniforms, castLighting);
      if (material.userData.paintCanopy && mesh.castShadow && !mesh.customDepthMaterial) mesh.customDepthMaterial = canopyDepth;
    }
  });
}
