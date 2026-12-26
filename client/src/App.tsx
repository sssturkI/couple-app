import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { ToastProvider } from './components/Toast'
import HomePage from './pages/HomePage'
import { CatalogPage, PartnerPage, ProfilePage } from './pages/StubPages'

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="catalog" element={<CatalogPage />} />
            <Route path="partner" element={<PartnerPage />} />
            <Route path="profile" element={<ProfilePage />} />
            {/* неизвестные пути — возвращаем на главную */}
            <Route path="*" element={<HomePage />} />
          </Route>
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
