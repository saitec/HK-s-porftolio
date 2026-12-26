/**
 * The manual's figures, on the cursors' springs: the auto rickshaw drives, the user and the buyer
 * push each other away, and the dial says which part of the eight years it points at.
 */
import { Drive } from './cursors/drive';
import { calm, drag } from './drag';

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
  const face = new Drive(1, 260, 21, (x) => put('--face', (Math.abs(x) < 0.04 ? 0.04 : x).toFixed(3)), still);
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
  const pucks = [...pair.querySelectorAll<HTMLElement>('[data-puck]')].map((puck) => ({
    puck,
    x: new Drive(0, 190, 11, (x) => puck.style.setProperty('--dx', `${x.toFixed(2)}px`), still),
    y: new Drive(0, 190, 11, (y) => puck.style.setProperty('--dy', `${y.toFixed(2)}px`), still),
  }));
  pucks.forEach(({ puck, x, y }, i) => {
    const other = pucks[1 - i];
    const inward = i ? -1 : 1;
    let close = false;
    drag(puck, {
      move(dx, dy) {
        // Free to go anywhere, but the last bit towards the other one is hard work
        const wall = pair.clientWidth * 0.2;
        const near = dx * inward;
        x.to(near > wall ? inward * (wall + (near - wall) * 0.25) : dx * 0.6);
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
  let year = 0;
  const hand = new Drive(0, 190, 10, (turn) => face.style.setProperty('--turn', `${turn.toFixed(2)}deg`), still);
  const set = (to: number) => {
    year = Math.min(8, Math.max(0, to));
    hand.to(year * 45);
    face.setAttribute('aria-valuenow', String(Math.round(year * 10) / 10));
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

export function startFigures() {
  const still = calm();
  const each = (what: string, start: (thing: HTMLElement, still: boolean) => void) => document.querySelectorAll<HTMLElement>(what).forEach((thing) => start(thing, still));
  each('[data-road]', rickshaw);
  each('[data-versus]', versus);
  each('[data-dial]', dial);
}
