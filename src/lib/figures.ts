/**
 * The manual's figures, on the cursors' springs: the auto rickshaw drives, the user and the buyer
 * push each other away, and the dial says which part of the eight years it points at.
 */
import { Drive } from './cursors/drive';
import { coil } from './coil';
import { calm, drag } from './drag';
import { takesTurns } from './mech';

const beep = (step: number) => dispatchEvent(new CustomEvent('beep', { detail: step }));
/** Runs once, when the thing is first properly on screen */
const whenSeen = (thing: Element, then: () => void) =>
  new IntersectionObserver((entries, watch) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watch.disconnect();
    then();
  }, { threshold: 0.7 }).observe(thing);

function rickshaw(road: HTMLElement, still: boolean) {
  const auto = road.querySelector<HTMLElement>('[data-auto]')!;
  const put = (name: string, value: string) => auto.style.setProperty(name, value);
  const room = () => Math.max(0, road.clientWidth - auto.clientWidth);
  /** 0: the left end of the road, 1: the right */
  let place = still ? 0 : 1;
  let before = place * room();
  let looks = 1;
  // Round it goes: --face is the cosine of the turn, --near the sine
  const face = new Drive(1, 95, 15, (x) => {
    put('--face', (Math.abs(x) < 0.01 ? 0.01 : x).toFixed(3));
    const near = Math.sqrt(Math.max(0, 1 - x * x));
    put('--near', (near * (x < 0 ? -1 : 1)).toFixed(3));
    // The front begins where the side ends, and takes the side's own nose away as it comes, in px of 290
    const end = 145 - 69 * Math.min(1, near / 0.2);
    put('--cut', near < 0.02 ? '-60%' : `${(((145 - end) / 290) * 100).toFixed(2)}%`);
    // Its shadow is as wide as what you see of it, and always falls to the right: the light doesn't turn round.
    // Four pictures of it fade into each other: facing left, facing right, the front, and halfway round
    const way = x < 0 ? -1 : 1;
    const [nose, tail] = [-60 * near - Math.abs(x) * end, 58 * near + Math.abs(x) * 130];
    const [wide, mid] = [tail - nose, ((tail + nose) / 2) * way];
    const front = Math.max(0, Math.min(1, (near - 0.94) / 0.05));
    const halfway = Math.max(0, Math.min(1, (near - 0.08) / 0.3));
    put('--wide', (wide / 275).toFixed(3));
    put('--slide', `${((mid + way * 7.5 * (wide / 275)) / 2.9).toFixed(2)}%`);
    // How far it falls to the side, 26, isn't to be stretched
    const more = (wide + 26) / 144;
    put('--wide-front', more.toFixed(3));
    put('--slide-front', `${((mid + wide / 2 + 26 - 84 * more) / 1.24).toFixed(2)}%`);
    put('--left', (x < 0 ? 0 : 1 - halfway).toFixed(3));
    put('--right', (x < 0 ? 1 - halfway : 0).toFixed(3));
    put('--ahead', front.toFixed(3));
    put('--halfway', (halfway - front).toFixed(3));
    put('--off', `${((-x * end + (x < 0 ? -2 : 2) * near) / 1.24).toFixed(2)}%`);
  }, still);
  const hop = new Drive(0, 520, 9, (y) => put('--hop', y.toFixed(2)), still);
  const lean = new Drive(0, 180, 9, (r) => put('--lean', r.toFixed(2)), still);
  const lamp = new Drive(0, 90, 16, (x) => put('--lamp', Math.max(0, x).toFixed(3)), still);
  let roll = 0;
  const at = new Drive(before, 26, 9.4, (x) => {
    put('--at', `${x.toFixed(2)}px`);
    // The wheels turn exactly as far as it goes
    const by = x - before;
    before = x;
    if (!by) return;
    roll += ((by * looks) / (auto.clientWidth * 0.0828)) * (180 / Math.PI);
    put('--roll', `${roll.toFixed(1)}deg`);
    lean.to(0, Math.max(-6, Math.min(6, by * looks)) * 1.1);
    // A road in Bengaluru
    if (Math.abs(by) > 0.6 && Math.random() < 0.09) hop.to(0, -60 - Math.random() * 60);
  }, still);
  const look = (way: number) => face.to((looks = way));
  const go = (end: number) => {
    place = end;
    if (!room()) return void hop.to(0, -190);
    look(end ? -1 : 1);
    lamp.to(1);
    at.to(end * room());
    setTimeout(() => lamp.to(0), 1500);
  };
  let from = 0;
  drag(auto, {
    start: () => (from = at.spring.x),
    move(dx, _, event) {
      const to = Math.min(room(), Math.max(0, from + dx));
      if (Math.abs(event.movementX) > 1) look(event.movementX > 0 ? -1 : 1);
      at.to(to);
      place = room() ? to / room() : 0;
    },
  });
  let dragged = false;
  auto.addEventListener('pointerdown', () => (dragged = false));
  auto.addEventListener('pointermove', (event) => event.buttons && Math.abs(event.movementX) > 1 && (dragged = true));
  auto.addEventListener('click', () => {
    if (dragged) return void (dragged = false);
    hop.to(0, -150);
    beep(4);
    setTimeout(() => beep(4), 170);
    go(place > 0.5 ? 0 : 1);
  });
  auto.addEventListener('pointerenter', (event) => event.pointerType !== 'touch' && !event.buttons && hop.to(0, -70));
  new ResizeObserver(() => at.to(place * room())).observe(road);
  if (!still) whenSeen(road, () => place === 1 && go(0));
}

