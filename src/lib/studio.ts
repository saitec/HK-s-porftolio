/**
 * A photo studio for the device: rectangular softboxes, shadows that are sharp where things touch
 * and soft further away, grain that breaks up the highlights, parts that tint each other, contact
 * occlusion, bloom and a film curve. When nothing moves it averages a few slightly shifted frames
 * into a clean still and then draws nothing.
 *
 * Adapted from the "studio realism" kit for three.js r180 (free to reuse), which was written after
 * studying Fabian Albert's interactive camera. It replaces parts of three's shaders, so three
 * stays pinned at 0.180.0. Here the picture has a see-through background and no floor.
 */
import {
  BasicShadowMap, BufferGeometry, Camera, Color, ConstantAlphaFactor, CustomBlending, DataTexture, DepthTexture, DirectionalLight, DoubleSide, Float32BufferAttribute,
  FrontSide, GLSL3, Group, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, MeshDepthMaterial, MeshPhysicalMaterial,
  NoToneMapping, OneMinusConstantAlphaFactor, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RectAreaLight, RepeatWrapping, RGBADepthPacking, Scene, ShaderChunk,
  ShaderMaterial, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
  type IUniform, type MeshPhysicalMaterialParameters, type WebGLProgramParametersWithUniforms,
} from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const NEIGHBOURS = 6;
type Uniforms = Record<string, IUniform>;
export interface Neighbour { at: [number, number, number]; radii: [number, number, number]; color: string; strength?: number }
export interface Look { yaw: number; pitch: number; key: number; rim: number; fill: number; env: number; warm: Color; cool: Color; under: Color }

/* ---------- Grain: seeded, so it is the same on every visit ---------- */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function texture(pixels: Uint8Array, size: number) {
  const t = new DataTexture(pixels, size, size);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Overlapping little craters, as on bead-blasted metal: rg = slope, b = height */
function blasted(size: number) {
  const r = random(11);
  const mask = size - 1;
  const height = new Float32Array(size * size);
  for (let n = 0; n < size * size * 0.22; n++) {
    const [cx, cy, rad] = [r() * size, r() * size, 1.3 + 3.2 * r() ** 3];
    const depth = rad * (0.4 + 0.6 * r());
    for (let y = Math.ceil(cy - rad); y <= cy + rad; y++)
      for (let x = Math.ceil(cx - rad); x <= cx + rad; x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad);
        if (d < 1) height[(y & mask) * size + (x & mask)] -= depth * (1 - d) * (1 - 2.2 * d);
      }
  }
  let [lo, hi] = [Infinity, -Infinity];
  for (const v of height) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
  const at = (x: number, y: number) => (height[(y & mask) * size + (x & mask)] - lo) / (hi - lo);
  const slope = (n: number) => 128 + 127 * Math.max(-1, Math.min(1, n * 2.4));
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) pixels.set([slope(at(x + 1, y) - at(x - 1, y)), slope(at(x, y + 1) - at(x, y - 1)), 255 * at(x, y), 255], 4 * (y * size + x));
  return texture(pixels, size);
}

