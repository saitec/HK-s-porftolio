/**
 * What the device does: its screen, knobs, speaker, keys, sound, and the sky behind it. Everything
 * that moves does it on the cursors' springs (lib/cursors/drive.ts).
 */
import { PERSON } from '@/data/site';
import { CHAPTERS } from '@/data/chapters';
import { Drive } from './cursors/drive';
import { skyAt } from './light';
import { textWidth, write, type Plot } from './pixels';
import { mech, takesTurns } from './mech';
import { startSky } from './sky';
import { isDark, onTheme, setTheme } from './theme';

const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${PERSON.coordinates.latitude}&longitude=${PERSON.coordinates.longitude}&current=temperature_2m&timezone=${encodeURIComponent(PERSON.timeZone)}`;
/** Rows of dots on the screen: enough for a line, a clock and a line */
const ROWS = 46;
// A pentatonic scale, so any two keys sound fine together
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: PERSON.timeZone });
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function hourNow() {
  const [h, m] = clock.format(new Date()).split(':').map(Number);
  return h + m / 60;
}

/** What the bottom line of the screen says while nobody is touching anything */
const IDLE = ['1,150 notes', 'turn a knob', 'press a key', 'try the dots'];

export function start() {
  const device = document.querySelector<HTMLElement>('[data-device]');
  const stage = document.querySelector<HTMLElement>('[data-stage]');
  if (!device || !stage) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const find = <T extends Element>(what: string) => device.querySelector<T>(what)!;

  let wind = 3;
  /** The hour the visitor turned to, or null while it's the real one */
  let picked: number | null = null;
  let temperature = '';
  let line = IDLE[0];
  let said = 0;
  let kick = 0;

  // ---------- The sky: the sun is out while the page is light, the moon while it's dark ----------
  const sky = () => {
    const hour = picked ?? hourNow();
    const now = skyAt(hour);
    const { t, up } = now;
    stage.style.setProperty('--t', t.toFixed(4));
    stage.style.setProperty('--up', up.toFixed(4));
    // Where the sun was when the page opened: the clouds start clear of it (Sky.astro)
    if (!stage.style.getPropertyValue('--dawn')) stage.style.setProperty('--dawn', t.toFixed(4));
  };
  const lights = (dark: boolean) => (stage.dataset.sky = dark ? 'night' : 'day');
  onTheme(lights);
  lights(isDark());
  const clouds = [...stage.querySelectorAll<HTMLElement>('[data-cloud]')];
  const blow = () => {
    clouds.forEach((cloud) => cloud.getAnimations({ subtree: true }).forEach((a) => (a.playbackRate = wind / 3)));
    air.blow(wind);
  };

  // ---------- The screen ----------
  const screen = find<HTMLCanvasElement>('[data-screen]');
  const ink = screen.getContext('2d')!;
  // Orange words have their own layer, so they glow orange
  const hot = find<HTMLCanvasElement>('[data-screen-hot]');
  const hotInk = hot.getContext('2d')!;
  let cols = 0;
  let pitch = 3;
  const size = () => {
    const scale = Math.max(1, Math.round(devicePixelRatio));
    pitch = Math.floor((screen.clientHeight / ROWS) * scale) / scale;
    cols = Math.floor(screen.clientWidth / pitch);
    for (const layer of [ink, hotInk]) {
      layer.canvas.width = screen.clientWidth * scale;
      layer.canvas.height = screen.clientHeight * scale;
      layer.setTransform(scale, 0, 0, scale, 0, 0);
      layer.fillStyle = layer === ink ? '#a6ffc9' : '#ffa36b';
    }
  };
  const plot: Plot = (x, y, accent) => {
    (accent ? hotInk : ink).fillRect(x * pitch, y * pitch, pitch - 0.5, pitch - 0.5);
  };
  const draw = (now: number) => {
    for (const layer of [ink, hotInk]) layer.clearRect(0, 0, screen.clientWidth, screen.clientHeight);
    const time = picked === null ? clock.format(new Date()) : `${String(Math.floor(picked) % 24).padStart(2, '0')}:${String(Math.floor((picked % 1) * 60)).padStart(2, '0')}`;
    write(plot, 'bengaluru', 0, 0);
    if (temperature) write(plot, temperature, cols - textWidth(temperature), 0);
    write(plot, time, 0, 14, 3, picked !== null);
    // The wave: the wind, and a kick from whatever was pressed
    const from = textWidth(time, 3) + 10;
    kick *= 0.94;
    for (let x = from; cols - from > 26 && x < cols; x++) {
      const edge = Math.sin(((x - from) / (cols - from)) * Math.PI);
      const y = 24 + Math.sin(x * 0.22 + now * 0.0006 * (wind + 0.6)) * edge * (1.5 + wind * 0.55 + kick * 8);
      plot(x, Math.round(y), kick > 0.08);
    }
    if (now - said > 4200) {
      line = IDLE[(IDLE.indexOf(line) + 1) % IDLE.length];
      said = now;
      fresh = false;
    }
    write(plot, line, 0, ROWS - 8, 1, fresh && now - said < 1600);
  };
  let fresh = false;
  const say = (words: string) => {
    fresh = true;
    line = words;
    said = performance.now();
    if (still) draw(said);
  };

  // ---------- Sound: off until it's switched on ----------
  let audio: AudioContext | null = null;
  const sound = find<HTMLButtonElement>('[data-sound]');
  const beep = (step: number, long = 0.32) => {
    kick = 1;
    if (!audio || sound.getAttribute('aria-checked') !== 'true') return;
    const at = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 261.63 * 2 ** (step / 12);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.16, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + long);
  };
  const thumb = new Drive(0, 420, 24, (x) => sound.style.setProperty('--on', x.toFixed(4)), still);
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-checked') !== 'true';
    sound.setAttribute('aria-checked', String(on));
    thumb.to(on ? 1 : 0);
    if (on) audio ??= new AudioContext();
    if (on) void audio?.resume();
    say(on ? 'sound on' : 'sound off');
    beep(12);
  });

  // ---------- Keys ----------
  // They go down like the cursors do: hard and quick, and a little past it on the way up
  const caps = [...device.querySelectorAll<HTMLAnchorElement>('[data-key]')].map((key, at) => {
    const cap = key.querySelector<HTMLElement>('[data-cap]')!;
    const down = new Drive(0, 1100, 30, (x) => cap.style.setProperty('--down', x.toFixed(4)), still);
    const lift = new Drive(0, 220, 14, (x) => cap.style.setProperty('--lift', x.toFixed(4)), still);
    key.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch') return;
      say(key.dataset.title!);
      lift.to(1);
    });
    key.addEventListener('focus', () => key.matches(':focus-visible') && say(key.dataset.title!));
    const machine = mech(key.querySelector<HTMLElement>('[data-mech]')!);
    let held = false;
    const press = () => {
      held = true;
      down.to(1);
      machine.press();
    };
    const release = () => {
      if (!held) return;
      held = false;
      down.to(0, -9);
      machine.release();
    };
    key.addEventListener('pointerdown', press);
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) key.addEventListener(end, release);
    // One after the other, left to right, when nobody is pressing anything
    takesTurns(key, 1.4 + at * 0.24, machine.press, machine.release);
    key.addEventListener('pointerleave', () => lift.to(0));
    key.addEventListener('click', () => {
      say(key.dataset.title!);
      beep(SCALE[at]);
    });
    return { key, press, release };
  });
  // 1 to 8 on a keyboard press the same keys, unless someone is typing or holding a modifier
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !/^[1-8]$/.test(event.key)) return;
    const { key, press, release } = caps[Number(event.key) - 1];
    press();
    setTimeout(release, 140);
    key.click();
  });

  // ---------- The speaker ----------
  const speaker = find<HTMLElement>('[data-speaker]');
  const hole = find<SVGCircleElement>('[data-hole]');
  const across = Number(speaker.dataset.cols);
  const down = Number(speaker.dataset.rows);
  let note = 0;
  const pick = (next: number) => {
    next = clamp(next, 1, across * down);
    if (next === note) return;
    note = next;
    hole.setAttribute('cx', String(((note - 1) % across) + 0.5));
    hole.setAttribute('cy', String(Math.floor((note - 1) / across) + 0.5));
    hole.setAttribute('r', '0.62');
    speaker.setAttribute('aria-valuenow', String(note));
    say(`${note.toLocaleString('en')} of 1,150`);
  };
  const point = (event: PointerEvent) => {
    const box = speaker.getBoundingClientRect();
    const x = clamp(Math.floor(((event.clientX - box.left) / box.width) * across), 0, across - 1);
    const y = clamp(Math.floor(((event.clientY - box.top) / box.height) * down), 0, down - 1);
    pick(y * across + x + 1);
  };
  speaker.addEventListener('pointermove', point);
  speaker.addEventListener('pointerdown', (event) => {
    point(event);
    beep(((note - 1) % across) / 2 - 5, 0.18);
  });
  speaker.addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across, Home: -9999, End: 9999 }[event.key];
    if (!by) return;
    event.preventDefault();
    pick(note + by);
  });

  // ---------- Knobs: drag, or arrow keys ----------
  const knob = (name: 'wind' | 'hour', value: number, step: number, change: (value: number) => string) => {
    const cap = find<HTMLElement>(`[data-knob="${name}"]`);
    const min = Number(cap.ariaValueMin);
    const max = Number(cap.ariaValueMax);
    const wheel = find<HTMLElement>(`[data-wheel="${name}"]`);
    // 24 teeth on the knob, 16 on the wheel it drives, and half a tooth so they meet
    const spin = new Drive(0, 300, 22, (x) => {
      cap.style.setProperty('--turn', `${x.toFixed(2)}deg`);
      wheel.style.setProperty('--turn', `${(-x * 1.5 + 5).toFixed(2)}deg`);
    }, still);
    const turn = (next: number, silent = false) => {
      const before = value;
      value = clamp(next, min, max);
      spin.to(-135 + ((value - min) / (max - min)) * 270);
      cap.setAttribute('aria-valuenow', String(Math.round(value * 10) / 10));
      if (silent) return;
      say(change(value));
      if (Math.floor(before / step) !== Math.floor(value / step)) beep(name === 'wind' ? 12 + value : value - 12, 0.05);
    };
    turn(value, true);
    let from: { x: number; y: number; value: number } | null = null;
    let dragged = false;
    cap.addEventListener('pointerdown', (event) => {
      cap.setPointerCapture(event.pointerId);
      from = { x: event.clientX, y: event.clientY, value };
      dragged = false;
    });
    cap.addEventListener('pointermove', (event) => {
      if (!from) return;
      const by = event.clientX - from.x - (event.clientY - from.y);
      dragged ||= Math.abs(by) > 3;
      if (dragged) turn(from.value + (by / 220) * (max - min));
    });
    // A tap without a drag nudges it: right side up, left side down
    cap.addEventListener('pointerup', (event) => {
      const box = cap.getBoundingClientRect();
      if (from && !dragged) turn(value + (event.clientX > box.left + box.width / 2 ? step : -step));
    });
    for (const end of ['pointerup', 'pointercancel']) cap.addEventListener(end, () => (from = null));
    cap.addEventListener('keydown', (event) => {
      const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      turn(value + by * step);
    });
    return { cap, turn };
  };
  knob('wind', wind, 1, (value) => {
    wind = value;
    blow();
    return `wind ${Math.round(value)}`;
  });
  const hour = knob('hour', hourNow(), 1, (value) => {
    picked = value;
    sky();
    // Six to six is day. Turn the sun away by hand and the lights go out with it
    if (isDark() === skyAt(value).day) setTheme(!isDark());
    return value % 24 >= 6 && value % 24 < 18 ? 'sun' : 'moon';
  });
  hour.cap.addEventListener('dblclick', () => {
    picked = null;
    hour.turn(hourNow(), true);
    sky();
    say('now');
  });

  const air = startSky(stage, {
    where: () => skyAt(picked ?? hourNow()).t,
    move: (t) => hour.turn(isDark() ? (18 + t * 12) % 24 : 6 + t * 12),
    beep,
  });
  // Anything else on the page that wants a note (lib/figures.ts)
  addEventListener('beep', (event) => beep((event as CustomEvent<number>).detail, 0.16));

  // ---------- The chapter being read: its lamp is lit here and on the little row of keys ----------
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const chapters = CHAPTERS.map(({ id }) => document.getElementById(id)).filter((el) => el !== null);
  let reading = -1;
  const read = () => {
    const line_ = innerHeight * 0.45;
    const at = chapters.findLastIndex((chapter) => chapter.getBoundingClientRect().top < line_);
    if (at === reading) return;
    reading = at;
    dock?.querySelectorAll('a').forEach((key, i) => key.toggleAttribute('aria-current', i === at));
  };
  addEventListener('scroll', read, { passive: true });
  if (dock) new IntersectionObserver(([entry]) => dock.toggleAttribute('data-out', !entry.isIntersecting && entry.boundingClientRect.top < 0)).observe(device);

  // ---------- It leans a little towards the pointer, as the cursors do ----------
  if (!still && matchMedia('(hover: hover)').matches) {
    const rx = new Drive(0, 160, 18, (x) => device.style.setProperty('--rx', `${x.toFixed(3)}deg`));
    const ry = new Drive(0, 160, 18, (x) => device.style.setProperty('--ry', `${x.toFixed(3)}deg`));
    device.addEventListener('pointermove', (event) => {
      // Not while a knob is being turned
      if (event.buttons) return;
      const box = device.getBoundingClientRect();
      ry.to(((event.clientX - box.left) / box.width - 0.5) * 4);
      rx.to((0.5 - (event.clientY - box.top) / box.height) * 5);
    });
    device.addEventListener('pointerleave', () => {
      rx.to(0);
      ry.to(0);
    });
  }

  // ---------- Go ----------
  read();
  sky();
  blow();
  size();
  draw(0);
  new ResizeObserver(() => {
    size();
    draw(performance.now());
  }).observe(screen);
  let seen = true;
  new IntersectionObserver(([entry]) => (seen = entry.isIntersecting)).observe(device);
  if (still) setInterval(() => draw(performance.now()), 5000);
  else {
    let drawn = 0;
    const frame = (now: number) => {
      if (seen && now - drawn > 30) draw((drawn = now));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  setInterval(() => {
    if (picked !== null) return;
    hour.turn(hourNow(), true);
    sky();
  }, 30_000);
  // The temperature, if the weather service answers. The screen is fine without it
  fetch(WEATHER_URL, { signal: AbortSignal.timeout(6000) })
    .then((response) => response.json())
    .then(({ current }) => {
      if (typeof current?.temperature_2m !== 'number') return;
      temperature = `${Math.round(current.temperature_2m)}°`;
      if (still) draw(performance.now());
    })
    .catch(() => {});
}
