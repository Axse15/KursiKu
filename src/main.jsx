import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import RouteLoader from './components/RouteLoader'
import Splash from './components/Splash.jsx'
import './index.css'
import { ThemeProvider } from './lib/theme'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <App />
        <Splash />
        <RouteLoader />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
)

// Service worker hanya dipasang di versi produksi (hasil build), supaya tidak mengganggu `npm run dev`.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* gagal mendaftar tidak boleh mengganggu aplikasi */
    })
  })
}
