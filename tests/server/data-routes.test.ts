/**
 * Unit Tests: 数据面路由 server/routes/data(P5/M1-1~3 + M2 批次一)
 * 覆盖:settings / docs / ai-configs / chat / export 的状态码与 DTO 形态、
 *      zod 校验 → 422 issues、护栏错误 → 422、越权/不存在 → 404、
 *      P0 红线(DTO 与 export 恒无 api key 明文/密文)、全路由 requireAuth、
 *      仓储异常 → 500 统一信封(不泄漏堆栈)。
 * repositories 全 mock(文件级 vi.mock);活库矩阵在 repositories.integration.test。
 * 密钥材料运行时随机生成(源码无字面量,过硬编码凭据门)。
 */

import { randomBytes } from 'node:crypto'

process.env.JWT_SECRET = process.env.JWT_SECRET ?? randomBytes(32).toString('hex')

import { createApp } from '@server/app'
import { signSession } from '@server/auth/token'
import { decryptSecret } from '@server/crypto/secret-box'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Hono } from 'hono'

const repo = vi.hoisted(() => ({
  findUserById: vi.fn(),
  getUserSetting: vi.fn(),
  upsertUserSetting: vi.fn(),
  getUserDoc: vi.fn(),
  upsertUserDoc: vi.fn(),
  listAiConfigs: vi.fn(),
  createAiConfig: vi.fn(),
  updateAiConfig: vi.fn(),
  deleteAiConfig: vi.fn(),
  setActiveAiConfig: vi.fn(),
  listChatSessions: vi.fn(),
  getChatSession: vi.fn(),
  createChatSession: vi.fn(),
  deleteChatSession: vi.fn(),
  listChatMessages: vi.fn(),
  appendChatMessage: vi.fn(),
  exportAll: vi.fn(),
}))

const dbMock = vi.hoisted(() => ({ execute: vi.fn() }))

vi.mock('@server/db/repositories', () => repo)
vi.mock('@server/db/client', () => ({
  db: dbMock,
  pool: { end: vi.fn(), totalCount: 0, idleCount: 0 },
}))

type DataApp = Hono<{ Variables: { session: { sub: string; role: 'viewer' | 'admin' } } }>

const OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const BASE = 'http://localhost'
const at = new Date('2026-12-23T00:00:00Z')

const settingsRow = (data: Record<string, unknown>) => ({ userId: OWNER, data, updatedAt: at })
const docRow = (scope: string, data: Record<string, unknown>) => ({
  id: 'doc-1',
  userId: OWNER,
  scope,
  data,
  createdAt: at,
  updatedAt: at,
})
const aiRow = (over: Record<string, unknown> = {}) => ({
  id: 'cfg-1',
  userId: OWNER,
  name: 'glm',
  provider: 'openai',
  endpoint: 'https://api.example/v1',
  apiKeyCipher: 'cipher:opaque:never-serialized',
  isActive: false,
  createdAt: at,
  updatedAt: at,
  ...over,
})
const sessionRow = (over: Record<string, unknown> = {}) => ({
  id: 'ses-1',
  userId: OWNER,
  title: '会话',
  createdAt: at,
  updatedAt: at,
  ...over,
})
const messageRow = (over: Record<string, unknown> = {}) => ({
  id: 'msg-1',
  sessionId: 'ses-1',
  userId: OWNER,
  seq: 1,
  role: 'user',
  content: '你好',
  createdAt: at,
  ...over,
})

const newAiConfigBody = () => ({
  name: 'glm',
  provider: 'openai',
  endpoint: 'https://api.example/v1',
  apiKey: 'sk-' + randomBytes(12).toString('hex'),
  isActive: true,
})

let app: DataApp
let cookie: string

