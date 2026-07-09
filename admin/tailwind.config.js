/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontSize: {
        'xs':   ['0.76rem',  { lineHeight: '1.1rem' }],
        'sm':   ['0.88rem',  { lineHeight: '1.35rem' }],
        'base': ['1rem',     { lineHeight: '1.6rem' }],
        'lg':   ['1.12rem',  { lineHeight: '1.75rem' }],
        'xl':   ['1.25rem',  { lineHeight: '1.85rem' }],
        '2xl':  ['1.55rem',  { lineHeight: '2rem' }],
        '3xl':  ['1.9rem',   { lineHeight: '2.3rem' }],
        '4xl':  ['2.25rem',  { lineHeight: '2.6rem' }],
      },
      colors: {
        // Tokens dynamiques — switchent avec data-theme sur <html>
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          card:    'rgb(var(--surface-card) / <alpha-value>)',
          hover:   'rgb(var(--surface-hover) / <alpha-value>)',
        },
        line:  'rgb(var(--line) / <alpha-value>)',
        fg: {
          DEFAULT: 'rgb(var(--fg) / <alpha-value>)',
          muted:   'rgb(var(--fg-muted) / <alpha-value>)',
        },
        // Tokens fixes (identiques en clair et sombre)
        accent:  { DEFAULT: '#E8593C', dark: '#c94428', light: '#ff6f52' },
        success: '#22c55e',
        warning: '#f59e0b',
        danger:  '#ef4444',
        info:    '#3b82f6',
      },
      borderRadius: { xl: '12px', '2xl': '16px' },
      animation: {
        'fade-in':  'fadeIn 0.35s ease-out',
        'slide-up': 'slideUp 0.35s ease-out',
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
};
