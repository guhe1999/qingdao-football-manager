import { audio } from './state/audio'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { boot, syncClock } from './state/gameStore'
import './ui/theme.css'

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
)
void boot()

document.addEventListener('visibilitychange', () => void syncClock())
window.setInterval(() => void syncClock(), 15000)

audio.install()
window.addEventListener('pagehide', () => audio.dispose())
window.addEventListener('pageshow', () => audio.install())
