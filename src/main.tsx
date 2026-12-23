import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from '@/app/App'
import { initErrorReporting } from '@/lib/error-monitor'
import '@/styles/index.css'

// 错误监控（F-14）：VITE_SENTRY_DSN 未配置时为 no-op，fire-and-forget 不阻塞渲染
void initErrorReporting()

// E2E 构建全局禁用动画：motion 的入场/退出动画是 CI 慢机上 E2E 时序不稳的主要来源
// （2026-12-23/24 取证：同一份代码 firefox/webkit 交替在动画中的元素断言上失败，
// PR #101）。reducedMotion="always" 让 transform/layout 动画即时到位——点击几何
// 稳定、退出卸载不再有半程动画；透明度渐变保留，视觉断言不受影响。
// 仅 VITE_E2E=true 的生产 bundle（Playwright webServer）生效；
// 正常 / 部署构建从不设置该变量，不渲染 MotionConfig，零运行时影响。
const E2E_MODE = import.meta.env.VITE_E2E === 'true'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {E2E_MODE ? (
      <MotionConfig reducedMotion="always">
        <App />
      </MotionConfig>
    ) : (
      <App />
    )}
  </StrictMode>,
)
