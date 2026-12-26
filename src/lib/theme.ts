/**
 * Light or dark: whatever the computer says, until the visitor picks. The first line of this runs
 * in the page's head (BaseHead.astro), so the right one is there before anything is drawn.
 */
const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const listeners: ((dark: boolean) => void)[] = [];

export const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);
export const onTheme = (tell: (dark: boolean) => void) => void listeners.push(tell);

const announce = () => {
  const dark = isDark();
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', dark ? '#000000' : '#faf9fb'));
  document.querySelectorAll('[data-theme-switch]').forEach((button) => button.setAttribute('aria-checked', String(dark)));
  listeners.forEach((tell) => tell(dark));
};

/** keep: remember it for next time */
export function setTheme(dark: boolean, keep = false) {
  if (dark !== isDark()) root.dataset.theme = dark ? 'dark' : 'light';
  try {
    if (keep) localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {}
  announce();
}

export function startTheme() {
  announce();
  system.addEventListener('change', announce);
  document.querySelectorAll('[data-theme-switch]').forEach((button) => button.addEventListener('click', () => setTheme(!isDark(), true)));
}