function versus(pair: HTMLElement, still: boolean) {
  const sign = pair.querySelector<HTMLElement>('[data-sign]')!;
  const jolt = new Drive(0, 300, 8, (x) => sign.style.setProperty('--jolt', x.toFixed(3)), still);
  // The springs go from the edge of a puck to the sign, wherever the puck is
  const coils = [...pair.querySelectorAll<HTMLCanvasElement>('[data-spring]')].map((canvas) => ({ canvas, draw: coil(canvas, 11) }));
  const stretch = () => {
    const [wide, middle] = [pair.clientWidth, pair.clientHeight / 2];
    if (!wide) return;
    pucks.forEach(({ x, y }, i) => {
      const inward = i ? -1 : 1;
      const from = [(i ? 0.8525 : 0.1475) * wide + x.spring.x, middle + y.spring.x];
      const to = [(0.5 - inward * 0.093) * wide, middle];
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const far = Math.hypot(dx, dy) || 1;
      const edge = 0.143 * wide;
      // Pushed past the end it's as short as it gets
      const long = Math.max(7, far - edge + 5);
      coils[i].draw(long);
      const { style } = coils[i].canvas;
      style.setProperty('--sx', `${(to[0] - (dx / far) * long).toFixed(2)}px`);
      style.setProperty('--sy', `${(to[1] - (dy / far) * long).toFixed(2)}px`);
      style.setProperty('--sr', `${Math.atan2(dy, dx).toFixed(4)}rad`);
    });
  };
  const pucks: { puck: HTMLElement; x: Drive; y: Drive }[] = [];
  const found = [...pair.querySelectorAll<HTMLElement>('[data-puck]')];
  for (const [i, puck] of found.entries()) {
    const ball = new Drive(0, 34, 2.1, (r) => puck.style.setProperty('--ball', `${r.toFixed(2)}deg`), still);
    let was = 0;
    const x = new Drive(0, 190, 11, (x) => {
      puck.style.setProperty('--dx', `${x.toFixed(2)}px`);
      if (Math.abs(x - was) > 0.05) ball.to(0, (x - was) * 22);
      was = x;
      stretch();
    }, still);
    const y = new Drive(0, 190, 11, (y) => {
      puck.style.setProperty('--dy', `${y.toFixed(2)}px`);
      stretch();
    }, still);
    pucks.push({ puck, x, y });
    // Backs off to look, thinks better of it. Never while somebody has hold of either
    takesTurns(pair, 3.2 + i * 0.5, () => x.to(i ? 9 : -9), () => {
      x.to(0, i ? -260 : 260);
      if (!i) jolt.to(0, 9);
    });
  }
  new ResizeObserver(stretch).observe(pair);
  pucks.forEach(({ puck, x, y }, i) => {
    const other = pucks[1 - i];
    const inward = i ? -1 : 1;
    let close = false;
    drag(puck, {
      move(dx, dy) {
        // Free to go anywhere, but the last bit towards the other one is hard work
        const wall = pair.clientWidth * 0.09;
        const near = dx * inward;
        x.to(near > wall ? inward * (wall + (near - wall) * 0.08) : dx * 0.6);
        y.to(dy * 0.5);
        // The other one backs off
        other.x.to(inward * Math.max(0, near - wall * 0.4) * 0.22);
        if (near > wall !== close) {
          close = !close;
          jolt.to(close ? 1 : 0, close ? 14 : 0);
          if (close) beep(-5);
        }
      },
      end(tapped) {
        close = false;
        x.to(0, tapped ? inward * 420 : 0);
        y.to(0);
        other.x.to(0, tapped ? inward * 260 : 0);
        jolt.to(0, tapped ? 16 : 0);
        beep(i ? 5 : 0);
      },
    });
  });
}

