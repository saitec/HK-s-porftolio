/**
 * Light or dark. The page always starts light, whatever the computer is set to; the visitor can
 * switch, and the switch is remembered. The first line of this runs in the page's head
 * (BaseHead.astro), so the right one is there before anything is drawn.
 */
const root = document.documentElement;
const listeners: ((dark: boolean) => void)[] = [];

export const isDark = () => root.dataset.theme === 'dark';
export const onTheme = (tell: (dark: boolean) => void) => void listeners.push(tell);

const announce = () => {
  const dark = isDark();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#faf9fb');
  document.querySelectorAll('[data-theme-switch]').forEach((button) => button.setAttribute('aria-checked', String(dark)));
  listeners.forEach((tell) => tell(dark));
};

/** keep: remember it for next time */
export function setTheme(dark: boolean, keep = false) {
  root.dataset.theme = dark ? 'dark' : 'light';
  try {
    if (keep) localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {}
  announce();
}

export function startTheme() {
  announce();
  document.querySelectorAll('[data-theme-switch]').forEach((button) => button.addEventListener('click', () => setTheme(!isDark(), true)));
}
