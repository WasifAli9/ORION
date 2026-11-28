/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#013765',
        deep: '#021F36',
        teal: '#04C6BD',
        'teal-deep': '#0A6B64',
        mist: '#F2F7F8',
        ink: '#405B70',
        success: '#2E8B75',
        warning: '#F2B84B',
        critical: '#D94F4F',
        info: '#3378B3',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        control: '11px',
        card: '12px',
      },
      boxShadow: {
        panel: '0 24px 60px rgba(2, 31, 54, 0.16)',
        soft: '0 10px 28px rgba(2, 31, 54, 0.08)',
      },
    },
  },
  plugins: [],
}
