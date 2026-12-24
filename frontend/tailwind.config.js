/** Every value here points at a token in src/index.css, so a color, size or speed is changed in one place. */
const token = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: { sm: '560px', md: '768px', lg: '1120px', xl: '1320px' },
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      white: token('white'),
      paper: token('paper'),
      linen: token('linen'),
      oat: token('oat'),
      ink: { DEFAULT: token('ink'), 2: token('ink-2'), 3: token('ink-3') },
      line: { DEFAULT: token('line'), 2: token('line-2') },
      mark: { DEFAULT: token('mark'), 2: token('mark-2') },
      clay: { DEFAULT: token('clay'), text: token('clay-text') },
      bad: token('bad'),
    },
    // Six sizes. Body text is 15px, or 16px under a finger, and nothing is smaller than 12px.
    fontSize: {
      12: ['0.75rem', '1.125rem'],
      13: ['0.8125rem', '1.375rem'],
      body: [token('body'), '1.625rem'],
      20: ['1.25rem', '1.875rem'],
      28: ['1.75rem', '2.5rem'],
      40: ['2.5rem', '3.375rem'],
    },
    fontWeight: { normal: '400', medium: '500' },
    fontFamily: { serif: token('serif'), sans: token('sans'), mono: token('mono') },
    borderRadius: { none: '0', DEFAULT: token('radius'), full: '9999px' },
    transitionDuration: { DEFAULT: token('quick'), slow: token('slow') },
    transitionTimingFunction: { DEFAULT: token('ease') },
    boxShadow: { none: 'none', float: token('float') },
    extend: {},
  },
  plugins: [],
};
