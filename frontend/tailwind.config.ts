import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: { colors: { ink: '#17243d', paper: '#f4f6f8', signal: '#4f46e5' }, fontFamily: { sans: ['Inter', 'sans-serif'] } } },
  plugins: [],
} satisfies Config;
