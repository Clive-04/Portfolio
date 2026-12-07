import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './styles/global.css'
import './styles/cyberpunk-interactions.css'
import './styles/cyberpunk-stack.css'
import './styles/cyberpunk-glitch.css'
import App from './App'
import { PreferencesProvider } from './lib/PreferencesProvider'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found in index.html')

createRoot(root).render(
  <StrictMode>
    <PreferencesProvider>
      <App />
    </PreferencesProvider>
  </StrictMode>,
)
