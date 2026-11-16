import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#050505',
        ivory: '#F4EFE6',
        'gold-muted': '#8C7448',
        gold: '#C9A96E',
        'gold-light': '#E6D2AE',
        moss: '#1C241C',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Cormorant Garamond', 'Georgia', 'serif'],
        sans: [
          'ui-sans-serif',
          '-apple-system',
          'Segoe UI',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      letterSpacing: {
        luxury: '0.32em',
      },
      backgroundImage: {
        'radial-vignette':
          'radial-gradient(ellipse at center, rgba(5,5,5,0) 38%, rgba(5,5,5,0.55) 78%, rgba(5,5,5,0.92) 100%)',
      },
    },
  },
  plugins: [],
};

export default config;
