/** Where the light comes from at any hour. The device and the clouds both ask here, so they agree */
export type RGB = [number, number, number];
export interface Light {
  yaw: number; pitch: number;
  key: number; rim: number; fill: number; env: number;
  warm: RGB; cool: RGB; under: RGB;
  /** 1 at night: how much the lamps and the screen have to do */
  dark: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The sun is up from six to six, and the moon does the other half */
export function skyAt(hour: number) {
  hour %= 24;
  const day = hour >= 6 && hour < 18;
  const t = ((hour - (day ? 6 : 18) + 24) % 24) / 12;
  return { day, t, up: Math.sin(t * Math.PI) };
}

export function lightAt(hour: number): Light {
  const { day, t, up } = skyAt(hour);
  const yaw = (t - 0.5) * 2.1;
  if (day) {
    const high = Math.sqrt(up);
    return { yaw, pitch: 0.3 + 0.62 * up, key: 0.7 + 0.08 * up, rim: 0.42, fill: 0.1, env: 0.34 + 0.1 * up, warm: blend([1, 0.5, 0.24], [1, 0.95, 0.88], high), cool: [0.86, 0.92, 1], under: blend([0.42, 0.2, 0.12], [0.5, 0.5, 0.52], high), dark: 1 - high };
  }
  return { yaw, pitch: 0.45 + 0.4 * up, key: 0.3, rim: 0.75, fill: 0.1, env: 0.15, warm: [0.66, 0.77, 1], cool: [0.5, 0.65, 1], under: [0.05, 0.07, 0.12], dark: 1 };
}

/** Moves one light part of the way to another. True once it has arrived */
export function approach(from: Light, to: Light, by: number) {
  let left = 0;
  const step = (a: number, b: number) => {
    left = Math.max(left, Math.abs(b - a));
    return mix(a, b, by);
  };
  for (const k of ['yaw', 'pitch', 'key', 'rim', 'fill', 'env', 'dark'] as const) from[k] = step(from[k], to[k]);
  for (const k of ['warm', 'cool', 'under'] as const) from[k] = from[k].map((v, i) => step(v, to[k][i])) as RGB;
  return left < 0.004;
}
