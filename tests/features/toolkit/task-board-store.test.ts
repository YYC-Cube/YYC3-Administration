/**
 * Unit Tests: 任务板状态层 task-board-store(Zustand persist)
 * 覆盖:任务 CRUD、归档、复制(子任务重置)、移动(派发 yyc3-task-moved 事件)、
 *      列内重排、子任务增删改、批量操作、提醒增删、删除级联、
 *      持久化字段(partialize)与 seedIfEmpty 空库种子。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  Reminder,
  SubTask,
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
} from '@/features/toolkit/pages/task-board-data'

import { INITIAL_REMINDERS, INITIAL_TASKS } from '@/features/toolkit/pages/task-board-data'
import { useTaskStore } from '@/features/toolkit/pages/task-board-store'

const STORAGE = 'yyc3-task-board-storage'

const state = () => useTaskStore.getState()
const task = (id: string) => state().tasks.find((t) => t.id === id)
/** 可覆盖的任务字段(store 自己生成 id / 时间戳 / 归档标记) */
interface TaskInput {
  status?: TaskStatus
  priority?: TaskPriority
  type?: TaskType
  tags?: string[]
  subtasks?: SubTask[]
  source?: Task['source']
}
const add = (title: string, over: TaskInput = {}) =>
  state().addTask({
    title,
    status: 'todo',
    priority: 'medium',
    type: 'feature',
    source: 'manual',
    tags: ['t'],
    ...over,
  })
const addReminder = (taskId: string) =>
  state().addReminder({ taskId, type: 'deadline', message: '到期', remindAt: 1 })
const persisted = () => JSON.parse(localStorage.getItem(STORAGE) ?? '{}') as Record<string, unknown>

