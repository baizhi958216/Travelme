import dayjs from 'dayjs'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { FeedbackProvider } from './components/ui/Feedback'
import { applyPlatformClass } from './lib/platform'
import 'dayjs/locale/zh-cn'
import 'virtual:uno.css'
import './styles.css'

applyPlatformClass()
dayjs.locale('zh-cn')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FeedbackProvider>
      <App />
    </FeedbackProvider>
  </StrictMode>,
)
