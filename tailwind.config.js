/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/index.html', './src/renderer/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          primary: '#FFFFFF',
          secondary: '#F7F7F7'
        },
        border: {
          subtle: '#E5E7EB',
          divider: '#D4D4D4'
        },
        ink: {
          primary: '#171717',
          secondary: '#737373'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif']
      },
      boxShadow: {
        none: 'none',
        subtle: '0 1px 2px 0 rgba(0, 0, 0, 0.03)'
      }
    }
  },
  plugins: []
}