/** Being handled: r = hairline scratches, g = dust, b = smudges */
function worn(size: number) {
  const r = random(21);
  const mask = size - 1;
  const pixels = new Uint8Array(size * size * 4);
  const put = (x: number, y: number, channel: number, v: number) => {
    const i = 4 * ((y & mask) * size + (x & mask)) + channel;
    pixels[i] = Math.max(pixels[i], v);
  };
  for (let n = 0; n < 60; n++) {
    let [x, y, a] = [r() * size, r() * size, r() * 6.283];
    const [length, v, bend] = [10 + r() ** 3 * 120, 50 + 170 * r() ** 2, (r() - 0.5) * 0.012];
    for (let k = 0; k < length * 2; k++) {
      put(Math.round(x), Math.round(y), 0, v * Math.sin((Math.PI * k) / length / 2));
      x += Math.cos(a) * 0.5;
      y += Math.sin(a) * 0.5;
      a += bend;
    }
  }
  for (let n = 0; n < 140; n++) {
    const [cx, cy, q] = [r() * size, r() * size, 0.6 + 1.1 * r() ** 4];
    for (let y = Math.floor(cy - q); y <= cy + q + 1; y++) for (let x = Math.floor(cx - q); x <= cx + q + 1; x++) put(x, y, 1, 255 * Math.max(0, 1 - Math.hypot(x - cx, y - cy) / q));
  }
  const lattice = Array.from({ length: 64 }, r);
  const ease = (x: number) => x * x * (3 - 2 * x);
  const noise = (u: number, v: number, f: number) => {
    const [i, j] = [Math.floor(u * f), Math.floor(v * f)];
    const [a, b] = [ease(u * f - i), ease(v * f - j)];
    const L = (x: number, y: number) => lattice[((y % f) * 7 + (x % f) * 3) & 63];
    return (L(i, j) * (1 - a) + L(i + 1, j) * a) * (1 - b) + (L(i, j + 1) * (1 - a) + L(i + 1, j + 1) * a) * b;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = 0.6 * noise(x / size, y / size, 4) + 0.4 * noise(x / size, y / size, 11);
      pixels[4 * (y * size + x) + 2] = 255 * ease(Math.min(1, Math.max(0, (n - 0.42) / 0.36)));
      pixels[4 * (y * size + x) + 3] = 255;
    }
  return texture(pixels, size);
}

/* ---------- What each surface does to the light. slope = tilt, w = height ---------- */
export const SURFACES = {
  alloy: {
    params: { metalness: 0.94, roughness: 0.33 },
    glsl: `
    g=grain(5.9,.13); slope+=g.xyz; rough+=.12*(g.w-.5); tint*=1.+.12*(g.w-.5);
    g=grain(13.7,.09); slope+=g.xyz; rough+=.07*(g.w-.5); tint*=1.+.08*(g.w-.5);
    vec4 use=wearAt(.55); rough+=.05*use.b-.10*use.r+.25*use.g; tint*=1.-.02*use.b; metal*=1.-.6*use.g;`,
  },
  plastic: {
    params: { metalness: 0, roughness: 0.46, clearcoat: 0.22, clearcoatRoughness: 0.34 },
    glsl: `
    g=grain(4.3,.075); slope+=g.xyz; rough+=.12*(g.w-.5); tint*=1.+.03*(g.w-.5);
    vec4 use=wearAt(.8); rough+=.10*use.b; tint*=1.-.02*use.b;`,
  },
  glass: {
    params: { metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 },
    glsl: `
    g=grain(1.2,.012); slope+=g.xyz; vec4 use=wearAt(.7); rough+=.14*use.b;`,
  },
} satisfies Record<string, { params: MeshPhysicalMaterialParameters; glsl: string }>;

