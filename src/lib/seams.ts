/**
 * Keys, cases and frames are one baked picture, cut in nine and stretched (border-image). On a screen
 * where a CSS pixel isn't a whole number of real ones (1.25x, 1.5x, a zoomed page) the browser leaves
 * a hairline between the pieces. There, and only there, the nine are put together here and handed
 * back as one picture. Without this the page is the same, with hairlines.
 *
 * Things that move or shrink show them on every screen, for as long as they do, so those are always
 * joined: these, and whatever has a data-whole.
 */
const MOVING = '[data-whole], .key, .dock a, .dock b, .whose__desk, .whose__note';
const uneven = () => devicePixelRatio % 1 !== 0;
const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (url: string) => {
  if (!pictures.has(url)) {
    const image = new Image();
    image.src = url;
    pictures.set(url, image.decode().then(() => image));
  }
  return pictures.get(url)!;
};
/** "1 2 3 4" the CSS way: top, right, bottom, left */
const four = (text: string) => {
  const [t, r = t, b = t, l = r] = text.match(/[\d.]+/g)!.map(Number);
  return [t, r, b, l];
};
const real = (x: number) => Math.round(x * devicePixelRatio);
const joined = new Map<string, Promise<string>>();
const mine = new WeakMap<HTMLElement, { url?: string; size?: string; box?: DOMRect }>();

async function join(thing: HTMLElement) {
  const own = mine.get(thing)!;
  // A drawing (svg) has no offsetWidth
  const box = thing.getBoundingClientRect();
  const [wide, high] = [thing.offsetWidth || box.width, thing.offsetHeight || box.height];
  if (!wide || !high) return;
  const before = thing.style.borderImage;
  thing.style.borderImage = '';
  const style = getComputedStyle(thing);
  const source = style.borderImageSource.match(/url\("(.+)"\)/)?.[1];
  const [slice, width, outset] = [four(style.borderImageSlice), four(style.borderImageWidth), four(style.borderImageOutset)];
  thing.style.borderImage = before;
  const size = `${source} ${wide} ${high} ${devicePixelRatio}`;
  if (!source || own.size === size) return;
  own.size = size;
  const [W, H] = [real(wide + outset[1] + outset[3]), real(high + outset[0] + outset[2])];
  // The same thing at the same size was joined before: a new note, a bar that's back
  const ready = joined.get(size) ?? make(source, W, H, slice, width);
  joined.set(size, ready);
  const url = await ready.catch(() => '');
  if (!url) {
    joined.delete(size);
    own.size = undefined;
    setTimeout(() => join(thing), 1000);
    return;
  }
  if (own.size !== size) return;
  thing.style.borderImage = `url("${url}") 0 fill / 0 / ${outset.map((x) => `${x}px`).join(' ')} stretch`;
  own.url = url;
}

/** The nine pieces as one picture, W by H real pixels */
async function make(source: string, W: number, H: number, slice: number[], width: number[]) {
  const image = await picture(source);
  const fit = Math.min(1, W / real(width[1] + width[3]), H / real(width[0] + width[2]));
  // Off screen, because a page's own canvas is only saved when the browser is idle
  const canvas = new OffscreenCanvas(W, H);
  const pen = canvas.getContext('2d')!;
  const [iw, ih] = [image.naturalWidth, image.naturalHeight];
  const from = { x: [0, slice[3], iw - slice[1], iw], y: [0, slice[0], ih - slice[2], ih] };
  const edge = (x: number) => Math.round(real(x) * fit);
  // Rounding can make the two ends a pixel too long for the whole. They may touch, not overlap
  const cut = (all: number, a: number, b: number) => [0, a, Math.max(a, all - b), all];
  const to = { x: cut(W, edge(width[3]), edge(width[1])), y: cut(H, edge(width[0]), edge(width[2])) };
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const [sw, sh, w, h] = [from.x[i + 1] - from.x[i], from.y[j + 1] - from.y[j], to.x[i + 1] - to.x[i], to.y[j + 1] - to.y[j]];
      if (w > 0 && h > 0) pen.drawImage(image, from.x[i], from.y[j], sw, sh, to.x[i], to.y[j], w, h);
    }
  let url: string;
  // A small one is quicker to write out here and now than to hand to the browser, which does it when it has time
  if (W * H < 3e5) {
    const now = Object.assign(document.createElement('canvas'), { width: W, height: H });
    now.getContext('2d')!.drawImage(canvas, 0, 0);
    url = now.toDataURL();
  } else url = URL.createObjectURL(await canvas.convertToBlob());
  // Ready before it's shown, or it would blink
  await Object.assign(new Image(), { src: url }).decode();
  return url;
}

let started = false;
let look: (() => void) | undefined;
function start() {
  if (started) return look?.();
  started = true;
  const late = new Map<Element, number>();
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const thing = target as HTMLElement;
      const own = mine.get(thing)!;
      clearTimeout(late.get(thing));
      // While it grows or shrinks a lot it's nine pieces again: one picture would stretch, corners and all
      const [box, was] = [thing.getBoundingClientRect(), own.box ?? thing.getBoundingClientRect()];
      own.box ??= box;
      if (own.url && Math.max(Math.abs(box.width - was.width), Math.abs(box.height - was.height)) > 20) {
        own.box = box;
        thing.style.borderImage = '';
        own.size = undefined;
      }
      late.set(thing, window.setTimeout(() => join(thing).catch(() => {}), own.url ? 140 : 0));
    }
  });
  look = () => {
    for (const thing of document.querySelectorAll<HTMLElement>(uneven() ? 'body *' : MOVING)) {
      if (mine.has(thing) || getComputedStyle(thing).borderImageSource === 'none') continue;
      mine.set(thing, {});
      sizes.observe(thing);
    }
  };
  look();
  new MutationObserver(() => look!()).observe(document.body, { childList: true, subtree: true });
}

/** Zoomed in, or moved to a sharper screen: every picture is made again, for the dots there are now */
let dots = 0;
function sharpness() {
  if (dots === devicePixelRatio) return;
  const first = !dots;
  dots = devicePixelRatio;
  start();
  if (!first) for (const thing of document.querySelectorAll<HTMLElement>('body *')) if (mine.has(thing)) join(thing).catch(() => {});
  // Moving to another screen doesn't always count as a resize
  matchMedia(`(resolution: ${dots}dppx)`).addEventListener('change', sharpness, { once: true });
}

export function startSeams() {
  sharpness();
  addEventListener('resize', sharpness);
}
