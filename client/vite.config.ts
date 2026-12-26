import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,          // доступ и по localhost, и по IP в локальной сети
    port: 5173,
    // разрешаем любые Host-заголовки — нужно, когда приложение запускают
    // за прокси/гейтвеем (иначе Vite отклоняет запросы с чужим Host)
    allowedHosts: true,
  },
})