function dial(face: HTMLElement, still: boolean) {
  const rows = [...(face.parentElement!.querySelectorAll<HTMLElement>('[data-years] li') ?? [])];
  // Two years, two years, and the rest of the eight
  const parts = [[0, 2], [2, 4], [4, 8]];
  const numbers = [...face.querySelectorAll('b')];
  let year = 0;
  const hand = new Drive(0, 190, 10, (turn) => face.style.setProperty('--turn', `${turn.toFixed(2)}deg`), still);
  const set = (to: number) => {
    year = Math.min(8, Math.max(0, to));
    hand.to(year * 45);
    face.setAttribute('aria-valuenow', String(Math.round(year * 10) / 10));
    numbers.forEach((number, i) => number.toggleAttribute('data-on', Math.round(year) === i + 1));
    parts.forEach(([from, end], i) => {
      rows[i]?.style.setProperty('--done', Math.min(1, Math.max(0, (year - from) / (end - from))).toFixed(3));
      rows[i]?.classList.toggle('on', year > from && year <= end);
    });
  };
  // It counts the years by itself until somebody else does
  let seen = false;
  let ticking = still ? 0 : window.setInterval(() => seen && set(year >= 8 ? 0 : Math.floor(year) + 1), 1600);
  new IntersectionObserver(([entry]) => (seen = entry.isIntersecting)).observe(face);
  const mine = () => {
    clearInterval(ticking);
    ticking = 0;
  };
  const point = (event: PointerEvent) => {
    const box = face.getBoundingClientRect();
    const turn = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / (Math.PI / 4);
    let next = (turn + 8) % 8;
    // Past the top it stops: eight years is eight years
    if (year > 6 && next < 2) next = 8;
    else if (year < 2 && next > 6) next = 0;
    if (Math.floor(next) !== Math.floor(year)) beep(Math.floor(next) + 5);
    set(next);
  };
  drag(face, {
    start(event) {
      mine();
      const box = face.getBoundingClientRect();
      // A press goes straight there, from anywhere
      const turn = Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) / (Math.PI / 4);
      set((turn + 8) % 8);
    },
    move: (_, __, event) => point(event),
    end: () => set(Math.round(year)),
  });
  face.addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -9, End: 9 }[event.key];
    if (!by) return;
    event.preventDefault();
    mine();
    set(Math.round(year) + by);
  });
}

