export type Hue = 'orange' | 'red' | 'green' | 'cobalt' | 'aluminium' | 'yellow';

/** The hue for a pathname: its top-level section, falling back to the home hue. */
export function hueForPath(pathname: string): Hue {
  return pathname.includes('/thinking') ? 'yellow' : 'orange';
}
