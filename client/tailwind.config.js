/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Палитра из Figma-макета (чёрно-фиолетовая тема с розовым акцентом)
        ink: {
          DEFAULT: '#211C1E', // фон приложения
          card:   '#2D2A2C', // нижняя навигация, тёмные карточки
          deep:   '#171415', // фон за "телефоном" на широких экранах
        },
        pink: {
          DEFAULT: '#FFA4E1', // основной акцент
          soft:    '#F19EDC',
        },
      },
      fontFamily: {
        rubik: ['Rubik', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        nav: '0 12px 32px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
}