beforeEach(() => {
  localStorage.clear()
  useTaskStore.setState({ tasks: [], reminders: [], _hydrated: true })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('task-board-store — 任务 CRUD', () => {
  it('addTask:返回 uuid;追加到末尾;时间戳/未归档/默认来源 manual', () => {
    const before = Date.now()
    const id = add('写周报')
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    const t = task(id)!
    expect(t).toMatchObject({ id, title: '写周报', isArchived: false, source: 'manual' })
    expect(t.createdAt).toBeGreaterThanOrEqual(before)
    expect(t.updatedAt).toBe(t.createdAt)
    const tasks = state().tasks
    expect(tasks[tasks.length - 1]?.id).toBe(id)
  })

  it('addTask:显式 source(ai-inferred / imported)保留', () => {
    expect(task(add('a', { source: 'ai-inferred' }))?.source).toBe('ai-inferred')
    expect(task(add('b', { source: 'imported' }))?.source).toBe('imported')
  })

  it('updateTask:合并补丁并刷新 updatedAt;未知 id 不改变任何任务', () => {
    const a = add('a')
    const b = add('b')
    const bBefore = JSON.parse(JSON.stringify(task(b)))
    vi.spyOn(Date, 'now').mockReturnValue(task(a)!.createdAt + 5000)
    state().updateTask(a, { title: 'a2', priority: 'critical' })
    expect(task(a)).toMatchObject({
      title: 'a2',
      priority: 'critical',
      updatedAt: task(a)!.createdAt + 5000,
    })
    expect(JSON.parse(JSON.stringify(task(b)))).toEqual(bBefore)
    const snapshot = state().tasks
    state().updateTask('missing', { title: 'x' })
    expect(state().tasks).toEqual(snapshot)
  })

  it('archiveTask:置 isArchived 并保留在列表中', () => {
    const id = add('归档我')
    state().archiveTask(id)
    expect(task(id)?.isArchived).toBe(true)
    expect(state().tasks).toHaveLength(1)
  })

  it('deleteTask:移除任务并级联移除其提醒', () => {
    const a = add('a')
    const b = add('b')
    addReminder(a)
    addReminder(b)
    state().deleteTask(a)
    expect(task(a)).toBeUndefined()
    expect(state().reminders.map((r) => r.taskId)).toEqual([b])
  })
})

describe('task-board-store — 复制 / 移动 / 重排', () => {
  it('duplicateTask:新 id、「(Copy)」标题、回到 todo、子任务换 id 且全部未完成', () => {
    const id = add('原任务', { status: 'done', source: 'ai-inferred' })
    state().addSubtask(id, '子任务')
    const subId = task(id)!.subtasks![0].id
    state().toggleSubtask(id, subId)
    expect(task(id)!.subtasks![0].isCompleted).toBe(true)

    state().duplicateTask(id)
    const dup = state().tasks[1]
    expect(dup.id).not.toBe(id)
    expect(dup).toMatchObject({
      title: '原任务 (Copy)',
      status: 'todo',
      isArchived: false,
      source: 'manual',
    })
    expect(dup.subtasks).toHaveLength(1)
    expect(dup.subtasks![0]).toMatchObject({ title: '子任务', isCompleted: false })
    expect(dup.subtasks![0].id).not.toBe(subId)
  })

  it('duplicateTask:未知 id → 无操作', () => {
    add('a')
    state().duplicateTask('missing')
    expect(state().tasks).toHaveLength(1)
  })

  it('moveTask:更新状态并派发 yyc3-task-moved(from / to / 标题)', () => {
    const id = add('迁移', { status: 'todo' })
    const seen: unknown[] = []
    const listener = (e: Event) => seen.push((e as CustomEvent).detail)
    window.addEventListener('yyc3-task-moved', listener)
    try {
      state().moveTask(id, 'in-progress')
    } finally {
      window.removeEventListener('yyc3-task-moved', listener)
    }
    expect(task(id)?.status).toBe('in-progress')
    expect(seen).toEqual([{ taskId: id, taskTitle: '迁移', from: 'todo', to: 'in-progress' }])
  })

  it('moveTask:未知 id → 不派发事件', () => {
    const listener = vi.fn()
    window.addEventListener('yyc3-task-moved', listener)
    state().moveTask('missing', 'done')
    window.removeEventListener('yyc3-task-moved', listener)
    expect(listener).not.toHaveBeenCalled()
  })

  it('reorderInColumn:before / after 调整相对次序;非法入参保持原数组', () => {
    const a = add('a')
    const b = add('b')
    const c = add('c')
    const titles = () =>
      state()
        .tasks.map((t) => t.title)
        .join('')

    state().reorderInColumn(c, a, 'before')
    expect(titles()).toBe('cab')

    state().reorderInColumn(c, b, 'after')
    expect(titles()).toBe('abc')

    for (const [src, tgt] of [
      ['missing', a],
      [a, 'missing'],
      [a, a],
    ] as const) {
      const snapshot = state().tasks
      state().reorderInColumn(src, tgt, 'before')
      expect(state().tasks).toBe(snapshot)
    }
    expect(new Set(state().tasks.map((t) => t.id))).toEqual(new Set([a, b, c]))
  })
})

describe('task-board-store — 子任务 / 批量 / 提醒', () => {
  it('子任务:追加、切换完成、删除;其它任务不受影响', () => {
    const a = add('a')
    const b = add('b')
    state().addSubtask(a, '一')
    state().addSubtask(a, '二')
    const [s1, s2] = task(a)!.subtasks!
    expect(s1).toMatchObject({ title: '一', isCompleted: false })
    expect(s1.id).not.toBe(s2.id)

    state().toggleSubtask(a, s1.id)
    expect(task(a)!.subtasks!.map((s) => s.isCompleted)).toEqual([true, false])
    expect(task(b)!.subtasks).toBeUndefined()

    state().deleteSubtask(a, s1.id)
    expect(task(a)!.subtasks!.map((s) => s.title)).toEqual(['二'])

    // 未知子任务 id / 未知任务 id:结构不变
    state().deleteSubtask(a, 'missing')
    state().toggleSubtask('missing', s2.id)
    expect(task(a)!.subtasks).toHaveLength(1)
  })

  it('batchUpdateStatus:仅更新列出的任务', () => {
    const a = add('a')
    const b = add('b')
    state().batchUpdateStatus([a], 'review')
    expect([task(a)?.status, task(b)?.status]).toEqual(['review', 'todo'])
    const statuses: TaskStatus[] = state().tasks.map((t) => t.status)
    expect(statuses).toHaveLength(2)
  })

  it('batchDelete:移除任务并级联移除提醒', () => {
    const a = add('a')
    const b = add('b')
    const c = add('c')
    addReminder(a)
    addReminder(b)
    addReminder(c)
    state().batchDelete([a, b, 'missing'])
    expect(state().tasks.map((t) => t.id)).toEqual([c])
    expect(state().reminders.map((r) => r.taskId)).toEqual([c])
  })

  it('提醒:追加(默认未触发/未读)与标记已读', () => {
    const id = add('a')
    addReminder(id)
    const r: Reminder = state().reminders[0]
    expect(r).toMatchObject({
      taskId: id,
      type: 'deadline',
      message: '到期',
      isTriggered: false,
      isRead: false,
    })
    expect(r.id).toMatch(/^[0-9a-f-]{36}$/)
    state().dismissReminder(r.id)
    expect(state().reminders[0].isRead).toBe(true)
    state().dismissReminder('missing')
    expect(state().reminders).toHaveLength(1)
  })
})

describe('task-board-store — 持久化与种子', () => {
  it('写入 localStorage 时只持久化 tasks / reminders(不带动作与 _hydrated)', () => {
    const id = add('持久化')
    addReminder(id)
    const saved = persisted()
    expect(Object.keys(saved).sort()).toEqual(['state', 'version'])
    expect(Object.keys(saved.state as object).sort()).toEqual(['reminders', 'tasks'])
    expect((saved.state as { tasks: Task[] }).tasks.map((t) => t.title)).toEqual(['持久化'])
  })

  it('seedIfEmpty:空库 → 写入初始任务与提醒;非空 → 保留现有数据;均置 _hydrated', () => {
    useTaskStore.setState({ tasks: [], reminders: [], _hydrated: false })
    state().seedIfEmpty()
    expect(state().tasks).toBe(INITIAL_TASKS)
    expect(state().reminders).toBe(INITIAL_REMINDERS)
    expect(state()._hydrated).toBe(true)

    const id = add('已有数据')
    const before = JSON.stringify(state().tasks)
    const remindersBefore = JSON.stringify(state().reminders)
    useTaskStore.setState({ _hydrated: false })
    state().seedIfEmpty()
    // 非空库不被种子覆盖(任务与提醒均原样保留)
    expect(JSON.stringify(state().tasks)).toBe(before)
    expect(JSON.stringify(state().reminders)).toBe(remindersBefore)
    expect(state().tasks.map((t) => t.id)).toContain(id)
    expect(state()._hydrated).toBe(true)
  })
})
