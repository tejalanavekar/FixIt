/** @type {import('tailwindcss').Config} */

// Debugger colours come from CSS variables in src/index.css.
// "rgb(var(--x) / <alpha-value>)" lets opacity helpers work too, e.g. bg-ok/20.
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: token('canvas'),
        panel: token('panel'),
        panel2: token('panel2'),
        ink: token('ink'),
        mute: token('mute'),
        line: token('line'),
        err: token('err'),
        ok: token('ok'),
        ed: token('ed'),
        'ed-line': token('ed-line'),
        'ed-ink': token('ed-ink'),
        'ed-mute': token('ed-mute'),
        accent: 'var(--fixit-accent)',
      },
      fontFamily: {
        display: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
}
