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
        raised: '#261F23', // приподнятые шторки / модалки
        bar: '#1C171A', // нижняя панель навигации
        line: '#2E252A', // границы и разделители
        pink: '#F7A8D8', // фирменный розовый
        pinkhot: '#FF7AC6', // горячий розовый (градиенты)
        mute: '#8E848A', // вторичный текст
        cream: '#FFFFFF', // основной текст
      },
    },
  },
  plugins: [],
}
