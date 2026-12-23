/**
 * Unit Tests: 模型设置数据层 model-settings-data
 * 锁定:服务商预设表(id 唯一、OpenAI 兼容标记、端点为 http(s)、模型 id 组内唯一)、
 *      默认 MCP 服务器定义(开关/命令)、localStorage 读写助手
 *      (缺失回落 / 损坏回落 / 写入配额异常吞掉)。
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_MCP_SERVERS,
  loadJSON,
  PROVIDERS,
  saveJSON,
  STORAGE_KEYS,
} from '@/features/settings/model-settings/model-settings-data'

/** lucide 图标是 forwardRef 对象或函数,二者都是合法的 React 组件类型 */
const isComponentType = (v: unknown) =>
  typeof v === 'function' || (typeof v === 'object' && v !== null && '$$typeof' in v)

describe('model-settings-data — 服务商预设表', () => {
  it('id 唯一;端点为 http(s);OpenAI 兼容标记为布尔;本地 Ollama 无预设模型', () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(5)
    expect(new Set(PROVIDERS.map((p) => p.id)).size).toBe(PROVIDERS.length)
    for (const p of PROVIDERS) {
      expect(p.baseURL, p.id).toMatch(/^https?:\/\//)
      expect(typeof p.openaiCompatible, p.id).toBe('boolean')
      expect(isComponentType(p.icon), p.id).toBe(true)
    }
    const ollama = PROVIDERS.find((p) => p.id === 'ollama')
    expect(ollama?.models).toEqual([])
    expect(ollama?.baseURL).toMatch(/^http:\/\/localhost:/)
    for (const p of PROVIDERS.filter((x) => x.id !== 'ollama')) {
      expect(p.models.length, p.id).toBeGreaterThan(0)
    }
  })

  it('模型 id 组内唯一;至少一家服务商提供 OpenAI 兼容端点', () => {
    for (const p of PROVIDERS) {
      const ids = p.models.map((m) => m.id)
      expect(new Set(ids).size, p.id).toBe(ids.length)
    }
    expect(PROVIDERS.some((p) => p.openaiCompatible)).toBe(true)
    expect(PROVIDERS.some((p) => !p.openaiCompatible)).toBe(true)
  })
})

describe('model-settings-data — 默认 MCP 服务器', () => {
  it('id 唯一;均带命令与参数;默认仅启用不含环境变量的项', () => {
    expect(DEFAULT_MCP_SERVERS.length).toBeGreaterThan(0)
    expect(new Set(DEFAULT_MCP_SERVERS.map((s) => s.id)).size).toBe(DEFAULT_MCP_SERVERS.length)
    for (const s of DEFAULT_MCP_SERVERS) {
      expect(s.command, s.id).not.toBe('')
      expect(Array.isArray(s.args), s.id).toBe(true)
      expect(typeof s.enabled, s.id).toBe('boolean')
    }
    expect(DEFAULT_MCP_SERVERS.some((s) => s.enabled)).toBe(true)
    // 带环境变量(连接串)的项默认关闭
    for (const s of DEFAULT_MCP_SERVERS) {
      if (Object.keys(s.env).length > 0) expect(s.enabled).toBe(false)
    }
  })
})

describe('model-settings-data — localStorage 助手', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('loadJSON:缺失 → 回落;合法 → 解析;损坏 JSON → 回落', () => {
    expect(loadJSON('missing', { a: 1 })).toEqual({ a: 1 })
    localStorage.setItem('k', '{"a":2}')
    expect(loadJSON('k', { a: 1 })).toEqual({ a: 2 })
    localStorage.setItem('k', '{broken')
    expect(loadJSON('k', 'fallback')).toBe('fallback')
  })

  it('loadJSON:存储不可用(抛错)→ 回落,不向外抛', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(loadJSON('k', 'fallback')).toBe('fallback')
  })

  it('saveJSON:序列化写入;写入抛错(配额/隐私模式)被吞掉', () => {
    saveJSON(STORAGE_KEYS.providerKeys, { openai: ['k1'] })
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.providerKeys) ?? '')).toEqual({
      openai: ['k1'],
    })

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => saveJSON('k', { big: 'x' })).not.toThrow()
  })
})
