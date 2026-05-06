/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'bg-primary': '#0a0a0f',
        'bg-secondary': '#13131a',
        'bg-card': '#1a1a24',
        'accent-red': '#dc2626',
        'accent-red-light': '#ef4444',
        'accent-gold': '#f59e0b',
        'text-primary': '#f1f5f9',
        'text-secondary': '#94a3b8',
        'border-color': '#2d2d3d',
      },
    },
  },
  plugins: [],
};
