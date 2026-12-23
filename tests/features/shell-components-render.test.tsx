/**
 * @file shell-components-render.test.tsx
 * @description 应用壳 / 工作台 / 工具箱组件渲染冒烟(2026-12-23 零覆盖批次二)
 *   toolkit 页面 6 个、overview 页面 2 个、应用壳 cyberpunk 2 个、模型设置子面板 2 个、
 *   开发者工作台面板 9 个(需注入主题色 tc)——此前语句覆盖率均为 0。
 *   每个组件在真实 Provider 树下挂载:不抛错、内容区非空、卸载无残留。
 * @author YanYuCloudCube Team <admin@0379.email>
 * @tags testing,components,render-smoke,coverage
 */

import { renderWithProviders } from '@tests/helpers/render'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ReactElement } from 'react'

import { CyberpunkStandalone } from '@/app/components/cyberpunk-standalone'
import { CyberpunkWidget } from '@/app/components/cyberpunk-widget'
import { AIAssistantPanel } from '@/features/dev-workspace/panels/ai-assistant-panel'
import { FileExplorerPanel } from '@/features/dev-workspace/panels/file-explorer-panel'
import { GitIntegrationPanel } from '@/features/dev-workspace/panels/git-integration-panel'
import { GlobalSearchPanel } from '@/features/dev-workspace/panels/global-search-panel'
import { QuickAccessPanel } from '@/features/dev-workspace/panels/quick-access-panel'
import { TaskManagerPanel } from '@/features/dev-workspace/panels/task-manager-panel'
import { WindowBar } from '@/features/dev-workspace/panels/window-bar'
import { WorkspaceSelector } from '@/features/dev-workspace/panels/workspace-selector'
import { WorkspaceSettingsPanel } from '@/features/dev-workspace/panels/workspace-settings-panel'
import { ActivityLogPage } from '@/features/overview/pages/activity-log'
import { InsightsEnhancedPage } from '@/features/overview/pages/insights-enhanced'
import { PROVIDERS } from '@/features/settings/model-settings/model-settings-data'
import { SmartDiagnosticsPanel } from '@/features/settings/model-settings/model-settings-diagnostics'
import { MCPConfigPanel } from '@/features/settings/model-settings/model-settings-mcp'
import { AICallPage } from '@/features/toolkit/pages/ai-call-page'
import { AIToolsPage } from '@/features/toolkit/pages/ai-tools-page'
import { CollabCreationPage } from '@/features/toolkit/pages/collab-creation-page'
import { QuickActionsPage } from '@/features/toolkit/pages/quick-actions-page'
import { TaskBoardPage } from '@/features/toolkit/pages/task-board-page'
import { WorkflowPage } from '@/features/toolkit/pages/workflow-page'
import { type ThemeColors, useThemeColors } from '@/shared/hooks/use-theme-colors'

interface RenderCase {
  name: string
  render: () => ReactElement
  withApp?: boolean
  /** 文本量下限(默认 10);纯图标 / 随 store 状态渲染的组件按实际下调 */
  minText?: number
}

/** 渲染期崩溃在 console.error 上的特征 */
const RENDER_CRASH =
  /Cannot read propert|is not defined|The above error occurred|Rendered (more|fewer) hooks|Maximum update depth/

/** 工作台面板的入参是主题色对象:在 Provider 树内取真实 useThemeColors() 注入 */
function Themed({ children }: { children: (tc: ThemeColors) => ReactElement }) {
  return children(useThemeColors())
}

const CASES: RenderCase[] = [
  { name: 'toolkit/QuickActionsPage', render: () => <QuickActionsPage /> },
  { name: 'toolkit/CollabCreationPage', render: () => <CollabCreationPage /> },
  { name: 'toolkit/AIToolsPage', render: () => <AIToolsPage />, withApp: true },
  { name: 'toolkit/AICallPage', render: () => <AICallPage /> },
  { name: 'toolkit/WorkflowPage', render: () => <WorkflowPage /> },
  { name: 'toolkit/TaskBoardPage', render: () => <TaskBoardPage /> },
  { name: 'overview/InsightsEnhancedPage', render: () => <InsightsEnhancedPage /> },
  { name: 'overview/ActivityLogPage', render: () => <ActivityLogPage />, withApp: true },
  {
    name: 'shell/CyberpunkStandalone',
    render: () => <CyberpunkStandalone onSwitchMode={() => undefined} />,
    withApp: true,
  },
  {
    name: 'shell/CyberpunkWidget',
    render: () => <CyberpunkWidget onSwitchMode={() => undefined} />,
  },
  { name: 'model-settings/MCPConfigPanel', render: () => <MCPConfigPanel /> },
  {
    name: 'model-settings/SmartDiagnosticsPanel',
    render: () => (
      <SmartDiagnosticsPanel
        providers={PROVIDERS}
        apiKeys={{}}
        diagnostics={{}}
        onRunDiagnostic={() => undefined}
        onSelectModel={() => undefined}
        activeModelKey={null}
      />
    ),
  },
  {
    name: 'dev-workspace/FileExplorerPanel',
    render: () => <Themed>{(tc) => <FileExplorerPanel tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/TaskManagerPanel',
    render: () => <Themed>{(tc) => <TaskManagerPanel tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/AIAssistantPanel',
    render: () => (
      <Themed>
        {(tc) => (
          <AIAssistantPanel
            tc={tc}
            selectedFile="App.tsx"
            editorContentGetter={{ current: () => 'export default 1' }}
          />
        )}
      </Themed>
    ),
  },
  {
    name: 'dev-workspace/GlobalSearchPanel',
    render: () => <Themed>{(tc) => <GlobalSearchPanel tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/GitIntegrationPanel',
    render: () => <Themed>{(tc) => <GitIntegrationPanel tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/WorkspaceSelector',
    // 折叠态选择器:图标 + 当前工作区名,文本很短
    minText: 1,
    render: () => <Themed>{(tc) => <WorkspaceSelector tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/WorkspaceSettingsPanel',
    render: () => <Themed>{(tc) => <WorkspaceSettingsPanel tc={tc} />}</Themed>,
  },
  {
    name: 'dev-workspace/QuickAccessPanel',
    render: () => <Themed>{(tc) => <QuickAccessPanel tc={tc} />}</Themed>,
  },
  // 窗口标签页随 panel store 的窗口列表渲染:初始无窗口,只有工具栏按钮
  {
    name: 'dev-workspace/WindowBar',
    render: () => <Themed>{(tc) => <WindowBar tc={tc} />}</Themed>,
    minText: 0,
  },
]

describe.each(CASES)('组件渲染冒烟 — $name', ({ render: renderCase, withApp, minText = 10 }) => {
  afterEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('在真实 Provider 树下挂载不抛错、内容区非空、卸载干净', () => {
    const errors: unknown[][] = []
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      errors.push(args)
    })
    const { container, unmount } = renderWithProviders(renderCase(), { withApp })
    const text = container.textContent?.trim() ?? ''
    expect(text.length).toBeGreaterThan(minText - 1)
    // 无论文本多少,都必须真实渲染出元素(不是空壳)
    expect(container.querySelectorAll('*').length).toBeGreaterThan(3)
    const fatal = errors.filter((args) => RENDER_CRASH.test(String(args[0])))
    expect(fatal, `console.error 输出:${JSON.stringify(errors.slice(0, 3))}`).toEqual([])
    unmount()
    expect(container.textContent?.trim() ?? '').toBe('')
  })
})
