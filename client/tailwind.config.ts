import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#171717', muted: '#747474', accent: '#713B43', line: '#EAEAEA', surface: '#F7F7F7' },
      fontFamily: { serif: ['"Bodoni Moda"', 'Didot', '"Times New Roman"', 'serif'], sans: ['Inter', '"Helvetica Neue"', 'Arial', 'sans-serif'] },
      letterSpacing: { wordmark: '0.34em', nav: '0.18em' },
    },
  },
  plugins: [],
} satisfies Config;