async function call(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  options: { body?: unknown; auth?: boolean; origin?: string | null; rawCookie?: string } = {},
) {
  const headers: Record<string, string> = {}
  if (options.rawCookie) headers.cookie = options.rawCookie
  else if (options.auth !== false) headers.cookie = cookie
  // 写方法须同源 Origin(CSRF 守卫);origin: null 表示显式不带
  if (method !== 'GET' && options.origin !== null) {
    headers.origin = options.origin ?? 'http://localhost'
  }
  const res = await app.request(`${BASE}/data${path}`, {
    method,
    headers: { ...headers, 'content-type': 'application/json' },
    ...(method === 'GET' || options.body === undefined
      ? {}
      : { body: JSON.stringify(options.body) }),
  })
  const text = await res.text()
  return { status: res.status, text, json: text ? JSON.parse(text) : null }
}

beforeEach(() => {
  vi.clearAllMocks()
  app = createApp() as never
  return signSession(OWNER, 'viewer').then((t) => {
    cookie = `yyc3_session=${t}`
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('data routes — 全部端点 requireAuth', () => {
  const endpoints: Array<[string, string, unknown?]> = [
    ['GET', '/settings'],
    ['PUT', '/settings', { data: {} }],
    ['GET', '/docs/task-board'],
    ['PUT', '/docs/task-board', { data: {} }],
    ['GET', '/ai-configs'],
    ['POST', '/ai-configs', {}],
    ['PUT', '/ai-configs/cfg-1', {}],
    ['DELETE', '/ai-configs/cfg-1'],
    ['POST', '/ai-configs/cfg-1/activate'],
    ['GET', '/chat/sessions'],
    ['POST', '/chat/sessions', {}],
    ['GET', '/chat/sessions/ses-1'],
    ['DELETE', '/chat/sessions/ses-1'],
    ['POST', '/chat/sessions/ses-1/messages', {}],
    ['GET', '/export'],
  ]

  it.each(endpoints)('%s %s 无会话 → 401 且不触达仓储', async (method, path, body) => {
    const res = await call(method as 'GET', path, { body, auth: false })
    expect(res.status).toBe(401)
    expect(res.json.error).toBe('unauthorized')
    for (const fn of Object.values(repo)) expect(fn).not.toHaveBeenCalled()
  })

  it('伪造/篡改的会话 Cookie → 401,不触达仓储', async () => {
    const forged = await call('GET', '/settings', {
      rawCookie: `yyc3_session=forged.${cookie.slice(-8)}`,
    })
    expect(forged.status).toBe(401)
    const tampered = await call('GET', '/settings', { rawCookie: cookie.slice(0, -3) + 'xxx' })
    expect(tampered.status).toBe(401)
    expect(repo.getUserSetting).not.toHaveBeenCalled()
  })
})

describe('data routes — settings', () => {
  it('GET:有文档 → data + ISO updatedAt;无文档 → 空对象 + null', async () => {
    repo.getUserSetting.mockResolvedValueOnce(settingsRow({ theme: 'dark' }))
    const hit = await call('GET', '/settings')
    expect(hit.status).toBe(200)
    expect(hit.json).toEqual({ data: { theme: 'dark' }, updatedAt: at.toISOString() })
    expect(repo.getUserSetting).toHaveBeenCalledWith(OWNER)

    repo.getUserSetting.mockResolvedValueOnce(undefined)
    const miss = await call('GET', '/settings')
    expect(miss.status).toBe(200)
    expect(miss.json).toEqual({ data: {}, updatedAt: null })
  })

  it('PUT:合法 → 200 回写文档', async () => {
    repo.upsertUserSetting.mockResolvedValueOnce(settingsRow({ locale: 'zh-CN' }))
    const res = await call('PUT', '/settings', { body: { data: { locale: 'zh-CN' } } })
    expect(res.status).toBe(200)
    expect(res.json.data).toEqual({ locale: 'zh-CN' })
    expect(repo.upsertUserSetting).toHaveBeenCalledWith(OWNER, { locale: 'zh-CN' })
  })

  it('PUT:非对象 / 缺 data / 非法 JSON → 422 + issues', async () => {
    repo.upsertUserSetting.mockResolvedValue(settingsRow({}))
    for (const body of [{ data: 'not-object' }, { other: 1 }, [{ data: {} }]]) {
      const res = await call('PUT', '/settings', { body })
      expect(res.status).toBe(422)
      expect(res.json.error).toBe('invalid_input')
      expect(Array.isArray(res.json.issues)).toBe(true)
    }
    const broken = await call('PUT', '/settings', { body: undefined })
    expect(broken.status).toBe(422)
    expect(repo.upsertUserSetting).not.toHaveBeenCalled()
  })

  it('PUT:仓储护栏触发(超 256KB)→ 422 + message', async () => {
    repo.upsertUserSetting.mockRejectedValueOnce(
      new Error('settings 文档 300000B 超 256KB 护栏(需拆分领域)'),
    )
    const res = await call('PUT', '/settings', { body: { data: { big: 'x' } } })
    expect(res.status).toBe(422)
    expect(res.json).toEqual({
      error: 'invalid_input',
      message: 'settings 文档 300000B 超 256KB 护栏(需拆分领域)',
    })
  })
})

describe('data routes — docs(scope 白名单)', () => {
  it('GET/PUT:白名单外 scope → 422「未知文档域」,不触达仓储', async () => {
    for (const method of ['GET', 'PUT'] as const) {
      const res = await call(method, '/docs/not-a-scope', { body: { data: {} } })
      expect(res.status).toBe(422)
      expect(res.json).toEqual({ error: 'invalid_input', message: '未知文档域' })
    }
    expect(repo.getUserDoc).not.toHaveBeenCalled()
    expect(repo.upsertUserDoc).not.toHaveBeenCalled()
  })

  it('GET:按属主+scope 读取;无文档 → 空对象 + null', async () => {
    repo.getUserDoc.mockResolvedValueOnce(docRow('task-board', { tasks: [1] }))
    const hit = await call('GET', '/docs/task-board')
    expect(hit.status).toBe(200)
    expect(hit.json).toEqual({
      scope: 'task-board',
      data: { tasks: [1] },
      updatedAt: at.toISOString(),
    })
    expect(repo.getUserDoc).toHaveBeenCalledWith(OWNER, 'task-board')

    repo.getUserDoc.mockResolvedValueOnce(undefined)
    const miss = await call('GET', '/docs/smart-form')
    expect(miss.json).toEqual({ scope: 'smart-form', data: {}, updatedAt: null })
  })

  it('PUT:合法 → 回写;data 非法 → 422 issues;护栏 → 422 message', async () => {
    repo.upsertUserDoc.mockResolvedValueOnce(docRow('smart-form', { templates: [] }))
    const ok = await call('PUT', '/docs/smart-form', { body: { data: { templates: [] } } })
    expect(ok.status).toBe(200)
    expect(repo.upsertUserDoc).toHaveBeenCalledWith(OWNER, 'smart-form', { templates: [] })

    const bad = await call('PUT', '/docs/smart-form', { body: { data: [] } })
    expect(bad.status).toBe(422)
    expect(bad.json.issues[0].path).toBe('data')

    repo.upsertUserDoc.mockRejectedValueOnce(new Error('文档 300000B 超 256KB 护栏(需拆分)'))
    const guard = await call('PUT', '/docs/smart-form', { body: { data: { big: 'x' } } })
    expect(guard.status).toBe(422)
    expect(guard.json.message).toContain('护栏')
  })
})

describe('data routes — ai-configs', () => {
  it('GET:列表 DTO 恒无密钥字段,activeId 取激活项', async () => {
    repo.listAiConfigs.mockResolvedValueOnce([
      aiRow({ id: 'cfg-a', isActive: true }),
      aiRow({ id: 'cfg-b' }),
    ])
    const res = await call('GET', '/ai-configs')
    expect(res.status).toBe(200)
    expect(res.json.activeId).toBe('cfg-a')
    expect(res.json.configs.map((c: { id: string }) => c.id)).toEqual(['cfg-a', 'cfg-b'])
    expect(res.text).not.toContain('apiKeyCipher')
    expect(res.text).not.toContain('never-serialized')
    expect(Object.keys(res.json.configs[0]).sort()).toEqual(
      ['createdAt', 'endpoint', 'id', 'isActive', 'name', 'provider', 'updatedAt'].sort(),
    )
  })

  it('GET:无激活项 → activeId null', async () => {
    repo.listAiConfigs.mockResolvedValueOnce([])
    const res = await call('GET', '/ai-configs')
    expect(res.json).toEqual({ configs: [], activeId: null })
  })

  it('POST:201;apiKey 加密入库(非明文),响应不含明文/密文', async () => {
    const body = newAiConfigBody()
    repo.createAiConfig.mockImplementationOnce(async (_uid: string, input: object) =>
      aiRow({ ...input }),
    )
    const res = await call('POST', '/ai-configs', { body })
    expect(res.status).toBe(201)
    const input = repo.createAiConfig.mock.calls[0][1]
    expect(input).toMatchObject({
      name: body.name,
      provider: body.provider,
      endpoint: body.endpoint,
      isActive: true,
    })
    expect(input.apiKeyCipher).not.toBe(body.apiKey)
    expect(decryptSecret(input.apiKeyCipher)).toBe(body.apiKey)
    expect(res.text).not.toContain(body.apiKey)
    expect(res.text).not.toContain('apiKeyCipher')
  })

  it('POST:校验失败(空名 / 非法 provider / 非 http(s) endpoint / 空 key)→ 422 issues', async () => {
    const good = newAiConfigBody()
    const cases = [
      { ...good, name: '  ' },
      { ...good, provider: 'gpt9' },
      { ...good, endpoint: 'ftp://bad' },
      { ...good, apiKey: '' },
    ]
    for (const body of cases) {
      const res = await call('POST', '/ai-configs', { body })
      expect(res.status).toBe(422)
      expect(res.json.error).toBe('invalid_input')
      expect(res.json.issues.length).toBeGreaterThan(0)
    }
    expect(repo.createAiConfig).not.toHaveBeenCalled()
  })

  it('PUT:仅携带提供的字段;密钥换新同样加密', async () => {
    const newKey = 'sk-' + randomBytes(12).toString('hex')
    repo.updateAiConfig.mockResolvedValueOnce(true)
    repo.listAiConfigs.mockResolvedValueOnce([aiRow({ name: 'renamed' })])
    const res = await call('PUT', '/ai-configs/cfg-1', {
      body: { name: 'renamed', apiKey: newKey },
    })
    expect(res.status).toBe(200)
    expect(res.json.name).toBe('renamed')
    const patch = repo.updateAiConfig.mock.calls[0][2]
    expect(Object.keys(patch).sort()).toEqual(['apiKeyCipher', 'name'])
    expect(patch.apiKeyCipher).not.toBe(newKey)
    expect(decryptSecret(patch.apiKeyCipher)).toBe(newKey)
  })

  it('PUT:无任何字段 → 422;他人资源 → 404;更新成功但读不到 → 404', async () => {
    const empty = await call('PUT', '/ai-configs/cfg-1', { body: {} })
    expect(empty.status).toBe(422)

    repo.updateAiConfig.mockResolvedValueOnce(false)
    const foreign = await call('PUT', '/ai-configs/cfg-1', { body: { name: 'x' } })
    expect(foreign.status).toBe(404)
    expect(foreign.json.error).toBe('not_found')
    expect(repo.updateAiConfig.mock.calls[0][0]).toBe(OWNER)

    repo.updateAiConfig.mockResolvedValueOnce(true)
    repo.listAiConfigs.mockResolvedValueOnce([])
    const vanished = await call('PUT', '/ai-configs/cfg-1', {
      body: { endpoint: 'https://new.example' },
    })
    expect(vanished.status).toBe(404)
  })

  it('DELETE / activate:命中 → {ok:true};他人资源 → 404(不暴露存在性)', async () => {
    repo.deleteAiConfig.mockResolvedValueOnce(true)
    expect((await call('DELETE', '/ai-configs/cfg-1')).json).toEqual({ ok: true })
    expect(repo.deleteAiConfig).toHaveBeenCalledWith(OWNER, 'cfg-1')

    repo.deleteAiConfig.mockResolvedValueOnce(false)
    const foreign = await call('DELETE', '/ai-configs/cfg-1')
    expect(foreign.status).toBe(404)

    repo.setActiveAiConfig.mockResolvedValueOnce(true)
    expect((await call('POST', '/ai-configs/cfg-1/activate')).json).toEqual({ ok: true })
    repo.setActiveAiConfig.mockResolvedValueOnce(false)
    expect((await call('POST', '/ai-configs/cfg-1/activate')).status).toBe(404)
  })
})

describe('data routes — chat', () => {
  it('GET /chat/sessions:列表 DTO(ISO 时间)', async () => {
    repo.listChatSessions.mockResolvedValueOnce([sessionRow()])
    const res = await call('GET', '/chat/sessions')
    expect(res.status).toBe(200)
    expect(res.json).toEqual({
      sessions: [
        { id: 'ses-1', title: '会话', createdAt: at.toISOString(), updatedAt: at.toISOString() },
      ],
    })
  })

  it('POST /chat/sessions:201;缺省标题为空串;标题超长 → 422', async () => {
    repo.createChatSession.mockImplementation(async (_uid: string, title: string) =>
      sessionRow({ title }),
    )
    const titled = await call('POST', '/chat/sessions', { body: { title: '  新会话  ' } })
    expect(titled.status).toBe(201)
    expect(titled.json.title).toBe('新会话')

    const blank = await call('POST', '/chat/sessions', { body: {} })
    expect(blank.status).toBe(201)
    expect(repo.createChatSession.mock.calls[1][1]).toBe('')

    const tooLong = await call('POST', '/chat/sessions', { body: { title: 'x'.repeat(201) } })
    expect(tooLong.status).toBe(422)
  })

  it('GET /chat/sessions/:id:详情含消息;不存在/他人 → 404', async () => {
    repo.getChatSession.mockResolvedValueOnce(sessionRow())
    repo.listChatMessages.mockResolvedValueOnce([
      messageRow(),
      messageRow({ id: 'msg-2', seq: 2, role: 'assistant' }),
    ])
    const res = await call('GET', '/chat/sessions/ses-1')
    expect(res.status).toBe(200)
    expect(res.json.session.id).toBe('ses-1')
    expect(res.json.messages.map((m: { seq: number }) => m.seq)).toEqual([1, 2])
    expect(res.json.messages[1]).toEqual({
      id: 'msg-2',
      sessionId: 'ses-1',
      seq: 2,
      role: 'assistant',
      content: '你好',
      createdAt: at.toISOString(),
    })
    expect(repo.listChatMessages).toHaveBeenCalledWith(OWNER, 'ses-1')

    repo.getChatSession.mockResolvedValueOnce(undefined)
    expect((await call('GET', '/chat/sessions/other')).status).toBe(404)
  })

  it('DELETE /chat/sessions/:id:命中 200;他人 → 404', async () => {
    repo.deleteChatSession.mockResolvedValueOnce(true)
    expect((await call('DELETE', '/chat/sessions/ses-1')).json).toEqual({ ok: true })
    repo.deleteChatSession.mockResolvedValueOnce(false)
    expect((await call('DELETE', '/chat/sessions/ses-1')).status).toBe(404)
  })

  it('POST messages:201(seq/role/content/ISO 时间)', async () => {
    repo.appendChatMessage.mockResolvedValueOnce(
      messageRow({ seq: 3, role: 'assistant', content: '回答' }),
    )
    const res = await call('POST', '/chat/sessions/ses-1/messages', {
      body: { role: 'assistant', content: '回答' },
    })
    expect(res.status).toBe(201)
    expect(res.json).toEqual({
      id: 'msg-1',
      sessionId: 'ses-1',
      seq: 3,
      role: 'assistant',
      content: '回答',
      createdAt: at.toISOString(),
    })
    expect(repo.appendChatMessage).toHaveBeenCalledWith(OWNER, 'ses-1', {
      role: 'assistant',
      content: '回答',
    })
  })

  it('POST messages:校验失败(空内容 / 未知角色 / 超长)→ 422;他人会话 → 404', async () => {
    for (const body of [
      { role: 'user', content: '' },
      { role: 'robot', content: 'x' },
      { role: 'user', content: 'x'.repeat(64_001) },
    ]) {
      const res = await call('POST', '/chat/sessions/ses-1/messages', { body })
      expect(res.status).toBe(422)
    }
    expect(repo.appendChatMessage).not.toHaveBeenCalled()

    repo.appendChatMessage.mockResolvedValueOnce(null)
    const foreign = await call('POST', '/chat/sessions/ses-1/messages', {
      body: { role: 'user', content: 'hi' },
    })
    expect(foreign.status).toBe(404)
  })
})

describe('data routes — export(P0 红线:不含任何 api key)', () => {
  it('导出 settings / aiConfigs / chatSessions;aiConfigs 走 DTO,无密文/明文', async () => {
    repo.exportAll.mockResolvedValueOnce({
      exportedAt: at.toISOString(),
      version: 1,
      settings: { theme: 'dark' },
      aiConfigs: [aiRow({ apiKeyCipher: 'iv:tag:SECRETCIPHER' })],
      chatSessions: [{ ...sessionRow(), messages: [messageRow()] }],
    })
    const res = await call('GET', '/export')
    expect(res.status).toBe(200)
    expect(res.json.exportedAt).toBe(at.toISOString())
    expect(res.json.version).toBe(1)
    expect(res.json.settings).toEqual({ theme: 'dark' })
    expect(res.json.aiConfigs[0].name).toBe('glm')
    expect(res.json.chatSessions[0].messages).toHaveLength(1)
    expect(res.text).not.toContain('SECRETCIPHER')
    expect(res.text).not.toContain('apiKeyCipher')
  })
})

describe('data routes — 错误信封', () => {
  it('仓储抛出非护栏异常 → 500 internal_error,不泄漏堆栈/内部消息', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    repo.listAiConfigs.mockRejectedValueOnce(new Error('connect ECONNREFUSED 10.0.0.5:5432'))
    const res = await call('GET', '/ai-configs')
    expect(res.status).toBe(500)
    expect(res.json).toEqual({ error: 'internal_error', message: '服务内部错误' })
    expect(res.text).not.toContain('ECONNREFUSED')
    spy.mockRestore()
  })

  it('写请求 Origin 跨源 → 403 csrf_rejected,路由逻辑未被触达', async () => {
    const res = await call('PUT', '/settings', {
      body: { data: {} },
      origin: 'https://evil.example',
    })
    expect(res.status).toBe(403)
    expect(res.json.error).toBe('csrf_rejected')
    expect(repo.upsertUserSetting).not.toHaveBeenCalled()
  })
})

describe('app — 探针(容器冒烟 / uptime 依赖的契约)', () => {
  it('GET /healthz:数据库可用 → 200 ok/db:true;不可用 → 503 degraded/db:false', async () => {
    dbMock.execute.mockResolvedValueOnce([{ '?column?': 1 }])
    const ok = await app.request('http://localhost/healthz')
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ status: 'ok', db: true })

    dbMock.execute.mockRejectedValueOnce(new Error('connection refused'))
    const degraded = await app.request('http://localhost/healthz')
    expect(degraded.status).toBe(503)
    expect(await degraded.json()).toEqual({ status: 'degraded', db: false })
  })

  it('GET /healthz:无需会话(探针恒公开)', async () => {
    dbMock.execute.mockResolvedValueOnce([{ '?column?': 1 }])
    const res = await app.request('http://localhost/healthz')
    expect(res.status).toBe(200)
  })

  it('GET /__health/pool:返回连接池计数', async () => {
    const res = await app.request('http://localhost/__health/pool')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ total: 0, idle: 0 })
  })
})
