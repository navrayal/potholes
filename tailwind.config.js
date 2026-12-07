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
        // sign fills shapes; sign-ink is the shade for small orange text
        sign: { DEFAULT: themed('sign'), light: themed('sign-light'), ink: themed('sign-ink') }
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque Variable"', '"Inter Variable"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
