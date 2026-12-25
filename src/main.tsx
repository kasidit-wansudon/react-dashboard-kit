import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { followTheme } from './app/uiStore'
import { startSession } from './features/auth/authStore'
import './index.css'

followTheme()
void startSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
