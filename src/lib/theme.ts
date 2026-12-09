import { writable } from 'svelte/store';

// Light or dark theme; app.html applies the saved one before first paint
export const darkMode = writable(false);

// A colour token from app.css (stored as "R G B") as a hex code, for code that can't read CSS
// variables (confetti, the browser bar colour). Falls back when the token is missing.
export function tokenHex(name: string, fallback = '#000000', el: Element = document.documentElement): string {
  const parts = getComputedStyle(el).getPropertyValue(`--${name}`).trim().split(/\s+/).map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return fallback;
  return '#' + parts.map(n => n.toString(16).padStart(2, '0')).join('');
}

export function applyTheme(dark: boolean) {
  darkMode.set(dark);
  document.documentElement.classList.toggle('dark', dark);
  // The page background of the theme just applied
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokenHex('gallery', dark ? '#1c1d1f' : '#f5f0e1'));
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

// Sets the store from the class app.html already put on the document
export function syncThemeFromDocument() {
  darkMode.set(document.documentElement.classList.contains('dark'));
}
