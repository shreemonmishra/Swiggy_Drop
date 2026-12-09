import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { StoreProvider } from './context/StoreContext'
import { OpsTelemetryProvider } from './context/OpsTelemetryContext'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <OpsTelemetryProvider><StoreProvider><App /></StoreProvider></OpsTelemetryProvider>
    </BrowserRouter>
  </StrictMode>
)
