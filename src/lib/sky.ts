/**
 * Lights the clouds and the moon. Each picture in public/sky holds three lightings of one shape
 * (from the left, above and the right: scripts/render-clouds.mjs); this mixes them for the light
 * there is. The work is only done when the light changes. In between, the clouds just drift.
 */
import type { Light } from './light';

const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2);
const STEPS = 2048;
const TOP = 3;
/** Film curve and screen gamma, looked up */
const FILM = Uint8ClampedArray.from({ length: STEPS + 1 }, (_, i) => {
  const x = (i / STEPS) * TOP;
  return 255 * Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)) ** (1 / 2.2);
});

interface Sprite { maps: ImageData; out: ImageData; to: { ink: CanvasRenderingContext2D; tone: number }[]; moon: boolean }

async function load(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
  const ink = canvas.getContext('2d', { willReadFrequently: true })!;
  ink.drawImage(image, 0, 0);
  return ink.getImageData(0, 0, canvas.width, canvas.height);
}

function shade({ maps, out, to, moon }: Sprite, light: Light) {
  const side = Math.sin(light.yaw);
  const [left, right, above] = [Math.max(0, -side), Math.max(0, side), Math.sin(light.pitch)];
  const power = moon ? 1.05 : light.key * mix(0.72, 1.25, light.dark);
  // The moon is lit by the sun, wherever that has gone. Everything else is lit by what's up
  const weights = moon ? [1.0, 0.14, 0.03] : [left * 0.95 + 0.05, above * 0.8 + 0.08, right * 0.95 + 0.05];
  const table = weights.map((w, i) => {
    const cool = moon ? 0 : (i === 0 ? right : i === 2 ? left : 0.25) * light.rim * 0.16;
    return [0, 1, 2].map((c) => LINEAR.map((v) => v * (w * power * (moon ? 1 : light.warm[c]) + cool * light.cool[c]) * (STEPS / TOP)));
  });
  const [a, b] = [maps.data, out.data];
  for (let c = 0; c < 3; c++) {
    const [l, m, r] = [table[0][c], table[1][c], table[2][c]];
    for (let i = 0; i < a.length; i += 4) b[i + c] = FILM[Math.min(STEPS, (l[a[i]] + m[a[i + 1]] + r[a[i + 2]]) | 0)];
  }
  for (const { ink, tone } of to) {
    ink.putImageData(out, 0, 0);
    if (tone === 1) continue;
    ink.globalCompositeOperation = 'source-atop';
    ink.fillStyle = `rgb(0 0 0 / ${1 - tone})`;
    ink.fillRect(0, 0, ink.canvas.width, ink.canvas.height);
    ink.globalCompositeOperation = 'source-over';
  }
}
const mix = (x: number, y: number, t: number) => x + (y - x) * t;

/** Finds every [data-sky-shape] on the page, draws it, and returns what to call when the light changes */
export function startSky(light: Light) {
  const sprites: Sprite[] = [];
  const base = document.querySelector<HTMLElement>('[data-sky-shape]')?.dataset.from ?? '/sky/';
  const shapes = new Map<string, HTMLElement[]>();
  document.querySelectorAll<HTMLElement>('[data-sky-shape]').forEach((el) => shapes.set(el.dataset.skyShape!, [...(shapes.get(el.dataset.skyShape!) ?? []), el]));
  let next = 0;
  let owed = 0;
  let running = false;
  // One shape a frame, so turning the hour stays smooth
  const work = () => {
    if (!owed || !sprites.length) return void (running = false);
    shade(sprites[next++ % sprites.length], light);
    owed -= 1;
    requestAnimationFrame(work);
  };
  const change = () => {
    owed = sprites.length;
    if (!running) {
      running = true;
      requestAnimationFrame(work);
    }
  };
  shapes.forEach(async (elements, name) => {
    try {
      const maps = await load(`${base}${name}.webp`);
      const sprite: Sprite = {
        maps,
        out: new ImageData(new Uint8ClampedArray(maps.data), maps.width, maps.height),
        moon: name === 'moon',
        to: elements.map((el) => {
          const canvas = document.createElement('canvas');
          [canvas.width, canvas.height] = [maps.width, maps.height];
          el.append(canvas);
          return { ink: canvas.getContext('2d')!, tone: Number(el.dataset.tone ?? 1) };
        }),
      };
      shade(sprite, light);
      sprites.push(sprite);
      elements.forEach((el) => (el.dataset.ready = ''));
    } catch {
      // The flat drawing under it stays
    }
  });
  return change;
}
