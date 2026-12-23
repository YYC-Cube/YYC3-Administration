/**
 * Unit Tests: 任务板 AI 推断模拟器 task-board-ai
 * 覆盖:三池(会话/代码/描述)的延迟、条数区间、互不重复、来源池归属、
 *      置信度区间。定时器与 Math.random 全部可控(假时钟 + 固定随机序列)。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { aiInference } from '@/features/toolkit/pages/task-board-ai'

/** 固定 Math.random 序列;越界时返回 0(避免测试意外依赖真实随机) */
function randomSequence(values: number[]) {
  let i = 0
  return vi.spyOn(Math, 'random').mockImplementation(() => values[i++] ?? 0)
}

describe('AIInferenceSimulator — 会话推断', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('延迟 1.5–3s 后才 resolve;返回 2 条、互不重复、均来自会话池', async () => {
    // 序列:delay(0.9) → count(0.9=2) → [idx 0, conf 0.5] × 2
    randomSequence([0.9, 0.9, 0.0, 0.5, 0.0, 0.5])
    let settled = false
    const pending = aiInference.inferFromConversation('任意会话文本').then((r) => {
      settled = true
      return r
    })
    await vi.advanceTimersByTimeAsync(2849)
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    const results = await pending
    expect(results.map((r) => r.title)).toEqual(['tbai.conv.1.title', 'tbai.conv.2.title'])
    for (const r of results) {
      expect(r.title.startsWith('tbai.conv.')).toBe(true)
      expect(r.confidence).toBeCloseTo(0.8 + 0.5 * 0.18, 10)
      expect(r.confidence).toBeGreaterThanOrEqual(0.8)
      expect(r.confidence).toBeLessThan(0.98)
    }
  })

  it('会话池只有 3 条:要 3 条也至多返回池容量', async () => {
    // count = 1 + floor(0.999 × 2) = 2 是上限;循环条件再以池容量兜底
    randomSequence([0, 0.999, 0, 0, 0, 0, 0, 0])
    const pending = aiInference.inferFromConversation('x')
    await vi.advanceTimersByTimeAsync(3000)
    const results = await pending
    expect(results).toHaveLength(2)
    expect(new Set(results.map((r) => r.title)).size).toBe(2)
  })
})

describe('AIInferenceSimulator — 代码推断', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('延迟 2–3s;返回 3 条、互不重复、均来自代码池', async () => {
    // delay(0.5)=2500ms → count = 2 + floor(0.999×2) = 3 → [idx, conf] × 3
    randomSequence([0.5, 0.999, 0.0, 0.5, 0.0, 0.5, 0.0, 0.5])
    let settled = false
    const pending = aiInference.inferFromCode('const a = 1').then((r) => {
      settled = true
      return r
    })
    await vi.advanceTimersByTimeAsync(2499)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    const results = await pending
    expect(results).toHaveLength(3)
    expect(results.map((r) => r.title)).toEqual([
      'tbai.code.1.title',
      'tbai.code.2.title',
      'tbai.code.3.title',
    ])
    for (const r of results) expect(r.confidence).toBeCloseTo(0.85 + 0.5 * 0.14, 10)
  })

  it('count 取最小值时返回 2 条', async () => {
    randomSequence([0, 0, 0, 0, 0, 0])
    const pending = aiInference.inferFromCode('x')
    await vi.advanceTimersByTimeAsync(3000)
    const results = await pending
    expect(results).toHaveLength(2)
  })
})

describe('AIInferenceSimulator — 描述推断', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('延迟 1–2s;返回 1–2 条、互不重复、均来自描述池', async () => {
    randomSequence([0.5, 0.999, 0.0, 0.5, 0.0, 0.5])
    let settled = false
    const pending = aiInference.inferFromDescription('做个新页面').then((r) => {
      settled = true
      return r
    })
    await vi.advanceTimersByTimeAsync(1499)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    const results = await pending
    expect(results.map((r) => r.title)).toEqual(['tbai.desc.1.title', 'tbai.desc.2.title'])
    for (const r of results) expect(r.confidence).toBeCloseTo(0.82 + 0.5 * 0.16, 10)
  })
})

describe('AIInferenceSimulator — 性质(真实随机,20 轮)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('条数区间 / 无重复 / 来源池归属 / 置信度区间恒成立', async () => {
    const cases = [
      {
        run: () => aiInference.inferFromConversation('t'),
        min: 1,
        max: 2,
        prefix: 'tbai.conv.',
        conf: [0.8, 0.98],
      },
      {
        run: () => aiInference.inferFromCode('c'),
        min: 2,
        max: 3,
        prefix: 'tbai.code.',
        conf: [0.85, 0.99],
      },
      {
        run: () => aiInference.inferFromDescription('d'),
        min: 1,
        max: 2,
        prefix: 'tbai.desc.',
        conf: [0.82, 0.98],
      },
    ]
    for (const c of cases) {
      for (let round = 0; round < 20; round++) {
        // 先发起(同步登记定时器),再推进假时钟
        const pending = c.run()
        await vi.advanceTimersByTimeAsync(3000)
        const results = await pending
        expect(results.length).toBeGreaterThanOrEqual(c.min)
        expect(results.length).toBeLessThanOrEqual(c.max)
        expect(new Set(results.map((r) => r.title)).size).toBe(results.length)
        for (const r of results) {
          expect(r.title.startsWith(c.prefix)).toBe(true)
          expect(r.confidence).toBeGreaterThanOrEqual(c.conf[0])
          expect(r.confidence).toBeLessThan(c.conf[1])
          expect(r.estimatedHours === undefined || r.estimatedHours > 0).toBe(true)
        }
      }
    }
  })
})
