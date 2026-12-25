/**
 * Who the site is about, in one place. Change it here and every page, the share tags and the
 * breadcrumb follow.
 */
export const PERSON = {
  name: 'Shreyas H Karanth',
  role: 'Product manager, ex-engineer',
  city: 'Bengaluru, India',
  timeZone: 'Asia/Kolkata',
  coordinates: { latitude: 12.97, longitude: 77.59 },
} as const;

/** Where to reach him: only addresses he has published himself */
export const LINKS = [
  { href: 'https://www.linkedin.com/in/shreyas-h-karanth/', label: 'LinkedIn', brand: 'linkedin' },
  { href: 'https://medium.com/@shreyaskaranth', label: 'Medium', brand: 'medium' },
  { href: 'https://x.com/shreyas94', label: 'X', brand: 'x' },
];

/** The notes he counted in January 2020: the sky has a star for each */
export const NOTES = 1150;

/**
 * False since Shreyas said yes. Set it back to true to hide the site again: while it's true, search engines are
 * asked to leave the site alone.
 */
export const DRAFT = false;
