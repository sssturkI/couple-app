/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#161214', // фон приложения
        deep: '#0F0C0E', // глубокий фон вокруг окна (desktop)
        surface: '#1F191C', // карточки
        surface2: '#241C20', // вложенные элементы / поля ввода
        bar: '#1C171A', // нижняя панель навигации
        line: '#2B2328', // границы
        pink: '#F7A8D8', // фирменный розовый
        pinkhot: '#FF7AC6', // горячий розовый (градиенты)
        mute: '#8A7C84', // приглушённый текст
        cream: '#F3EBF0', // основной текст
      },
    },
  },
  plugins: [],
}
