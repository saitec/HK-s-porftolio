/**
 * The six cursors on the homepage. While the top of the page is on screen they play there; further
 * down, the same machine draws the one that belongs to the chapter being read.
 */
import { isDark, onTheme } from '../theme';
import { type Box, CELL, Stage } from './stage';

/** Room round the toys for their shadows, and for the hourglass to turn over (css px) */
const BLEED = 60;

export function startCursors() {
  const home = document.querySelector<HTMLElement>('[data-cursors]');
  const canvas = home?.querySelector('canvas');
  if (!home || !canvas) return;
  const toys = [...home.querySelectorAll<HTMLButtonElement>('[data-toy]')];
  const slots = [...document.querySelectorAll<HTMLCanvasElement>('[data-slot]')];
  const near = new Set<HTMLCanvasElement>();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let stage: Stage | null = null;
  let top = true;
  let boxes: Box[] = [];

  /** Either all six in their places, or the ones the visible chapters asked for, side by side */
  const fit = () => {
    if (!stage) return;
    if (top) {
      const { left, top: y, width, height } = home.getBoundingClientRect();
      const [w, h] = [width + BLEED * 2, height + BLEED * 2];
      Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
      boxes = toys.map((toy) => {
        const box = toy.getBoundingClientRect();
        return { x: box.left - left + box.width / 2 + BLEED, y: box.top - y + box.height / 2 + BLEED, w: box.width, h: box.height, k: box.width / CELL };
      });
      stage.resize(w, h, boxes);
    } else if (near.size) {
      const shown = [...near];
      const size = shown[0].clientWidth;
      const at: (Box | null)[] = toys.map(() => null);
      shown.forEach((slot, i) => (at[Number(slot.dataset.slot)] = { x: size * (i + 0.5), y: size / 2, w: size, h: size, k: size / (CELL + 70) }));
      stage.resize(size * shown.length, size, at);
    }
  };
  const copy = () => {
    if (top) return;
    const size = canvas.height;
    [...near].forEach((slot, i) => {
      if (slot.width !== size) slot.width = slot.height = size;
      const ink = slot.getContext('2d')!;
      ink.clearRect(0, 0, size, size);
      ink.drawImage(canvas, size * i, 0, size, size, 0, 0, size, size);
    });
  };
  const wake = () => {
    if (!stage) return;
    if (document.hidden || (!top && !near.size)) return stage.stop();
    fit();
    stage.start();
  };

  const signal = new AbortController().signal;
  home.dataset.state = 'loading';
  Stage.create(canvas, signal, motion.matches).then(
    (made) => {
      if (!made) return;
      stage = made;
      stage.calm = motion.matches;
      stage.dark = isDark();
      stage.painted = copy;
      wake();
      home.dataset.state = 'live';
      document.documentElement.dataset.cursorsLive = '';
    },
    (error) => {
      console.warn('The cursors stand still:', error);
      home.dataset.state = 'still';
    }
  );
  motion.addEventListener('change', () => stage && (stage.calm = motion.matches));
  onTheme((dark) => stage && (stage.dark = dark));
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => top && fit()).observe(home);
  new IntersectionObserver(([entry]) => {
    top = entry.isIntersecting;
    wake();
  }).observe(home);
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) near[isIntersecting ? 'add' : 'delete'](target as HTMLCanvasElement);
    if (!top) wake();
  });
  slots.forEach((slot) => watch.observe(slot));

  toys.forEach((toy, i) => {
    const rig = () => stage?.rigs[i];
    const release = () => rig()?.held && rig()!.release();
    toy.addEventListener('pointerenter', (event) => {
      const r = rig();
      if (r && event.pointerType !== 'touch') r.hover = true;
    });
    toy.addEventListener('pointermove', (event) => {
      const box = canvas.getBoundingClientRect();
      stage?.aim(i, event.clientX - box.left, event.clientY - box.top);
    });
    toy.addEventListener('pointerleave', () => {
      const r = rig();
      if (r) r.hover = false;
      release();
    });
    toy.addEventListener('pointerdown', (event) => event.button === 0 && rig()?.press());
    for (const end of ['pointerup', 'pointercancel']) toy.addEventListener(end, release);
    toy.addEventListener('click', (event) => event.detail === 0 && rig()?.play());
  });
}
