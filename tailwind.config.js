/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0B0D0F',
        'obsidian-light': '#14181B',
        'obsidian-elevated': '#1E2328',
        'doom-emerald': '#14181B',
        'doom-deep': '#0F1215',
        'armour-green': '#1E2328',
        'arc-cyan': '#9CC8BA',
        'mint-glow': '#9CC8BA',
        'mint-deep': '#85B5A6',
        'ink-dark': '#0B0D0F',
        'asgard-gold': '#9CC8BA',
        'stark-crimson': '#D95F5F',
        titanium: '#838D96',
        'titanium-bright': '#FFFFFF',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'arc-glow': 'none',
        'mint-glow': 'none',
        'gold-glow': 'none',
        'emerald-glow': 'none',
        'crimson-glow': 'none',
      },
    },
  },
  plugins: [],
};
