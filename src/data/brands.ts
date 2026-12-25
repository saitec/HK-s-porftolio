/**
 * Brands and tools that get their logo next to their name when written in a sentence.
 * Logos come from Simple Icons (CC0) by slug, or from a local image for the ones it
 * doesn't carry. A markdown link is matched by where it points (`sites`), a bolded
 * name by what it says (`names`); a component can ask for one by key.
 */
import * as icons from 'simple-icons';

interface Brand {
  /** Simple Icons slug */
  icon?: string;
  /** A local image, for a logo Simple Icons doesn't have */
  image?: string;
  /** Or its mark as an SVG path (24×24) and colour, for one Simple Icons has dropped */
  path?: string;
  hex?: string;
  /** Host plus optional path prefix, without www. */
  sites?: string[];
  /** Names as written, lowercase, version numbers left off */
  names?: string[];
}

export const BRANDS: Record<string, Brand> = {
  linkedin: {
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
    hex: '0A66C2',
    sites: ['linkedin.com'],
  },
  medium: { path: 'M13.54 12a6.8 6.8 0 0 1-6.77 6.82A6.8 6.8 0 0 1 0 12a6.8 6.8 0 0 1 6.77-6.82A6.8 6.8 0 0 1 13.54 12zM20.96 12c0 3.54-1.51 6.42-3.38 6.42S14.19 15.54 14.19 12s1.52-6.42 3.39-6.42S20.96 8.46 20.96 12M24 12c0 3.17-.53 5.75-1.19 5.75s-1.19-2.58-1.19-5.75.53-5.75 1.19-5.75S24 8.83 24 12z', hex: '000000', sites: ['medium.com'], names: ['medium'] },
  x: { icon: 'x', sites: ['x.com', 'twitter.com'] },
  evernote: { icon: 'evernote', sites: ['evernote.com'], names: ['evernote'] },
  notion: { icon: 'notion', sites: ['notion.com', 'notion.so'], names: ['notion'] },
  github: { icon: 'github', sites: ['github.com'], names: ['github'] },
  githubpages: { icon: 'github', sites: ['pages.github.com'], names: ['github pages'] },
  astro: { icon: 'astro', sites: ['astro.build'], names: ['astro'] },
  react: { icon: 'react', sites: ['react.dev'], names: ['react'] },
  tailwindcss: { icon: 'tailwindcss', sites: ['tailwindcss.com'], names: ['tailwind css', 'tailwind'] },
};

const bySlug = new Map(
  Object.values(icons as Record<string, unknown>)
    .filter((v): v is { slug: string; path: string; hex: string; title: string } => !!v && typeof v === 'object' && 'slug' in v)
    .map((icon) => [icon.slug, icon]),
);

/** A logo, ready to draw: an SVG path in a colour that holds up on black, or an image */
export type Logo = { kind: 'svg'; path: string; color: string } | { kind: 'image'; src: string };

/**
 * Brand colours as they are, unless they'd vanish on black: near-greys take the text's
 * colour, dark hues are lifted to a readable lightness and keep their hue.
 */
function legible(hex: string): string {
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (Math.max(r, g, b) - Math.min(r, g, b) < 48) return 'currentColor';
  return `oklch(from #${hex} max(l, 0.68) c h)`;
}

export function logoFor(key: string): Logo | undefined {
  const brand = BRANDS[key];
  if (!brand) return undefined;
  if (brand.image) return { kind: 'image', src: brand.image };
  if (brand.path) return { kind: 'svg', path: brand.path, color: legible(brand.hex ?? '000000') };
  const icon = brand.icon && bySlug.get(brand.icon);
  return icon ? { kind: 'svg', path: icon.path, color: legible(icon.hex) } : undefined;
}

/**
 * A brand's mark in its own colour, unchanged, for a sticker on light paper (the scrapbook):
 * by its key here, or by any Simple Icons slug
 */
export function markFor(key: string): Logo | undefined {
  const brand = BRANDS[key];
  if (brand?.image) return { kind: 'image', src: brand.image };
  if (brand?.path) return { kind: 'svg', path: brand.path, color: `#${brand.hex ?? '000000'}` };
  const icon = bySlug.get(brand?.icon ?? key);
  return icon ? { kind: 'svg', path: icon.path, color: `#${icon.hex}` } : undefined;
}

// Longest prefix first, so github.com/features/copilot wins over github.com
const SITES = Object.entries(BRANDS)
  .flatMap(([key, b]) => (b.sites ?? []).map((site) => [site, key] as const))
  .sort((a, b) => b[0].length - a[0].length);

/** The brand a URL belongs to, if any */
export function brandForUrl(href: string): string | undefined {
  let url: URL;
  try {
    url = new URL(href.includes('://') ? href : `https://${href}`);
  } catch {
    return undefined;
  }
  const where = url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, '');
  return SITES.find(([site]) => where === site || where.startsWith(`${site}/`))?.[1];
}

/** The brand a name refers to, if any ("React 19" and "Tailwind CSS v4" count) */
export function brandForName(name: string): string | undefined {
  const plain = name.trim().toLowerCase().replace(/\s+v?\d+(\.\d+)*$/, '');
  return Object.entries(BRANDS).find(([, b]) => b.names?.includes(plain))?.[0];
}
