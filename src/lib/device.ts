/**
 * What the device does: its screen, knobs, speaker, keys, sound, and the sky behind it. How it
 * looks as a solid thing is in solid.ts, which loads later and only where there's a graphics card
 * for it. Everything here works without it.
 */
import { PERSON } from '@/data/site';
import { CHAPTERS } from '@/data/chapters';
import { approach, lightAt, skyAt } from './light';
import { textWidth, write, type Plot } from './pixels';
import { startSky } from './sky';
import type { Pose } from './solid';

const WEATHER_URL = `https://api.open-meteo.com/v1/forecast?latitude=${PERSON.coordinates.latitude}&longitude=${PERSON.coordinates.longitude}&current=temperature_2m&timezone=${encodeURIComponent(PERSON.timeZone)}`;
const PITCH = 3;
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

/** Software graphics would draw the solid device far too slowly to be worth it */
function hasGraphics() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render/i.test(name);
}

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

  // ---------- How everything stands, for the solid device to follow ----------
  const pose: Pose = { wind: 0, hour: 0, sound: false, down: new Set(), over: -1, reading: -1, light: lightAt(hourNow()), lean: [0, 0] };
  let poke = () => {};

  // ---------- The sky: the sun is up from six to six, the moon does the other half ----------
  const cloudLight = lightAt(hourNow());
  const relight = startSky(cloudLight);
  let turningLight = false;
  const follow = () => {
    turningLight = !approach(cloudLight, pose.light, still ? 1 : 0.16);
    relight();
    if (turningLight) requestAnimationFrame(follow);
  };
  const sky = () => {
    const hour = picked ?? hourNow();
    const { day, t, up } = skyAt(hour);
    stage.style.setProperty('--t', t.toFixed(4));
    stage.style.setProperty('--up', up.toFixed(4));
    stage.dataset.sky = day ? 'day' : 'night';
    pose.light = lightAt(hour);
    if (!turningLight) follow();
    poke();
  };
  const clouds = [...stage.querySelectorAll<HTMLElement>('[data-cloud]')];
  const blow = () => clouds.forEach((cloud) => cloud.getAnimations().forEach((a) => (a.playbackRate = wind / 3)));

  // ---------- The screen ----------
  const screen = find<HTMLCanvasElement>('[data-screen]');
  const ink = screen.getContext('2d')!;
  let cols = 0;
  let rows = 0;
  const size = () => {
    const scale = Math.max(1, Math.round(devicePixelRatio));
    cols = Math.floor(screen.clientWidth / PITCH);
    rows = Math.floor(screen.clientHeight / PITCH);
    screen.width = screen.clientWidth * scale;
    screen.height = screen.clientHeight * scale;
    ink.setTransform(scale, 0, 0, scale, 0, 0);
  };
  const plot: Plot = (x, y, accent) => {
    ink.fillStyle = accent ? '#ff7a3d' : '#a6ffc9';
    ink.fillRect(x * PITCH, y * PITCH, PITCH - 0.5, PITCH - 0.5);
  };
  const draw = (now: number) => {
    ink.clearRect(0, 0, screen.clientWidth, screen.clientHeight);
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
    write(plot, line, 0, rows - 8, 1, fresh && now - said < 1600);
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
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-checked') !== 'true';
    sound.setAttribute('aria-checked', String(on));
    pose.sound = on;
    poke();
    if (on) audio ??= new AudioContext();
    if (on) void audio?.resume();
    say(on ? 'sound on' : 'sound off');
    beep(12);
  });

  // ---------- Keys ----------
  device.querySelectorAll<HTMLAnchorElement>('[data-key]').forEach((key) => {
    const at = Number(key.dataset.key);
    const over = (is: boolean) => () => {
      if (is) say(key.dataset.title!);
      pose.over = is ? at : -1;
      poke();
    };
    const press = (is: boolean) => () => {
      if (is === pose.down.has(at)) return;
      pose.down[is ? 'add' : 'delete'](at);
      poke();
    };
    key.addEventListener('pointerenter', (event) => event.pointerType !== 'touch' && over(true)());
    key.addEventListener('focus', () => key.matches(':focus-visible') && over(true)());
    for (const end of ['pointerleave', 'blur']) key.addEventListener(end, over(false));
    key.addEventListener('pointerdown', press(true));
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) key.addEventListener(end, press(false));
    key.addEventListener('click', () => {
      say(key.dataset.title!);
      beep(SCALE[at]);
    });
  });
  // 1 to 8 on a keyboard press the same keys, unless someone is typing or holding a modifier
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !/^[1-8]$/.test(event.key)) return;
    const key = device.querySelector<HTMLAnchorElement>(`[data-key="${Number(event.key) - 1}"]`)!;
    key.dataset.down = '';
    pose.down.add(Number(event.key) - 1);
    poke();
    setTimeout(() => {
      delete key.dataset.down;
      pose.down.delete(Number(event.key) - 1);
      poke();
    }, 140);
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
    say(`note ${note.toLocaleString('en')} of 1,150`);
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
    const turn = (next: number, silent = false) => {
      const before = value;
      value = clamp(next, min, max);
      const turned = -135 + ((value - min) / (max - min)) * 270;
      cap.style.setProperty('--turn', `${turned}deg`);
      pose[name] = turned;
      poke();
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
    return value % 24 >= 6 && value % 24 < 18 ? 'sun' : 'moon';
  });
  hour.cap.addEventListener('dblclick', () => {
    picked = null;
    hour.turn(hourNow(), true);
    sky();
    say('now');
  });

  // ---------- The chapter being read: its lamp is lit here and on the little row of keys ----------
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  const chapters = CHAPTERS.map(({ id }) => document.getElementById(id)).filter((el) => el !== null);
  const read = () => {
    const line_ = innerHeight * 0.45;
    const at = chapters.findLastIndex((chapter) => chapter.getBoundingClientRect().top < line_);
    if (at === pose.reading) return;
    pose.reading = at;
    poke();
    dock?.querySelectorAll('a').forEach((key, i) => key.toggleAttribute('aria-current', i === at));
  };
  addEventListener('scroll', read, { passive: true });
  if (dock) new IntersectionObserver(([entry]) => dock.toggleAttribute('data-out', !entry.isIntersecting && entry.boundingClientRect.top < 0)).observe(device);

  // ---------- It leans a little towards the pointer ----------
  if (!still && matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', (event) => {
      // Not while a knob is being turned
      if (event.buttons) return;
      const box = stage.getBoundingClientRect();
      pose.lean = [((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1];
      poke();
    });
    stage.addEventListener('pointerleave', () => {
      pose.lean = [0, 0];
      poke();
    });
  }

  // ---------- Go ----------
  read();
  sky();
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
  // The solid device, once the page itself is ready
  const solid = async () => {
    try {
      if (hasGraphics()) poke = await (await import('./solid')).solidify(device, stage, pose, still);
    } catch (error) {
      console.warn('The device stays flat:', error);
    }
  };
  if (document.readyState === 'complete') void solid();
  else addEventListener('load', () => void solid());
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
