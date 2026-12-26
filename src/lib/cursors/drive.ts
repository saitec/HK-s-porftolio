/**
 * The cursors' springs (math.ts), for everything on the page that isn't a cursor: keys, knobs,
 * wheels, switches. Same 1/240 s steps. Nothing runs while nothing moves.
 */
import { Spring } from './math';

const STEP = 1 / 240;
const awake = new Set<Drive>();
let last = 0;
let debt = 0;

function frame(now: number) {
  debt += last ? Math.min((now - last) / 1000, 0.05) : STEP;
  last = now;
  for (; debt >= STEP; debt -= STEP) for (const drive of awake) drive.spring.step(STEP);
  for (const drive of awake) {
    const { spring } = drive;
    if (Math.abs(spring.v) < 0.004 && Math.abs(spring.target - spring.x) < 0.001) {
      spring.x = spring.target;
      spring.v = 0;
      awake.delete(drive);
    }
    drive.show(spring.x);
  }
  if (awake.size) requestAnimationFrame(frame);
  else last = 0;
}

export class Drive {
  readonly spring: Spring;
  constructor(x: number, stiff: number, damp: number, readonly show: (x: number) => void, private still = false) {
    this.spring = new Spring(x, stiff, damp);
    show(x);
  }
  /** Goes to x, with a push if there is one. At once for people who asked for less motion */
  to(x: number, push = 0) {
    this.spring.target = x;
    if (this.still) return this.show((this.spring.x = x));
    this.spring.v += push;
    if (!awake.size) requestAnimationFrame(frame);
    awake.add(this);
  }
}
