/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { cairo: ['Cairo', 'system-ui', 'sans-serif'] },
      colors: { void: '#04070f', ice: '#8fd7ff', amber: '#ffb648' },
    },
  },
  plugins: [],
};
