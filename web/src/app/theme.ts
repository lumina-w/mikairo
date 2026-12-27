import { useSyncExternalStore } from 'react';
import type { components } from '@/shared/api/schema.gen';

export type ThemePreference = components['schemas']['Theme'];

const THEME_KEY = 'kairo.theme';

/** Applies `data-theme` on <html> (no attribute = follow the OS) and remembers it for the next first paint. */
export function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* Storage unavailable: the theme applies to this session only. */
  }
}

export function storedTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

const darkDevice = () => window.matchMedia('(prefers-color-scheme: dark)');

function onDeviceTheme(notify: () => void): () => void {
  const query = darkDevice();
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

/** The theme on screen: the preference, or the one of the device while it is `system`. */
export function useShownTheme(preference: ThemePreference): 'light' | 'dark' {
  const deviceIsDark = useSyncExternalStore(onDeviceTheme, () => darkDevice().matches);
  if (preference !== 'system') return preference;
  return deviceIsDark ? 'dark' : 'light';
}
