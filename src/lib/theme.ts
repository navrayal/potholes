import { writable } from 'svelte/store';

// Light or dark theme; app.html applies the saved one before first paint
export const darkMode = writable(false);

export function applyTheme(dark: boolean) {
  darkMode.set(dark);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#12100e' : '#faf7f2');
  localStorage.setItem('theme', dark ? 'dark' : 'light');
}

// Sets the store from the class app.html already put on the document
export function syncThemeFromDocument() {
  darkMode.set(document.documentElement.classList.contains('dark'));
}
