/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Семантические цвета: значения приходят из CSS-переменных (тёмная/светлая тема).
        page: 'rgb(var(--c-page) / <alpha-value>)',
        panel: 'rgb(var(--c-panel) / <alpha-value>)',
        panel2: 'rgb(var(--c-panel2) / <alpha-value>)',
        line: 'rgb(var(--c-line) / <alpha-value>)',
        dim: 'rgb(var(--c-dim) / <alpha-value>)',
        white: 'rgb(var(--c-white) / <alpha-value>)',
        accent: 'rgb(var(--c-accent) / <alpha-value>)',
        // Лайм тоже берётся из акцентного цвета, чтобы палитра перекрашивала кнопки и прогресс.
        lime: 'rgb(var(--c-lime) / <alpha-value>)',
        ink: '#0E0E10',
      },
      fontFamily: {
        sans: ['var(--app-font)', 'Google Sans Flex', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
        pixel: ['"Press Start 2P"', '"Courier New"', 'monospace'],
      },
      borderRadius: {
        card: '24px',
        row: '18px',
        pill: '999px',
      },
      boxShadow: {
        glow: '0 0 12px rgb(var(--c-lime) / .18)',
        card: '0 18px 60px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
