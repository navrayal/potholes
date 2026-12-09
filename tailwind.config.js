/** @type {import('tailwindcss').Config} */

// Colours come from CSS variables in app.css, so light and dark share every class
const themed = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        gallery: themed('gallery'),
        card: themed('card'),
        raised: themed('raised'),
        ink: { DEFAULT: themed('ink'), 2: themed('ink-2'), 3: themed('ink-3') },
        // sign fills shapes; sign-ink is the shade for yellow-family text on light backgrounds
        sign: { DEFAULT: themed('sign'), light: themed('sign-light'), ink: themed('sign-ink') },
        // Road colours stay the same in both themes (see app.css)
        tar: themed('tar'),
        road: { DEFAULT: themed('road'), raised: themed('road-raised'), line: themed('road-line') },
        chalk: themed('chalk')
      },
      fontFamily: {
        // The families themselves live in app.css (--font-body, --font-display)
        sans: ['var(--font-body)'],
        display: ['var(--font-display)'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
