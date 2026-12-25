/**
 * The sky's themes (GrainSky): the colourings of its clouds, all taken from Bengaluru. The
 * visitor picks one from the sparkles on the clouds (SkyThemes). Each theme's clouds are
 * pictures painted by scripts/render-sky.mjs, in public/images/sky/<id>/; its sky colours are
 * in GrainSky's styles. Keep the three in step.
 */
export interface SkyTheme {
  id: string;
  name: string;
  /** The clouds' body, lit band and lit top, for the picker's swatch */
  swatch: [string, string, string];
}

export const skyThemes: SkyTheme[] = [
  { id: 'tabebuia', name: 'Tabebuia', swatch: ['#a3195b', '#ff7eb0', '#ffe9a8'] },
  { id: 'jacaranda', name: 'Jacaranda', swatch: ['#46309c', '#9d86f0', '#f3e6ff'] },
  { id: 'monsoon', name: 'Monsoon', swatch: ['#1d4a52', '#5fa3a0', '#e4f0da'] },
  { id: 'coffee', name: 'Filter coffee', swatch: ['#5b2c16', '#bb7440', '#f8e6c8'] },
  { id: 'streetlight', name: 'Streetlight', swatch: ['#84300c', '#ff9a2b', '#ffe88a'] },
];

/** The theme shown until a visitor picks another */
export const DEFAULT_SKY = 'tabebuia';

/** Where a theme's cloud pictures are */
export const skyFolder = (id: string) => `/images/sky/${id}/`;
