/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Editorial Emerald-Teal Luxury Palette (mapped cleanly to existing semantic slots too)
        obsidian: '#061816',
        'obsidian-light': '#0B2B26',
        'obsidian-elevated': '#0F332D',
        'doom-emerald': '#123B34',
        'doom-deep': '#08201D',
        'armour-green': '#1E5247',
        'arc-cyan': '#34D399',        // Positive / Completed / Luminous Emerald Accent
        'mint-glow': '#A7F3D0',       // Mint Highlight
        'mint-deep': '#6EE7B7',       // Mint Gradient End
        'ink-dark': '#06211D',        // Dark Obsidian Text on Mint Hero Card
        'asgard-gold': '#D8B27C',     // Warm Champagne / Copper-Gold Accent
        'stark-crimson': '#E05252',   // Warning / Crimson
        titanium: '#8EB0A8',          // Muted Secondary Text
        'titanium-bright': '#ECFAF6', // Crisp Primary Editorial Text
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'arc-glow': '0 10px 30px rgba(52, 211, 153, 0.22)',
        'mint-glow': '0 14px 36px rgba(110, 231, 183, 0.24)',
        'gold-glow': '0 8px 24px rgba(216, 178, 124, 0.24)',
        'emerald-glow': '0 12px 32px rgba(6, 24, 22, 0.65)',
        'crimson-glow': '0 8px 24px rgba(224, 82, 82, 0.25)',
      },
    },
  },
  plugins: [],
};
