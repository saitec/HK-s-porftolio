/**
 * Models the clouds and the moon and lights them, once, so visitors don't have to:
 *
 *   node scripts/render-clouds.mjs            (all of them)
 *   node scripts/render-clouds.mjs big moon   (just those)
 *
 * The shapes come from src/lib/clouds.ts. Each picture in public/sky is not a photo of the cloud
 * but three lightings of it: red is lit from the left, green from above, blue from the right.
 * lib/sky.ts mixes them for wherever the sun is. Needs Playwright (see AGENTS.md) and Node 22.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const code = stripTypeScriptTypes(await readFile(`${root}src/lib/clouds.ts`, 'utf8'));
const { CLOUDS, SPRITE, cuts } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
const SAMPLES = Number(process.env.SAMPLES ?? 48);

const SHADER = `#version 300 es
precision highp float;
uniform vec2 size; uniform vec4 frame; uniform float seed; uniform bool moon;
uniform vec4 balls[40]; uniform int count; uniform vec2 slits[20]; uniform int slitCount; uniform vec4 holes[60];
out vec4 colour;
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float map(vec3 p){
  if(moon){
    float d=length(p)-100.;
    if(d>12.) return d;
    for(int i=0;i<60;i++){ vec3 c=holes[i].xyz*100.; float r=holes[i].w, e=length(p-c);
      float bowl=r*.16*(1.-smoothstep(0.,r,e)), rim=r*.055*exp(-pow((e-r)/(r*.2),2.)); d+=bowl-rim; }
    return (d+.9*noise(p*.12)+.35*noise(p*.4))*.7;
  }
  float d=1e5;
  for(int i=0;i<count;i++){ vec3 q=p-balls[i].xyz; if(q.y<0.) q.y*=.38;     // the underside bulges down to the base
    d=smin(d,length(q)-balls[i].w,5.); }
  float whole=smax(d,-p.y,3.), cut=whole;
  for(int i=0;i<slitCount;i++) cut=smax(cut,slits[i].y-abs(p.y-slits[i].x),2.4);
  return min(cut,smax(d+15.,-p.y+2.,2.));                // a core shows between the slices
}
vec3 normal(vec3 p){ vec2 e=vec2(.35,-.35); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
float r1; vec2 rnd(){ r1+=1.; vec3 q=vec3(gl_FragCoord.xy,seed*17.+r1*3.7); return vec2(hash(q),hash(q+91.7)); }
vec3 ball(vec2 u){ float z=u.x*2.-1., a=u.y*6.2831853; return vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z); }
float open(vec3 p,vec3 d,float far){ float t=1.2; for(int i=0;i<44;i++){ float h=map(p+d*t); if(h<.12) return 0.; t+=max(h,.5); if(t>far) break; } return 1.; }
void main(){
  r1=0.;
  vec2 at=(gl_FragCoord.xy+rnd()-.5)/size*frame.zw+frame.xy;
  float lean=moon?0.:.17; vec3 look=vec3(0.,-sin(lean),-cos(lean)), up=vec3(0.,cos(lean),-sin(lean));
  vec3 o=vec3(at.x,0.,0.)+up*at.y-look*260.;
  float t=0., h=1.; for(int i=0;i<150;i++){ h=map(o+look*t); if(h<.05||t>560.) break; t+=h*.9; }
  if(h>.2){ colour=vec4(0.); return; }
  vec3 p=o+look*t, n=normal(p);
  vec3 g=vec3(noise(p*1.9),noise(p*1.9+40.),noise(p*1.9+80.))-.5; n=normalize(n+g*.10);
  p+=n*.4;
  vec3 hemi=normalize(n+ball(rnd())*.999); float sky=open(p,hemi,130.);
  vec3 lit; vec3 dirs[3]=vec3[3](vec3(-.86,.42,.38),vec3(0.,.86,.52),vec3(.86,.42,.38));
  for(int i=0;i<3;i++){
    vec3 l=normalize(normalize(dirs[i])+ball(rnd())*.20);
    float s=max(dot(n,l),0.); if(s>0.) s*=open(p,l,420.);
    vec3 mid=normalize(l-look); float shine=pow(max(dot(n,mid),0.),38.)*.22*step(.001,s);
    float soak=.10*pow(max(dot(n,normalize(dirs[i])*.6)+.5,0.),2.);          // light that gets through
    lit[i]=s*.80+shine+soak*(.4+.6*sky)+sky*(.10+.12*max(dot(hemi,normalize(dirs[i])),0.));
  }
  colour=vec4(lit*(.97+.06*g.x),1.);
}`;

const lerp = (a, b, t) => a + (b - a) * t;
/** The flat puffs, given depth: each gets a smaller one or two in front of it */
function model({ puffs }) {
  const balls = [];
  puffs.forEach(([x, r, up], i) => {
    const z = i % 2 ? 10 : -8;
    balls.push([x, up, z, r]);
    if (r > 42) balls.push([x - r * 0.34, up - r * 0.2, z + r * 0.5, r * 0.62], [x + r * 0.4, up - r * 0.42, z + r * 0.46, r * 0.58]);
  });
  return balls;
}
const random = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(77);
const craters = Array.from({ length: 60 }, () => {
  const z = lerp(0.1, 1, random()), a = random() * 6.283, r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z, 4 + 26 * random() ** 3 * z];
});

