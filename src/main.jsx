import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startThemeMode } from './components/shared/themeMode.js'

// 지난번에 고른 화면 모드를 첫 그림 전에 건다 — 라이트로 그렸다가 다크로 번쩍 바뀌지 않게.
// «시스템» 이면 OS 설정이 바뀔 때도 따라 바꾼다 (고르는 자리: 내 설정 › 화면)
startThemeMode()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
