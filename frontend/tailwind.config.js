/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070b12',
          900: '#0b111b',
          850: '#0e1622',
          800: '#111a28',
          750: '#162234',
          700: '#1b2737',
        },
        line: {
          DEFAULT: '#1f2d40',
          strong: '#2c3e56',
        },
        accent: {
          DEFAULT: '#22d3ee',
          strong: '#0ea5e9',
          dim: '#67e8f9',
        },
        ok: {
          DEFAULT: '#34d399',
          dim: '#6ee7b7',
        },
        warn: {
          DEFAULT: '#fbbf24',
          dim: '#fcd34d',
        },
        danger: {
          DEFAULT: '#f87171',
          dim: '#fca5a5',
        },
        severity: {
          critical: '#f43f5e',
          high: '#fb7185',
          medium: '#fbbf24',
          low: '#34d399',
          info: '#38bdf8',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'PingFang SC',
          'Microsoft YaHei',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'JetBrains Mono',
          'Consolas',
          'Liberation Mono',
          'monospace',
        ],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(34,211,238,0.25), 0 0 24px rgba(34,211,238,0.18)',
        'glow-danger': '0 0 0 1px rgba(244,63,94,0.3), 0 0 24px rgba(244,63,94,0.15)',
        panel: '0 8px 30px rgba(0,0,0,0.35)',
      },
    },
  },
  plugins: [],
};
