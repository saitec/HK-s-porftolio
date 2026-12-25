/**
 * The device as a solid thing. Its parts are measured off the real buttons and links on the page
 * (components/Device.astro), which stay where they are, see-through, and do all the work: this
 * only draws. It draws when something moves and stops when it has settled.
 */
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, Mesh, Path, Shape, Vector2, Vector4, type MeshPhysicalMaterial } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { approach, type Light } from './light';
import { createStudio } from './studio';

/** Page pixels to scene units: the grain is made for things about 3 across */
const U = 1 / 350;
/** How far the eye is, in px. The same number is in Device.astro's perspective() */
const EYE = 2000;
const MARGIN = 84;
const STILL = 28;
const MOST_PIXELS = 3.2e6;

export interface Pose {
  wind: number;
  hour: number;
  sound: boolean;
  /** Keys that are down, the one being pointed at, and the chapter being read */
  down: Set<number>;
  over: number;
  reading: number;
  light: Light;
  /** Where the pointer is over the stage, -1 to 1 */
  lean: [number, number];
}

interface Box { x: number; y: number; w: number; h: number }

function rounded<T extends Path>(path: T, { x, y, w, h }: Box, r: number) {
  const [l, b, t, e] = [x - w / 2, y - h / 2, y + h / 2, x + w / 2];
  path.moveTo(l + r, b);
  path.lineTo(e - r, b);
  path.absarc(e - r, b + r, r, -Math.PI / 2, 0, false);
  path.lineTo(e, t - r);
  path.absarc(e - r, t - r, r, 0, Math.PI / 2, false);
  path.lineTo(l + r, t);
  path.absarc(l + r, t - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(l, b + r);
  path.absarc(l + r, b + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
const circle = <T extends Path>(path: T, x: number, y: number, r: number) => (path.absarc(x, y, r, 0, Math.PI * 2, false), path);

/** A flat shape made thick, its front at `front`, with edges that catch the light (all px) */
function slab(shape: Shape, front: number, thick: number, bevel: number, curveSegments = 10): BufferGeometry {
  const b = bevel * U;
  const g = new ExtrudeGeometry(shape, { depth: thick * U - b * 2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments });
  g.translate(0, 0, (front - thick) * U + b);
  return toCreasedNormals(g, 0.18);
}

export async function solidify(device: HTMLElement, stage: HTMLElement, pose: Pose, calm: boolean) {
  const canvas = document.createElement('canvas');
  canvas.className = 'solid';
  canvas.setAttribute('aria-hidden', 'true');
  const studio = createStudio(canvas, 3.2);
  let parts = new Group();
  let [W, H] = [0, 0];

  const measure = (el: HTMLElement): Box => {
    let [x, y] = [0, 0];
    for (let at: HTMLElement | null = el; at && at !== device; at = at.offsetParent as HTMLElement | null) [x, y] = [x + at.offsetLeft, y + at.offsetTop];
    return { x: (x + el.offsetWidth / 2 - W / 2) * U, y: (H / 2 - y - el.offsetHeight / 2) * U, w: el.offsetWidth * U, h: el.offsetHeight * U };
  };
  const find = (what: string) => device.querySelector<HTMLElement>(what)!;
  const all = (what: string) => [...device.querySelectorAll<HTMLElement>(what)];

  /* ---------- Materials ---------- */
  const glow = { value: 0 };
  const holes = { value: new Vector4() };
  const holeCount = { value: new Vector2() };
  const window_ = { value: new Vector4() };
  const plate = studio.material('alloy', { color: '#b9bbb9' }, `
    if(rn.z>.9){
      vec2 h=vec2(vRest.x-holes.x,holes.y-vRest.y)/holes.z, cell=floor(h), f=h-cell-.5;
      if(cell.x>=0.&&cell.y>=0.&&cell.x<holeCount.x&&cell.y<holeCount.y){
        float d=length(f), soft=max(kitPx/holes.z*.7,.01); vec2 out_=vec2(f.x,-f.y)/max(d,1e-3);
        float in_=1.-smoothstep(holes.w-soft,holes.w+soft,d), rim=(1.-in_)*(1.-smoothstep(holes.w,holes.w+.10,d));
        vec3 toKey=normalize(mat3(kitToRoot)*kitKeyDir);
        slope.xy-=out_*rim*.75;
        float wall=smoothstep(.10,holes.w,d)*max(0.,dot(-out_,toKey.xy));
        tint*=mix(1.,.012+.30*wall,in_); metal*=1.-in_; rough+=.4*in_; ao*=1.-.85*in_;
      }
      vec2 q=abs(vRest.xy-window_.xy)-window_.zw; float away=length(max(q,0.));
      totalEmissiveRadiance+=vec3(.10,1.,.38)*glow*(.16*exp(-away*22.)+.035*exp(-away*6.))*tint;
    }`, 'uniform vec4 holes, window_; uniform vec2 holeCount; uniform float glow;', { holes, holeCount, window_, glow });
  const back = studio.material('alloy', { color: '#a9aaa7', roughness: 0.42 });
  const dark = studio.material('plastic', { color: '#0b0b0b', roughness: 0.7, clearcoat: 0 });
  const glass = studio.material('glass', { color: '#020403' });
  const steel = studio.material('alloy', { color: '#8d8e8b', roughness: 0.28 });
  const white = studio.material('plastic', { color: '#ffffff' });
  // Turned on a lathe: the highlight spreads out from the middle
  const SPUN = 'if(rn.z>.9){ vec2 c=vRest.xy; float r=length(c)/lathe; vec2 way=c/max(length(c),1e-4); slope.xy+=way*(texture2D(kitA,vec2(r*1.7,.5)).r-.5)*1.1; slope.xy-=way*.5*smoothstep(.80,.83,r)*(1.-smoothstep(.83,.86,r)); slope.xy-=way*.10*r; }';
  const lathe = { value: 1 };
  const knobs = {
    wind: studio.material('alloy', { color: '#ff4a0a', metalness: 0.7, roughness: 0.34 }, SPUN, 'uniform float lathe;', { lathe }),
    hour: studio.material('alloy', { color: '#3c3c3b', metalness: 0.8, roughness: 0.36 }, SPUN, 'uniform float lathe;', { lathe }),
  };

  interface Key { mesh: Mesh; lamp: Mesh; lit: number; z: number; go: boolean }
  let keys: Key[] = [];
  let turning: { group: Group; name: 'wind' | 'hour' }[] = [];
  let thumb: Mesh | null = null;
  let thumbColor = 0;
  const thumbMaterial = studio.material('plastic', { color: '#f1f0ea' });

  const build = () => {
    parts.traverse((o) => (o as Mesh).geometry?.dispose());
    studio.root.remove(parts);
    parts = new Group();
    studio.root.add(parts);
    keys = [];
    turning = [];
    const add = (g: BufferGeometry, m: MeshPhysicalMaterial, to = parts) => studio.add(new Mesh(g, m), to);
    const whole: Box = { x: 0, y: 0, w: W * U, h: H * U };
    const corner = 20 * U;
    const narrow = W < 600;

    /* The body: a thin plate, a dark seam, and the shell behind */
    const face = rounded(new Shape(), whole, corner);
    const screen = measure(find('.device__screen'));
    const slot = measure(find('.switch__track'));
    const caps = all('.cap').map(measure);
    const well = 2.5 * U;
    face.holes.push(rounded(new Path(), screen, 8 * U), rounded(new Path(), slot, 5 * U));
    for (const cap of caps) face.holes.push(rounded(new Path(), { ...cap, w: cap.w + well * 2, h: cap.h + well * 2 }, 8 * U));
    // Any closer to the rounded corner and the plate can't be cut: every hole in it fills up
    const [inset, r] = narrow ? [12, 3.5] : [16, 5.5];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const [x, y] = [sx * (whole.w / 2 - inset * U), sy * (whole.h / 2 - inset * U)];
        face.holes.push(circle(new Path(), x, y, (r + 1) * U));
        const head = circle(new Shape(), 0, 0, r * U);
        const hex = new Path();
        for (let i = 0; i <= 6; i++) hex[i ? 'lineTo' : 'moveTo'](Math.cos((i * Math.PI) / 3 + sx) * r * 0.5 * U, Math.sin((i * Math.PI) / 3 + sx) * r * 0.5 * U);
        head.holes.push(hex);
        add(slab(head, -1.5, 5, 0.6), steel).position.set(x, y, 0);
      }
    add(slab(face, 0, 11, 1.8), plate);
    add(slab(rounded(new Shape(), { ...whole, w: whole.w - 6 * U, h: whole.h - 6 * U }, corner - 3 * U), -13, 6, 1), dark);
    add(slab(rounded(new Shape(), whole, corner), -16, 46, 6), back);

    /* Speaker and screen */
    const speaker = measure(find('[data-speaker]'));
    const { cols, rows } = find('[data-speaker]').dataset;
    holeCount.value.set(Number(cols), Number(rows));
    holes.value.set(speaker.x - speaker.w / 2, speaker.y + speaker.h / 2, speaker.w / Number(cols), 0.31);
    window_.value.set(screen.x, screen.y, screen.w / 2, screen.h / 2);
    add(slab(rounded(new Shape(), { ...screen, w: screen.w - 1.2 * U, h: screen.h - 1.2 * U }, 7.4 * U), -3.5, 6, 1), glass);

    /* Keys: a shallow dish in the top, and a lamp beside each name */
    const labels = all('.key-name').map(measure);
    caps.forEach((cap, i) => {
      const go = i === caps.length - 1;
      const dish = { value: new Vector4(cap.x, cap.y, cap.w / 2, cap.h / 2) };
      const m = studio.material('plastic', { color: go ? '#ff5210' : '#e4e3de' }, 'if(rn.z>.9){ vec2 c=(vRest.xy-dish.xy)/dish.zw; slope.xy-=c*.085; tint*=1.-.05*dot(c,c); }', 'uniform vec4 dish;', { dish });
      const mesh = add(slab(rounded(new Shape(), cap, 6 * U), 9, 22, 2.4), m);
      const lamp = new Mesh(new CylinderGeometry(2.1 * U, 2.6 * U, 2 * U, 20).rotateX(Math.PI / 2), studio.material('glass', { color: '#050a07', emissive: go ? '#ff4d12' : '#27ff86', emissiveIntensity: 0 }));
      lamp.position.set(cap.x + cap.w / 2 - 5 * U, labels[i].y, 0.6 * U);
      studio.add(lamp, parts);
      keys.push({ mesh, lamp, lit: 0, z: 0, go });
    });

    /* Knobs: knurled round the edge */
    const caps2 = all('[data-knob]').map((el) => ({ name: el.dataset.knob as 'wind' | 'hour', box: measure(el) }));
    for (const { name, box } of caps2) {
      const radius = (box.w / 2) * 0.97;
      lathe.value = radius;
      const teeth = 60;
      const outline = new Shape();
      for (let i = 0; i <= teeth * 4; i++) {
        const a = (i / (teeth * 4)) * Math.PI * 2;
        const at = radius - (i % 4 < 2 ? 0 : 1.5 * U);
        outline[i ? 'lineTo' : 'moveTo'](Math.cos(a) * at, Math.sin(a) * at);
      }
      const group = new Group();
      group.position.set(box.x, box.y, 0);
      parts.add(group);
      add(slab(outline, 20, 18, 0.6, 1), knobs[name], group);
      add(slab(circle(new Shape(), 0, 0, radius - 1.6 * U), 24, 5, 1.8, 48), knobs[name], group);
      add(slab(circle(new Shape(), 0, 0, radius + 1.5 * U), 2, 4, 0.8, 40), dark, group);
      const mark = new BoxGeometry(3 * U, 17 * U, 1.6 * U);
      mark.translate(0, radius - 17 * U, 24.1 * U);
      add(mark, white, group);
      turning.push({ group, name });
    }

    /* The switch */
    thumb = add(slab(rounded(new Shape(), { x: slot.x, y: slot.y - slot.h / 2 + 17 * U, w: 19 * U, h: 28 * U }, 3 * U), 6, 17, 1.6), thumbMaterial);

    const go = caps.at(-1)!;
    studio.neighbours([
      ...caps2.map(({ name, box }) => ({ at: [box.x, box.y, 10 * U] as [number, number, number], radii: [box.w / 2, box.h / 2, 16 * U] as [number, number, number], color: name === 'wind' ? '#ff4a10' : '#2c2c2b' })),
      { at: [go.x, go.y, 0], radii: [go.w / 2, go.h / 2, 12 * U], color: '#ff4a10', strength: 0.8 },
      { at: [screen.x, screen.y, -6 * U], radii: [screen.w / 2, screen.h / 2, 5 * U], color: '#04140a', strength: 0.6 },
    ]);
  };

  /* ---------- Size ---------- */
  let share = 1;
  const fit = () => {
    [W, H] = [device.offsetWidth, device.offsetHeight];
    const [w, h] = [W + MARGIN * 2, H + MARGIN * 2];
    canvas.style.cssText = `left:${device.offsetLeft - MARGIN}px;top:${device.offsetTop - MARGIN}px;width:${w}px;height:${h}px`;
    studio.camera.position.set(0, 0, EYE * U);
    studio.resize(w, h, Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (w * h))) * share, EYE);
  };

  /* ---------- Movement ---------- */
  const now: Light = { ...pose.light, warm: [...pose.light.warm], cool: [...pose.light.cool], under: [...pose.light.under] };
  const angle = { wind: pose.wind, hour: pose.hour };
  const lean: [number, number] = [0, 0];
  let slid = 0;
  const [cream, orange] = [new Color('#f1f0ea'), new Color('#ff3f08')];
  const [warm, cool, under] = [new Color(), new Color(), new Color()];
  let done = 0;

  /** Moves everything on by dt seconds. True while something is still going */
  const move = (dt: number) => {
    let going = false;
    const to = (from: number, goal: number, rate: number, near = 0.001) => {
      if (Math.abs(goal - from) < near) return goal;
      going = true;
      return from + (goal - from) * (1 - Math.exp(-dt * rate));
    };
    keys.forEach((key, i) => {
      key.z = to(key.z, pose.down.has(i) ? -7.5 : pose.over === i ? -1 : 0, pose.down.has(i) ? 55 : 20, 0.02);
      key.mesh.position.z = key.z * U;
      key.lit = to(key.lit, pose.over === i || pose.down.has(i) || pose.reading === i ? 1 : 0, 18, 0.01);
      (key.lamp.material as MeshPhysicalMaterial).emissiveIntensity = key.lit * 7 + 0.03;
    });
    for (const { group, name } of turning) {
      angle[name] = to(angle[name], pose[name], 26, 0.05);
      group.rotation.z = (-angle[name] * Math.PI) / 180;
    }
    slid = to(slid, pose.sound ? 1 : 0, 24);
    thumb!.position.y = slid * 30 * U;
    if (slid !== thumbColor) thumbMaterial.color.copy(cream).lerp(orange, (thumbColor = slid));
    if (!approach(now, pose.light, 1 - Math.exp(-dt * 9))) going = true;
    glow.value = 0.35 + 0.75 * now.dark;
    studio.light({ ...now, warm: warm.setRGB(...now.warm), cool: cool.setRGB(...now.cool), under: under.setRGB(...now.under) });
    if (!calm) for (const i of [0, 1]) lean[i] = to(lean[i], pose.lean[i], 7, 0.002);
    // The page's own buttons lean by the same amount, so what you press is what you see
    const [rx, ry] = [13 - lean[1] * 3.2, lean[0] * 4.2];
    device.style.setProperty('--rx', `${rx.toFixed(3)}deg`);
    device.style.setProperty('--ry', `${ry.toFixed(3)}deg`);
    studio.root.rotation.set((-rx * Math.PI) / 180, (ry * Math.PI) / 180, 0);
    return going;
  };

  let running = false;
  let seen = true;
  let last = 0;
  let slow = 0;
  const frame = (time: number) => {
    if (!seen) return void (running = false);
    const gap = time - last;
    last = time;
    const going = move(Math.min(0.05, gap / 1000));
    done = studio.render(going || done === 0);
    // A slow graphics card gets fewer pixels, which is the change that shows least
    if (going && gap < 400) slow = gap > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 12 && share > 0.5) {
      share *= 0.8;
      slow = 0;
      fit();
      done = 0;
    }
    if (going || done < STILL) requestAnimationFrame(frame);
    else running = false;
  };
  const poke = () => {
    if (running || !seen) return;
    running = true;
    last = performance.now();
    done = 0;
    requestAnimationFrame(frame);
  };

  fit();
  build();
  move(1);
  await studio.renderer.compileAsync(studio.root, studio.camera, studio.root.parent as never);
  device.before(canvas);
  studio.render(true);
  // The flat one hands over once there is something to hand over to
  requestAnimationFrame(() => {
    device.dataset.solid = '';
    canvas.dataset.on = '';
    poke();
  });
  new ResizeObserver(() => {
    if (device.offsetWidth === W && device.offsetHeight === H) return;
    fit();
    build();
    move(0);
    studio.render(true);
    poke();
  }).observe(device);
  // The device can keep its size and still move across the page
  addEventListener('resize', () => {
    canvas.style.left = `${device.offsetLeft - MARGIN}px`;
    canvas.style.top = `${device.offsetTop - MARGIN}px`;
  });
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    if (seen) poke();
  }).observe(stage);
  canvas.addEventListener('webglcontextlost', () => {
    delete device.dataset.solid;
    canvas.remove();
  });
  return poke;
}
