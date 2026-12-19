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
          950: '#050a12',
          900: '#0e1622',
          850: '#0a1420',
          800: '#121a28',
          750: '#182438',
          700: '#1b2737',
        },
        line: {
          DEFAULT: '#16324a',
          strong: '#20466b',
        },
        accent: {
          DEFAULT: '#38d8ff',
          strong: '#2f7dff',
          dim: '#7ee7ff',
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
          DEFAULT: '#ff5f6d',
          dim: '#ff8a94',
        },
        severity: {
          critical: '#ff5f6d',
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
