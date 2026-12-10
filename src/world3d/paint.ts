import { Color, MeshStandardMaterial, ShaderChunk, Vector3, type Mesh, type Object3D } from "three";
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
    float distanceHaze = length(cameraPosition - p) * hazeDensity;
    float amount = 1. - exp(-distanceHaze * distanceHaze * height);
    return mix(color, hazeColor, min(amount, .975));
  }
`;

export const paintLighting = /* glsl */ `
  uniform vec3 sunDir;
  uniform vec3 sunColor;
  uniform vec3 skyMid;
  uniform float sunLevel;
  uniform float ambientLevel;
  float celBand(float n) {
    float halfLambert = .5 + .5 * n;
    return .16 + .34 * smoothstep(.45, .58, halfLambert)
               + .50 * smoothstep(.69, .81, halfLambert);
  }
  vec3 celLight(vec3 color, float band) {
    vec3 shadow = vec3(.72, .79, 1.08);
    vec3 warmFill = vec3(.18, .092, .049) * (.65 - .34 * band);
    return color * (ambientLevel * (shadow + warmFill) + sunColor * (sunLevel * .61 * band));
  }
`;

const painted = new WeakMap<MeshStandardMaterial, PaintUniforms>();

function paintMaterial(material: MeshStandardMaterial, uniforms: PaintUniforms) {
  if (painted.get(material) === uniforms) return;
  const mode = material.userData.paintCanopy ? 1 : 0;
  const originalCompile = material.onBeforeCompile;
  const originalKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    originalCompile.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", /* glsl */ `
      #include <common>
      varying vec3 paintPosition;
      varying vec3 paintOrigin;
      uniform float filmTime;
    `).replace("#include <project_vertex>", /* glsl */ `
      ${ShaderChunk.project_vertex}
      vec4 paintVertex = vec4(transformed, 1.);
      vec4 origin = vec4(0, 0, 0, 1);
      #ifdef USE_INSTANCING
        paintVertex = instanceMatrix * paintVertex;
        origin = instanceMatrix * origin;
      #endif
      paintPosition = (modelMatrix * paintVertex).xyz;
      paintOrigin = (modelMatrix * origin).xyz;
      #if ${mode}
        float bend = sin(filmTime * 1.65 + paintOrigin.x * .115 + paintOrigin.z * .09);
        vec3 wind = vec3(.24 * bend, .04 * bend, .12 * bend);
        paintPosition += wind;
        mvPosition.xyz += mat3(viewMatrix) * wind;
        gl_Position = projectionMatrix * mvPosition;
      #endif
    `);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", /* glsl */ `
      #include <common>
      varying vec3 paintPosition;
      varying vec3 paintOrigin;
      uniform float lampAmount;
      uniform vec3 lampPosition;
      ${paintNoise}
      ${paintLighting}
      ${atmosphere}
    `).replace("#include <opaque_fragment>", /* glsl */ `
      vec3 paintSun = normalize(mat3(viewMatrix) * sunDir);
      vec3 paintView = normalize(vViewPosition);
      float ndl = dot(normal, paintSun);
      float band = celBand(ndl);
      vec2 brushUV = vec2(paintPosition.x + .38 * paintPosition.z, paintPosition.y + .72 * paintPosition.z);
      brushUV += paintOrigin.xz * .013;
      float broad = paintNoise(brushUV * vec2(.88, 1.76));
      float stroke = paintNoise(brushUV * vec2(2.0, 7.2));
      float mottle = mix(broad, stroke, .36);
      float rim = pow(1. - min(abs(dot(normal, paintView)), 1.), 2.4);
      vec3 pigment = diffuseColor.rgb * (.88 + .24 * mottle);
      #if ${mode}
        float foliage = paintNoise(brushUV * 5.0);
        if (rim > .53 + .46 * foliage) discard;
        pigment *= mix(vec3(.74,.85,.72), vec3(1.12,1.10,.91), smoothstep(.23,.78,foliage));
        pigment *= .89 + .19 * smoothstep(-1.5, 1.3, paintPosition.y - paintOrigin.y);
      #endif
      float edge = rim * (.04 + .24 * max(0., dot(-paintView, paintSun))) * sunLevel;
      float lampDistance = distance(paintPosition, lampPosition);
      float lamp = lampAmount * .82 * (1. - smoothstep(.6, 8., lampDistance));
      outgoingLight = celLight(pigment, band) + pigment * (edge * vec3(1.,.69,.25) + lamp * vec3(1.25,.55,.14)) + totalEmissiveRadiance;
      outgoingLight = atmospheric(outgoingLight, paintPosition);
      #include <opaque_fragment>
    `).replace("#include <fog_fragment>", "");
  };
  material.customProgramCacheKey = () => `${originalKey}/painted-valley/${mode}`;
  material.needsUpdate = true;
  painted.set(material, uniforms);
}

export function paintStandardMaterials(scene: Object3D, uniforms: PaintUniforms) {
  scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (material instanceof MeshStandardMaterial) paintMaterial(material, uniforms);
    }
  });
}
