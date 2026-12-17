import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 丸みのあるやさしい書体（アプリに同梱。外部のサーバーからは読み込まない）
import '@fontsource/zen-maru-gothic/500.css'
import '@fontsource/zen-maru-gothic/700.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