const PARS = `
uniform mat3 normalMatrix;
uniform sampler2D kitA, kitWear;
uniform vec4 kitRoom; uniform vec3 kitUnder; uniform float kitFloor, kitSeed;
uniform vec4 kitNP[${NEIGHBOURS}]; uniform vec3 kitNR[${NEIGHBOURS}], kitNC[${NEIGHBOURS}];
uniform mat4 kitToRoot; uniform vec3 kitKeyDir, kitKeyColor; uniform vec2 kitShadow;
varying vec3 vRest, vRestN, vWorldP;
vec3 kitW; float kitPx; float kitLost=0.;
vec4 grain(float freq, float amp){                    // from three sides; what distance blurs away comes back as roughness
  vec3 p=vRest*freq, z0=vec3(.502,.502,0.);
  vec3 x=texture2D(kitA,p.zy).rgb-z0, y=texture2D(kitA,p.xz+.37).rgb-z0, z=texture2D(kitA,p.xy+.71).rgb-z0;
  vec3 s=vec3(0.,x.y,x.x)*kitW.x+vec3(y.x,0.,y.y)*kitW.y+vec3(z.x,z.y,0.)*kitW.z;
  float gone=smoothstep(1.,9.,kitPx*freq*512.); kitLost+=amp*amp*.55*gone;
  return vec4(-2.*amp*s, mix(x.b*kitW.x+y.b*kitW.y+z.b*kitW.z,.55,gone));
}
vec4 wearAt(float freq){ vec3 p=vRest*freq; p+=.13*sin(p.yzx*2.7);
  return texture2D(kitWear,p.zy)*kitW.x+texture2D(kitWear,p.xz+.29)*kitW.y+texture2D(kitWear,p.xy+.83)*kitW.z; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

// How far off the blockers are decides how soft the edge is
const SHADOW = `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
float kitShade(sampler2D map, vec2 size, float bias, vec4 sc){
  vec3 c=sc.xyz/sc.w; c.z+=bias;
  if(any(lessThan(c.xy,vec2(0.)))||any(greaterThan(c.xy,vec2(1.)))||c.z>1.) return 1.;
  vec3 dx=dFdx(c), dy=dFdy(c); float det=dx.x*dy.y-dx.y*dy.x;
  vec2 tilt=abs(det)>1e-12?clamp(vec2(dx.z*dy.y-dx.y*dy.z,dx.x*dy.z-dx.z*dy.x)/det,-1.,1.):vec2(0.);
  float spin=6.2831853*fract(ign(gl_FragCoord.xy)+kitSeed*.61803399), gap=0., hits=0.;
  for(int i=0;i<14;i++){ float a=spin+float(i)*2.3999632; vec2 o=vec2(cos(a),sin(a))*kitShadow.y*sqrt((float(i)+.5)/14.);
    float d=c.z+dot(o,tilt)-unpackRGBAToDepth(texture2D(map,c.xy+o)); if(d>.0004){ gap+=d; hits+=1.; } }
  if(hits<.5) return 1.;
  float rad=clamp(gap/hits*kitShadow.x,1.3/size.x,kitShadow.y), lit=0.;
  for(int i=0;i<26;i++){ float a=spin+float(i)*2.3999632; vec2 o=vec2(cos(a),sin(a))*rad*sqrt((float(i)+.5)/26.);
    lit+=step(c.z+dot(o,tilt),unpackRGBAToDepth(texture2D(map,c.xy+o))); }
  return lit/26.;
}
#endif
`;

// The other parts, as ellipsoids: they show up in each other's reflections, tint each other, and
// keep the room's light off each other. What points down sees the clouds underneath
const SEEN = `
{
  vec3 P=(kitToRoot*vec4(vWorldP,1.)).xyz, Nw=inverseTransformDirection(normal,viewMatrix), N=normalize(mat3(kitToRoot)*Nw);
  vec3 Rw=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix), R=normalize(mat3(kitToRoot)*Rw), L=normalize(mat3(kitToRoot)*kitKeyDir);
  float cone=mix(.04,.95,material.roughness*material.roughness), shut=1.;
  vec3 ambient=vec3(.12)+kitKeyColor*.16;
  float down=smoothstep(cone*.5+.02,-cone*.5-.02,Rw.y), reach=(vWorldP.y-kitFloor)/max(.05,-Rw.y);
  radiance=mix(radiance,kitUnder*mix(.25,1.,smoothstep(0.,2.2,reach)),down*.7);
  iblIrradiance+=PI*kitUnder*.22*(.5-.5*Nw.y);
  for(int i=0;i<${NEIGHBOURS};i++){
    float on=kitNP[i].w; if(on<=0.) continue;
    vec3 o=(P-kitNP[i].xyz)/kitNR[i], d=R/kitNR[i]; d/=length(d);
    float t=-dot(o,d), out1=length(o); if(out1<1.02) continue;
    vec3 near=o+d*max(t,0.); float w=cone*max(t,0.)+.02;
    float hit=on*(1.-smoothstep(1.-w,1.+w,length(near)))*smoothstep(0.,.25,t);
    vec3 hn=normalize(normalize(near-d*.6)/kitNR[i]);
    radiance=mix(radiance,kitNC[i]*(ambient+kitKeyColor*.75*max(dot(hn,L),0.)),hit*.9);
    vec3 to=normalize(kitNP[i].xyz-P); float solid=on*max(0.,dot(N,to))/(out1*out1);
    iblIrradiance+=PI*solid*.55*kitNC[i]*(ambient+kitKeyColor*.6*max(dot(normalize(-to/kitNR[i]),L),0.));
    shut*=1.-.55*solid;
  }
  irradiance*=shut*kitAO; iblIrradiance*=shut*kitAO; radiance*=mix(1.,shut*kitAO,.8);
  #ifdef USE_CLEARCOAT
  clearcoatRadiance*=kitAO;
  #endif
}`;

function swap(text: string, from: string, to: string) {
  if (!text.includes(from)) throw new Error(`three's shaders changed near "${from.slice(0, 50)}"`);
  return text.replace(from, () => to);
}

