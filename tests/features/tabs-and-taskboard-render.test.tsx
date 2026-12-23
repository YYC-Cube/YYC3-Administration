/**
 * @file tabs-and-taskboard-render.test.tsx
 * @description 客户号牌库标签页 + 任务板子面板渲染冒烟(2026-12-23 零覆盖批次三)
 *   号牌库 8 个标签页、任务板 3 个直读 store 的子面板——此前语句覆盖率均为 0。
 *   任务板子面板另以种子任务驱动一次"有数据"渲染,锁定列表/统计/提醒的非空形态。
 * @author YanYuCloudCube Team <admin@0379.email>
 * @tags testing,components,render-smoke,coverage
 */

import { renderWithProviders } from '@tests/helpers/render'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ReactElement } from 'react'

import { AnalyticsTab } from '@/features/customer/pages/tabs/ndb-analytics-tab'
import { CollaborationTab } from '@/features/customer/pages/tabs/ndb-collaboration-tab'
import { KnowledgeTab } from '@/features/customer/pages/tabs/ndb-knowledge-tab'
import { MonitorTab } from '@/features/customer/pages/tabs/ndb-monitor-tab'
import { OverviewTab } from '@/features/customer/pages/tabs/ndb-overview-tab'
import { ServiceTab } from '@/features/customer/pages/tabs/ndb-service-tab'
import { ValueTab } from '@/features/customer/pages/tabs/ndb-value-tab'
import { AIInferencePanel } from '@/features/toolkit/pages/task-board/ai-inference-panel'
import { RemindersPanel } from '@/features/toolkit/pages/task-board/reminders-panel'
import { TaskStats } from '@/features/toolkit/pages/task-board/task-stats'
import { useTaskStore } from '@/features/toolkit/pages/task-board-store'
import { type ThemeColors, useThemeColors } from '@/shared/hooks/use-theme-colors'

/** 渲染期崩溃在 console.error 上的特征 */
const RENDER_CRASH =
  /Cannot read propert|is not defined|The above error occurred|Rendered (more|fewer) hooks|Maximum update depth/

function Themed({ children }: { children: (tc: ThemeColors) => ReactElement }) {
  return children(useThemeColors())
}

interface RenderCase {
  name: string
  render: () => ReactElement
  /** 文本量下限(默认 10);空数据态按实际下调 */
  minText?: number
  /** 元素数下限(默认 4);空态直接返回 null 的组件设为 0 */
  minElems?: number
}

const CASES: RenderCase[] = [
  { name: 'ndb/AnalyticsTab', render: () => <AnalyticsTab /> },
  { name: 'ndb/CollaborationTab', render: () => <CollaborationTab /> },
  { name: 'ndb/KnowledgeTab', render: () => <KnowledgeTab /> },
  { name: 'ndb/MonitorTab', render: () => <MonitorTab /> },
  { name: 'ndb/ServiceTab', render: () => <ServiceTab /> },
  // 这两个标签页的数据来自入参 contacts:空列表 = 空态
  { name: 'ndb/OverviewTab(空态)', render: () => <OverviewTab contacts={[]} />, minText: 0 },
  { name: 'ndb/ValueTab(空态)', render: () => <ValueTab contacts={[]} />, minText: 0 },
  {
    name: 'task-board/AIInferencePanel',
    render: () => <Themed>{(tc) => <AIInferencePanel tc={tc} />}</Themed>,
  },
  {
    name: 'task-board/TaskStats(空态)',
    render: () => <Themed>{(tc) => <TaskStats tc={tc} />}</Themed>,
  },
  {
    name: 'task-board/RemindersPanel(空态)',
    render: () => <Themed>{(tc) => <RemindersPanel tc={tc} />}</Themed>,
    minText: 0,
    minElems: 0,
  },
]

describe.each(CASES)(
  '组件渲染冒烟 — $name',
  ({ render: renderCase, minText = 10, minElems = 4 }) => {
    beforeEach(() => {
      useTaskStore.setState({ tasks: [], reminders: [], _hydrated: true })
    })

    afterEach(() => {
      localStorage.clear()
      vi.restoreAllMocks()
    })

    it('在真实 Provider 树下挂载不抛错、真实渲染元素、卸载干净', () => {
      const errors: unknown[][] = []
      vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
        errors.push(args)
      })
      const { container, unmount } = renderWithProviders(renderCase())
      const text = container.textContent?.trim() ?? ''
      expect(text.length).toBeGreaterThanOrEqual(minText)
      expect(container.querySelectorAll('*').length).toBeGreaterThanOrEqual(minElems)
      const fatal = errors.filter((args) => RENDER_CRASH.test(String(args[0])))
      expect(fatal, `console.error 输出:${JSON.stringify(errors.slice(0, 3))}`).toEqual([])
      unmount()
      expect(container.textContent?.trim() ?? '').toBe('')
    })
  },
)

describe('任务板子面板 — 有数据形态', () => {
  beforeEach(() => {
    localStorage.clear()
    useTaskStore.setState({ tasks: [], reminders: [], _hydrated: true })
    // seedIfEmpty 注入初始任务与提醒
    useTaskStore.getState().seedIfEmpty()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('TaskStats / RemindersPanel 读到 store 的种子数据并渲染出数字', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const tasks = useTaskStore.getState().tasks.length
    expect(tasks).toBeGreaterThan(0)

    const stats = renderWithProviders(<Themed>{(tc) => <TaskStats tc={tc} />}</Themed>)
    expect(stats.container.textContent).toContain(String(tasks))
    expect(stats.container.textContent).toMatch(/\d/)

    const remindersView = renderWithProviders(<Themed>{(tc) => <RemindersPanel tc={tc} />}</Themed>)
    // 提醒面板:标题带未读数「Reminders (n)」,并列出条目
    const unread = useTaskStore.getState().reminders.filter((r) => !r.isRead).length
    const remindersText = remindersView.container.textContent ?? ''
    expect(remindersText).toContain(`(${unread})`)
    expect(remindersText.length).toBeGreaterThan(unread > 0 ? 10 : 0)
  })
})
