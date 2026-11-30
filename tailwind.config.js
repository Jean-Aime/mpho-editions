/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'ui-serif', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        volcanic: {
          950: '#0C1713',
          900: '#12241E',
          800: '#1B362D',
          700: '#2E5244',
        },
        brass: {
          300: '#E5C99B',
          500: '#C8A26A',
        },
        mist: '#F5F3EE',
      },
      keyframes: {
        'spin-slow': {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '0.35' },
          '50%': { opacity: '0.8' },
        },
        'scroll-cue': {
          '0%': { transform: 'translateY(-4px)', opacity: '0' },
          '40%': { opacity: '1' },
          '100%': { transform: 'translateY(12px)', opacity: '0' },
        },
      },
      animation: {
        'spin-slow': 'spin-slow 24s linear infinite',
        'spin-orbit': 'spin-slow 12s linear infinite',
        'pulse-soft': 'pulse-soft 6s ease-in-out infinite',
        'scroll-cue': 'scroll-cue 2.2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
