/**
 * Small machines, on the numbers the cursors use (cursors/rigs.ts): pressed they wind up, let go
 * they overshoot, and when nobody is about they take turns, once every LOOP seconds.
 */
import { LOOP } from './cursors/rigs';
import { Drive } from './cursors/drive';
import { calm } from './drag';

/**
 * Winds up and, 0.3 s later, lets go: every LOOP seconds, `at` seconds in, while it's on screen and
 * nobody is holding it. If somebody takes hold in between, letting go is up to them.
 */
export function takesTurns(thing: Element, at: number, windUp: () => void, letGo: () => void) {
  if (calm()) return;
  let seen = false;
  new IntersectionObserver(([entry]) => (seen = entry.isIntersecting), { threshold: 0.4 }).observe(thing);
  const start = performance.now();
  let turn = 0;
  const next = () => {
    const held = () => thing.matches(':active, .held');
    if (seen && !document.hidden && !held()) {
      windUp();
      setTimeout(() => held() || letGo(), 300);
    }
    // From the clock, so they stay in step however long they've been at it
    const now = performance.now();
    do turn++;
    while (start + (at + turn * LOOP) * 1000 <= now);
    setTimeout(next, start + (at + turn * LOOP) * 1000 - now);
  };
  setTimeout(next, at * 1000);
}

/** How far each one turns when it's let go, and how loose its spring is */
const TURNS = [0, 0, 180, 0, 0, 180, 108, 0];
const SPRINGS: [number, number][] = [[380, 14], [260, 9.5], [340, 13], [260, 8.5], [74, 1.7], [260, 13], [260, 17], [420, 17]];

export function mech(thing: HTMLElement) {
  const at = Number(thing.dataset.mech);
  const still = calm();
  const go = new Drive(0, ...SPRINGS[at], (x) => thing.style.setProperty('--go', x.toFixed(4)), still);
  let angle = 0;
  const spin = new Drive(0, 110, 14.5, (r) => {
    thing.style.setProperty('--spin', `${r.toFixed(2)}deg`);
    // Four-fold parts blend two copies while they turn
    const part = (((r % 90) + 90) % 90) / 90;
    const w = Math.min(1, Math.max(0, (part - 0.12) / 0.76));
    thing.style.setProperty('--relight', (w * w * (3 - 2 * w)).toFixed(3));
  }, still);
  const press = () => go.to(1);
  const release = () => {
    go.to(0, at === 4 ? -9 : -13);
    if (TURNS[at]) spin.to((angle += TURNS[at]));
  };
  return { press, release };
}
