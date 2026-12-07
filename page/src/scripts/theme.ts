import { track } from '@/scripts/analytics';

export type Theme = 'light' | 'dark';
const THEME_KEY = 'kairo-theme';

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Mirrors the theme on every toggle: aria-label of buttons, aria-checked of switches. */
function syncControls(theme: Theme): void {
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((el) => {
    if (el.getAttribute('role') === 'switch') {
      el.setAttribute('aria-checked', String(theme === 'dark'));
    } else {
      const label = theme === 'dark' ? el.dataset.labelLight : el.dataset.labelDark;
      if (label) el.setAttribute('aria-label', label);
    }
  });
}

export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the theme lasts for this page view only.
  }
  syncControls(theme);
}

export function initTheme(): void {
  syncControls(current());
  document.querySelectorAll<HTMLElement>('[data-theme-toggle]').forEach((el) =>
    el.addEventListener('click', () => {
      const next: Theme = current() === 'dark' ? 'light' : 'dark';
      setTheme(next);
      track('theme_change', { to: next, location: el.dataset.themeLocation ?? '' });
    }),
  );
}
