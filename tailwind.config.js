/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        selah: {
          primary: '#1C252C',
          secondary: '#3F5E54',
          accent: '#C58B2A',
          bgStart: '#FAF8F5',
          bgEnd: '#F2EFE9',
          surface: '#FFFFFF',
          border: '#E5E0D5',
          stone: '#E6E1D6',
          link: '#2B5B6C',
          muted: '#646E78',
          // Added for accessibility: input outlines need 3:1 contrast, error text needs 4.5:1.
          control: '#85806F',
          danger: '#B3261E',
        },
      },
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      backgroundImage: {
        'selah-gradient': 'linear-gradient(180deg, #FAF8F5 0%, #F2EFE9 100%)',
      },
      keyframes: {
        sweep: {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(100%)' },
        },
      },
      animation: {
        sweep: 'sweep 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