/* ---------- After the picture: occlusion, bloom, film ---------- */
const QUAD = 'varying vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const EYE = `
uniform sampler2D tDepth; uniform vec2 nearFar; uniform float tanHalf, aspect;
float eyeZ(vec2 uv){ float d=texture2D(tDepth,uv).r; return nearFar.x*nearFar.y/(nearFar.y-d*(nearFar.y-nearFar.x)); }
vec3 eyeP(vec2 uv){ vec2 full=vec2(textureSize(tDepth,0)); uv=(floor(uv*full)+.5)/full; float z=eyeZ(uv); return vec3((uv*2.-1.)*vec2(aspect,1.)*tanHalf*z,-z); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;

const OCCLUSION = `layout(location=0) out highp vec4 dark0; layout(location=1) out highp vec4 blue0;
in vec2 uv0; uniform sampler2D tColor; uniform vec2 px; uniform float seed, reach;
${EYE}
void main(){
  dark0=vec4(0.); blue0=vec4(0.);
  vec3 p=eyeP(uv0); if(-p.z>nearFar.y*.95) return;
  vec3 l=p-eyeP(uv0-vec2(px.x,0.)), r=eyeP(uv0+vec2(px.x,0.))-p, d=p-eyeP(uv0-vec2(0.,px.y)), u=eyeP(uv0+vec2(0.,px.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
  float a0=6.2831853*fract(ign(gl_FragCoord.xy)+seed*.61803399), rad=reach/(tanHalf*-p.z)*.5, dark=0.; vec3 glow=vec3(0.);
  for(int i=0;i<16;i++){
    float f=(float(i)+.5)/16., a=a0+float(i)*2.3999632; vec2 q=uv0+vec2(cos(a)/aspect,sin(a))*rad*f*f;
    if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.)))) continue;
    vec3 v=eyeP(q)-p; float dd=dot(v,v);
    float form=max(0.,dot(n,v)*inversesqrt(dd+1e-6)-.09)*(1.-smoothstep(.25*reach*reach,reach*reach,dd));
    dark+=form; vec3 c=textureLod(tColor,q,1.).rgb; glow+=form*c/(1.+c);
  }
  dark0=vec4(dark,glow.r,glow.g,1.)/16.; blue0=vec4(glow.b/16.,0.,0.,1.);
}`;

const FILM = `
varying vec2 uv0; uniform sampler2D tColor, tAO, tAOb; uniform vec2 px; uniform float seed, bloom, exposure;
${EYE}
vec3 curve(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 film(vec3 c){ float peak=max(c.r,max(c.g,c.b)); return mix(curve(c),c/max(peak,1e-4)*curve(vec3(peak)),.45); }
vec3 srgb(vec3 c){ return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 halo(float lod){                                  // a ring of taps, so the small mips don't show their squares
  vec3 s=vec3(0.); vec2 step1=px*exp2(lod)*.5;
  for(int i=0;i<8;i++){ float a=float(i)*.785398+lod; vec3 c=textureLod(tColor,uv0+vec2(cos(a),sin(a))*step1*(i%2==0?.6:1.2),lod).rgb; s+=max(c-.9,0.)+c*.02; }
  return s/8.;
}
void main(){
  vec4 full=textureLod(tColor,uv0,0.); float cover=clamp(full.a,0.,1.); vec3 c=full.rgb/max(cover,1e-3);
  vec3 a=textureLod(tAO,uv0,.5).rgb, bounce=vec3(a.g,a.b,textureLod(tAOb,uv0,.5).r);
  float light=dot(c,vec3(.2126,.7152,.0722)), shade=1.-min(.72,a.r*2.1);
  shade=mix(1.,shade,1./(1.+.55*light));               // lit surfaces keep their light
  c=c*shade+bounce*(.10+.45*sqrt(min(light,1.)));
  vec3 h=(halo(2.)*.9+halo(3.5)*.7+halo(5.)*.55+halo(6.5)*.4)*bloom;
  vec3 body=srgb(film((c+h)*exposure)), air=srgb(film(h*exposure));
  float n=(ign(gl_FragCoord.xy+seed*5.)-.5)/255.;
  gl_FragColor=vec4(body*cover+air*(1.-cover)+n*cover,cover);
}`;

const inverse = (i: number, b: number) => {
  let [f, r] = [1, 0];
  for (; i; i = Math.floor(i / b)) r += (f /= b) * (i % b);
  return r;
};

/** size: the subject's longest side, in scene units. The grain suits things about 3 long */
export function createStudio(canvas: HTMLCanvasElement, size: number) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!renderer.extensions.get('EXT_color_buffer_float')) throw new Error('No float buffers here');
  RectAreaLightUniformsLib.init();
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = BasicShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = LinearSRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(12, 1, 1, 40);
  const root = new Group();
  scene.add(root);

  const U = {
    kitA: { value: blasted(512) },
    kitWear: { value: worn(1024) },
    kitRoom: { value: new Vector4(0, 0, 0, size * 2.6) },
    kitUnder: { value: new Color() },
    kitFloor: { value: -size * 0.3 },
    kitSeed: { value: 0 },
    kitNP: { value: Array.from({ length: NEIGHBOURS }, () => new Vector4()) },
    kitNR: { value: Array.from({ length: NEIGHBOURS }, () => new Vector3(1, 1, 1)) },
    kitNC: { value: Array.from({ length: NEIGHBOURS }, () => new Color(0)) },
    kitToRoot: { value: new Matrix4() },
    kitKeyDir: { value: new Vector3(0, 1, 0) },
    kitKeyColor: { value: new Color() },
    kitShadow: { value: new Vector2(1, 0.02) },
  };

  /* The key is a rectangle for its highlight and, in the same place, a sun for its shadow. It is
     added first: the shaders take rectangle 0 to be the one with the shadow */
  const [key, rim, fill] = [0, 1, 2].map(() => new RectAreaLight(0xffffff, 1, 1, 1));
  const sun = new DirectionalLight(0xffffff, 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const eye = sun.shadow.camera;
  Object.assign(eye, { left: -size * 0.62, right: size * 0.62, top: size * 0.62, bottom: -size * 0.62, near: size, far: size * 4 });
  eye.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.004;
  scene.add(key, rim, fill, sun, sun.target);

  /* The room: a dark one with a few soft cards in it. The dark between them is what shows the shape */
  {
    const room = new Scene();
    room.background = new Color(0.1, 0.102, 0.11);
    const card = (at: [number, number, number], w: number, h: number, power: number, tint = 0xffffff, roll = 0) => {
      const uniforms = { c: { value: new Color(tint).multiplyScalar(power) } };
      const vertexShader = 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
      const fragmentShader = 'varying vec2 u; uniform vec3 c; void main(){ vec2 e=smoothstep(vec2(0.),vec2(.16),u)*smoothstep(vec2(0.),vec2(.16),1.-u); gl_FragColor=vec4(c*e.x*e.y*(.7+.5*u.y),1.); }';
      const mesh = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader, fragmentShader }));
      mesh.position.set(...at);
      mesh.lookAt(0, 0, 0);
      mesh.rotateZ(roll);
      room.add(mesh);
    };
    card([-4, 5, 5], 5, 3.4, 4.2, 0xfff3e2, 0.2);
    card([6, 2.2, 2], 1.4, 6.5, 3.4, 0xe8f0ff, 0.12);
    card([-6.5, 1, -2], 1.8, 7, 2.6, 0xeef3ff);
    card([0, 6.5, -3], 9, 2.2, 3.8);
    card([2, -5, 3], 7, 3, 0.45);
    card([1.5, 1.2, 7.5], 0.5, 5, 1.5, 0xffffff, -0.5);
    const maker = new PMREMGenerator(renderer);
    scene.environment = maker.fromScene(room, 0.012).texture;
    maker.dispose();
  }

  const vertex = (s: WebGLProgramParametersWithUniforms, normals: boolean) => {
    let v = `varying vec3 vRest, vRestN, vWorldP;\n${s.vertexShader}`;
    if (normals) v = swap(v, '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vRestN=normal;');
    s.vertexShader = swap(v, '#include <begin_vertex>', '#include <begin_vertex>\n vRest=position; vWorldP=(modelMatrix*vec4(position,1.)).xyz;');
  };

  /** glsl can change slope, rough, tint, metal, ao and totalEmissiveRadiance after the surface has had its say */
  const material = (kind: keyof typeof SURFACES, params: MeshPhysicalMaterialParameters = {}, glsl = '', pars = '', uniforms: Uniforms = {}) => {
    const surface = SURFACES[kind];
    const m = new MeshPhysicalMaterial({ ...surface.params, ...params });
    m.shadowSide = FrontSide;
    m.customProgramCacheKey = () => kind + glsl + pars;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, uniforms);
      vertex(s, true);
      let f = swap(s.fragmentShader, '#include <common>', `#include <common>\n${PARS}${pars}`);
      f = swap(f, '#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${SHADOW}`);
      // The room is a finite size, so reflections slide as the device turns
      f = swap(f, '#include <envmap_physical_pars_fragment>', swap(ShaderChunk.envmap_physical_pars_fragment, 'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
        { vec3 o=(vWorldP-kitRoom.xyz)/kitRoom.w; float b=dot(o,reflectVec); reflectVec=normalize(o+reflectVec*(sqrt(max(b*b-dot(o,o)+1.,0.))-b)); }`));
      f = swap(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float kitAO=1.;
        { vec3 rn=normalize(vRestN); kitW=pow(abs(rn),vec3(6.)); kitW/=kitW.x+kitW.y+kitW.z;
          kitPx=max(length(dFdx(vRest)),length(dFdy(vRest)));
          vec3 slope=vec3(0.), tint=vec3(1.); float rough=0., metal=1., ao=1.; vec4 g;
          ${surface.glsl}
          ${glsl}
          slope-=rn*dot(rn,slope); normal=normalize(normal+normalMatrix*slope);
          diffuseColor.rgb*=tint; metalnessFactor*=metal; kitAO=ao;
          float kr=roughnessFactor+rough; roughnessFactor=clamp(sqrt(max(0.,kr*kr+kitLost)),.05,1.); }`);
      let lights = swap(ShaderChunk.lights_fragment_begin, '? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
        '? (keyLit = kitShade( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ i ] )) : 1.0;');
      // The softbox respects the shadow too, so no highlight sits inside one
      lights = swap(lights, 'rectAreaLight = rectAreaLights[ i ];', `rectAreaLight = rectAreaLights[ i ];
        #if UNROLLED_LOOP_INDEX == 0
        rectAreaLight.color *= keyLit;
        #endif
        rectAreaLight.color *= mix(1.,kitAO,.6);`);
      f = swap(f, '#include <lights_fragment_begin>', `float keyLit=1.;\n${lights}`);
      s.fragmentShader = swap(f, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${SEEN}`);
    };
    return m;
  };
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  const add = <T extends Mesh>(mesh: T, parent: Group = root) => {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    parent.add(mesh);
    return mesh;
  };

  /* ---------- Buffers and passes ---------- */
  const half = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
  const mips = { ...half, minFilter: LinearMipmapLinearFilter, generateMipmaps: true } as const;
  const main = new WebGLRenderTarget(4, 4, { ...half, depthBuffer: true, samples: 4, depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
  const still = new WebGLRenderTarget(4, 4, mips);
  const ao = new WebGLRenderTarget(4, 4, { ...mips, count: 2 });
  const P = {
    tDepth: { value: main.depthTexture },
    tColor: { value: main.texture },
    tAO: { value: ao.textures[0] },
    tAOb: { value: ao.textures[1] },
    nearFar: { value: new Vector2(1, 40) },
    tanHalf: { value: 0.1 },
    aspect: { value: 1 },
    px: { value: new Vector2() },
    seed: U.kitSeed,
    reach: { value: size * 0.05 },
    bloom: { value: 0.34 },
    exposure: { value: 1 },
  };
  const pass = (fragmentShader: string, more = {}) => new ShaderMaterial({ uniforms: P, vertexShader: QUAD, fragmentShader, depthTest: false, depthWrite: false, ...more });
  // Blends all four channels by the same amount, so averaging frames keeps the edges see-through
  const average = { transparent: true, blending: CustomBlending, blendSrc: ConstantAlphaFactor, blendDst: OneMinusConstantAlphaFactor };
  const copy = pass('varying vec2 uv0; uniform sampler2D tColor; void main(){ vec4 c=texture2D(tColor,uv0); if(!(c.r>=0.&&c.g>=0.&&c.b>=0.)) c=vec4(0.); gl_FragColor=min(c,vec4(24.)); }', average);
  const occlude = pass(OCCLUSION.replaceAll('texture2D', 'texture'), { ...average, glslVersion: GLSL3, vertexShader: QUAD.replace('varying', 'out') });
  const develop = pass(FILM);
  const triangle = new BufferGeometry();
  triangle.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new Mesh(triangle, copy);
  quad.frustumCulled = false;
  const flat = new Scene();
  flat.add(quad);
  const flatEye = new Camera();
  const run = (m: ShaderMaterial, target: WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(target);
    renderer.render(flat, flatEye);
  };

  let [W, H, count] = [0, 0, 0];
  const direction = new Vector3();
  return {
    renderer, camera, root, material, add,
    neighbours(list: Neighbour[]) {
      U.kitNP.value.forEach((p, i) => {
        const n = list[i];
        if (!n) return void (p.w = 0);
        p.set(...n.at, n.strength ?? 1);
        U.kitNR.value[i].set(...n.radii);
        U.kitNC.value[i].set(n.color);
      });
    },
    light({ yaw, pitch, key: k, rim: r, fill: f, env, warm, cool, under }: Look) {
      direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const far = size * 2.4;
      const box = 0.6;
      key.position.copy(direction).multiplyScalar(far);
      key.lookAt(0, 0, 0);
      key.width = size * 1.5 * box;
      key.height = size * 1.1 * box;
      key.color.copy(warm);
      key.intensity = (9.5 * k) / (0.35 + 0.65 * box * box);
      sun.position.copy(key.position);
      sun.color.copy(warm);
      sun.intensity = 0.75 * k;
      rim.position.set(-Math.sin(yaw) * far, size * 0.9, -0.6 * far);
      rim.lookAt(0, 0, 0);
      rim.width = size * 0.45;
      rim.height = size * 1.9;
      rim.color.copy(cool);
      rim.intensity = 9 * r;
      fill.position.set(-Math.sin(yaw) * far, size * 0.3, far);
      fill.lookAt(0, 0, 0);
      fill.width = fill.height = size * 1.6;
      fill.color.copy(cool);
      fill.intensity = 2.6 * f;
      scene.environmentIntensity = env;
      U.kitKeyDir.value.copy(direction);
      U.kitKeyColor.value.copy(warm).multiplyScalar(k * 0.75);
      U.kitUnder.value.copy(under);
      U.kitShadow.value.set(((eye.far - eye.near) * (key.width / far) * 0.42) / (eye.right - eye.left), 0.035);
    },
    resize(w: number, h: number, scale: number, distance: number) {
      [W, H] = [Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale))];
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      main.setSize(W, H);
      still.setSize(W, H);
      ao.setSize(Math.ceil(W / 2), Math.ceil(H / 2));
      camera.aspect = w / h;
      camera.fov = (Math.atan(h / 2 / distance) * 360) / Math.PI;
    },
    /** Draws one frame. While something moves, each is a fresh one; after that they add up */
    render(moving: boolean) {
      if (moving) count = 0;
      root.updateMatrixWorld(true);
      U.kitToRoot.value.copy(root.matrixWorld).invert();
      U.kitSeed.value = count;
      camera.setViewOffset(W, H, count ? inverse(count, 2) - 0.5 : 0, count ? inverse(count, 3) - 0.5 : 0, W, H);
      P.nearFar.value.set(camera.near, camera.far);
      P.tanHalf.value = Math.tan((camera.fov * Math.PI) / 360);
      P.aspect.value = W / H;
      P.px.value.set(2 / W, 2 / H);
      renderer.shadowMap.needsUpdate = count === 0;
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      copy.blendAlpha = occlude.blendAlpha = 1 / (count + 1);
      renderer.autoClear = false;
      P.tColor.value = main.texture;
      run(copy, still);
      run(occlude, ao);
      P.tColor.value = still.texture;
      run(develop, null);
      renderer.autoClear = true;
      count += 1;
      return count;
    },
  };
}
