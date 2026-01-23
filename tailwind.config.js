/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cinzel', 'serif'], 
        serif: ['Crimson Text', 'serif'],
      },
    },
  },
  plugins: [],
}