import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'

try {
  const settings = JSON.parse(localStorage.getItem('smartdedup-settings') || '{}')
  const dark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.dataset.compact = settings.compactRows ? 'true' : 'false'
} catch {
  document.documentElement.dataset.theme = 'light'
  document.documentElement.dataset.compact = 'false'
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)