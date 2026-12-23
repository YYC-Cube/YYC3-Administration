/**
 * Unit Tests: 开发者工作台共享工具 panel-helpers
 * 覆盖:文件图标映射(已知扩展名/大小写/无扩展名回落)、Git 状态样式
 *      (各状态 + 缺省/未知回落 unmodified)、文件大小格式化(B/KB/MB/空)、
 *      相对时间(刚刚/分钟/小时/天,带 t 回调与不带)。
 * 模拟数据结构不变量(文件树路径唯一、Git 日志/搜索结果字段完整)一并锁定。
 */

import { File, FileCode, FileJson } from 'lucide-react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { FileNode } from '@/features/dev-workspace/panels/panel-types'

import {
  AI_RESPONSES,
  AI_SUGGESTIONS_POOL,
  FILE_ICONS,
  formatFileSize,
  getFileIcon,
  getGitStatusStyle,
  MOCK_FILE_TREE,
  MOCK_SEARCH_RESULTS,
  timeAgo,
} from '@/features/dev-workspace/panels/panel-helpers'

/** lucide 图标是 forwardRef 对象或函数,二者都是合法的 React 组件类型 */
const isComponentType = (v: unknown) =>
  typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v)

describe('panel-helpers — 文件图标与 Git 状态', () => {
  it('getFileIcon:已知扩展名取专属图标;大写扩展名归一;未知/无扩展名回落通用图标', () => {
    expect(getFileIcon('a.tsx')).toEqual(FILE_ICONS.tsx)
    expect(getFileIcon('a.TS')).toEqual(FILE_ICONS.ts)
    expect(getFileIcon('dir/archive.tar.unknownext')).toEqual({ icon: File, color: '#6b7280' })
    expect(getFileIcon('Makefile')).toEqual({ icon: File, color: '#6b7280' })
    expect(getFileIcon('b.json').icon).toBe(FileJson)
    expect(getFileIcon('b.jsx').icon).toBe(FileCode)
  })

  it('FILE_ICONS 每个条目都带图标组件与颜色', () => {
    for (const [ext, entry] of Object.entries(FILE_ICONS)) {
      expect(isComponentType(entry.icon), ext).toBe(true)
      expect(entry.color, ext).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('getGitStatusStyle:五种状态各有标签;缺省/未知回落 unmodified(透明、无标签)', () => {
    const labels = {
      modified: 'M',
      added: 'A',
      deleted: 'D',
      renamed: 'R',
      unmodified: '',
    } as const
    for (const [status, label] of Object.entries(labels)) {
      expect(getGitStatusStyle(status as FileNode['gitStatus']).label).toBe(label)
    }
    expect(getGitStatusStyle()).toEqual({ color: 'transparent', label: '' })
    expect(getGitStatusStyle('not-a-status' as FileNode['gitStatus'])).toEqual(
      getGitStatusStyle('unmodified'),
    )
    expect(getGitStatusStyle('modified').color).not.toBe('transparent')
  })
})

describe('panel-helpers — 格式化', () => {
  it('formatFileSize:空/0 → 空串;B / KB / MB 分界', () => {
    expect(formatFileSize()).toBe('')
    expect(formatFileSize(0)).toBe('')
    expect(formatFileSize(512)).toBe('512B')
    expect(formatFileSize(1023)).toBe('1023B')
    expect(formatFileSize(1024)).toBe('1.0KB')
    expect(formatFileSize(1536)).toBe('1.5KB')
    expect(formatFileSize(1024 * 1024 - 1)).toBe('1024.0KB')
    expect(formatFileSize(1024 * 1024)).toBe('1.0MB')
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5MB')
  })

  describe('timeAgo:相对时间分档', () => {
    const NOW = Date.UTC(2026, 11, 23, 12, 0, 0)

    beforeEach(() => {
      vi.useFakeTimers()
      vi.setSystemTime(NOW)
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('无时间戳 → 空串;缺省走中文文案', () => {
      expect(timeAgo()).toBe('')
      expect(timeAgo(undefined, (k) => k)).toBe('')
      expect(timeAgo(NOW - 30_000)).toBe('刚刚')
      expect(timeAgo(NOW - 5 * 60_000)).toBe('5分钟前')
      expect(timeAgo(NOW - 3 * 3_600_000)).toBe('3小时前')
      expect(timeAgo(NOW - 2 * 86_400_000)).toBe('2天前')
    })

    it('提供 t 时走 i18n 键并传参 n', () => {
      const t = vi.fn(
        (key: string, params?: Record<string, string | number>) => `${key}:${params?.n ?? ''}`,
      )
      expect(timeAgo(NOW - 10_000, t)).toBe('ph.time.justNow:')
      expect(timeAgo(NOW - 59 * 60_000, t)).toBe('ph.time.minutesAgo:59')
      expect(timeAgo(NOW - 23 * 3_600_000, t)).toBe('ph.time.hoursAgo:23')
      expect(timeAgo(NOW - 40 * 86_400_000, t)).toBe('ph.time.daysAgo:40')
      expect(t).toHaveBeenCalledTimes(4)
    })
  })
})

describe('panel-helpers — 模拟数据不变量', () => {
  it('MOCK_FILE_TREE:单根目录,路径全量唯一,文件带扩展名', () => {
    expect(MOCK_FILE_TREE).toHaveLength(1)
    expect(MOCK_FILE_TREE[0].type).toBe('directory')

    const nodes: FileNode[] = []
    const walk = (list: FileNode[]) => {
      for (const n of list) {
        nodes.push(n)
        if (n.children) walk(n.children)
      }
    }
    walk(MOCK_FILE_TREE)
    expect(nodes.length).toBeGreaterThan(20)
    expect(new Set(nodes.map((n) => n.id)).size).toBe(nodes.length)
    expect(new Set(nodes.map((n) => n.path)).size).toBe(nodes.length)
    for (const n of nodes) {
      if (n.type === 'file') expect(n.name).toContain('.')
      if (n.size !== undefined) expect(n.size).toBeGreaterThanOrEqual(0)
    }
  })

  it('MOCK_SEARCH_RESULTS:四个分组;AI 回复与建议池非空且建议置信度 ∈ [0,1]', () => {
    expect(Object.keys(MOCK_SEARCH_RESULTS).sort()).toEqual([
      'commands',
      'content',
      'files',
      'symbols',
    ])
    for (const results of Object.values(MOCK_SEARCH_RESULTS)) {
      expect(results.length).toBeGreaterThan(0)
      for (const r of results) expect(r.score).toBeGreaterThan(0)
    }
    expect(new Set(AI_RESPONSES).size).toBe(AI_RESPONSES.length)
    expect(AI_RESPONSES.length).toBeGreaterThan(3)
    for (const s of AI_SUGGESTIONS_POOL) {
      expect(s.confidence).toBeGreaterThanOrEqual(0)
      expect(s.confidence).toBeLessThanOrEqual(1)
    }
  })
})
