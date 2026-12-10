import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/rubik'
import './ui/styles/tokens.css'
import './ui/styles/global.css'
import './game/data'
import App from './ui/App'
import { GAME_TITLE } from './ui/brand'

// Le <title> d'index.html ne sert qu'au premier affichage : le nom vient de brand.ts.
document.title = GAME_TITLE

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
