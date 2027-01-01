import './assets/main.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { registerServiceWorker } from './registerServiceWorker'
import { startTooltips } from './services/tooltips'

// Last, so it can refine the component styles above
import './assets/motion.css'
import './assets/practice.css'
import './assets/tools.css'
import './assets/plan.css'

registerServiceWorker()
startTooltips()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
