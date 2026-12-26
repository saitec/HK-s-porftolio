/**
 * Picking up the sky. A cloud can be pulled about: it springs back, its drops bounce, its gears
 * turn as far as it was pulled. The sun and the moon can be spun with a tap, or dragged across the
 * sky, which turns the hour.
 */
import { Drive } from './cursors/drive';
import { calm, drag } from './drag';
import { takesTurns } from './mech';

interface Sky {
  /** Where the sun is, 0 (rising) to 1 (setting), and moving it there */
  where(): number;
  move(to: number): void;
  beep(step: number): void;
}

export function startSky(stage: HTMLElement, { where, move, beep }: Sky) {
  const still = calm();
  let turns = 0;
  const rains: { bounce(push: number): void; lean(degrees: number): void }[] = [];

  for (const cloud of stage.querySelectorAll<HTMLElement>('[data-cloud]')) {
    const body = cloud.querySelector<HTMLElement>('[data-body]')!;
    const drops = [...cloud.querySelectorAll<HTMLElement>('[data-drop]')].map((drop, i) => ({
      pull: new Drive(0, 210 + i * 34, 4.2, (y) => drop.style.setProperty('--pull', Math.max(-0.45, Math.min(0.5, y)).toFixed(4)), still),
      sway: new Drive(0, 90 + i * 9, 3.4, (r) => drop.style.setProperty('--sway', `${r.toFixed(2)}deg`), still),
    }));
    const gears = [...cloud.querySelectorAll<HTMLElement>('[data-gear]')];
    let turned = 0;
    const cogs = new Drive(0, 60, 9, (r) => gears.forEach((gear) => gear.style.setProperty('--turn', `${(r * Number(gear.dataset.gear)).toFixed(2)}deg`)), still);
    const bounce = (push: number) => drops.forEach(({ pull }) => pull.to(0, push * (0.8 + Math.random() * 0.4)));
    if (drops.length) rains.push({ bounce, lean: (degrees) => drops.forEach(({ sway }) => sway.to(degrees)) });
    const turn = (by: number) => cogs.to((turned += by));

    let lean = 0;
    const tilt = new Drive(0, 170, 12, (r) => body.style.setProperty('--lean', `${r.toFixed(2)}deg`), still);
    const x = new Drive(0, 150, 13, (at) => {
      body.style.setProperty('--dx', `${at.toFixed(2)}px`);
      // What hangs in it stays behind when it moves
      if (at !== lean) drops.forEach(({ sway }) => sway.to(sway.spring.target, (lean - at) * 5));
      lean = at;
    }, still);
    const y = new Drive(0, 150, 13, (at) => body.style.setProperty('--dy', `${at.toFixed(2)}px`), still);

    let last = 0;
    /** How far it is above the device, which it doesn't sink into */
    let above = 0;
    drag(body, {
      start() {
        last = 0;
        const top = document.querySelector('[data-device]')?.getBoundingClientRect().top ?? 1e4;
        above = Math.max(0, top - body.getBoundingClientRect().bottom + y.spring.x);
      },
      move(dx, dy) {
        // The further it's pulled the less it gives
        const give = 1 / (1 + Math.hypot(dx, dy) / 340);
        x.to(dx * give);
        const leans = Math.max(-5, Math.min(5, (dx - last) * 0.9));
        // Tilted, one corner hangs lower
        y.to(Math.min(dy * give, above - (Math.abs(leans) / 57) * (body.clientWidth / 2)));
        tilt.to(leans);
        turn((dx - last) * 2.2);
        if (Math.abs(dy) > 4) bounce(dy > 0 ? -0.35 : 0.35);
        last = dx;
      },
      end(tapped) {
        x.to(0);
        tilt.to(0);
        y.to(0, tapped ? 260 : 0);
        bounce(tapped ? 9 : 5);
        if (tapped) turn(130);
        beep(drops.length ? 7 : gears.length ? 4 : 9);
      },
    });
    // Shrugs, and the rain shakes
    takesTurns(body, 0.5 + rains.length * 0.9 + turns++ * 0.55, () => y.to(5), () => {
      y.to(0, -90);
      bounce(5.5);
      turn(72);
    });
    body.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch' || event.buttons) return;
      y.to(0, 60);
      bounce(3);
      turn(24);
    });
  }

  const disc = stage.querySelector<HTMLElement>('[data-disc]')!;
  const sun = stage.querySelector<HTMLElement>('[data-sun]')!;
  const rays = sun.querySelector<HTMLElement>('[data-rays]')!;
  const cog = sun.querySelector<HTMLElement>('[data-cog]')!;
  const clockwork = [...sun.querySelectorAll<HTMLElement>('[data-moon-gear]')];
  let angle = 0;
  const wheel = new Drive(0, 46, 7, (r) => {
    rays.style.setProperty('--turn', `${r.toFixed(2)}deg`);
    cog.style.setProperty('--turn', `${(-r * 2).toFixed(2)}deg`);
    clockwork.forEach((gear) => gear.style.setProperty('--turn', `${(r * Number(gear.dataset.moonGear) + (gear.dataset.moonGear === '1' ? 0 : 9)).toFixed(2)}deg`));
  }, still);
  const squash = new Drive(0, 420, 16, (s) => sun.style.setProperty('--squash', s.toFixed(3)), still);
  // Winds back a little, then a whole ray and more
  takesTurns(disc, 6.6, () => {
    squash.to(1);
    wheel.to(angle - 16);
  }, () => {
    squash.to(0, -4);
    wheel.to((angle += 72), 260);
  });
  let from = 0;
  let was = 0;
  drag(disc, {
    start() {
      from = where();
      was = 0;
      squash.to(1);
    },
    move(dx) {
      for (const it of [disc, sun]) it.classList.add('held');
      const way = stage.clientWidth * 0.92 - disc.clientWidth;
      move(Math.min(0.999, Math.max(0, from + dx / way)));
      // It rolls along
      wheel.to((angle += ((dx - was) / disc.clientWidth) * 115));
      was = dx;
    },
    end(tapped) {
      for (const it of [disc, sun]) it.classList.remove('held');
      squash.to(0);
      if (!tapped) return;
      wheel.to((angle += 144));
      beep(12);
    },
  });

  return {
    /** The wind, 0 to 10: the rain hangs aslant in it */
    blow: (wind: number) => rains.forEach(({ lean }) => lean(wind * 1.7)),
    splash: () => rains.forEach(({ bounce }) => bounce(2.5)),
  };
}
