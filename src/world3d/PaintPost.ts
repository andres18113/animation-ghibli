import {
  HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget,
  type Camera, type Scene, type Texture, type WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FullScreenQuad, Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { paintNoise } from "./paint";

const screenVertex = /* glsl */ `
  varying vec2 texcoord;
  void main() {
    texcoord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const quadShader = (fragmentShader: string) => new ShaderMaterial({
  uniforms: {
    source: { value: null as Texture | null },
    glow: { value: null as Texture | null },
    stepUV: { value: new Vector2() },
  },
  vertexShader: screenVertex,
  fragmentShader,
  depthTest: false,
  depthWrite: false,
});

const thresholdShader = /* glsl */ `
  varying vec2 texcoord;
  uniform sampler2D source;
  uniform vec2 stepUV;
  vec3 extract(vec2 uv) {
    vec3 c = texture2D(source, uv).rgb;
    float brightness = max(c.r, max(c.g,c.b));
    return c * smoothstep(.82,1.52,brightness);
  }
  void main() {
    vec2 p = stepUV * .50;
    vec3 color = (extract(texcoord - p) + extract(texcoord + p)
      + extract(texcoord + vec2(-p.x,p.y)) + extract(texcoord + vec2(p.x,-p.y))) * .25;
    gl_FragColor = vec4(color,1.);
  }
`;

const blurShader = /* glsl */ `
  varying vec2 texcoord;
  uniform sampler2D source;
  uniform vec2 stepUV;
  void main() {
    vec3 blur = texture2D(source,texcoord).rgb * .27901;
    blur += .23309 * (texture2D(source,texcoord + stepUV * 1.3846).rgb + texture2D(source,texcoord - stepUV * 1.3846).rgb);
    blur += .12740 * (texture2D(source,texcoord + stepUV * 3.2308).rgb + texture2D(source,texcoord - stepUV * 3.2308).rgb);
    gl_FragColor = vec4(blur,1.);
  }
`;

const kuwaharaShader = /* glsl */ `
  varying vec2 texcoord;
  uniform sampler2D source, glow;
  uniform vec2 stepUV;
  float luminance(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
  vec3 pixel(vec2 offset) {
    return texture2D(source,texcoord + offset * stepUV).rgb
      + .21 * texture2D(glow,texcoord + offset * stepUV).rgb;
  }
  vec4 quadrant(vec3 a, vec3 b, vec3 c, vec3 center) {
    vec3 mean = (a + b + c + center) * .25;
    vec4 lum = vec4(luminance(a),luminance(b),luminance(c),luminance(center));
    float v = max(0.,dot(lum,lum) * .25 - pow(luminance(mean),2.));
    return vec4(mean,v);
  }
  void main() {
    vec3 center = pixel(vec2(0));
    vec3 n = pixel(vec2(0.,1.)), s = pixel(vec2(0.,-1.));
    vec3 w = pixel(vec2(-1.,0.)), e = pixel(vec2(1.,0.));
    vec4 a = quadrant(n,w,pixel(vec2(-1.,1.)),center);
    vec4 b = quadrant(n,e,pixel(vec2(1.,1.)),center);
    vec4 c = quadrant(s,w,pixel(vec2(-1.,-1.)),center);
    vec4 d = quadrant(s,e,pixel(vec2(1.,-1.)),center);
    vec4 weight = vec4(1.) / (.00035 + vec4(a.w,b.w,c.w,d.w));
    vec3 color = (a.rgb * weight.x + b.rgb * weight.y + c.rgb * weight.z + d.rgb * weight.w)
      / dot(weight,vec4(1.));
    gl_FragColor = vec4(color,1.);
  }
`;

const gradeShader = /* glsl */ `
  varying vec2 texcoord;
  uniform sampler2D tDiffuse, paintTexture, glowTexture;
  uniform float exposure;
  ${paintNoise}
  void main() {
    vec3 raw = texture2D(tDiffuse,texcoord).rgb + .21 * texture2D(glowTexture,texcoord).rgb;
    vec3 paint = texture2D(paintTexture,texcoord).rgb;
    float edge = length(raw - paint);
    vec3 color = mix(raw,paint,mix(.35,.11,smoothstep(.025,.22,edge)));
    color *= exposure;
    color *= mix(.91,1.061,smoothstep(.038,.48,dot(color,vec3(.2126,.7152,.0722))));
    float value = dot(color,vec3(.2126,.7152,.0722));
    color = mix(vec3(value), color, 1.105);
    color *= mix(vec3(.95,.985,1.069),vec3(1.),smoothstep(.035,.34,value));
    color *= mix(vec3(1.),vec3(1.045,1.015,.947),smoothstep(.34,.90,value));
    vec2 off = (texcoord - .5) * vec2(1.18,.94);
    color *= 1. - .15 * smoothstep(.26,.75,length(off));
    vec2 paper = floor(texcoord * vec2(1920.,1080.));
    float grain = paintHash(paper) - .5;
    float fiber = paintNoise(paper * vec2(.31,.77)) - .5;
    color += (grain * .014 + fiber * .017) * smoothstep(.01,.20,value);
    float peak = max(color.r,max(color.g,color.b));
    float excess = max(0.,peak - .79);
    color *= (.79 + .21 * (1. - exp(-excess / .21))) / max(peak,.79);
    gl_FragColor = vec4(max(color,vec3(0.)),1.);
  }
`;

class HalfResolutionPaint extends Pass {
  private readonly a = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  private readonly b = this.a.clone();
  private readonly paint = this.a.clone();
  private readonly threshold = quadShader(thresholdShader);
  private readonly blur = quadShader(blurShader);
  private readonly kuwahara = quadShader(kuwaharaShader);
  private readonly quad = new FullScreenQuad(this.threshold);

  constructor() {
    super();
    this.needsSwap = false;
  }

  get bloomTexture() { return this.a.texture; }
  get paintTexture() { return this.paint.texture; }

  override setSize(width: number, height: number) {
    const w = Math.max(1, Math.ceil(width / 2));
    const h = Math.max(1, Math.ceil(height / 2));
    this.a.setSize(w, h);
    this.b.setSize(w, h);
    this.paint.setSize(w, h);
  }

  override render(renderer: WebGLRenderer, _writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget) {
    const draw = (material: ShaderMaterial, source: Texture, target: WebGLRenderTarget, sx: number, sy: number) => {
      material.uniforms.source.value = source;
      material.uniforms.stepUV.value.set(sx, sy);
      this.quad.material = material;
      renderer.setRenderTarget(target);
      this.quad.render(renderer);
    };
    const { width, height } = this.a;
    draw(this.threshold, readBuffer.texture, this.a, 1 / readBuffer.width, 1 / readBuffer.height);
    draw(this.blur, this.a.texture, this.b, 1.15 / width, 0);
    draw(this.blur, this.b.texture, this.a, 0, 1.15 / height);
    this.kuwahara.uniforms.glow.value = this.a.texture;
    draw(this.kuwahara, readBuffer.texture, this.paint, 1.14 / readBuffer.width, 1.12 / readBuffer.height);
  }

  override dispose() {
    this.a.dispose();
    this.b.dispose();
    this.paint.dispose();
    this.threshold.dispose();
    this.blur.dispose();
    this.kuwahara.dispose();
    this.quad.dispose();
  }
}

export function makePaintPost(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const composer = new EffectComposer(renderer);
  const features = new HalfResolutionPaint();
  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      glowTexture: { value: null },
      paintTexture: { value: null },
      exposure: { value: 1 },
    },
    vertexShader: screenVertex,
    fragmentShader: gradeShader,
  });
  grade.uniforms.glowTexture.value = features.bloomTexture;
  grade.uniforms.paintTexture.value = features.paintTexture;
  const output = new OutputPass();
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(features);
  composer.addPass(grade);
  composer.addPass(output);

  return {
    resize: (width: number, height: number) => {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
    render: (exposure: number) => {
      grade.uniforms.exposure.value = exposure;
      composer.render(0);
    },
    dispose: () => {
      features.dispose();
      grade.dispose();
      output.dispose();
      composer.dispose();
    },
  };
}
