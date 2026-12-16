import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { boot } from './state/gameStore'
import './ui/theme.css'
createRoot(document.getElementById('root')!).render(<App />)
void boot()
