import { setApiBaseUrl } from '@travelme/client-core'
import dayjs from 'dayjs'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { FeedbackProvider } from './components/ui/Feedback'
import 'dayjs/locale/zh-cn'
import './styles.css'

setApiBaseUrl(import.meta.env.VITE_API_URL || '')
dayjs.locale('zh-cn')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FeedbackProvider>
      <App />
    </FeedbackProvider>
  </StrictMode>,
)
