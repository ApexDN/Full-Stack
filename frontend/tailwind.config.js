/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],

  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#15121B',
          purple: '#7D39EB',
          lime: '#C5FE32',
        },
      },

      fontFamily: {
        heading: ['Outfit', 'sans-serif'],
        body: ['Hanken Grotesk', 'sans-serif'],
        mono: ['Geist Mono', 'monospace'],
      },
    },
  },

  plugins: [],
};