const jobs = Object.entries(CLOUDS).map(([name, cloud]) => {
  const { width, height, pad } = { ...cloud, pad: SPRITE.pad };
  return {
    name, pixels: SPRITE.pixels[name], moon: false, holes: [],
    frame: [-pad, -pad, width + pad * 2, height + pad * 2],
    balls: model(cloud),
    slits: cuts(cloud).map(({ y, h }) => [height - y - h / 2, h * 0.5 + 0.35]),
  };
});
jobs.push({ name: 'moon', pixels: 420, moon: true, frame: [-103, -103, 206, 206], balls: [], slits: [], holes: craters });

const wanted = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await mkdir(`${root}public/sky`, { recursive: true });
await Promise.all(jobs.filter(({ name }) => !wanted.length || wanted.includes(name)).map(async (job) => {
  const page = await browser.newPage();
  const picture = await page.evaluate(async ({ job, SHADER, SAMPLES }) => {
    const [w, h] = [job.pixels, Math.round((job.pixels * job.frame[3]) / job.frame[2])];
    const canvas = new OffscreenCanvas(w, h);
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, SHADER]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    const at = (name) => gl.getUniformLocation(program, name);
    gl.uniform2f(at('size'), w, h); gl.uniform4f(at('frame'), ...job.frame); gl.uniform1i(at('moon'), job.moon ? 1 : 0);
    gl.uniform1i(at('count'), job.balls.length); gl.uniform1i(at('slitCount'), job.slits.length);
    if (job.balls.length) gl.uniform4fv(at('balls'), job.balls.flat());
    if (job.slits.length) gl.uniform2fv(at('slits'), job.slits.flat());
    if (job.holes.length) gl.uniform4fv(at('holes'), job.holes.flat());
    const sum = new Float32Array(w * h * 4), one = new Uint8Array(w * h * 4);
    for (let s = 0; s < SAMPLES; s++) {
      gl.uniform1f(at('seed'), s); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, one);
      for (let i = 0; i < sum.length; i++) sum[i] += one[i];
    }
    const out = new ImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const from = 4 * ((h - 1 - y) * w + x), to = 4 * (y * w + x), a = sum[from + 3];
      for (let c = 0; c < 3; c++) out.data[to + c] = a ? 255 * Math.sqrt(sum[from + c] / a) : 0;   // square root: more steps in the dark
      out.data[to + 3] = a / SAMPLES;
    }
    const flat = new OffscreenCanvas(w, h); flat.getContext('2d').putImageData(out, 0, 0);
    const bytes = new Uint8Array(await (await flat.convertToBlob({ type: 'image/webp', quality: 0.86 })).arrayBuffer());
    let text = ''; for (const b of bytes) text += String.fromCharCode(b);
    return btoa(text);
  }, { job, SHADER, SAMPLES });
  const bytes = Buffer.from(picture, 'base64');
  await writeFile(`${root}public/sky/${job.name}.webp`, bytes);
  console.log(`${job.name}: ${Math.round(bytes.length / 1024)} KB`);
}));
await browser.close();
