/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  safelist: [
    'bg-sky-500',
    'text-sky-500',
    'bg-white',
    'bg-sky-50',
    'rounded-3xl',
    'p-8',
    'min-h-screen',
    'bg-brand',
    'bg-page-bg'
  ],
  theme: {
    extend: {
      colors: {
        brand: "#0EA5E9",
        "page-bg": "#0284C7",
        primary: {
          DEFAULT: "#0EA5E9", // Sky-500
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#38BDF8", // Sky-400
          foreground: "#FFFFFF",
        },
        background: "#F0F9FF", // Sky-50
        surface: "#FFFFFF",
        text: {
          primary: "#0C4A6E", // Sky-900
          secondary: "#7DD3FC", // Sky-300
        }
      }
    },
  },
  plugins: [],
}