function ruler(input: HTMLInputElement, still: boolean) {
  const body = input.parentElement!;
  const fader = body.querySelector<HTMLElement>('[data-ruler-fader]')!;
  const spring = body.querySelector<HTMLCanvasElement>('[data-ruler-spring]')!;
  const draw = coil(spring, 28, 5.4, 2);
  let before = Number(input.value) / 100;
  const tip = new Drive(0, 260, 9, (r) => fader.style.setProperty('--tip', r.toFixed(2)), still);
  const at: Drive = new Drive(before, 420, 19, (x) => {
    // There's a stop at each end. It knocks against it
    if (x > 1 || x < 0) {
      const { spring } = at;
      spring.x = x = x > 1 ? 1 : 0;
      tip.to(0, spring.v * 40);
      spring.v *= -0.3;
    }
    fader.style.setProperty('--at', x.toFixed(4));
    // It leans the way it's going
    if (Math.abs(x - before) > 0.0005) tip.to(0, (x - before) * 1500);
    before = x;
    const middle = input.offsetLeft + 14 + x * (input.clientWidth - 28);
    draw(middle - 11 - spring.offsetLeft);
  }, still);
  let notch = Math.round(before * 6);
  input.addEventListener('input', () => {
    const to = Number(input.value) / 100;
    at.to(to);
    if (Math.round(to * 6) !== notch) beep((notch = Math.round(to * 6)) * 2);
  });
  new ResizeObserver(() => at.to(at.spring.target)).observe(body);
  const nudge = (push: number) => document.activeElement !== input && at.to(at.spring.target, push);
  takesTurns(body, 5.4, () => nudge(-1.1), () => nudge(0.6));
}

/** The switch between his two jobs: it squashes when it hits the end */
function flip(switcher: HTMLElement, still: boolean) {
  const jobs = [...switcher.querySelectorAll<HTMLInputElement>('input')];
  const now = () => (jobs[1].checked ? 1 : 0);
  const key = switcher.querySelector<HTMLElement>('[data-flip-key]')!;
  const springs = [...switcher.querySelectorAll<HTMLCanvasElement>('[data-flip-spring]')].map((canvas) => coil(canvas, 26));
  const room = () => switcher.clientWidth / 2 - 6;
  const squash = new Drive(0, 420, 13, (x) => switcher.style.setProperty('--squash', x.toFixed(3)), still);
  const slide: Drive = new Drive(now(), 260, 17, (x) => {
    // There's a wall at each end. It starts at one, so by the first bump there is a slide
    if (x > 1 || x < 0) {
      const { spring } = slide;
      spring.x = x > 1 ? 1 : 0;
      squash.to(0, Math.min(14, Math.abs(spring.v) * 1.6));
      spring.v *= -0.35;
    }
    const at = Math.min(1, Math.max(0, x));
    switcher.style.setProperty('--flip', at.toFixed(4));
    // From the wall to a little way under the key
    springs.forEach((draw, i) => draw((i ? 1 - at : at) * room() + 3));
  }, still);
  switcher.addEventListener('change', () => {
    slide.to(now());
    beep(now() ? 7 : 0);
  });
  new ResizeObserver(() => slide.show(slide.spring.x)).observe(switcher);
  // Drag it, or press the side you want
  const choose = (job: number) => {
    if (job === now()) return;
    jobs[job].checked = true;
    beep(job ? 7 : 0);
  };
  let from = 0;
  let x = 0;
  drag(switcher, {
    start(event) {
      from = slide.spring.x;
      x = event.clientX - switcher.getBoundingClientRect().left;
      key.classList.add('held');
    },
    move(dx) {
      const to = Math.min(1, Math.max(0, from + dx / room()));
      slide.to(to);
      choose(to > 0.5 ? 1 : 0);
    },
    end(tapped) {
      key.classList.remove('held');
      if (tapped) choose(x > switcher.clientWidth / 2 ? 1 : 0);
      slide.to(now());
    },
  });
  // Tugs at its spring now and then, so you know it moves
  takesTurns(switcher, 4.3, () => slide.to(now() ? 0.93 : 0.07), () => slide.to(now()));
}

export function startFigures() {
  const still = calm();
  const each = (what: string, start: (thing: HTMLElement, still: boolean) => void) => document.querySelectorAll<HTMLElement>(what).forEach((thing) => start(thing, still));
  each('[data-road]', rickshaw);
  each('[data-versus]', versus);
  each('[data-dial]', dial);
  document.querySelectorAll<HTMLInputElement>('[data-ruler]').forEach((input) => ruler(input, still));
  each('[data-flip]', flip);
}
