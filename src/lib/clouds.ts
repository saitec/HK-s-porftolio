/**
 * Clouds as flat shapes: a flat base, round tops, and black lines cut across them that get
 * thicker towards the base. That is all the shading there is, so the edges stay sharp at any
 * size. Each puff is [x, radius, how far its centre is above the base].
 */
type Puff = [x: number, r: number, up: number];

export interface Cloud {
  width: number;
  height: number;
  puffs: Puff[];
}

export const CLOUDS: Record<'big' | 'long' | 'small' | 'tall', Cloud> = {
  big: { width: 520, height: 220, puffs: [[52, 52, 0], [112, 66, 34], [196, 88, 82], [292, 104, 112], [380, 78, 66], [446, 58, 24], [478, 42, 0]] },
  long: { width: 620, height: 150, puffs: [[40, 40, 0], [98, 52, 22], [172, 62, 44], [250, 80, 68], [338, 60, 40], [412, 70, 52], [498, 52, 26], [566, 46, 6], [590, 30, 0]] },
  small: { width: 250, height: 112, puffs: [[30, 30, 0], [72, 40, 22], [126, 58, 52], [178, 42, 26], [220, 30, 0]] },
  tall: { width: 360, height: 236, puffs: [[44, 44, 0], [92, 58, 42], [148, 74, 96], [206, 88, 146], [262, 66, 76], [310, 48, 20], [322, 38, 0]] },
};

/** The lines cut out of a cloud: y from the top and thickness, thin first */
export function cuts({ height }: Cloud) {
  const from = height * 0.46;
  const count = Math.round(height / 17);
  return Array.from({ length: count }, (_, i) => {
    const t = i / count;
    return { y: from + (height - from) * t, h: 0.8 + t * t * 7.5 };
  });
}

/** The modelled clouds (scripts/render-clouds.mjs): room left round each shape, in its own units, and how wide the pictures are */
export const SPRITE = { pad: 12, pixels: { big: 1000, long: 1280, small: 380, tall: 640 } as Record<keyof typeof CLOUDS, number> };
