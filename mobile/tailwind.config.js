/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Palette Axon Link Drive
        primary: {
          DEFAULT: '#E8593C', // Orange brûlé - énergie, action
          light:   '#F28C74',
          dark:    '#C0402A',
        },
        secondary: {
          DEFAULT: '#1A1A2E', // Bleu nuit profond - fond sombre
          light:   '#2D2D4E',
        },
        accent: {
          DEFAULT: '#F5A623', // Ambre - négociation, offres
          light:   '#FAC75A',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          dark:    '#F8F8F8',
          card:    '#FAFAFA',
        },
        success: '#27AE60',
        danger:  '#E74C3C',
        muted:   '#8A8A9A',
      },
      fontFamily: {
        sans:   ['Inter-Regular'],
        medium: ['Inter-Medium'],
        bold:   ['Inter-Bold'],
      },
      borderRadius: {
        xl: '16px',
        '2xl': '24px',
      }
    },
  },
  plugins: [],
};
