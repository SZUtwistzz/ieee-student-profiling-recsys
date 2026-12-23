/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: '#FAF9F5',
        linen: '#F4F3EC',
        oat: '#EFECE3',
        ivory: '#FFFFFF',
        ink: {
          DEFAULT: '#141413',
          secondary: '#5E5D59',
          muted: '#87867F',
        },
        line: {
          DEFAULT: '#E8E6DC',
          strong: '#D6D3C7',
        },
        clay: {
          DEFAULT: '#D97757',
          hover: '#C46345',
          soft: '#FAF0EB',
          border: '#EED2C6',
        },
        sage: {
          DEFAULT: '#3D6B59',
          soft: '#EEF4F1',
          border: '#D3E3DB',
        },
        ochre: {
          DEFAULT: '#9A6B2F',
          soft: '#FBF5EB',
          border: '#ECE0CA',
        },
        rust: {
          DEFAULT: '#A8443A',
          soft: '#FBEFEE',
          border: '#EED4D2',
        },
      },
      fontFamily: {
        serif: ['"Newsreader"', '"Noto Serif SC"', '"Songti SC"', 'Georgia', 'serif'],
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Hiragino Sans GB"', 'sans-serif'],
        mono: ['"SF Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      boxShadow: {
        hairline: '0 1px 2px rgba(20, 20, 19, 0.04)',
        drawer: '-8px 0 32px rgba(20, 20, 19, 0.08)',
        toast: '0 6px 20px rgba(20, 20, 19, 0.12)',
      },
    },
  },
  plugins: [],
};
