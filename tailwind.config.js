/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#111B1C',
        'obsidian-light': '#182526',
        'obsidian-elevated': '#203032',
        'doom-emerald': '#182526',
        'doom-deep': '#142021',
        'armour-green': '#26383A',
        'arc-cyan': '#8CE6AE',
        'mint-glow': '#B8F5CE',
        'mint-deep': '#86E4AC',
        'ink-dark': '#0C1B18',
        'asgard-gold': '#8CE6AE',
        'stark-crimson': '#E55A54',
        titanium: '#8A9B9A',
        'titanium-bright': '#F3F6F5',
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
        'emerald-glow': '0 6px 20px rgba(0, 0, 0, 0.28)',
        'crimson-glow': 'none',
      },
    },
  },
  plugins: [],
};
